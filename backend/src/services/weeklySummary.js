const db = require('../db');
const store = require('./webStore');
const stats = require('./webStats');
const ml = require('./mlClient');

const runs = new Map();

async function prepare(today) {
  const weekday = new Date(today + 'T12:00:00Z').getUTCDay();
  const until = stats.addDays(today, -((weekday + 6) % 7) - 1);
  const from = stats.addDays(until, -6);
  if (runs.has(from)) return runs.get(from);

  const run = (async () => {
    const { rows: [saved] } = await db.query('SELECT hasil FROM ringkasan_mingguan_web WHERE minggu_mulai=$1', [from]);
    if (saved) return saved.hasil;
    const reports = await store.reports(from, until);
    const { total, byMenu } = stats.analytics(reports, from, until);
    const facts = { from, until, reports: reports.length, revenue: total.revenue, waste: total.waste, leftover: total.leftover };
    if (!reports.length) return { ...facts, text: '', source: 'angka' };
    const reply = await ml.weeklySummary({ ...facts, topWaste: byMenu[0]?.waste > 0 ? byMenu[0].name : null }).catch(() => null);
    const result = { ...facts, text: typeof reply?.text === 'string' ? reply.text : '', source: reply?.text ? 'gemini' : 'angka' };
    const { rows: [row] } = await db.query(
      'INSERT INTO ringkasan_mingguan_web (minggu_mulai, hasil) VALUES ($1,$2) ON CONFLICT (minggu_mulai) DO UPDATE SET hasil=ringkasan_mingguan_web.hasil RETURNING hasil',
      [from, result]
    );
    return row.hasil;
  })();
  runs.set(from, run);
  try {
    return await run;
  } finally {
    runs.delete(from);
  }
}

module.exports = { prepare };
