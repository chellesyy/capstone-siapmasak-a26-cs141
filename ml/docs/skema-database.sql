-- Skema database SiapMasak (PostgreSQL). Sumber: kontrak bersama tim.
-- Jalankan sekali: psql "$DATABASE_URL" -f docs/skema-database.sql

CREATE TABLE cabang (
  id SERIAL PRIMARY KEY,
  nama TEXT NOT NULL,
  jenis TEXT CHECK (jenis IN ('kota', 'kampung')),
  no_wa_pelapor TEXT UNIQUE
);

CREATE TABLE menu (
  id TEXT PRIMARY KEY,                 -- contoh 'rendang', sama dengan ml-api/parse/menu.py
  nama TEXT NOT NULL,
  harga_jual INTEGER NOT NULL CHECK (harga_jual > 0),
  modal_per_porsi INTEGER NOT NULL CHECK (modal_per_porsi > 0),
  boleh_dijual_besok BOOLEAN NOT NULL DEFAULT false,
  aktif BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE pengguna (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL
);

CREATE TABLE laporan (
  id SERIAL PRIMARY KEY,
  cabang_id INTEGER NOT NULL REFERENCES cabang(id),
  tanggal DATE NOT NULL,
  omzet INTEGER,
  belanja INTEGER,
  sumber TEXT CHECK (sumber IN ('wa', 'web')),
  teks_asli TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'final')),
  is_sintetis BOOLEAN NOT NULL DEFAULT false,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cabang_id, tanggal)
);

CREATE TABLE laporan_item (
  id SERIAL PRIMARY KEY,
  laporan_id INTEGER NOT NULL REFERENCES laporan(id) ON DELETE CASCADE,
  menu_id TEXT NOT NULL REFERENCES menu(id),
  dimasak INTEGER CHECK (dimasak >= 0),
  sisa INTEGER CHECK (sisa >= 0),
  jam_habis TIME
);

CREATE TABLE kiriman_induk (
  id SERIAL PRIMARY KEY,
  laporan_id INTEGER NOT NULL REFERENCES laporan(id) ON DELETE CASCADE,
  bahan TEXT,
  jumlah NUMERIC,
  satuan TEXT
);

CREATE TABLE rencana_masak (
  id SERIAL PRIMARY KEY,
  cabang_id INTEGER NOT NULL REFERENCES cabang(id),
  tanggal DATE NOT NULL,
  menu_id TEXT NOT NULL REFERENCES menu(id),
  saran_masak INTEGER,
  batas_bawah INTEGER,
  batas_atas INTEGER,
  model TEXT
);

CREATE INDEX idx_laporan_tanggal ON laporan (tanggal);
CREATE INDEX idx_item_laporan ON laporan_item (laporan_id);
