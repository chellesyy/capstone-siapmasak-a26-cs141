const request = require('supertest');

jest.mock('../src/db', () => ({ query: jest.fn(), synthetic: false }));
jest.mock('../src/services/webStore', () => ({ menus: jest.fn() }));

const store = require('../src/services/webStore');
const app = require('../src/app');

beforeEach(() => {
  jest.clearAllMocks();
  store.menus.mockResolvedValue([
    { id: 'm1', name: 'Rendang', price: 18000, cost: 11000, category: 'daging', active: true, branchIds: ['1'] },
    { id: 'm2', name: 'Ayam Pop', price: 16000, cost: 9000, category: 'ayam', active: false, branchIds: ['1'] },
  ]);
});

test('public menu API returns active menu fields without requiring authentication', async () => {
  const { body } = await request(app).get('/api/v1/public/menus').expect(200);

  expect(body).toEqual([
    { id: 'm1', name: 'Rendang', price: 18000, category: 'daging' },
  ]);
  expect(store.menus).toHaveBeenCalledWith();
});
