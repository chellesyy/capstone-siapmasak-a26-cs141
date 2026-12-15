-- Metadata dashboard. NULL pada laporan lama berarti asalnya belum diverifikasi.
ALTER TABLE cabang
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS manager text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS closing text NOT NULL DEFAULT '21:00',
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS image_url text;

CREATE UNIQUE INDEX IF NOT EXISTS cabang_web_code_unique ON cabang (upper(code))
  WHERE code IS NOT NULL AND code <> '';

ALTER TABLE menu
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'lainnya',
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS boleh_dijual_besok boolean NOT NULL DEFAULT false;

ALTER TABLE laporan ADD COLUMN IF NOT EXISTS is_sintetis boolean;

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
    'CREATE TABLE IF NOT EXISTS menu_cabang (
      menu_id text NOT NULL REFERENCES menu(id) ON DELETE CASCADE,
      cabang_id %s NOT NULL REFERENCES cabang(id) ON DELETE CASCADE,
      PRIMARY KEY (menu_id, cabang_id)
    )',
    branch_id_type
  );
END $$;
CREATE INDEX IF NOT EXISTS menu_cabang_by_branch_idx ON menu_cabang(cabang_id, menu_id);
