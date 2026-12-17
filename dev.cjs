const { spawn } = require('node:child_process');
const { existsSync, readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const root = __dirname;
const mlDirectory = join(root, 'ml', 'ml-api');
const pythonPath = process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python'];
const python = ['.venv-api', '.venv']
  .map((folder) => join(mlDirectory, folder, ...pythonPath))
  .find(existsSync);

const dataset = process.env.SIAPMASAK_DATASET || 'synthetic';
const apiPort = process.env.SIAPMASAK_API_PORT || '3000';
const mlPort = process.env.SIAPMASAK_ML_PORT || '8000';
const webPort = '5173';
const apiURL = 'http://127.0.0.1:' + apiPort;
const mlURL = 'http://127.0.0.1:' + mlPort;
const webURL = 'http://localhost:' + webPort;
const sahabatConfigPath = join(root, '.sahabat-ai.local.json');

function localSahabat() {
  if (!existsSync(sahabatConfigPath)) return null;
  try {
    const config = JSON.parse(readFileSync(sahabatConfigPath, 'utf8'));
    const executable = resolve(root, config.executable);
    const model = resolve(root, config.model);
    if (!existsSync(executable) || !existsSync(model)) throw new Error('File runner atau model belum tersedia.');
    const apiKeyFile = config.apiKeyFile ? resolve(root, config.apiKeyFile) : null;
    const apiKey = apiKeyFile ? readFileSync(apiKeyFile, 'utf8').trim() : '';
    if (apiKeyFile && !apiKey) throw new Error('File API key Sahabat-AI kosong atau belum tersedia.');
    const port = config.port || 8091;
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Port lokal tidak valid.');
    const base = `http://127.0.0.1:${port}/v1`;
    const alias = 'sahabat-ai-8b';
    const args = [
      '--model', model, '--host', '127.0.0.1', '--port', String(port), '--alias', alias,
      '--ctx-size', '1024', '--parallel', '1', '--batch-size', '128', '--ubatch-size', '64',
      '--threads', '3', '--sleep-idle-seconds', '90',
    ];
    if (apiKeyFile) args.push('--api-key-file', apiKeyFile);
    if (config.device) args.push('--device', String(config.device));
    if (Number.isInteger(config.gpuLayers)) args.push('--n-gpu-layers', String(config.gpuLayers));
    return {
      name: 'Sahabat-AI', directory: '.', executable, args, optional: true, url: `${base}/models`,
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
      isReady: async (response) => (await response.json()).data?.some((entry) => entry.id === alias),
      mlEnv: {
        SAHABAT_AI_BASE_URL: base,
        SAHABAT_AI_MODEL: alias,
        ...(apiKey ? { SAHABAT_AI_API_KEY: apiKey } : {}),
      },
    };
  } catch (error) {
    console.warn('Sahabat-AI belum siap: ' + error.message);
    return null;
  }
}

const sahabat = localSahabat();

const services = [
  {
    name: 'Backend',
    directory: 'backend',
    executable: process.execPath,
    args: ['src/server.js'],
    env: { PORT: apiPort, ML_API_URL: mlURL, SIAPMASAK_DATASET: dataset },
    url: apiURL,
    isReady: async (response) => {
      const result = await response.json();
      return result.status === 'ok' && result.service === 'SiapMasak API v1' && result.dataset === dataset;
    },
    dependency: 'backend/node_modules/express/package.json',
    setup: 'npm install --prefix backend',
  },
  {
    name: 'ML API',
    directory: 'ml/ml-api',
    executable: python,
    args: ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', mlPort],
    env: { PYTHONDONTWRITEBYTECODE: '1', ...sahabat?.mlEnv },
    url: mlURL,
    isReady: async (response) => (await response.json()).layanan === 'siapmasak-ml-api',
    setup: 'siapkan virtual environment dan requirements.txt di ml/ml-api',
  },
  {
    name: 'Website',
    directory: 'frontend',
    executable: process.execPath,
    args: ['node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', webPort, '--strictPort'],
    env: { VITE_BACKEND_URL: apiURL, VITE_API_URL: '/api/v1', VITE_USE_MOCK: 'false', VITE_SIAPMASAK_DATASET: dataset },
    url: webURL,
    isReady: async (response) => (await response.text()).includes('<title>SiapMasak'),
    dependency: 'frontend/node_modules/vite/bin/vite.js',
    setup: 'npm install --prefix frontend',
  },
  ...(sahabat ? [sahabat] : []),
];

const runningChildren = new Set();
let stopping = false;

function stop(exitCode) {
  stopping = true;
  process.exitCode = exitCode;
  for (const child of runningChildren) child.kill();
}

async function isReady(service) {
  try {
    const response = await fetch(service.url, {
      signal: AbortSignal.timeout(2000),
      ...(service.headers ? { headers: service.headers } : {}),
    });
    return response.ok && await service.isReady(response);
  } catch {
    return false;
  }
}

function start(service) {
  const child = spawn(service.executable, service.args, {
    cwd: join(root, service.directory),
    env: { ...process.env, ...service.env },
    stdio: 'inherit',
  });
  runningChildren.add(child);
  child.once('error', (err) => {
    console.error(service.name + ' gagal dijalankan. ' + err.message);
    if (!stopping && !service.optional) stop(1);
  });
  child.once('exit', (code) => {
    runningChildren.delete(child);
    if (!stopping) {
      console.error(service.name + ' berhenti saat SiapMasak masih berjalan.');
      if (!service.optional) stop(code || 1);
    }
  });
}

async function waitUntilReady(service) {
  const deadline = Date.now() + 90000;
  while (!stopping && Date.now() < deadline) {
    if (await isReady(service)) return;
    await delay(500);
  }
  if (!stopping) throw new Error(service.name + ' belum siap. Periksa pesan di terminal.');
}

async function main() {
  if (!['synthetic', 'operational'].includes(dataset)) {
    throw new Error('SIAPMASAK_DATASET harus bernilai synthetic atau operational.');
  }
  const health = await Promise.all(services.map(isReady));
  const pending = services.filter((_, index) => !health[index]);
  if (!pending.length) {
    console.log('SiapMasak sudah berjalan di ' + webURL);
    return;
  }
  for (const service of pending) {
    if (!service.executable || (service.dependency && !existsSync(join(root, service.dependency)))) {
      throw new Error(service.name + ' belum siap. Setup sekali saja: ' + service.setup + '.');
    }
  }
  process.once('SIGINT', () => stop(0));
  process.once('SIGTERM', () => stop(0));
  for (const service of pending) start(service);
  for (const service of pending.filter((service) => service.optional)) {
    void waitUntilReady(service).then(() => {
      if (!stopping) console.log(service.name + ' siap dibandingkan di Operasional.');
    }).catch((error) => console.warn(error.message));
  }
  await Promise.all(pending.filter((service) => !service.optional).map(waitUntilReady));
  if (!stopping) console.log('\nSiapMasak siap dibuka di ' + webURL);
}

main().catch((err) => {
  console.error(err.message);
  stop(1);
});
