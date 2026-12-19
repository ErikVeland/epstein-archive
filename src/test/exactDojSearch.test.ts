import { afterEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../server/db/connection.js', () => ({ getApiPool: () => ({ query }) }));

import { exactDojFileNames, searchRepository } from '../server/db/searchRepository.js';
import { mapUnifiedSearchResponseDto } from '../server/mappers/searchDtoMapper.js';

afterEach(() => vi.clearAllMocks());

describe('exact DOJ document search', () => {
  it('accepts complete IDs or PDF filenames, but never prefixes or other input', () => {
    expect(exactDojFileNames(' efta02122252.PDF ')).toContain('EFTA02122252.pdf');
    for (const input of [
      'EFTA0212225',
      'EFTA021222520',
      'EFTA02122252.png',
      'file/EFTA02122252.pdf',
      'Zorro Ranch',
    ]) {
      expect(exactDojFileNames(input)).toBeNull();
    }
  });

  it('returns every matching release without requiring OCR or implying a page match', async () => {
    query.mockResolvedValueOnce({
      rows: [
        {
          id: '10',
          fileName: 'EFTA02122252.pdf',
          title: 'Release copy',
          sourceCollection: 'DOJ Data Set 10',
        },
        {
          id: '11',
          fileName: 'EFTA02122252.pdf',
          title: 'Other release',
          sourceCollection: 'Other release',
        },
      ],
    });
    const result = mapUnifiedSearchResponseDto(
      await searchRepository.search('EFTA02122252', 8, {
        redFlagMin: 0,
        redFlagMax: 5,
      }),
    );
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0]).toContain('file_name = ANY');
    expect(query.mock.calls[0][0]).toContain("<> 'quarantined'");
    expect(query.mock.calls[0][1]).toEqual([
      expect.arrayContaining(['EFTA02122252.pdf']),
      8,
      null,
      null,
      0,
      5,
      null,
      null,
    ]);
    expect(result.documents.map((doc) => [doc.id, doc.sourceCollection, doc.matchReason])).toEqual([
      ['10', 'DOJ Data Set 10', 'identifier'],
      ['11', 'Other release', 'identifier'],
    ]);
    expect(result.passages).toEqual([]);
  });

  it('does not turn an absent ID into a fuzzy match or invent a citation', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    const result = await searchRepository.search('EFTA02122252.pdf');
    expect(query).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ documents: [], passages: [] });
  });
});
