/** A screened reading asset and the publisher's immutable original are different files. */
export interface ReviewedPublisherSource {
  originalOnly?: boolean;
  publicationUrl: string | null;
  originalUrl: string | null;
  alternateOriginalUrl?: string;
  originalSha256: string | null;
  readingCopyUrl: string;
  readingCopySha256: string | null;
  abridged: boolean;
}

const ZORRO_PUBLISHER_SHA = 'dc09c11c04140a7888626971cabc797fa6ededef98b92f7fdb62b5254b3815e8';
const ZORRO_PUBLISHER_PDF = 'https://www.nmtruthcommission.com/s/HR1_Final-Report_COMPLETE_v51.pdf';
const ZORRO_LEGISLATIVE_PDF =
  'https://www.nmlegis.gov/Committee/HISC/HR1_Final%20Report_COMPLETE_v5.1.pdf';

export function isReviewedPublisherCopy(metadata: Record<string, unknown> | null | undefined) {
  return (
    metadata?.archive_record_kind === 'official_report_privacy_screened_reading_copy' ||
    metadata?.archive_record_kind === 'official_publisher_privacy_screened_reading_copy'
  );
}

function officialUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    // Only approved publisher hosts. Never turn a general metadata URL into an upstream
    // request, open redirect or embedded original. These are external publisher links.
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !(
        host.endsWith('.gov') ||
        host.endsWith('.gov.uk') ||
        host === 'nmtruthcommission.com' ||
        host === 'www.nmtruthcommission.com'
      )
    )
      return null;
    if (url.hash) return null;
    return url.href;
  } catch {
    return null;
  }
}

function digest(value: unknown): string | null {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value) ? value.toLowerCase() : null;
}

export function reviewedPublisherSource(
  metadata: Record<string, unknown> | null | undefined,
  documentId: string | number,
  readingCopyHash?: unknown,
): ReviewedPublisherSource | null {
  if (!metadata || !isReviewedPublisherCopy(metadata)) return null;
  const originalSha256 = digest(metadata.source_original_sha256);
  const publicationUrl = officialUrl(metadata.source_original_url);
  // Zorro predates publisher_binary_url. The publisher's exact verified original
  // is pinned by its SHA-256, not by an editable title or an inferred URL.
  const isZorro =
    originalSha256 === ZORRO_PUBLISHER_SHA &&
    metadata.archive_record_kind === 'official_report_privacy_screened_reading_copy';
  const originalUrl = originalSha256
    ? isZorro
      ? ZORRO_PUBLISHER_PDF
      : officialUrl(metadata.publisher_binary_url)
    : null;
  const legacyProvenance = metadata.derivative_provenance;
  const derivativeHash = digest(
    readingCopyHash ??
      (legacyProvenance && typeof legacyProvenance === 'object'
        ? (legacyProvenance as Record<string, unknown>).public_derivative_sha256
        : null),
  );
  return {
    publicationUrl,
    originalUrl,
    ...(isZorro ? { alternateOriginalUrl: ZORRO_LEGISLATIVE_PDF } : {}),
    originalSha256,
    readingCopyUrl: `/api/documents/${encodeURIComponent(String(documentId))}/file?variant=reading-copy`,
    readingCopySha256: derivativeHash && derivativeHash !== originalSha256 ? derivativeHash : null,
    abridged:
      metadata.privacy_screened_not_complete === true ||
      Number(metadata.withheld_source_page_count) > 0 ||
      Number(metadata.partial_source_page_count) > 0,
  };
}

/** These exact verified publisher records have been withdrawn from public derivative delivery. */
export function isKnownOriginalOnlyPublisherDocument(id: unknown): boolean {
  const value = typeof id === 'number' || typeof id === 'string' ? Number(id) : NaN;
  return Number.isSafeInteger(value) && value >= 1429932 && value <= 1429956;
}
export function isOriginalOnlyPublisherDocument(
  id: unknown,
  metadata?: Record<string, unknown> | null,
): boolean {
  return (
    isKnownOriginalOnlyPublisherDocument(id) ||
    isReviewedPublisherCopy(metadata) ||
    metadata?.archive_record_kind === 'official_publisher_original_link'
  );
}
export function publicOriginalPublisherSource(
  source: ReviewedPublisherSource,
): ReviewedPublisherSource {
  return {
    ...source,
    originalOnly: true,
    readingCopyUrl: '',
    readingCopySha256: null,
    abridged: false,
  };
}
export function originalPublisherTitle(value: unknown): string {
  return String(value ?? '')
    .replace(
      /\s*\((?:privacy-screened|reviewed|screened|official slip-law reading copy|reading copy)[^)]*\)\s*$/i,
      '',
    )
    .trim();
}
