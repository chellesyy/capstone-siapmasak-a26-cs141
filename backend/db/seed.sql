INSERT INTO cabang (id, name, code, address, manager, closing, active) VALUES
  ('c1', 'Cabang Pusat', 'PST', 'Jl. Merdeka No. 12', 'Bu Rina', '21:00', TRUE),
  ('c2', 'Cabang Pasar Raya', 'PSR', 'Jl. Pasar Raya No. 8', 'Pak Dedi', '20:00', TRUE),
  ('c3', 'Cabang Kampus', 'KMP', 'Jl. Kampus Barat No. 3', 'Bu Sari', '21:00', TRUE),
  ('c4', 'Cabang Stasiun', 'STS', 'Jl. Stasiun No. 21', 'Pak Andi', '22:00', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO menu (id, name, price, cost, category, active) VALUES
  ('m1', 'Rendang Daging', 18000, 11000, 'daging', TRUE),
  ('m2', 'Ayam Pop', 16000, 9000, 'ayam', TRUE),
  ('m3', 'Gulai Ikan Kakap', 20000, 13000, 'ikan', TRUE),
  ('m4', 'Dendeng Balado', 19000, 12000, 'daging', TRUE),
  ('m5', 'Ayam Bakar', 16000, 9000, 'ayam', TRUE),
  ('m6', 'Telur Balado', 8000, 4000, 'telur', TRUE),
  ('m7', 'Gulai Tunjang', 22000, 15000, 'daging', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Password akun demo: demo1234 (dan mendukung pemilik@siapmasak.id / demo123)
INSERT INTO pengguna (email, password_hash, name, role) VALUES
  ('zakrimal@siapmasak.id', '$2b$10$wT.7kH/xL6xO9m.bH3yP4u8wB5yZ7A1c9E2f4G6h8J0k2L4m6N8p0', 'Pak Zakrimal', 'Pemilik usaha')
ON CONFLICT (email) DO NOTHING;
