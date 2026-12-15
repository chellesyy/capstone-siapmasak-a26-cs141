const router = require('express').Router();
const Joi = require('joi');
const db = require('../db');
const ml = require('../services/mlClient');
const { pemilikAtauBot } = require('../middleware/auth');
const branchIds = require('../services/branchIds');

const skemaTanya = Joi.object({ teks: Joi.string().min(2).required(), cabang_id: Joi.number().integer().min(1).optional() });

router.post('/', pemilikAtauBot, async (req, res, next) => {
  const { error, value } = skemaTanya.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  try {
    const hasilIntent = await ml.intent({ teks: value.teks });
    const intent = hasilIntent.intent;
    if (intent === 'laporan') return res.json({ aksi: 'laporan' });
    if (intent === 'tanya_angka') {
      const slot = hasilIntent.slot || {};
      if (req.user?.role === 'kepala_cabang' && !req.user.cabang_id) {
        return res.status(403).json({ error: 'Akun belum terhubung dengan cabang' });
      }
      const apiBranchId = req.user?.role === 'kepala_cabang'
        ? await branchIds.toContractBranchId(req.user.cabang_id)
        : slot.cabang_id || value.cabang_id || 1;
      const targetCabang = await branchIds.resolveBranchId(apiBranchId);
      if (!targetCabang) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
      const menuId = slot.menu_id;
      if (menuId) {
        const { rows } = await db.query(
          `SELECT li.sisa, m.nama, TO_CHAR(l.tanggal, 'YYYY-MM-DD') AS tanggal FROM laporan l JOIN laporan_item li ON li.laporan_id = l.id JOIN menu m ON m.id = li.menu_id
           WHERE l.cabang_id = $1 AND li.menu_id = $2 AND l.status = 'final' AND l.is_sintetis IS FALSE ORDER BY l.tanggal DESC LIMIT 1`, [targetCabang, menuId]);
        if (rows[0]) return res.json({ jawaban: `Sisa ${rows[0].nama} terakhir (${rows[0].tanggal}) di Cabang ${apiBranchId}: ${rows[0].sisa} porsi.` });
      }
      return res.json({ jawaban: `Data untuk pertanyaan tersebut belum tersedia di Cabang ${apiBranchId}.` });
    }
    if (intent === 'tanya_sop') { const sop = await ml.tanya({ teks: value.teks }); return res.json({ jawaban: sop.jawaban, sumber: sop.sumber }); }
    if (intent === 'lapor_masalah') {
      const cabangId = req.user?.role === 'kepala_cabang' ? req.user.cabang_id : value.cabang_id;
      console.log(`[MASALAH CABANG ${cabangId || '?'}]: ${value.teks}`);
      return res.json({ jawaban: 'Sudah dicatat, akan diteruskan ke pemilik.' });
    }
    return res.json({ jawaban: 'Maaf, saya hanya bisa membantu laporan dan stok rumah makan.' });
  } catch (e) { next(e); }
});

module.exports = router;
