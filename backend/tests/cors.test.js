process.env.FRONTEND_URL = 'https://app.example.test';
jest.mock('../src/db', () => ({ query: jest.fn(), connect: jest.fn() }));

const request = require('supertest');
const app = require('../src/app');

test('CORS mengizinkan origin frontend yang dikonfigurasi', async () => {
  const response = await request(app)
    .get('/')
    .set('Origin', 'https://app.example.test')
    .expect(200);

  expect(response.headers['access-control-allow-origin']).toBe('https://app.example.test');
});

test('CORS tidak memberi akses ke origin yang tidak dikonfigurasi', async () => {
  const response = await request(app)
    .get('/')
    .set('Origin', 'https://untrusted.example')
    .expect(200);

  expect(response.headers['access-control-allow-origin']).toBeUndefined();
});
