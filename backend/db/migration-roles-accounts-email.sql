ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS nama TEXT;
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS username TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS pengguna_username_unique ON pengguna(username) WHERE username IS NOT NULL;
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS role TEXT;
DO $$
DECLARE
  branch_id_type TEXT;
BEGIN
  SELECT format_type(att.atttypid, att.atttypmod)
  INTO branch_id_type
  FROM pg_attribute att
  WHERE att.attrelid = 'cabang'::regclass
    AND att.attname = 'id'
    AND NOT att.attisdropped;

  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'pengguna'::regclass
      AND attname = 'cabang_id'
      AND NOT attisdropped
  ) THEN
    EXECUTE format(
      'ALTER TABLE pengguna ADD COLUMN cabang_id %s REFERENCES cabang(id)',
      branch_id_type
    );
  END IF;
END $$;
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS aktif BOOLEAN;
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS dibuat_pada TIMESTAMPTZ;

UPDATE pengguna
SET nama = COALESCE(nama, NULLIF(to_jsonb(pengguna)->>'name', ''), 'Pemilik'),
    role = CASE
      WHEN role IS NULL OR BTRIM(role) = '' THEN 'pemilik'
      WHEN LOWER(REPLACE(BTRIM(role), ' ', '_')) IN ('pemilik', 'pemilik_usaha', 'owner') THEN 'pemilik'
      WHEN LOWER(REPLACE(BTRIM(role), ' ', '_')) IN ('kepala_cabang', 'branch_manager') THEN 'kepala_cabang'
      ELSE role
    END,
    aktif = COALESCE(aktif, TRUE),
    dibuat_pada = COALESCE(dibuat_pada, NOW())
WHERE nama IS NULL OR role IS NULL OR aktif IS NULL OR dibuat_pada IS NULL;

UPDATE pengguna
SET role = CASE
  WHEN LOWER(REPLACE(BTRIM(role), ' ', '_')) IN ('pemilik', 'pemilik_usaha', 'owner') THEN 'pemilik'
  WHEN LOWER(REPLACE(BTRIM(role), ' ', '_')) IN ('kepala_cabang', 'branch_manager') THEN 'kepala_cabang'
  ELSE role
END
WHERE role IS NOT NULL;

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

ALTER TABLE cabang ADD COLUMN IF NOT EXISTS aktif BOOLEAN;
UPDATE cabang SET aktif = COALESCE(aktif, TRUE);
ALTER TABLE cabang ALTER COLUMN aktif SET DEFAULT TRUE;
ALTER TABLE cabang ALTER COLUMN aktif SET NOT NULL;

ALTER TABLE laporan ADD COLUMN IF NOT EXISTS pengguna_id INTEGER REFERENCES pengguna(id);

DO $$
DECLARE
  branch_id_type TEXT;
BEGIN
  SELECT format_type(att.atttypid, att.atttypmod)
  INTO branch_id_type
  FROM pg_attribute att
  WHERE att.attrelid = 'cabang'::regclass
    AND att.attname = 'id'
    AND NOT att.attisdropped;

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS riwayat_notifikasi (
      id SERIAL PRIMARY KEY,
      jenis TEXT NOT NULL,
      kunci_dedupe TEXT NOT NULL,
      cabang_id %s REFERENCES cabang(id),
      laporan_id INTEGER REFERENCES laporan(id),
      tujuan TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN (''menunggu'', ''berhasil'', ''gagal'')),
      pesan TEXT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      dikirim_pada TIMESTAMPTZ,
      UNIQUE (jenis, kunci_dedupe)
    )',
    branch_id_type
  );
END $$;
