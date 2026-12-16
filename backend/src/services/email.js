const axios = require('axios');
const db = require('../db');

async function kirimEmail({ jenis, kunciDedupe, cabangId = null, laporanId = null, subject, html }) {
  if (db.synthetic) return { skipped: true, reason: 'Pengiriman email hanya aktif untuk laporan operasional' };
  const tujuan = process.env.OWNER_EMAIL;
  if (!tujuan) throw new Error('OWNER_EMAIL belum dikonfigurasi');
  let existing;
  try {
    existing = await db.query(
      `SELECT id, status FROM riwayat_notifikasi
       WHERE jenis = $1 AND kunci_dedupe = $2`,
      [jenis, kunciDedupe]
    );
  } catch {
    return { skipped: true, reason: 'Tabel riwayat_notifikasi belum tersedia' };
  }
  if (existing.rows[0]?.status === 'berhasil') return { skipped: true };

  await db.query(
    `INSERT INTO riwayat_notifikasi (jenis, kunci_dedupe, cabang_id, laporan_id, tujuan, status)
     VALUES ($1, $2, $3, $4, $5, 'menunggu')
     ON CONFLICT (jenis, kunci_dedupe) DO UPDATE SET status = 'menunggu', pesan = NULL`,
    [jenis, kunciDedupe, cabangId, laporanId, tujuan]
  );

  try {
    if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY belum dikonfigurasi');
    await axios.post(
      'https://api.resend.com/emails',
      {
        from: process.env.EMAIL_FROM || 'SiapMasak <notifikasi@siapmasak.id>',
        to: [tujuan],
        subject,
        html,
      },
      { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, timeout: 10000 }
    );
    await db.query(
      `UPDATE riwayat_notifikasi SET status = 'berhasil', dikirim_pada = NOW()
       WHERE jenis = $1 AND kunci_dedupe = $2`,
      [jenis, kunciDedupe]
    );
    return { sent: true };
  } catch (error) {
    const pesan = error.response?.data?.message || error.message;
    await db.query(
      `UPDATE riwayat_notifikasi SET status = 'gagal', pesan = $3
       WHERE jenis = $1 AND kunci_dedupe = $2`,
      [jenis, kunciDedupe, pesan]
    );
    return { sent: false, error: pesan };
  }
}

module.exports = { kirimEmail };
