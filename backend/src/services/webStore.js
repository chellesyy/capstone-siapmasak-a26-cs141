const { randomUUID } = require('node:crypto');
const db = require('../db');

const SHAPES = {
  lama: {
    branchName: 'name', branchKey: 'branch_id', date: 'date', revenue: 'revenue',
    menuName: 'name', price: 'price', cost: 'cost', active: 'active',
    cooked: 'cooked', leftover: 'leftover', sold: 'i.sold', itemPrice: 'i.price', itemCost: 'i.cost',
    final: "AND l.status = 'final'", jamHabis: 'NULL::text',
  },
  baru: {
    branchName: 'nama', branchKey: 'cabang_id', date: 'tanggal', revenue: 'omzet',
    menuName: 'nama', price: 'harga_jual', cost: 'modal_per_porsi', active: 'aktif',
    cooked: 'dimasak', leftover: 'sisa', sold: 'GREATEST(i.dimasak - i.sisa, 0)',
    itemPrice: 'm.harga_jual', itemCost: 'm.modal_per_porsi', jamHabis: 'to_char(i.jam_habis, \'HH24:MI\')', final: "AND l.status = 'final'",
  },
};

let shape;
async function getShape() {
  if (!shape) {
    shape = db.query(
      "SELECT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('laporan') AND attname = 'branch_id' AND NOT attisdropped) AS lama"
    ).then(({ rows }) => rows[0].lama ? SHAPES.lama : SHAPES.baru)
      .catch((err) => { shape = null; throw err; });
  }
  return shape;
}

function branchColumns(s) {
  return "id::text AS id, " + s.branchName + " AS name, COALESCE(code, '') AS code, address, manager, closing, active, image_url AS \"imageUrl\"";
}

function menuColumns(s) {
  return s.menuName + ' AS name, ' + s.price + ' AS price, ' + s.cost + ' AS cost, ' +
    s.active + ' AS active, category, image_url AS "imageUrl", boleh_dijual_besok AS "canResell"';
}

async function branches(id) {
  const s = await getShape();
  const { rows } = await db.query(
    'SELECT ' + branchColumns(s) + ' FROM cabang WHERE ($1::text IS NULL OR id::text = $1) ORDER BY id',
    [id ?? null]
  );
  return rows;
}

async function menus(id, branchId) {
  const s = await getShape();
  const { rows } = await db.query(
    'SELECT m.id, ' + menuColumns(s) + ', (SELECT count(*)::int FROM laporan_item i WHERE i.menu_id = m.id) AS "usageCount" ' +
    ', COALESCE((SELECT array_agg(mc.cabang_id::text ORDER BY mc.cabang_id) FROM menu_cabang mc WHERE mc.menu_id = m.id), ARRAY[]::text[]) AS "branchIds" ' +
    'FROM menu m WHERE NOT deleted AND ($1::text IS NULL OR m.id = $1) ' +
    'AND ($2::text IS NULL OR EXISTS (SELECT 1 FROM menu_cabang mc WHERE mc.menu_id = m.id AND mc.cabang_id::text = $2)) ' +
    'ORDER BY m.' + s.menuName,
    [id ?? null, branchId ?? null]
  );
  return rows;
}

async function saveBranch(id, value) {
  const s = await getShape();
  const fields = [s.branchName, 'code', 'address', 'manager', 'closing', 'active'];
  const values = [value.name, value.code, value.address, value.manager, value.closing, value.active];
  if (id) {
    values.push(id);
    const { rows } = await db.query(
      'UPDATE cabang SET ' + fields.map((field, i) => field + ' = $' + (i + 1)).join(', ') +
      ' WHERE id::text = $7 RETURNING ' + branchColumns(s), values
    );
    return rows[0];
  }
  if (s === SHAPES.lama) {
    fields.push('id');
    values.push('c-' + randomUUID());
  } else {
    fields.push('jenis');
    values.push('kota');
  }
  const { rows } = await db.query(
    'INSERT INTO cabang (' + fields.join(', ') + ') VALUES (' + values.map((_, i) => '$' + (i + 1)).join(', ') +
    ') RETURNING ' + branchColumns(s), values
  );
  return rows[0];
}

async function saveMenu(id, value) {
  const s = await getShape();
  const values = [value.name, value.price, value.cost, value.category, value.active, value.canResell];
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    if (id) {
      const { rowCount } = await client.query(
        'UPDATE menu SET ' + s.menuName + '=$1, ' + s.price + '=$2, ' + s.cost + '=$3, category=$4, ' +
        s.active + '=$5, boleh_dijual_besok=$6 WHERE id=$7 AND NOT deleted', [...values, id]
      );
      if (!rowCount) {
        await client.query('ROLLBACK');
        return undefined;
      }
    } else {
      const slug = value.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      id = (slug.slice(0, 50) || 'menu') + '_' + randomUUID().slice(0, 8);
      await client.query(
        'INSERT INTO menu (' + [s.menuName, s.price, s.cost, 'category', s.active, 'boleh_dijual_besok', 'id'].join(', ') +
        ') VALUES ($1,$2,$3,$4,$5,$6,$7)', [...values, id]
      );
    }
    if (Array.isArray(value.branchIds)) {
      await client.query('DELETE FROM menu_cabang WHERE menu_id=$1', [id]);
      for (const branchId of value.branchIds) {
        await client.query('INSERT INTO menu_cabang (menu_id, cabang_id) VALUES ($1, $2)', [id, branchId]);
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return (await menus(id))[0];
}

async function archiveMenu(id) {
  const s = await getShape();
  const { rows } = await db.query(
    'UPDATE menu m SET deleted = true WHERE m.id = $1 AND NOT m.deleted AND NOT m.' + s.active +
    ' RETURNING m.id, m.' + s.menuName + ' AS name, (SELECT count(*)::int FROM laporan_item i WHERE i.menu_id = m.id) AS "usageCount"',
    [id]
  );
  return rows[0];
}

async function setImage(resource, id, image) {
  if (resource === 'branches') {
    const s = await getShape();
    const { rows } = await db.query('UPDATE cabang SET image_url=$1 WHERE id::text=$2 RETURNING ' + branchColumns(s), [image, id]);
    return rows[0];
  }
  await db.query('UPDATE menu SET image_url=$1 WHERE id=$2 AND NOT deleted', [image, id]);
  return (await menus(id))[0];
}

async function reports(from, to, branchId) {
  const s = await getShape();
  const { rows } = await db.query(
    'SELECT l.id, l.' + s.branchKey + '::text AS branch_id, l.' + s.date + '::text AS date, l.' + s.revenue + ' AS revenue, ' +
    'i.menu_id, m.' + s.menuName + ' AS name, m.category, i.' + s.cooked + ' AS cooked, ' + s.sold +
    ' AS sold, i.' + s.leftover + ' AS leftover, ' + s.itemPrice + ' AS price, ' +
    'CASE WHEN m.boleh_dijual_besok THEN 0 ELSE ' + s.itemCost + ' END AS cost, ' + s.jamHabis + ' AS jam_habis ' +
    'FROM laporan l LEFT JOIN laporan_item i ON i.laporan_id = l.id LEFT JOIN menu m ON m.id = i.menu_id ' +
    'WHERE l.' + s.date + ' BETWEEN $1 AND $2 AND ($3::text IS NULL OR l.' + s.branchKey + '::text = $3) ' +
    'AND l.is_sintetis = $4 ' + s.final + ' ORDER BY l.' + s.date + ', l.id, i.id',
    [from, to, branchId ?? null, db.synthetic === true]
  );
  const out = new Map();
  for (const row of rows) {
    if (!out.has(row.id)) out.set(row.id, { branchId: row.branch_id, date: row.date, revenue: Number(row.revenue), items: [] });
    if (row.menu_id) out.get(row.id).items.push({
      menuId: row.menu_id, name: row.name, category: row.category,
      price: Number(row.price), cost: Number(row.cost), cooked: Number(row.cooked),
      sold: Number(row.sold), leftover: Number(row.leftover), date: row.date, jamHabis: row.jam_habis,
    });
  }
  return [...out.values()];
}

async function reportExists(branchId, date) {
  const s = await getShape();
  const { rows: [row] } = await db.query(
    'SELECT EXISTS (SELECT 1 FROM laporan WHERE ' + s.branchKey + '::text = $1 AND ' + s.date + ' = $2) AS exists',
    [branchId, date]
  );
  return row.exists;
}

async function saveReport({ branchId, date, items, replace }, totals) {
  const s = await getShape();
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows: [report] } = s === SHAPES.lama
      ? await client.query(
        'INSERT INTO laporan (branch_id,date,revenue,waste,cooked,sold,leftover,is_sintetis) VALUES ($1,$2,$3,$4,$5,$6,$7,false) ' +
        "ON CONFLICT (branch_id,date) DO UPDATE SET revenue=$3,waste=$4,cooked=$5,sold=$6,leftover=$7,is_sintetis=false,status='final' WHERE $8 RETURNING id",
        [branchId, date, totals.revenue, totals.waste, totals.cooked, totals.sold, totals.leftover, replace]
      )
      : await client.query(
        "INSERT INTO laporan (cabang_id,tanggal,omzet,belanja,sumber,status,is_sintetis) VALUES ($1,$2,$3,0,'web','final',$5) " +
        "ON CONFLICT (cabang_id,tanggal) DO UPDATE SET omzet=$3,sumber='web',status='final',is_sintetis=$5 WHERE $4 RETURNING id",
        [branchId, date, totals.revenue, replace, db.synthetic === true]
      );
    if (!report) throw Object.assign(new Error('Laporan sudah ada. Periksa dan konfirmasi penggantian.'), { status: 409 });
    await client.query('DELETE FROM laporan_item WHERE laporan_id=$1', [report.id]);
    for (const i of items) {
      if (s === SHAPES.lama) {
        await client.query('INSERT INTO laporan_item (laporan_id,menu_id,cooked,sold,leftover,price,cost) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [report.id, i.menuId, i.cooked, i.sold, i.leftover, i.price, i.rawCost ?? i.cost]);
      } else {
        await client.query('INSERT INTO laporan_item (laporan_id,menu_id,dimasak,sisa) VALUES ($1,$2,$3,$4)',
          [report.id, i.menuId, i.cooked, i.leftover]);
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { branches, menus, saveBranch, saveMenu, archiveMenu, setImage, reports, reportExists, saveReport };
