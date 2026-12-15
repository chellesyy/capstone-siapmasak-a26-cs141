CREATE TABLE IF NOT EXISTS cabang (
  id SERIAL PRIMARY KEY,
  nama TEXT NOT NULL,
  jenis TEXT NOT NULL CHECK (jenis IN ('kota', 'kampung')),
  no_wa_pelapor TEXT,
  aktif BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS menu (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  harga_jual INTEGER NOT NULL,
  modal_per_porsi INTEGER NOT NULL,
  boleh_dijual_besok BOOLEAN NOT NULL DEFAULT FALSE,
  aktif BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS menu_cabang (
  menu_id TEXT NOT NULL REFERENCES menu(id) ON DELETE CASCADE,
  cabang_id INTEGER NOT NULL REFERENCES cabang(id) ON DELETE CASCADE,
  PRIMARY KEY (menu_id, cabang_id)
);
CREATE INDEX IF NOT EXISTS menu_cabang_by_branch_idx ON menu_cabang(cabang_id, menu_id);

CREATE TABLE IF NOT EXISTS pengguna (
  id SERIAL PRIMARY KEY,
  nama TEXT NOT NULL DEFAULT 'Pengguna',
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'kepala_cabang' CHECK (role IN ('pemilik', 'kepala_cabang')),
  cabang_id INTEGER REFERENCES cabang(id),
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS laporan (
  id SERIAL PRIMARY KEY,
  cabang_id INTEGER REFERENCES cabang(id),
  pengguna_id INTEGER REFERENCES pengguna(id),
  tanggal DATE NOT NULL,
  omzet INTEGER NOT NULL,
  belanja INTEGER NOT NULL,
  sumber TEXT NOT NULL CHECK (sumber IN ('wa', 'web')),
  teks_asli TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'final')),
  is_sintetis BOOLEAN NOT NULL DEFAULT FALSE,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cabang_id, tanggal)
);

CREATE TABLE IF NOT EXISTS laporan_item (
  id SERIAL PRIMARY KEY,
  laporan_id INTEGER REFERENCES laporan(id) ON DELETE CASCADE,
  menu_id TEXT REFERENCES menu(id),
  dimasak INTEGER NOT NULL CHECK (dimasak >= 0),
  sisa INTEGER NOT NULL CHECK (sisa >= 0),
  jam_habis TIME
);

CREATE TABLE IF NOT EXISTS kiriman_induk (
  id SERIAL PRIMARY KEY,
  laporan_id INTEGER REFERENCES laporan(id) ON DELETE CASCADE,
  bahan TEXT NOT NULL,
  jumlah NUMERIC NOT NULL,
  satuan TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rencana_masak (
  id SERIAL PRIMARY KEY,
  cabang_id INTEGER REFERENCES cabang(id),
  tanggal DATE NOT NULL,
  menu_id TEXT REFERENCES menu(id),
  saran_masak INTEGER NOT NULL,
  batas_bawah INTEGER NOT NULL,
  batas_atas INTEGER NOT NULL,
  model TEXT NOT NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
