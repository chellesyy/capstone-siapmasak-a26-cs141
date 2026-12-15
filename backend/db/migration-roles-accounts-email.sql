ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS nama TEXT;
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS username TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS pengguna_username_unique ON pengguna(username) WHERE username IS NOT NULL;
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS role TEXT;
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS cabang_id INTEGER REFERENCES cabang(id);
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS aktif BOOLEAN;
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS dibuat_pada TIMESTAMPTZ;

UPDATE pengguna
SET nama = COALESCE(nama, 'Pemilik'),
    role = COALESCE(role, 'pemilik'),
    aktif = COALESCE(aktif, TRUE),
    dibuat_pada = COALESCE(dibuat_pada, NOW())
WHERE nama IS NULL OR role IS NULL OR aktif IS NULL OR dibuat_pada IS NULL;

ALTER TABLE pengguna ALTER COLUMN nama SET DEFAULT 'Pengguna';
ALTER TABLE pengguna ALTER COLUMN nama SET NOT NULL;
ALTER TABLE pengguna ALTER COLUMN role SET DEFAULT 'kepala_cabang';
ALTER TABLE pengguna ALTER COLUMN role SET NOT NULL;
ALTER TABLE pengguna ALTER COLUMN aktif SET DEFAULT TRUE;
ALTER TABLE pengguna ALTER COLUMN aktif SET NOT NULL;
ALTER TABLE pengguna ALTER COLUMN dibuat_pada SET DEFAULT NOW();
ALTER TABLE pengguna ALTER COLUMN dibuat_pada SET NOT NULL;

DO $$ BEGIN
  ALTER TABLE pengguna ADD CONSTRAINT pengguna_role_check CHECK (role IN ('pemilik', 'kepala_cabang'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

UPDATE pengguna
SET nama = 'Pemilik Usaha', role = 'pemilik', aktif = TRUE,
    password_hash = '$2b$10$HxXALhsQ4m5RVs1uRauaT.Nq0eXLyCkKMgOSkQBGc/f5pQV3c0CQ2'
WHERE email = 'pemilik@siapmasak.id';

ALTER TABLE cabang ADD COLUMN IF NOT EXISTS aktif BOOLEAN;
UPDATE cabang SET aktif = COALESCE(aktif, TRUE);
ALTER TABLE cabang ALTER COLUMN aktif SET DEFAULT TRUE;
ALTER TABLE cabang ALTER COLUMN aktif SET NOT NULL;

ALTER TABLE laporan ADD COLUMN IF NOT EXISTS pengguna_id INTEGER REFERENCES pengguna(id);

CREATE TABLE IF NOT EXISTS riwayat_notifikasi (
  id SERIAL PRIMARY KEY,
  jenis TEXT NOT NULL,
  kunci_dedupe TEXT NOT NULL,
  cabang_id INTEGER REFERENCES cabang(id),
  laporan_id INTEGER REFERENCES laporan(id),
  tujuan TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('menunggu', 'berhasil', 'gagal')),
  pesan TEXT,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dikirim_pada TIMESTAMPTZ,
  UNIQUE (jenis, kunci_dedupe)
);
