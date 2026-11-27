function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function isoDate(d = new Date()) {
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function summarize(items) {
  return items.reduce(
    (a, i) => ({
      revenue: a.revenue + Number(i.sold || 0) * Number(i.price || 0),
      waste: a.waste + Number(i.leftover || 0) * Number(i.cost || 0),
      leftover: a.leftover + Number(i.leftover || 0),
      cooked: a.cooked + Number(i.cooked || 0),
      sold: a.sold + Number(i.sold || 0),
    }),
    { revenue: 0, waste: 0, leftover: 0, cooked: 0, sold: 0 }
  );
}

function recommend(history) {
  if (!history || history.length === 0) return null;
  const sold = history.map((h) => Number(h.sold || 0));
  return {
    portions: Math.round(sold.reduce((a, b) => a + b, 0) / sold.length),
    min: Math.min(...sold),
    max: Math.max(...sold),
    samples: sold.length,
  };
}

module.exports = {
  addDays,
  isoDate,
  summarize,
  recommend,
};
