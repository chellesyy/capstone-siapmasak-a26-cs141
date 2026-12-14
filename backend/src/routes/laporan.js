const router = require('express').Router();
const Joi = require('joi');
const db = require('../db');
const ml = require('../services/mlClient');
const { pemilik, pemilikAtauBot } = require('../middleware/auth');

const skemaDraft = Joi.object({
  teks: Joi.string().min(5).required(),
  cabang_id: Joi.number().integer().min(1).required(),
  tanggal: Joi.date().iso().required(),
  sumber: Joi.string().valid('wa', 'web').default('web'),
});

const skemaEditItems = Joi.object({
  omzet: Joi.number().integer().min(0).optional(),
  belanja: Joi.number().integer().min(0).optional(),
  items: Joi.array().items(Joi.object({
    menu_id: Joi.string().required(),
    dimasak: Joi.number().integer().min(0).required(),
    sisa: Joi.number().integer().min(0).required(),
    jam_habis: Joi.string().pattern(/^\d{2}:\d{2}$/).allow(null).default(null),
  })).min(1).required(),
});

router.post('/draft', pemilikAtauBot, async (req, res, next) => {
  const { error, value } = skemaDraft.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  const tanggalStr = new Date(value.tanggal).toISOString().slice(0, 10);
  const klien = await db.connect();
  try {
    const hasil = await ml.parse({ teks: value.teks, cabang_id: value.cabang_id, tanggal: tanggalStr });
    const { rows: menu } = await klien.query('SELECT id FROM menu WHERE aktif = true');
    const ada = new Set(menu.map((m) => m.id));

    const items = (hasil.items || []).filter((i) => ada.has(i.menu_id));
    const tidakTerbaca = [...(hasil.tidak_terbaca || []), ...(hasil.items || []).filter((i) => !ada.has(i.menu_id)).map((i) => i.nama_asli || i.menu_id)];

    await klien.query('BEGIN');
    const { rows } = await klien.query(
      `INSERT INTO laporan (cabang_id, tanggal, omzet, belanja, sumber, teks_asli, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'draft')
       ON CONFLICT (cabang_id, tanggal)
       DO UPDATE SET omzet = $3, belanja = $4, sumber = $5, teks_asli = $6, status = 'draft'
       RETURNING id`,
      [value.cabang_id, tanggalStr, hasil.omzet, hasil.belanja, value.sumber, value.teks]
    );
    const id = rows[0].id;

    await klien.query('DELETE FROM laporan_item WHERE laporan_id = $1', [id]);
    for (const i of items) {
      await klien.query('INSERT INTO laporan_item (laporan_id, menu_id, dimasak, sisa, jam_habis) VALUES ($1, $2, $3, $4, $5)', [id, i.menu_id, i.dimasak, i.sisa, i.jam_habis || null]);
    }

    await klien.query('DELETE FROM kiriman_induk WHERE laporan_id = $1', [id]);
    for (const k of hasil.kiriman_induk || []) {
      await klien.query('INSERT INTO kiriman_induk (laporan_id, bahan, jumlah, satuan) VALUES ($1, $2, $3, $4)', [id, k.bahan, k.jumlah, k.satuan]);
    }

    await klien.query('COMMIT');
    res.status(201).json({ laporan_id: id, status: 'draft', ...hasil, tanggal: tanggalStr, cabang_id: value.cabang_id, items, tidak_terbaca: tidakTerbaca });
  } catch (e) {
    await klien.query('ROLLBACK');
    next(e);
  } finally {
    klien.release();
  }
});

router.post('/:id/konfirmasi', pemilikAtauBot, async (req, res, next) => {
  try {
    const { rows } = await db.query("UPDATE laporan SET status = 'final' WHERE id = $1 RETURNING id, cabang_id, tanggal, status", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Laporan tidak ditemukan' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

router.put('/:id', pemilikAtauBot, async (req, res, next) => {
  const { error, value } = skemaEditItems.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  const klien = await db.connect();
  try {
    await klien.query('BEGIN');
    const cek = await klien.query('SELECT id, omzet, belanja FROM laporan WHERE id = $1', [req.params.id]);
    if (!cek.rows[0]) { await klien.query('ROLLBACK'); return res.status(404).json({ error: 'Laporan tidak ditemukan' }); }

    const omzetBaru = value.omzet !== undefined ? value.omzet : cek.rows[0].omzet;
    const belanjaBaru = value.belanja !== undefined ? value.belanja : cek.rows[0].belanja;

    await klien.query("UPDATE laporan SET omzet = $1, belanja = $2, status = 'draft' WHERE id = $3", [omzetBaru, belanjaBaru, req.params.id]);
    await klien.query('DELETE FROM laporan_item WHERE laporan_id = $1', [req.params.id]);
    for (const i of value.items) {
      await klien.query('INSERT INTO laporan_item (laporan_id, menu_id, dimasak, sisa, jam_habis) VALUES ($1, $2, $3, $4, $5)', [req.params.id, i.menu_id, i.dimasak, i.sisa, i.jam_habis || null]);
    }
    await klien.query('COMMIT');
    res.json({ laporan_id: Number(req.params.id), status: 'draft', omzet: omzetBaru, belanja: belanjaBaru, items: value.items });
  } catch (e) { await klien.query('ROLLBACK'); next(e); } finally { klien.release(); }
});

router.get('/', pemilik, async (req, res, next) => {
  try {
    const kondisi = ['l.is_sintetis IS FALSE'], params = [];
    if (req.query.cabang_id) { params.push(Number(req.query.cabang_id)); kondisi.push(`l.cabang_id = $${params.length}`); }
    if (req.query.dari) { params.push(req.query.dari); kondisi.push(`l.tanggal >= $${params.length}`); }
    if (req.query.sampai) { params.push(req.query.sampai); kondisi.push(`l.tanggal <= $${params.length}`); }
    const whereClause = kondisi.length ? `WHERE ${kondisi.join(' AND ')}` : '';
    const { rows: laporanRows } = await db.query(
      `SELECT l.id, l.cabang_id, c.nama AS nama_cabang, TO_CHAR(l.tanggal, 'YYYY-MM-DD') AS tanggal, l.omzet, l.belanja, l.sumber, l.status, l.is_sintetis
       FROM laporan l JOIN cabang c ON c.id = l.cabang_id ${whereClause} ORDER BY l.tanggal DESC, l.cabang_id ASC`, params);
    for (const lap of laporanRows) {
      const { rows: itemRows } = await db.query(`SELECT li.menu_id, m.nama, li.dimasak, li.sisa, TO_CHAR(li.jam_habis, 'HH24:MI') AS jam_habis FROM laporan_item li JOIN menu m ON m.id = li.menu_id WHERE li.laporan_id = $1`, [lap.id]);
      lap.items = itemRows;
    }
    res.json(laporanRows);
  } catch (e) { next(e); }
});

module.exports = router;
