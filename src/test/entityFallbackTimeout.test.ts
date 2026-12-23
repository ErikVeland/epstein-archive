import { expect, it, vi } from 'vitest';
const client = vi.hoisted(() => ({ query: vi.fn(), release: vi.fn() }));
vi.mock('../server/db/connection.js', () => ({
  getApiPool: () => ({ connect: async () => client }),
}));
import { loadEntityFallbackRows } from '../server/db/searchRepository.js';

it('cleans up a timed-out name lookup before returning the connection', async () => {
  const timeout = Object.assign(new Error('Query timed out.'), { code: '57014' });
  client.query
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({})
    .mockRejectedValueOnce(timeout)
    .mockResolvedValueOnce({});
  await expect(loadEntityFallbackRows('exorbitant compensation', 10)).rejects.toBe(timeout);
  expect(client.query.mock.calls.map(([sql]) => sql)).toEqual([
    'BEGIN READ ONLY',
    "SET LOCAL statement_timeout = '1500ms'",
    expect.stringContaining('similarity('),
    'ROLLBACK',
  ]);
  expect(client.release).toHaveBeenCalledWith(false);
});

it('discards a connection if rollback fails', async () => {
  client.query
    .mockClear()
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({ rows: [] })
    .mockRejectedValueOnce(new Error('Connection lost.'));
  await expect(loadEntityFallbackRows('test', 10)).resolves.toEqual({ rows: [] });
  expect(client.release).toHaveBeenLastCalledWith(true);
});
