ALTER TABLE cabang ADD COLUMN IF NOT EXISTS api_id INTEGER;
CREATE SEQUENCE IF NOT EXISTS cabang_api_id_seq;
ALTER TABLE cabang ALTER COLUMN api_id SET DEFAULT nextval('cabang_api_id_seq');

UPDATE cabang
SET api_id = SUBSTRING(id FROM 2)::INTEGER
WHERE api_id IS NULL AND id ~ '^c[1-4]$';

UPDATE cabang
SET api_id = nextval('cabang_api_id_seq')
WHERE api_id IS NULL;

SELECT setval('cabang_api_id_seq', COALESCE((SELECT MAX(api_id) FROM cabang), 0) + 1, FALSE);
CREATE UNIQUE INDEX IF NOT EXISTS cabang_api_id_unique ON cabang(api_id);

ALTER TABLE cabang
  ADD COLUMN IF NOT EXISTS nama TEXT,
  ADD COLUMN IF NOT EXISTS jenis TEXT,
  ADD COLUMN IF NOT EXISTS no_wa_pelapor TEXT;

UPDATE cabang SET nama = COALESCE(nama, name), aktif = COALESCE(aktif, active);

ALTER TABLE menu
  ADD COLUMN IF NOT EXISTS nama TEXT,
  ADD COLUMN IF NOT EXISTS harga_jual INTEGER,
  ADD COLUMN IF NOT EXISTS modal_per_porsi INTEGER,
  ADD COLUMN IF NOT EXISTS aktif BOOLEAN;

UPDATE menu
SET nama = COALESCE(nama, name),
    harga_jual = COALESCE(harga_jual, price),
    modal_per_porsi = COALESCE(modal_per_porsi, cost),
    aktif = COALESCE(aktif, active);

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
    'ALTER TABLE laporan ADD COLUMN IF NOT EXISTS cabang_id %s REFERENCES cabang(id)',
    branch_id_type
  );
END $$;

ALTER TABLE laporan
  ADD COLUMN IF NOT EXISTS tanggal DATE,
  ADD COLUMN IF NOT EXISTS omzet INTEGER,
  ADD COLUMN IF NOT EXISTS belanja INTEGER,
  ADD COLUMN IF NOT EXISTS sumber TEXT,
  ADD COLUMN IF NOT EXISTS teks_asli TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'final';

UPDATE laporan
SET cabang_id = COALESCE(cabang_id, branch_id),
    tanggal = COALESCE(tanggal, NULLIF(date, '')::DATE),
    omzet = COALESCE(omzet, revenue),
    status = COALESCE(status, 'final');

ALTER TABLE laporan ALTER COLUMN status SET DEFAULT 'final';
ALTER TABLE laporan ALTER COLUMN is_sintetis SET DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS laporan_contract_branch_date_unique
  ON laporan(cabang_id, tanggal);

ALTER TABLE laporan_item
  ADD COLUMN IF NOT EXISTS dimasak INTEGER,
  ADD COLUMN IF NOT EXISTS sisa INTEGER,
  ADD COLUMN IF NOT EXISTS jam_habis TIME;

UPDATE laporan_item
SET dimasak = COALESCE(dimasak, cooked),
    sisa = COALESCE(sisa, leftover);

CREATE TABLE IF NOT EXISTS kiriman_induk (
  id SERIAL PRIMARY KEY,
  laporan_id INTEGER NOT NULL REFERENCES laporan(id) ON DELETE CASCADE,
  bahan TEXT NOT NULL,
  jumlah NUMERIC NOT NULL,
  satuan TEXT NOT NULL
);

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
    'CREATE TABLE IF NOT EXISTS rencana_masak (
      id SERIAL PRIMARY KEY,
      cabang_id %s NOT NULL REFERENCES cabang(id),
      tanggal DATE NOT NULL,
      menu_id TEXT NOT NULL REFERENCES menu(id),
      saran_masak INTEGER NOT NULL,
      batas_bawah INTEGER NOT NULL,
      batas_atas INTEGER NOT NULL,
      model TEXT NOT NULL,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )',
    branch_id_type
  );
END $$;

CREATE OR REPLACE FUNCTION sync_cabang_contract_columns()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.name := COALESCE(NEW.name, NEW.nama);
    NEW.nama := COALESCE(NEW.nama, NEW.name);
    IF NEW.aktif IS NULL THEN NEW.aktif := NEW.active;
    ELSE NEW.active := NEW.aktif;
    END IF;
  ELSE
    IF NEW.nama IS DISTINCT FROM OLD.nama THEN
      NEW.name := NEW.nama;
    ELSIF NEW.name IS DISTINCT FROM OLD.name THEN
      NEW.nama := NEW.name;
    END IF;
    IF NEW.aktif IS DISTINCT FROM OLD.aktif THEN
      NEW.active := NEW.aktif;
    ELSIF NEW.active IS DISTINCT FROM OLD.active THEN
      NEW.aktif := NEW.active;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_cabang_contract_columns_trigger ON cabang;
CREATE TRIGGER sync_cabang_contract_columns_trigger
BEFORE INSERT OR UPDATE ON cabang
FOR EACH ROW EXECUTE FUNCTION sync_cabang_contract_columns();

CREATE OR REPLACE FUNCTION sync_menu_contract_columns()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.name := COALESCE(NEW.name, NEW.nama);
    NEW.nama := COALESCE(NEW.nama, NEW.name);
    NEW.price := COALESCE(NEW.price, NEW.harga_jual);
    NEW.harga_jual := COALESCE(NEW.harga_jual, NEW.price);
    NEW.cost := COALESCE(NEW.cost, NEW.modal_per_porsi);
    NEW.modal_per_porsi := COALESCE(NEW.modal_per_porsi, NEW.cost);
    IF NEW.aktif IS NULL THEN NEW.aktif := NEW.active;
    ELSE NEW.active := NEW.aktif;
    END IF;
  ELSE
    IF NEW.nama IS DISTINCT FROM OLD.nama THEN
      NEW.name := NEW.nama;
    ELSIF NEW.name IS DISTINCT FROM OLD.name THEN
      NEW.nama := NEW.name;
    END IF;
    IF NEW.harga_jual IS DISTINCT FROM OLD.harga_jual THEN
      NEW.price := NEW.harga_jual;
    ELSIF NEW.price IS DISTINCT FROM OLD.price THEN
      NEW.harga_jual := NEW.price;
    END IF;
    IF NEW.modal_per_porsi IS DISTINCT FROM OLD.modal_per_porsi THEN
      NEW.cost := NEW.modal_per_porsi;
    ELSIF NEW.cost IS DISTINCT FROM OLD.cost THEN
      NEW.modal_per_porsi := NEW.cost;
    END IF;
    IF NEW.aktif IS DISTINCT FROM OLD.aktif THEN
      NEW.active := NEW.aktif;
    ELSIF NEW.active IS DISTINCT FROM OLD.active THEN
      NEW.aktif := NEW.active;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_menu_contract_columns_trigger ON menu;
CREATE TRIGGER sync_menu_contract_columns_trigger
BEFORE INSERT OR UPDATE ON menu
FOR EACH ROW EXECUTE FUNCTION sync_menu_contract_columns();

CREATE OR REPLACE FUNCTION sync_laporan_contract_columns()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.branch_id := COALESCE(NEW.branch_id, NEW.cabang_id);
    NEW.cabang_id := COALESCE(NEW.cabang_id, NEW.branch_id);
    NEW.date := COALESCE(NEW.date, NEW.tanggal::TEXT);
    NEW.tanggal := COALESCE(NEW.tanggal, NULLIF(NEW.date, '')::DATE);
    IF NEW.omzet IS NOT NULL THEN
      NEW.revenue := NEW.omzet;
    ELSE
      NEW.omzet := NEW.revenue;
    END IF;
    NEW.status := COALESCE(NEW.status, 'final');
  ELSE
    IF NEW.cabang_id IS DISTINCT FROM OLD.cabang_id THEN
      NEW.branch_id := NEW.cabang_id;
    ELSIF NEW.branch_id IS DISTINCT FROM OLD.branch_id THEN
      NEW.cabang_id := NEW.branch_id;
    END IF;
    IF NEW.tanggal IS DISTINCT FROM OLD.tanggal THEN
      NEW.date := NEW.tanggal::TEXT;
    ELSIF NEW.date IS DISTINCT FROM OLD.date THEN
      NEW.tanggal := NULLIF(NEW.date, '')::DATE;
    END IF;
    IF NEW.omzet IS DISTINCT FROM OLD.omzet THEN
      NEW.revenue := NEW.omzet;
    ELSIF NEW.revenue IS DISTINCT FROM OLD.revenue THEN
      NEW.omzet := NEW.revenue;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_laporan_contract_columns_trigger ON laporan;
CREATE TRIGGER sync_laporan_contract_columns_trigger
BEFORE INSERT OR UPDATE ON laporan
FOR EACH ROW EXECUTE FUNCTION sync_laporan_contract_columns();

CREATE OR REPLACE FUNCTION sync_laporan_item_contract_columns()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  menu_price INTEGER;
  menu_cost INTEGER;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.cooked := COALESCE(NEW.cooked, NEW.dimasak);
    NEW.dimasak := COALESCE(NEW.dimasak, NEW.cooked);
    NEW.leftover := COALESCE(NEW.leftover, NEW.sisa);
    NEW.sisa := COALESCE(NEW.sisa, NEW.leftover);
    NEW.sold := COALESCE(NEW.sold, GREATEST(NEW.cooked - NEW.leftover, 0));
    SELECT price, cost INTO menu_price, menu_cost FROM menu WHERE id = NEW.menu_id;
    NEW.price := COALESCE(NULLIF(NEW.price, 0), menu_price, 0);
    NEW.cost := COALESCE(NULLIF(NEW.cost, 0), menu_cost, 0);
  ELSE
    IF NEW.dimasak IS DISTINCT FROM OLD.dimasak THEN
      NEW.cooked := NEW.dimasak;
    ELSIF NEW.cooked IS DISTINCT FROM OLD.cooked THEN
      NEW.dimasak := NEW.cooked;
    END IF;
    IF NEW.sisa IS DISTINCT FROM OLD.sisa THEN
      NEW.leftover := NEW.sisa;
    ELSIF NEW.leftover IS DISTINCT FROM OLD.leftover THEN
      NEW.sisa := NEW.leftover;
    END IF;
    IF NEW.sold IS NOT DISTINCT FROM OLD.sold
      AND (NEW.cooked IS DISTINCT FROM OLD.cooked OR NEW.leftover IS DISTINCT FROM OLD.leftover) THEN
      NEW.sold := GREATEST(NEW.cooked - NEW.leftover, 0);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_laporan_item_contract_columns_trigger ON laporan_item;
CREATE TRIGGER sync_laporan_item_contract_columns_trigger
BEFORE INSERT OR UPDATE ON laporan_item
FOR EACH ROW EXECUTE FUNCTION sync_laporan_item_contract_columns();
