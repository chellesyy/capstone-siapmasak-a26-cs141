const router = require('express').Router();
const db = require('../db');
const { pemilikSaja } = require('../middleware/auth');
const { kirimEmail } = require('../services/email');

router.get('/riwayat', pemilikSaja, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT n.*, c.nama AS nama_cabang
       FROM riwayat_notifikasi n LEFT JOIN cabang c ON c.id = n.cabang_id
       ORDER BY n.dibuat_pada DESC LIMIT 200`
    );
    res.json(rows);
  } catch (e) { next(e); }
});

router.post('/uji', pemilikSaja, async (req, res, next) => {
  try {
    const hasil = await kirimEmail({
      jenis: 'uji',
      kunciDedupe: `manual:${Date.now()}`,
      subject: 'Uji notifikasi SiapMasak',
      html: '<h2>Notifikasi SiapMasak</h2><p>Pengujian layanan email berhasil dikonfigurasi.</p>',
    });
    res.json(hasil);
  } catch (e) { next(e); }
});

router.post('/ringkasan-harian', pemilikSaja, async (req, res, next) => {
  const tanggal = req.body.tanggal || new Date().toISOString().slice(0, 10);
  try {
    const rekap = await db.query(
      `SELECT c.id, c.nama,
              l.omzet,
              COALESCE(SUM(li.dimasak),0)::INTEGER AS dimasak,
              COALESCE(SUM(li.dimasak-li.sisa),0)::INTEGER AS terjual,
              COALESCE(SUM(CASE WHEN NOT m.boleh_dijual_besok THEN li.sisa*m.modal_per_porsi ELSE 0 END),0)::INTEGER AS waste,
              (l.id IS NOT NULL) AS sudah_lapor
       FROM cabang c
       LEFT JOIN laporan l ON l.cabang_id=c.id AND l.tanggal=$1 AND l.status='final'
       LEFT JOIN laporan_item li ON li.laporan_id=l.id
       LEFT JOIN menu m ON m.id=li.menu_id
       GROUP BY c.id,c.nama,l.id,l.omzet
       ORDER BY c.id`,
      [tanggal]
    );
    const belum = rekap.rows.filter((r) => !r.sudah_lapor).map((r) => r.nama);
    const totals = rekap.rows.reduce((a, r) => {
      a.omzet += r.sudah_lapor ? Number(r.omzet || 0) : 0;
      a.dimasak += Number(r.dimasak || 0);
      a.terjual += Number(r.terjual || 0);
      a.waste += Number(r.waste || 0);
      return a;
    }, { omzet: 0, dimasak: 0, terjual: 0, waste: 0 });
    const hasil = await kirimEmail({
      jenis: 'ringkasan_harian',
      kunciDedupe: tanggal,
      subject: `Ringkasan operasional harian - ${tanggal}`,
      html: `<h2>Ringkasan Operasional ${tanggal}</h2>
        <p>Omzet: Rp${totals.omzet.toLocaleString('id-ID')}</p>
        <p>Produksi: ${totals.dimasak} porsi</p>
        <p>Terjual: ${totals.terjual} porsi</p>
        <p>Food waste: Rp${totals.waste.toLocaleString('id-ID')}</p>
        <p>Belum lapor: ${belum.length ? belum.join(', ') : 'Semua cabang sudah lapor'}</p>`,
    });

    router.post('/cabang-belum-lapor', pemilikSaja, async (req, res, next) => {
      const tanggal = req.body.tanggal || new Date().toISOString().slice(0, 10);
      try {
        const { rows } = await db.query(
          `SELECT c.id, c.nama,
                  u.nama AS nama_kepala
           FROM cabang c
           LEFT JOIN pengguna u ON u.cabang_id=c.id AND u.role='kepala_cabang' AND u.aktif=TRUE
           WHERE c.id NOT IN (
             SELECT cabang_id FROM laporan WHERE tanggal=$1 AND status='final'
           )
           ORDER BY c.id`,
          [tanggal]
        );
        const sent = [];
        for (const cabang of rows) {
          sent.push(await kirimEmail({
            jenis: 'cabang_belum_lapor',
            kunciDedupe: `${cabang.id}:${tanggal}`,
            cabangId: cabang.id,
            subject: `Cabang belum mengirim laporan - ${cabang.nama}`,
            html: `<h2>Cabang Belum Mengirim Laporan</h2><p>Cabang: ${cabang.nama}</p><p>Tanggal laporan: ${tanggal}</p><p>Kepala cabang: ${cabang.nama_kepala || '-'}</p><p>Status: Belum lapor</p><p><a href="${process.env.FRONTEND_URL || ''}/tempel?cabang=${cabang.id}">Lihat di Dashboard</a></p>`,
          }));
        }
        res.json({ tanggal, cabang: rows, sent });
      } catch (e) { next(e); }
    });
    res.json(hasil);
  } catch (e) { next(e); }
});

module.exports = router;
