const app = require('./app');
const { prepare } = require('./services/weeklySummary');
const { today } = require('./services/webStats');

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`Server SiapMasak berjalan di http://localhost:${PORT}`);
});

const prepareWeeklySummary = () => prepare(today()).catch((error) => {
  console.warn('Ringkasan mingguan belum tersedia:', error.code || error.name);
});
setTimeout(prepareWeeklySummary, 15000).unref();
setInterval(prepareWeeklySummary, 60 * 60 * 1000).unref();
