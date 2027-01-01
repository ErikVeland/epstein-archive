import { describe, expect, it } from 'vitest';
import { reviewedPublisherSource } from '../shared/reviewedPublisherSource';
import { mapDocumentDetailDto, mapDocumentListItemDto } from '../server/mappers/documentsDtoMapper';
const originalHash = 'a'.repeat(64),
  copyHash = 'b'.repeat(64);
const meta = {
  archive_record_kind: 'official_publisher_privacy_screened_reading_copy',
  source_original_url: 'https://www.govinfo.gov/app/details/USCOURTS-test',
  publisher_binary_url: 'https://www.govinfo.gov/content/pkg/USCOURTS-test/pdf/USCOURTS-test.pdf',
  source_original_sha256: originalHash,
  withheld_source_page_count: 10,
};
describe('reviewed publisher source distinction', () => {
  it('has separate exact official source and verified reading copy hashes and URLs', () => {
    expect(reviewedPublisherSource(meta, 42, copyHash)).toEqual({
      publicationUrl: meta.source_original_url,
      originalUrl: meta.publisher_binary_url,
      originalSha256: originalHash,
      readingCopyUrl: '/api/documents/42/file?variant=reading-copy',
      readingCopySha256: copyHash,
      abridged: true,
    });
  });
  it('uses the exact pinned Zorro source despite old landing-only metadata', () => {
    const zorro = {
      archive_record_kind: 'official_report_privacy_screened_reading_copy',
      source_original_sha256: 'dc09c11c04140a7888626971cabc797fa6ededef98b92f7fdb62b5254b3815e8',
      source_original_url: 'https://www.nmtruthcommission.com/meetingsandarchives',
    };
    expect(reviewedPublisherSource(zorro, 1429932, copyHash)?.originalUrl).toBe(
      'https://www.nmtruthcommission.com/s/HR1_Final-Report_COMPLETE_v51.pdf',
    );
    expect(reviewedPublisherSource(zorro, 1429932, copyHash)?.alternateOriginalUrl).toBe(
      'https://www.nmlegis.gov/Committee/HISC/HR1_Final%20Report_COMPLETE_v5.1.pdf',
    );
    expect(
      reviewedPublisherSource({ ...zorro, source_original_sha256: originalHash }, 1429932, copyHash)
        ?.originalUrl,
    ).toBeNull();
  });
  it('does not relabel ordinary files, invent originals, allow private/insecure destinations or identical hashes', () => {
    expect(
      reviewedPublisherSource({ ...meta, archive_record_kind: 'ordinary' }, 42, copyHash),
    ).toBeNull();
    for (const url of [
      'http://www.govinfo.gov/source.pdf',
      'javascript:alert(1)',
      'https://evil.example/a.pdf',
      'https://user@www.govinfo.gov/a.pdf',
      'https://www.govinfo.gov/a.pdf#page=3',
    ]) {
      expect(
        reviewedPublisherSource({ ...meta, publisher_binary_url: url }, 42, copyHash)?.originalUrl,
      ).toBeNull();
    }
    expect(
      reviewedPublisherSource({ ...meta, source_original_sha256: null }, 42, copyHash)?.originalUrl,
    ).toBeNull();
    expect(reviewedPublisherSource(meta, 42, originalHash)?.readingCopySha256).toBeNull();
  });
  it('maps publisher original and reading-copy URLs into explicit API fields, leaving normal records alone', () => {
    const row = {
      id: 42,
      metadata: meta,
      contentHash: copyHash,
      fileUrl: '/legacy/file.pdf',
      originalFileUrl: meta.source_original_url,
    };
    const detail = mapDocumentDetailDto(row);
    expect(detail.originalFileUrl).toBe(meta.publisher_binary_url);
    expect(detail.fileUrl).toBe('/api/documents/42/file?variant=reading-copy');
    expect(detail.reviewedSource?.originalSha256).toBe(originalHash);
    expect(detail.reviewedSource?.readingCopySha256).toBe(copyHash);
    expect(detail.sourceHash).toBe(originalHash);
    expect(mapDocumentListItemDto(row).sourceHash).toBe(originalHash);
    expect(mapDocumentListItemDto(row).reviewedSource?.originalUrl).toBe(meta.publisher_binary_url);
    const regular = mapDocumentDetailDto({ ...row, metadata: {} });
    expect(regular.fileUrl).toBe('/legacy/file.pdf');
    expect(regular.originalFileUrl).toBe(meta.source_original_url);
    expect(regular.reviewedSource).toBeUndefined();
    expect(regular.sourceHash).toBe(copyHash);
  });
});
