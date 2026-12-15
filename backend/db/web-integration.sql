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
