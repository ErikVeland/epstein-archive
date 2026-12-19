import { beforeEach, expect, it, vi } from 'vitest';

const { query, list } = vi.hoisted(() => ({ query: vi.fn(), list: vi.fn() }));
vi.mock('../server/db/connection.js', () => ({ getApiPool: () => ({ query }) }));
vi.mock('@epstein/db', () => ({ flightsQueries: { getFlights: { run: list } } }));

import { flightsRepository } from '../server/db/flightsRepository';

beforeEach(() => {
  query.mockReset();
  list.mockReset();
});

it('reports the actual total when real flights are returned', async () => {
  list.mockResolvedValue([{ id: '14', date: '2000-01-01' }]);
  query.mockResolvedValueOnce({ rows: [{ total: 17 }] }).mockResolvedValueOnce({ rows: [] });
  const result = await flightsRepository.getFlights({ limit: 1 });
  expect(result.total).toBe(17);
  expect(result.flights.map(({ id }) => id)).toEqual([14]);
  expect(query.mock.calls[0][1]).toEqual([null, null, null, null]);
});

it('preserves the filtered total when the requested page is empty', async () => {
  query.mockResolvedValueOnce({ rows: [{ total: 3 }] }).mockResolvedValueOnce({ rows: [] });
  const result = await flightsRepository.getFlights({
    page: 4,
    limit: 2,
    airport: 'TEST',
    startDate: '2000-01-01',
    passenger: ' Test Passenger ',
  });
  expect(result).toEqual({ flights: [], total: 3 });
  const filters = ['2000-01-01', null, 'TEST', '%Test Passenger%'];
  expect(query.mock.calls[0][1]).toEqual(filters);
  expect(query.mock.calls[1][1]).toEqual([...filters, 2, 6]);
});
