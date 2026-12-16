const router = require('express').Router();
const Joi = require('joi');
const db = require('../db');
const ml = require('../services/mlClient');
const { pemilik, pemilikAtauBot } = require('../middleware/auth');
const branchIds = require('../services/branchIds');
const { kirimEmail } = require('../services/email');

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
  const databaseBranchId = await branchIds.resolveBranchId(value.cabang_id);
  if (!databaseBranchId) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
  if (req.user?.role === 'kepala_cabang' && String(req.user.cabang_id) !== databaseBranchId) {
    return res.status(403).json({ error: 'Tidak dapat membuat laporan untuk cabang lain' });
  }

  const tanggalStr = new Date(value.tanggal).toISOString().slice(0, 10);
  const klien = await db.connect();
  try {
    const hasil = await ml.parse({ teks: value.teks, cabang_id: value.cabang_id, tanggal: tanggalStr });
    const { rows: menu } = await klien.query(
      `SELECT m.id FROM menu m JOIN menu_cabang mc ON mc.menu_id = m.id
       WHERE m.aktif = TRUE AND NOT m.deleted AND mc.cabang_id = $1`,
      [databaseBranchId]
    );
    const ada = new Set(menu.map((m) => m.id));

    const items = (hasil.items || []).filter((i) => ada.has(i.menu_id));
    const tidakTerbaca = [...(hasil.tidak_terbaca || []), ...(hasil.items || []).filter((i) => !ada.has(i.menu_id)).map((i) => i.nama_asli || i.menu_id)];

    await klien.query('BEGIN');
    const { rows } = await klien.query(
      `INSERT INTO laporan (cabang_id, pengguna_id, tanggal, omzet, belanja, sumber, teks_asli, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
       ON CONFLICT (cabang_id, tanggal)
      DO UPDATE SET pengguna_id = $2, omzet = $4, belanja = $5, sumber = $6, teks_asli = $7, status = 'draft'
       WHERE laporan.status = 'draft'
       RETURNING id`,
      [databaseBranchId, req.user?.id || null, tanggalStr, hasil.omzet, hasil.belanja, value.sumber, value.teks]
    );
    if (!rows[0]) {
      throw Object.assign(new Error('Laporan untuk cabang dan tanggal ini sudah final dan tidak dapat ditimpa sebagai draft.'), { status: 409 });
    }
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
    if (req.user?.role === 'kepala_cabang') {
      const owned = await db.query('SELECT cabang_id FROM laporan WHERE id = $1', [req.params.id]);
      if (!owned.rows[0] || String(owned.rows[0].cabang_id) !== String(req.user.cabang_id)) {
        return res.status(403).json({ error: 'Tidak dapat mengelola laporan cabang lain' });
      }
    }
    const { rows } = await db.query("UPDATE laporan SET status = 'final' WHERE id = $1 RETURNING id, cabang_id, tanggal, status, omzet", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Laporan tidak ditemukan' });
    const laporan = rows[0];
    try {
      const cabang = await db.query('SELECT nama FROM cabang WHERE id = $1', [laporan.cabang_id]);
      const totals = await db.query(
        `SELECT COALESCE(SUM(li.dimasak),0)::INTEGER AS dimasak,
                COALESCE(SUM(li.dimasak-li.sisa),0)::INTEGER AS terjual,
                COALESCE(SUM(li.sisa),0)::INTEGER AS sisa,
                COALESCE(SUM(CASE WHEN NOT m.boleh_dijual_besok THEN li.sisa*m.modal_per_porsi ELSE 0 END),0)::INTEGER AS waste
         FROM laporan_item li JOIN menu m ON m.id=li.menu_id
         WHERE li.laporan_id=$1`,
        [laporan.id]
      );
      const t = totals.rows[0];
      await kirimEmail({
        jenis: 'laporan_harian',
        kunciDedupe: `${laporan.cabang_id}:${laporan.tanggal}`,
        cabangId: laporan.cabang_id,
        laporanId: laporan.id,
        subject: `Laporan harian masuk - ${cabang.rows[0]?.nama || 'Cabang'}`,
        html: `<h2>Laporan harian masuk</h2><p>Cabang: ${cabang.rows[0]?.nama || '-'}</p><p>Tanggal: ${laporan.tanggal}</p><p>Produksi: ${t.dimasak} porsi</p><p>Terjual: ${t.terjual} porsi</p><p>Sisa: ${t.sisa} porsi</p><p>Omzet: Rp${Number(laporan.omzet).toLocaleString('id-ID')}</p><p>Food waste: Rp${Number(t.waste).toLocaleString('id-ID')}</p><p>Status: Final</p><p><a href="${process.env.FRONTEND_URL || ''}/cabang/${laporan.cabang_id}">Lihat Detail di Dashboard</a></p>`,
      });
      const wasteLimit = Number(process.env.FOOD_WASTE_LIMIT_RUPIAH || 0);
      if (wasteLimit > 0 && Number(t.waste) >= wasteLimit) {
        await kirimEmail({
          jenis: 'food_waste',
          kunciDedupe: `${laporan.cabang_id}:${laporan.tanggal}`,
          cabangId: laporan.cabang_id,
          laporanId: laporan.id,
          subject: `Peringatan food waste - ${cabang.rows[0]?.nama || 'Cabang'}`,
          html: `<h2>Peringatan Food Waste</h2><p>Cabang: ${cabang.rows[0]?.nama || '-'}</p><p>Tanggal: ${laporan.tanggal}</p><p>Estimasi kerugian: Rp${Number(t.waste).toLocaleString('id-ID')}</p><p>Evaluasi rencana produksi pada cabang ini.</p>`,
        });
      }
    } catch (_) {
      // Kegagalan email tidak boleh menggagalkan penyimpanan laporan.
    }
    res.json({ ...laporan, cabang_id: await branchIds.toContractBranchId(laporan.cabang_id) });
  } catch (e) { next(e); }
});

router.put('/:id', pemilikAtauBot, async (req, res, next) => {
  const { error, value } = skemaEditItems.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  const klien = await db.connect();
  try {
    await klien.query('BEGIN');
    const cek = await klien.query('SELECT id, omzet, belanja, cabang_id, status FROM laporan WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!cek.rows[0]) { await klien.query('ROLLBACK'); return res.status(404).json({ error: 'Laporan tidak ditemukan' }); }
    if (req.user?.role === 'kepala_cabang' && String(cek.rows[0].cabang_id) !== String(req.user.cabang_id)) {
      await klien.query('ROLLBACK');
      return res.status(403).json({ error: 'Tidak dapat mengelola laporan cabang lain' });
    }

    if (cek.rows[0].status !== 'draft') {
      await klien.query('ROLLBACK');
      return res.status(409).json({ error: 'Laporan ini sudah final. Draf lokal tidak dapat menimpanya.' });
    }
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
    if (req.user.role === 'kepala_cabang') {
      params.push(req.user.cabang_id);
      kondisi.push(`l.cabang_id = $${params.length}`);
    }
    if (req.query.cabang_id) {
      const databaseBranchId = await branchIds.resolveBranchId(req.query.cabang_id);
      if (!databaseBranchId) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
      if (req.user.role === 'kepala_cabang' && databaseBranchId !== String(req.user.cabang_id)) {
        return res.status(403).json({ error: 'Tidak dapat mengakses laporan cabang lain' });
      }
      params.push(databaseBranchId);
      kondisi.push(`l.cabang_id = $${params.length}`);
    }
    if (req.query.dari) { params.push(req.query.dari); kondisi.push(`l.tanggal >= $${params.length}`); }
    if (req.query.sampai) { params.push(req.query.sampai); kondisi.push(`l.tanggal <= $${params.length}`); }
    const whereClause = kondisi.length ? `WHERE ${kondisi.join(' AND ')}` : '';
    const { rows: laporanRows } = await db.query(
      `SELECT l.id, l.cabang_id, c.nama AS nama_cabang, TO_CHAR(l.tanggal, 'YYYY-MM-DD') AS tanggal, l.omzet, l.belanja, l.sumber, l.status, l.is_sintetis
       FROM laporan l JOIN cabang c ON c.id = l.cabang_id ${whereClause} ORDER BY l.tanggal DESC, l.cabang_id ASC`, params);
    for (const lap of laporanRows) {
      lap.cabang_id = await branchIds.toContractBranchId(lap.cabang_id);
      const { rows: itemRows } = await db.query(`SELECT li.menu_id, m.nama, li.dimasak, li.sisa, TO_CHAR(li.jam_habis, 'HH24:MI') AS jam_habis FROM laporan_item li JOIN menu m ON m.id = li.menu_id WHERE li.laporan_id = $1`, [lap.id]);
      lap.items = itemRows;
    }
    res.json(laporanRows);
  } catch (e) { next(e); }
});

module.exports = router;
