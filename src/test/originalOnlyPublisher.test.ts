import { describe, it, expect } from 'vitest';
import {
  sanitizeOriginalOnlyPublicOutput,
  publicOriginalMetadata,
} from '../server/utils/originalOnlyPublisher';
import { mapDocumentDetailDto, mapDocumentListItemDto } from '../server/mappers/documentsDtoMapper';
const metadata = {
  archive_record_kind: 'official_publisher_privacy_screened_reading_copy',
  source_original_sha256: 'a'.repeat(64),
  publisher_binary_url: 'https://www.govinfo.gov/test.pdf',
  source_page_count: 21,
  catalogue_note: 'private fixture',
  retained_source_pages: [1],
  derivative_provenance: { sourceText: 'edited fixture' },
};
const row = {
  id: '42',
  title: 'Official report (screened excerpts)',
  fileName: 'privacy-screened-reading-copy.pdf',
  content: '[privacy review] edited fixture',
  contentRefined: 'edited fixture',
  contentPreview: 'edited fixture',
  snippet: 'edited fixture',
  aiSummary: 'edited fixture',
  metadata,
  contentHash: 'b'.repeat(64),
};
describe('public original-only source policy', () => {
  it('preserves verified original metadata and no derivative in detail or list DTO', () => {
    const d = mapDocumentDetailDto(row);
    expect(d.title).toBe('Official report');
    expect(d.fileName).toBe('test.pdf');
    expect(d.content).toBe('');
    expect(d.contentRefined).toBeNull();
    expect(d.contentPreview).toBeNull();
    expect(d.reviewedSource?.originalOnly).toBe(true);
    expect(d.reviewedSource?.readingCopySha256).toBeNull();
    expect(d.sourceHash).toBe('a'.repeat(64));
    expect(d.originalFileUrl).toBe('https://www.govinfo.gov/test.pdf');
    expect(d.metadata).toEqual(publicOriginalMetadata(metadata));
    expect(JSON.stringify(d)).not.toContain('edited fixture');
    const list = mapDocumentListItemDto(row);
    expect(list.previewText).toBe('');
    expect(list.aiSummary).toBeNull();
    expect(list.title).toBe('Official report');
    expect(JSON.stringify(list)).not.toContain('edited fixture');
  });
  it('scrubs legacy nested document and entity evidence response, filters exact derivative passage', () => {
    const value = {
      documents: [
        row,
        { id: '1', title: 'Ordinary', fileName: 'a.pdf', content: 'ordinary fixture' },
      ],
      passages: [
        { documentId: '1429933', citationId: 'pin', quote: 'edited fixture' },
        { documentId: '1', citationId: 'other', quote: 'ordinary fixture' },
      ],
    };
    const out = sanitizeOriginalOnlyPublicOutput(value) as typeof value;
    expect(out.documents[0].content).toBe('');
    expect(out.documents[0].title).toBe('Official report');
    expect(out.documents[1]).toEqual(value.documents[1]);
    expect(out.passages).toEqual([value.passages[1]]);
    expect(JSON.stringify(out)).not.toContain('edited fixture');
    expect(JSON.stringify(out)).not.toContain('privacy review');
  });
  it('scrubs known 25 raw shapes even with no metadata', () => {
    for (let id = 1429932; id <= 1429956; id++) {
      const out = sanitizeOriginalOnlyPublicOutput({
        id,
        title: 'Official source (reading copy)',
        content: 'edited fixture',
        filePath: 'data/reading-copies/a.pdf',
        snippet: 'edited fixture',
      });
      expect(JSON.stringify(out)).not.toContain('edited fixture');
      expect(JSON.stringify(out)).not.toContain('reading-copies');
      expect(
        JSON.stringify(
          sanitizeOriginalOnlyPublicOutput({
            id,
            title: 'Privacy-Screened-Reading-Copy.pdf',
            fileName: 'Privacy-Screened-Reading-Copy.pdf',
            snippet: 'edited fixture',
          }),
        ),
      ).not.toMatch(/privacy-screened|reading-copy/i);
    }
  });
});
