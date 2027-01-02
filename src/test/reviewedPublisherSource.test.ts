import { describe, expect, it } from 'vitest';
import { reviewedPublisherSource } from '../shared/reviewedPublisherSource';
import { sanitizeOriginalOnlyPublicOutput } from '../server/utils/originalOnlyPublisher';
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
  it('publishes only original URL and hash; preserves normal records', () => {
    const row = {
      id: 42,
      metadata: meta,
      contentHash: copyHash,
      fileUrl: '/legacy/file.pdf',
      originalFileUrl: meta.source_original_url,
    };
    const detail = mapDocumentDetailDto(row);
    expect(detail.originalFileUrl).toBe(meta.publisher_binary_url);
    expect(detail.fileUrl).toBe(meta.publisher_binary_url);
    expect(detail.reviewedSource?.originalSha256).toBe(originalHash);
    expect(detail.reviewedSource?.readingCopySha256).toBeNull();
    expect(detail.reviewedSource?.originalOnly).toBe(true);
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

describe('official publisher original metadata pointers', () => {
  const pointer = {
    ...meta,
    archive_record_kind: 'official_publisher_original_link',
    source_original_digest_basis: 'publisher_attested',
    source_pdf_filename: 'USCOURTS-test.pdf',
    source_original_size_bytes: 1234,
  };
  it('keeps an original-only pointer distinct from a reading copy and states digest basis', () => {
    const source = reviewedPublisherSource(pointer, 999999, originalHash);
    expect(source).toEqual({
      originalOnly: true,
      publicationUrl: pointer.source_original_url,
      originalUrl: pointer.publisher_binary_url,
      originalSha256: originalHash,
      originalDigestBasis: 'publisher_attested',
      readingCopyUrl: '',
      readingCopySha256: null,
      abridged: false,
    });
    const row = {
      id: 999999,
      metadata: pointer,
      contentHash: originalHash,
      title: 'Official opinion',
      fileName: 'USCOURTS-test.pdf',
      content: 'must not be indexed',
      contentRefined: 'must not be shown',
      fileUrl: '/legacy/file.pdf',
    };
    const detail = mapDocumentDetailDto(row);
    expect(detail.reviewedSource).toEqual(source);
    expect(detail.fileUrl).toBe(pointer.publisher_binary_url);
    expect(detail.originalFileUrl).toBe(pointer.publisher_binary_url);
    expect(detail.content).toBe('');
    expect(detail.contentRefined).toBeNull();
    expect(detail.metadata.source_original_digest_basis).toBe('publisher_attested');
    expect(mapDocumentListItemDto(row).reviewedSource).toEqual(source);
  });
  it('fails closed without official HTTPS and an explicit valid original digest', () => {
    expect(
      reviewedPublisherSource(
        { ...pointer, publisher_binary_url: 'https://example.invalid/a.pdf' },
        999999,
      )?.originalUrl,
    ).toBeNull();
    expect(
      reviewedPublisherSource({ ...pointer, source_original_sha256: 'invalid' }, 999999)
        ?.originalUrl,
    ).toBeNull();
    expect(
      reviewedPublisherSource({ ...pointer, publisher_binary_url: null }, 999999)?.originalUrl,
    ).toBeNull();
  });
});

describe('original-only Zorro link across public projections', () => {
  const pinnedHash = 'dc09c11c04140a7888626971cabc797fa6ededef98b92f7fdb62b5254b3815e8';
  const pinnedUrl = 'https://www.nmtruthcommission.com/s/HR1_Final-Report_COMPLETE_v51.pdf';
  const zorro = {
    archive_record_kind: 'official_report_privacy_screened_reading_copy',
    source_original_sha256: pinnedHash,
    source_original_url: 'https://www.nmtruthcommission.com/meetingsandarchives',
  };

  it('preserves the verified exact original through repeated JSON boundary sanitization', () => {
    const original = mapDocumentDetailDto({ id: 1429932, metadata: zorro, contentHash: copyHash });
    let output = original;
    for (let i = 0; i < 3; i++) {
      output = sanitizeOriginalOnlyPublicOutput(output) as typeof original;
      expect(output.reviewedSource?.originalUrl).toBe(pinnedUrl);
      expect(output.reviewedSource?.originalSha256).toBe(pinnedHash);
      expect(output.originalFileUrl).toBe(pinnedUrl);
      expect(output.fileUrl).toBe(pinnedUrl);
      expect(output.reviewedSource?.readingCopyUrl).toBe('');
      expect(output.reviewedSource?.readingCopySha256).toBeNull();
      expect(output.reviewedSource?.originalOnly).toBe(true);
    }
  });

  it('does not apply the exception to another record or a different digest', () => {
    const pointer = { ...zorro, archive_record_kind: 'official_publisher_original_link' };
    expect(reviewedPublisherSource(pointer, 1429932)?.originalUrl).toBe(pinnedUrl);
    expect(reviewedPublisherSource(pointer, 1429933)?.originalUrl).toBeNull();
    expect(
      reviewedPublisherSource({ ...pointer, source_original_sha256: originalHash }, 1429932)
        ?.originalUrl,
    ).toBeNull();
  });
});
