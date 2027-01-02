/** A screened reading asset and the publisher's immutable original are different files. */
export interface ReviewedPublisherSource {
  originalOnly?: boolean;
  publicationUrl: string | null;
  originalUrl: string | null;
  alternateOriginalUrl?: string;
  originalSha256: string | null;
  /** Immutable digest as reported by the official preservation catalogue; not independently hashed bytes. */
  originalDigestBasis?: 'publisher_attested';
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
  if (!metadata) return null;
  if (metadata.archive_record_kind === 'official_publisher_original_link') {
    const originalSha256 = digest(metadata.source_original_sha256);
    // The original-only public projection changes the record kind. Keep the exact
    // independently verified Zorro publisher PDF even after repeated projections.
    const isPinnedZorro =
      String(documentId) === '1429932' && originalSha256 === ZORRO_PUBLISHER_SHA;
    // Metadata-only links are deliberately never interpreted as a reading copy.
    // Only an explicit official original identity and a publisher URL can be linked.
    return {
      originalOnly: true,
      publicationUrl: officialUrl(metadata.source_original_url),
      originalUrl: originalSha256
        ? isPinnedZorro
          ? ZORRO_PUBLISHER_PDF
          : officialUrl(metadata.publisher_binary_url)
        : null,
      originalSha256,
      ...(metadata.source_original_digest_basis === 'publisher_attested'
        ? { originalDigestBasis: 'publisher_attested' as const }
        : {}),
      readingCopyUrl: '',
      readingCopySha256: null,
      abridged: false,
    };
  }
  if (!isReviewedPublisherCopy(metadata)) return null;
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
/** Original-only catalogue labels verified on the immutable publisher records. Legacy search may supply a derivative filename in place of title. */
const ORIGINAL_PUBLISHER_CATALOGUE_LABELS: Record<string, { title: string; fileName: string }> = {
  '1429932': {
    title:
      'New Mexico Survivors Truth Commission: Final Report on the Investigation of Jeffrey Epstein at Zorro Ranch',
    fileName: 'HR1_Final Report_COMPLETE_v5.1.pdf',
  },
  '1429933': {
    title: 'United States v. Maxwell, No. 22-1426-cr — official Second Circuit opinion',
    fileName: '22-1426_opn.pdf',
  },
  '1429934': {
    title: 'DOJ Office of Professional Responsibility — official public executive summary',
    fileName: 'epstein._executive_summary.pdf',
  },
  '1429935': {
    title:
      'Attorney General Bondi to FBI Director Patel, 27 February 2025 — official publisher letter',
    fileName: 'Official publisher PDF',
  },
  '1429936': {
    title: 'NYDFS Deutsche Bank consent order — official regulatory findings and civil penalty',
    fileName: 'ea20200706_deutsche_bank_consent_order.pdf',
  },
  '1429937': {
    title: 'DOJ/FBI July 2025 review memorandum — official agency conclusions',
    fileName: 'Official publisher PDF',
  },
  '1429938': {
    title: 'United States v. Epstein — 10 December 2025 disclosure order',
    fileName: 'show_temp-432-1.pdf',
  },
  '1429939': {
    title: 'United States v. Maxwell — 11 August 2025 order denying grand jury unsealing',
    fileName: '20cr330 Opinion & Order 8.11.25-1.pdf',
  },
  '1429940': {
    title:
      'United States v. Maxwell — 9 December 2025 disclosure order and victim-privacy safeguards',
    fileName: 'PAE Maxwell Opinion 2025.12.09 (As Docketed).pdf',
  },
  '1429941': {
    title: 'United States v. Maxwell — 21 January 2026 order denying congressional amicus motion',
    fileName: 'Maxwell 20cr330 - Opinion & Order 1.21.26.pdf',
  },
  '1429942': {
    title: 'DOJ Office of Inspector General report 23-085 — official custody oversight findings',
    fileName: '23-085.pdf',
  },
  '1429943': {
    title: 'Supreme Court order list, 6 October 2025 — Maxwell certiorari denial entry',
    fileName: '100625zor_5368.pdf',
  },
  '1429944': {
    title: 'Epstein Files Transparency Act — enacted Public Law 119–38',
    fileName: 'PLAW-119publ38.pdf',
  },
  '1429945': {
    title: 'Epstein Files Transparency Act — GPO compilation amended through Public Law 119–164',
    fileName: 'COMPS-18284.pdf',
  },
  '1429946': {
    title: 'US Senate Resolution 608 — agreed-to version, 29 July 2026',
    fileName: 'BILLS-119sres608ats.pdf',
  },
  '1429947': {
    title: 'House Oversight majority staff report — 10 November 2026',
    fileName:
      'A-Review-of-the-Federal-Governments-Mishandling-of-the-Jeffrey-Epstein-and-Ghislaine-Maxwell-Criminal-Investigations_OGR-Maj-Report.pdf',
  },
  '1429948': {
    title: 'House Oversight minority staff roadmap — 15 December 2026',
    fileName: '2026-12-15cogrdemsepsteinroadmap.pdf',
  },
  '1429949': {
    title: 'District of Columbia 26-1417 — 25 June 2026 EFTA preliminary injunction opinion',
    fileName: 'USCOURTS-dcd-1_26-cv-01417-0.pdf',
  },
  '1429950': {
    title:
      'District of Columbia 26-1417 — 16 September 2026 order compelling answer and administrative record',
    fileName: 'USCOURTS-dcd-1_26-cv-01417-1.pdf',
  },
  '1429951': {
    title:
      'District of Columbia 26-1417 — 16 September 2026 EFTA compliance and foreign-language review order',
    fileName: 'USCOURTS-dcd-1_26-cv-01417-2.pdf',
  },
  '1429952': {
    title: 'American Oversight v DOJ — 3 April 2026 FOIA preliminary injunction opinion',
    fileName: 'USCOURTS-dcd-1_25-cv-03200-1.pdf',
  },
  '1429953': {
    title:
      'Southern District of Florida 25-80880 — limited jurisdictional discovery order filed 24 September 2026',
    fileName: 'USCOURTS-flsd-9_25-cv-80880-4.pdf',
  },
  '1429954': {
    title: 'Eleventh Circuit 19-13843 — 15 April 2021 en banc CVRA legal holding and dissent',
    fileName: '201913843.enb.pdf',
  },
  '1429955': {
    title: 'Second Circuit 18-2868 — 3 July 2019 public-access and anti-defamation ruling',
    fileName: 'USCOURTS-ca2-18-02868-0.pdf',
  },
  '1429956': {
    title: 'DOJ OIG — 23 April 2026 notice initiating EFTA compliance audit',
    fileName: '4-23-2026.pdf',
  },
};
export function originalPublisherCatalogueLabel(id: unknown) {
  return ORIGINAL_PUBLISHER_CATALOGUE_LABELS[String(id ?? '')] ?? null;
}
export function originalPublisherTitle(value: unknown, id?: unknown): string {
  const catalog = originalPublisherCatalogueLabel(id);
  if (catalog) return catalog.title;

  return String(value ?? '')
    .replace(
      /\s*\((?:privacy-screened|reviewed|screened|official slip-law reading copy|reading copy)[^)]*\)\s*$/i,
      '',
    )
    .trim();
}
