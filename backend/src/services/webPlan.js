const ml = require('./mlClient');
const store = require('./webStore');
const stats = require('./webStats');
const db = require('../db');

async function cookingPlan(branchId, date) {
  const [branches, menus, reports, orders] = await Promise.all([
    store.branches(branchId), store.menus(undefined, branchId), store.reports(stats.addDays(date, -365), stats.addDays(date, -1), branchId),
    db.query('SELECT menu_id, porsi FROM pesanan_rombongan WHERE cabang_id=$1 AND tanggal=$2', [branchId, date])
      .catch((error) => { if (error.code === '42P01') return { rows: [] }; throw error; }),
  ]);
  if (!branches.length) throw Object.assign(new Error('Cabang tidak ditemukan.'), { status: 404 });

  const recommendations = stats.recommendations(menus, reports);
  const knownBranch = /^c?[1-9]\d*$/.test(branchId) ? Number(branchId.replace(/^c/, '')) : null;
  const history = reports.flatMap((report) => report.items.map((item) => ({
    tanggal: report.date, menu_id: item.menuId, terjual: item.sold, jam_habis: item.jamHabis,
  })));

  let forecast;
  if (Number.isSafeInteger(knownBranch) && reports.length >= 28) {
    // The forecast response must confirm that it used the supplied database history.
    const response = await ml.forecast({ cabang_id: knownBranch, tanggal: date, riwayat: history }).catch(() => null);
    if (response?.sumber_riwayat === 'permintaan') forecast = response;
  }

  const predictions = new Map((forecast?.rencana || []).map((item) => [item.menu_id, item]));
  const groupOrders = new Map(orders.rows.map((order) => [order.menu_id, order.porsi]));
  const items = recommendations.map((entry) => {
    const prediction = predictions.get(entry.menuId);
    const reserved = groupOrders.get(entry.menuId) || 0;
    const base = prediction
      ? { portions: prediction.saran_masak, min: prediction.batas_bawah, max: prediction.batas_atas, source: 'lightgbm' }
      : entry.result && { ...entry.result, source: 'historical' };
    if (!reserved) return base ? { ...entry, result: base } : entry;
    const estimate = base || { portions: 0, min: 0, max: 0, source: 'order' };
    return { ...entry, reserved, result: {
      ...estimate, portions: estimate.portions + reserved, min: estimate.min + reserved, max: estimate.max + reserved,
    } };
  });
  return {
    cabang_id: knownBranch ?? branchId, tanggal: date,
    model: items.some((item) => item.result?.source === 'lightgbm') ? forecast.model : 'historical',
    rencana: items.filter((item) => item.result).map(({ menuId, result }) => ({
      menu_id: menuId, saran_masak: result.portions, batas_bawah: result.min, batas_atas: result.max, sumber: result.source,
    })),
    items,
  };
}

module.exports = cookingPlan;
