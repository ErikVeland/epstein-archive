import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getDocumentLineage = vi.fn();
const getDocumentById = vi.fn();
const getDocuments = vi.fn();
const metadataGateQuery = vi.fn();

process.env.JWT_SECRET = 'test-secret-for-documents-routes';

vi.mock('../server/db/connection.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../server/db/connection.js')>();
  return { ...actual, getApiPool: () => ({ query: metadataGateQuery }) };
});

vi.mock('../server/db/documentsRepository.js', () => ({
  documentsRepository: {
    getDocuments,
    getDocumentById,
    getRelatedDocuments: vi.fn(),
  },
}));

vi.mock('../server/db/documentPagesRepository.js', () => ({
  documentPagesRepository: {
    getDocumentPages: vi.fn(),
  },
}));

vi.mock('../server/db/documentAnnotationsRepository.js', () => ({
  documentAnnotationsRepository: {
    getByDocumentId: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('../server/db/dataQualityRepository.js', () => ({
  dataQualityRepository: {
    getDocumentLineage,
  },
}));

vi.mock('../server/mappers/documentsDtoMapper.js', () => ({
  mapDocumentsListResponseDto: vi.fn((value) => value),
}));

describe('documentsRoutes lineage endpoint', async () => {
  const { default: documentsRoutes } = await import('../server/routes/documentsRoutes.js');

  const buildApp = () => {
    const app = express();
    app.use(express.json());
    app.use('/api/documents', documentsRoutes);
    app.use(
      (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
        res.status(500).json({ error: err.message });
      },
    );
    return app;
  };

  beforeEach(() => {
    getDocumentLineage.mockReset();
    getDocumentById.mockReset();
    getDocuments.mockReset();
    metadataGateQuery.mockReset();
    metadataGateQuery.mockResolvedValue({ rows: [] });
  });

  it('returns lineage payload for a valid document id', async () => {
    getDocumentLineage.mockResolvedValue({
      document: { id: 42, file_name: 'record.pdf' },
      provenance: { status: 'verified', score: 90 },
      provenanceEvents: [{ id: 1, event_type: 'ingest_discovered' }],
      auditTrail: [],
      childDocuments: [],
      originalDocument: null,
    });

    const response = await request(buildApp()).get('/api/documents/42/lineage');

    expect(response.status).toBe(200);
    expect(getDocumentLineage).toHaveBeenCalledWith(42);
    expect(response.body.provenance.status).toBe('verified');
  });

  it('returns 404 when lineage is unavailable', async () => {
    getDocumentLineage.mockResolvedValue(null);

    const response = await request(buildApp()).get('/api/documents/42/lineage');

    expect(response.status).toBe(404);
    expect(response.body.error).toMatch(/lineage/i);
  });

  it('passes a source collection as an exact filter instead of full-text search', async () => {
    getDocuments.mockResolvedValue({ documents: [], total: 0, page: 1, pageSize: 50 });

    const response = await request(buildApp()).get('/api/documents?source=Court%20Case%20Evidence');

    expect(response.status).toBe(200);
    expect(getDocuments).toHaveBeenCalledWith(
      1,
      50,
      expect.objectContaining({ source: 'Court Case Evidence', search: undefined }),
    );
  });

  it('loads the catalogue without requiring a search term', async () => {
    getDocuments.mockResolvedValue({ documents: [{ id: '42' }], total: 1, page: 1, pageSize: 50 });
    const response = await request(buildApp()).get('/api/documents');
    expect(response.status).toBe(200);
    expect(response.body.documents).toHaveLength(1);
    expect(getDocuments).toHaveBeenCalledWith(
      1,
      50,
      expect.objectContaining({ search: undefined }),
    );
  });

  it('returns a retryable failure instead of a successful empty list on timeout', async () => {
    const timeout = await import('../server/utils/asyncTimeout.js');
    const spy = vi.spyOn(timeout, 'withTimeoutFallback').mockResolvedValueOnce(null);
    getDocuments.mockResolvedValue({ documents: [], total: 0 });
    try {
      const response = await request(buildApp()).get('/api/documents');
      expect(response.status).toBe(503);
      expect(response.headers['retry-after']).toBe('5');
      expect(response.body.error.code).toBe('DOCUMENTS_TIMEOUT');
      expect(response.body.total).toBeUndefined();
    } finally {
      spy.mockRestore();
    }
  });

  it('forces an attachment filename for original-document downloads', async () => {
    getDocumentById.mockResolvedValue({
      id: 42,
      fileName: 'source-email.eml',
      evidenceType: 'email',
      content: 'Archived email body',
      metadata: { subject: 'Archived message' },
    });

    const response = await request(buildApp()).get(
      '/api/documents/42/file?variant=original&download=1',
    );

    expect(response.status).toBe(200);
    expect(response.headers['content-disposition']).toContain('attachment;');
    expect(response.headers['content-disposition']).toContain('source-email.eml');
  });

  it('redirects an explicit unpinned original request to the verified official publisher, not the local reading copy', async () => {
    getDocumentById.mockResolvedValue({
      id: 42,
      metadata: {
        archive_record_kind: 'official_publisher_privacy_screened_reading_copy',
        source_original_sha256: 'a'.repeat(64),
        publisher_binary_url: 'https://www.govinfo.gov/content/pkg/test/pdf/test.pdf',
      },
      contentHash: 'b'.repeat(64),
      filePath: 'data/reading-copies/test.pdf',
    });
    const response = await request(buildApp())
      .get('/api/documents/42/file?variant=original')
      .redirects(0);
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('https://www.govinfo.gov/content/pkg/test/pdf/test.pdf');
  });
  it('redirects the original-only metadata pointer and blocks content endpoints for new record ids', async () => {
    const id = 1429999;
    const metadata = {
      archive_record_kind: 'official_publisher_original_link',
      source_original_sha256: 'a'.repeat(64),
      source_original_digest_basis: 'publisher_attested',
      publisher_binary_url: 'https://www.govinfo.gov/content/pkg/test/pdf/test.pdf',
    };
    getDocumentById.mockResolvedValue({ id, metadata, filePath: null });
    const app = buildApp();
    const original = await request(app)
      .get('/api/documents/' + id + '/file')
      .redirects(0);
    expect(original.status).toBe(302);
    expect(original.headers.location).toBe(metadata.publisher_binary_url);
    expect((await request(app).get('/api/documents/' + id + '/file?variant=dirty')).status).toBe(
      410,
    );
    expect(
      (await request(app).get('/api/documents/' + id + '/file?assetSha256=' + 'b'.repeat(64)))
        .status,
    ).toBe(410);
    metadataGateQuery.mockResolvedValue({ rows: [{ kind: metadata.archive_record_kind }] });
    for (const route of ['pages', 'context', 'lineage', 'annotations', 'claims', 'redactions']) {
      expect((await request(app).get('/api/documents/' + id + '/' + route)).status).toBe(410);
    }
    expect(metadataGateQuery).toHaveBeenCalledWith(
      expect.stringContaining("metadata_json->>'archive_record_kind'"),
      [String(id)],
    );
    expect(getDocumentLineage).not.toHaveBeenCalled();
  });

  it('fails closed when a reviewed reading copy has no verified original link', async () => {
    getDocumentById.mockResolvedValue({
      id: 42,
      metadata: {
        archive_record_kind: 'official_publisher_privacy_screened_reading_copy',
        source_original_sha256: 'a'.repeat(64),
        publisher_binary_url: 'https://unknown.example/test.pdf',
      },
      contentHash: 'b'.repeat(64),
    });
    const response = await request(buildApp())
      .get('/api/documents/42/file?variant=original')
      .redirects(0);
    expect(response.status).toBe(404);
  });

  it('withdraws all derivative delivery, preserves local bytes and never substitutes an original for a pin', async () => {
    const relative = 'data/reading-copies/fixture-original-separation.pdf';
    const dir = path.dirname(relative);
    await fs.mkdir(dir, { recursive: true });
    const bytes = Buffer.from('%PDF-1.4\nverified fixture reading copy');
    const copyHash = createHash('sha256').update(bytes).digest('hex');
    await fs.writeFile(relative, bytes, { flag: 'wx' });
    try {
      getDocumentById.mockResolvedValue({
        id: 42,
        fileName: 'fixture.pdf',
        filePath: relative,
        contentHash: copyHash,
        metadata: {
          archive_record_kind: 'official_publisher_privacy_screened_reading_copy',
          source_original_sha256: 'a'.repeat(64),
          publisher_binary_url: 'https://www.govinfo.gov/content/pkg/test/pdf/test.pdf',
        },
      });
      const r = await request(buildApp()).get('/api/documents/42/file?variant=reading-copy');
      expect(r.status).toBe(410);
      expect(r.headers.location).toBeUndefined();
      expect(await fs.readFile(relative)).toEqual(bytes);
      const pin = await request(buildApp()).get(
        '/api/documents/42/file?variant=original&assetSha256=' + copyHash,
      );
      expect(pin.status).toBe(410);
      expect(pin.headers.location).toBeUndefined();
      const stale = await request(buildApp()).get('/api/documents/42/file?variant=dirty');
      expect(stale.status).toBe(410);
      const original = await request(buildApp()).get('/api/documents/42/file').redirects(0);
      expect(original.status).toBe(302);
      expect(original.headers.location).toBe(
        'https://www.govinfo.gov/content/pkg/test/pdf/test.pdf',
      );
      for (const id of [1429932, 1429956])
        for (const route of [
          'pages',
          'context',
          'lineage',
          'annotations',
          'claims',
          'redactions',
        ]) {
          const blocked = await request(buildApp()).get('/api/documents/' + id + '/' + route);
          expect(blocked.status).toBe(410);
        }
    } finally {
      await fs.rm(relative, { force: true });
    }
  });
});
