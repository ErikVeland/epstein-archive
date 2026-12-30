import { describe, expect, it, vi } from 'vitest';

const queryMock = vi.fn();

vi.mock('../../../src/server/db/connection.js', () => {
  return {
    getApiPool: () => ({
      query: queryMock,
    }),
  };
});

describe('mediaRepository.getMediaItems', () => {
  it('uses safe text joins for media_item_people and faces (prevents cast-related misses/crashes)', async () => {
    // getMediaItems can make more than one query (e.g., entity name lookup). Always return empty.
    queryMock.mockResolvedValue({ rows: [] });

    const { mediaRepository } = await import('../../../src/server/db/mediaRepository');
    await mediaRepository.getMediaItems('42');

    expect(queryMock).toHaveBeenCalled();
    const sqlCombined = queryMock.mock.calls.map((c) => String(c?.[0] ?? '')).join('\n---\n');

    // Critical: avoid casting m.id to bigint (ids are text in some datasets)
    expect(sqlCombined).toContain('mip2.media_item_id::text = m.id::text');
    expect(sqlCombined).toContain('mip.media_item_id::text = m.id::text');
    expect(sqlCombined).toContain('f2.media_item_id::text = m.id::text');
    expect(sqlCombined).toContain('f.media_item_id::text = m.id::text');
  });

  it('ranks the photo browser by evidence-backed media interest', async () => {
    queryMock.mockReset();
    queryMock.mockResolvedValueOnce({ rows: [{ total: 0 }] }).mockResolvedValueOnce({ rows: [] });

    const { mediaRepository } = await import('../../../src/server/db/mediaRepository');
    await mediaRepository.getMediaItemsPaginated(1, 24, {
      fileType: 'image',
      excludeTextScans: true,
      sortBy: 'interest',
      sortOrder: 'desc',
    });

    expect(queryMock).toHaveBeenCalledTimes(2);
    const listSql = String(queryMock.mock.calls[1]?.[0] ?? '');
    expect(listSql).toContain('COALESCE(m.red_flag_rating, 0) * 20');
    expect(listSql).toContain('SELECT interest_people.media_item_id::text');
    expect(listSql).toContain("m.metadata_json->'ai_visual'->>'description'");
    expect(listSql).toContain("m.verification_status = 'source_verified'");
    expect(listSql).toContain(') DESC, m.created_at DESC, m.id DESC');
  });

  it('keeps default evidence queries excluded and explicitly scopes review galleries by bound album name', async () => {
    const { mediaRepository } = await import('../../../src/server/db/mediaRepository');
    for (const [slug, name] of [
      ['confirmed-fake', 'Confirmed Fake'],
      ['unconfirmed-claims', 'Unconfirmed Claims'],
    ] as const) {
      queryMock.mockReset();
      queryMock.mockResolvedValueOnce({ rows: [{ total: 0 }] }).mockResolvedValueOnce({ rows: [] });
      await mediaRepository.getMediaItemsPaginated(1, 24, {
        fileType: 'image',
        reviewCollection: slug,
        excludeTextScans: true,
      });
      for (const [sql, params] of queryMock.mock.calls) {
        expect(String(sql)).toContain('review_album.name = $1::text');
        expect(params[0]).toBe(name);
        expect(String(sql)).toContain("source_file_status', '') <> 'missing'");
        expect(String(sql)).not.toContain(
          "visual_classification', '') IN ('document_scan', 'graphic')",
        );
        expect(String(sql)).not.toContain('evidence_scope_album');
      }
    }
    queryMock.mockReset();
    queryMock.mockResolvedValueOnce({ rows: [{ total: 0 }] }).mockResolvedValueOnce({ rows: [] });
    await mediaRepository.getMediaItemsPaginated(1, 24, { fileType: 'image', albumId: 1 });
    for (const [sql] of queryMock.mock.calls) {
      expect(String(sql)).toContain('evidence_scope_album');
      expect(String(sql)).not.toContain('review_album.name');
    }
  });
});

describe('explicit review links', () => {
  it('resolves a reviewed duplicate to its canonical reclassified review collection only', async () => {
    queryMock.mockReset();
    queryMock.mockResolvedValueOnce({ rows: [{ id: '37837', album_name: 'Unconfirmed Claims' }] });
    const { mediaRepository } = await import('../../../src/server/db/mediaRepository');
    expect(await mediaRepository.resolveReviewLinkTarget('785')).toEqual({
      id: '37837',
      collection: 'unconfirmed-claims',
    });
    const [sql, params] = queryMock.mock.calls[0];
    expect(String(sql)).toContain('requested_album.name = ANY($2::text[])');
    expect(String(sql)).toContain('a.name = ANY($2::text[])');
    expect(params).toEqual(['785', ['Confirmed Fake', 'Unconfirmed Claims']]);
    queryMock.mockReset();
    expect(await mediaRepository.resolveReviewLinkTarget('invalid')).toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('prioritizes a requested canonical item without leaking the extra parameter into count', async () => {
    queryMock.mockReset();
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: '37837' }] })
      .mockResolvedValueOnce({ rows: [{ total: 17 }] })
      .mockResolvedValueOnce({ rows: [] });
    const { mediaRepository } = await import('../../../src/server/db/mediaRepository');
    const result = await mediaRepository.getMediaItemsPaginated(1, 24, {
      fileType: 'image',
      reviewCollection: 'unconfirmed-claims',
      reviewItemId: '785',
    });
    expect(result.resolvedReviewItemId).toBe('37837');
    expect(queryMock.mock.calls[1][1]).not.toContain('37837');
    expect(queryMock.mock.calls[2][1]).toContain('37837');
    expect(String(queryMock.mock.calls[2][0])).toContain('CASE WHEN m.id =');
    expect(String(queryMock.mock.calls[2][0])).toContain("duplicate_of_media_id', '') = ''");
  });
});
