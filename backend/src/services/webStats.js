function today() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function addDays(date, amount) {
  const result = new Date(date + 'T12:00:00Z');
  result.setUTCDate(result.getUTCDate() + amount);
  return result.toISOString().slice(0, 10);
}

function datesBetween(from, to) {
  const length = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  return Array.from({ length }, (_, index) => addDays(from, index));
}

function summarize(items) {
  return items.reduce((total, item) => ({
    revenue: total.revenue + item.sold * item.price,
    waste: total.waste + item.leftover * item.cost,
    cooked: total.cooked + item.cooked,
    sold: total.sold + item.sold,
    leftover: total.leftover + item.leftover,
  }), { revenue: 0, waste: 0, cooked: 0, sold: 0, leftover: 0 });
}

function totals(reports) {
  return { ...summarize(reports.flatMap((report) => report.items)), revenue: reports.reduce((sum, report) => sum + report.revenue, 0) };
}

function forMenus(items) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.menuId)) groups.set(item.menuId, []);
    groups.get(item.menuId).push(item);
  }
  return Array.from(groups, ([id, list]) => {
    const [{ name, category }] = list;
    const total = summarize(list);
    return {
      id, menuId: id, name, category, ...total, days: new Set(list.map((item) => item.date)).size,
      unitCost: total.leftover ? Math.round(total.waste / total.leftover) : null,
      avgPrice: total.sold ? Math.round(total.revenue / total.sold) : null,
    };
  }).sort((a, b) => b.waste - a.waste || b.cooked - a.cooked || a.name.localeCompare(b.name));
}

function dashboard(branches, reports, date) {
  const dates = datesBetween(addDays(date, -6), date);
  const cards = branches.filter((branch) => branch.active).map((branch) => {
    const forBranch = reports.filter((r) => r.branchId === branch.id);
    const current = forBranch.filter((r) => r.date === date);
    return { ...branch, reported: Boolean(current.length), trend: dates.map((day) => forBranch.find((r) => r.date === day)?.revenue ?? null), ...totals(current) };
  });
  const activeIds = new Set(cards.map((card) => card.id));
  const current = reports.filter((r) => r.date === date && activeIds.has(r.branchId));
  const usedIds = new Set(current.map((r) => r.branchId));
  const previous = reports.filter((r) => r.date === addDays(date, -1) && usedIds.has(r.branchId));
  const previousWaste = previous.length && previous.length === current.length ? totals(previous).waste : null;
  return { date, ...totals(current), previousWaste, reportedCount: current.length, branchCount: cards.length, branches: cards };
}

function weeklyBuckets(series) {
  const weeks = [];
  for (let index = 0; index < series.length; index += 7) {
    const days = series.slice(index, index + 7);
    const has = days.filter((day) => day.reports);
    const partial = days.length < 7;
    const metrics = Object.fromEntries(Object.keys(summarize([])).map((key) => [
      key, has.length ? has.reduce((sum, day) => sum + day[key], 0) : null,
    ]));
    weeks.push({
      label: partial ? 'Sisa ' + days.length + ' hari' : 'Minggu ' + (weeks.length + 1),
      from: days[0].date, to: days.at(-1).date, days: days.length, partial,
      reportedDays: has.length, reports: has.reduce((sum, day) => sum + day.reports, 0), ...metrics,
    });
  }
  return weeks;
}

function analytics(reports, from, to) {
  const dates = datesBetween(from, to);
  const series = dates.map((date) => {
    const found = reports.filter((r) => r.date === date);
    const values = found.length ? totals(found) : { revenue: null, waste: null, leftover: null, cooked: null, sold: null };
    return { date, reports: found.length, ...values };
  });
  return { range: { from, to, days: dates.length }, series, weeks: weeklyBuckets(series), byMenu: forMenus(reports.flatMap((r) => r.items)), total: totals(reports) };
}

function monitoring(branch, reports, from, to) {
  const dates = datesBetween(from, to);
  const reported = new Set(reports.map((r) => r.date));
  const items = reports.flatMap((r) => r.items);
  const stats = totals(reports);
  return {
    branch, range: { from, to, days: dates.length },
    status: { hasReports: reported.size > 0, reportedDays: reported.size, totalDays: dates.length, missingDates: dates.filter((date) => !reported.has(date)) },
    summary: reported.size ? {
      ...stats, sellThrough: stats.cooked ? stats.sold / stats.cooked : null,
      wasteShare: stats.revenue ? stats.waste / stats.revenue : null,
    } : null,
    menus: forMenus(items),
    waste: items.filter((item) => item.leftover > 0 && item.cost > 0)
      .map((item) => ({ ...item, unitCost: item.cost, waste: item.leftover * item.cost })),
  };
}

function recommendations(menus, reports) {
  const recent = reports.slice(-7).flatMap((report) => report.items);
  return menus.filter((menu) => menu.active).map((menu) => {
    const sales = recent.filter((item) => item.menuId === menu.id).map((item) => item.sold);
    return { menuId: menu.id, name: menu.name, category: menu.category, result: sales.length ? {
      portions: Math.round(sales.reduce((sum, sold) => sum + sold, 0) / sales.length),
      min: Math.min(...sales), max: Math.max(...sales), samples: sales.length,
    } : null };
  });
}

module.exports = { today, addDays, summarize, dashboard, analytics, monitoring, recommendations };
