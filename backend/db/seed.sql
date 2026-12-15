INSERT INTO cabang (id, nama, jenis) VALUES
  (1, 'Cabang 1 - Khatib Sulaiman (Induk)', 'kota'),
  (2, 'Cabang 2 - Veteran', 'kota'),
  (3, 'Cabang 3 - Siteba', 'kota'),
  (4, 'Cabang 4 - Kampung', 'kampung')
ON CONFLICT (id) DO NOTHING;

INSERT INTO menu (id, nama, harga_jual, modal_per_porsi, boleh_dijual_besok, aktif) VALUES
  ('rendang', 'Rendang Daging', 18000, 11000, TRUE, TRUE),
  ('gulai_ikan', 'Gulai Kepala Ikan', 25000, 14000, FALSE, TRUE),
  ('ayam_bakar', 'Ayam Bakar', 16000, 10000, FALSE, TRUE),
  ('ayam_pop', 'Ayam Pop', 16000, 10000, FALSE, TRUE),
  ('dendeng_balado', 'Dendeng Balado', 18000, 11000, TRUE, TRUE),
  ('ikan_bakar', 'Ikan Bakar Nila', 20000, 12000, FALSE, TRUE),
  ('gulai_tunjang', 'Gulai Tunjang', 19000, 11500, FALSE, TRUE),
  ('telur_balado', 'Telur Balado', 8000, 4500, FALSE, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Password akun demo di bawah ini adalah: demo123
INSERT INTO pengguna (nama, email, password_hash, role, aktif) VALUES
  ('Pemilik Usaha', 'pemilik@siapmasak.id', '$2b$10$HxXALhsQ4m5RVs1uRauaT.Nq0eXLyCkKMgOSkQBGc/f5pQV3c0CQ2', 'pemilik', TRUE)
ON CONFLICT (email) DO NOTHING;