export const rupiah = (n) => n == null ? '-' :
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
export const tanggal = (s) => new Date(s).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
export const hariIni = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }); // YYYY-MM-DD