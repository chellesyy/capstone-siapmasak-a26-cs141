const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('../src/db');
const { addDays, isoDate, summarize } = require('../src/services/logic');

async function seed() {
  const client = await db.connect();
  try {
    const schemaPath = path.resolve(__dirname, '../db/schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    await client.query(schemaSql);

    await client.query('BEGIN');

    const hash = await bcrypt.hash('demo1234', 10);
    await client.query(
      `INSERT INTO pengguna (email, password_hash, name, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         name = EXCLUDED.name,
         role = EXCLUDED.role`,
      ['zakrimal@siapmasak.id', hash, 'Pak Zakrimal', 'Pemilik usaha']
    );

    const menus = [
      { id: 'm1', name: 'Rendang Daging', price: 18000, cost: 11000, base: 34, category: 'daging', active: true },
      { id: 'm2', name: 'Ayam Pop', price: 16000, cost: 9000, base: 30, category: 'ayam', active: true },
      { id: 'm3', name: 'Gulai Ikan Kakap', price: 20000, cost: 13000, base: 18, category: 'ikan', active: true },
      { id: 'm4', name: 'Dendeng Balado', price: 19000, cost: 12000, base: 20, category: 'daging', active: true },
      { id: 'm5', name: 'Ayam Bakar', price: 16000, cost: 9000, base: 26, category: 'ayam', active: true },
      { id: 'm6', name: 'Telur Balado', price: 8000, cost: 4000, base: 24, category: 'telur', active: true },
      { id: 'm7', name: 'Gulai Tunjang', price: 22000, cost: 15000, base: 12, category: 'daging', active: false },
    ];

    for (const m of menus) {
      await client.query(
        `INSERT INTO menu (id, name, price, cost, category, active)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           price = EXCLUDED.price,
           cost = EXCLUDED.cost,
           category = EXCLUDED.category,
           active = EXCLUDED.active`,
        [m.id, m.name, m.price, m.cost, m.category, m.active]
      );
    }

    const branches = [
      { id: 'c1', name: 'Cabang Pusat', code: 'PST', address: 'Jl. Merdeka No. 12', manager: 'Bu Rina', closing: '21:00', scale: 1.2, active: true },
      { id: 'c2', name: 'Cabang Pasar Raya', code: 'PSR', address: 'Jl. Pasar Raya No. 8', manager: 'Pak Dedi', closing: '20:00', scale: 1.0, active: true },
      { id: 'c3', name: 'Cabang Kampus', code: 'KMP', address: 'Jl. Kampus Barat No. 3', manager: 'Bu Sari', closing: '21:00', scale: 0.9, active: true },
      { id: 'c4', name: 'Cabang Stasiun', code: 'STS', address: 'Jl. Stasiun No. 21', manager: 'Pak Andi', closing: '22:00', scale: 0.75, active: true },
    ];

    for (const b of branches) {
      await client.query(
        `INSERT INTO cabang (id, name, code, address, manager, closing, active)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           code = EXCLUDED.code,
           address = EXCLUDED.address,
           manager = EXCLUDED.manager,
           closing = EXCLUDED.closing,
           active = EXCLUDED.active`,
        [b.id, b.name, b.code, b.address, b.manager, b.closing, b.active]
      );
    }

    let s = 7;
    const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
    const today = isoDate();
    const activeMenus = menus.filter((m) => m.active);

    for (let ago = 34; ago >= 0; ago--) {
      const dateStr = addDays(today, -ago);
      for (const b of branches) {
        if (ago === 0 && b.id === 'c4') continue;
        const items = activeMenus.map((m) => {
          const cooked = Math.round(m.base * b.scale * (0.9 + rnd() * 0.25));
          const leftover = Math.round(cooked * rnd() * 0.16);
          return {
            menuId: m.id,
            cooked,
            sold: cooked - leftover,
            leftover,
            price: m.price,
            cost: m.cost,
          };
        });
        const totals = summarize(items);

        const { rows: lapRows } = await client.query(
          `INSERT INTO laporan (branch_id, date, revenue, waste, cooked, sold, leftover)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (branch_id, date) DO UPDATE SET
             revenue = EXCLUDED.revenue,
             waste = EXCLUDED.waste,
             cooked = EXCLUDED.cooked,
             sold = EXCLUDED.sold,
             leftover = EXCLUDED.leftover
           RETURNING id`,
          [b.id, dateStr, totals.revenue, totals.waste, totals.cooked, totals.sold, totals.leftover]
        );
        const laporanId = lapRows[0].id;
        await client.query('DELETE FROM laporan_item WHERE laporan_id = $1', [laporanId]);
        for (const it of items) {
          await client.query(
            `INSERT INTO laporan_item (laporan_id, menu_id, cooked, sold, leftover, price, cost)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [laporanId, it.menuId, it.cooked, it.sold, it.leftover, it.price, it.cost]
          );
        }
      }
    }

    await client.query('COMMIT');
    console.log('Database schema & seed SiapMasak berhasil dijalankan.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Gagal menjalankan seed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await db.end();
  }
}

seed();
