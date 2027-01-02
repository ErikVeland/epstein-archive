import { useLocation } from 'react-router-dom';
import type { ReviewedPublisherSource } from '@shared/reviewedPublisherSource';
import {
  ZORRO_ORIGINAL_DOCUMENT_ID,
  ZORRO_ORIGINAL_SHA256,
  originalSourcePageUrl,
} from '@shared/reviewedOriginalEntityCitations';
import styles from './OriginalPublisherLanding.module.css';
export function OriginalPublisherLanding({
  id,
  source,
  metadata,
  pinned,
}: {
  id: string;
  source: ReviewedPublisherSource;
  metadata?: Record<string, unknown>;
  pinned?: boolean;
}) {
  const query = new URLSearchParams(useLocation().search);
  const page = Number(query.get('page'));
  const maxPages = Number(metadata?.source_page_count);
  const isOriginalPage =
    !pinned &&
    Boolean(source.originalSha256 && source.originalUrl) &&
    Number.isSafeInteger(maxPages) &&
    Number.isInteger(page) &&
    page >= 1 &&
    page <= maxPages;
  let url = source.originalUrl;
  if (isOriginalPage && url) {
    if (id === ZORRO_ORIGINAL_DOCUMENT_ID && source.originalSha256 === ZORRO_ORIGINAL_SHA256)
      url = originalSourcePageUrl(page);
    else {
      const target = new URL(url);
      target.hash = 'page=' + page;
      url = target.href;
    }
  }
  return (
    <section className={styles.landing} aria-label="Official original publisher document">
      <h2>{isOriginalPage ? `Original PDF page ${page}` : 'Official original document'}</h2>
      <p>
        This record links to the complete, unmodified publisher PDF
        {Number.isSafeInteger(maxPages) && maxPages > 0 ? ` (${maxPages} pages)` : ''}. The original
        opens at the publisher.
      </p>
      {pinned ? (
        <p>
          The exact historical asset requested is not publicly available. It is not replaced by a
          different asset or hash.
        </p>
      ) : url ? (
        <a className={styles.originalLink} href={url} target="_blank" rel="noopener noreferrer">
          {isOriginalPage
            ? `Open original publisher PDF · page ${page}`
            : 'Open original publisher PDF'}
        </a>
      ) : (
        <p>Verified publisher URL unavailable.</p>
      )}
      <details>
        <summary>Source provenance</summary>
        <p>
          {source.originalDigestBasis === 'publisher_attested'
            ? 'Publisher-attested SHA-256 (original bytes not independently hashed):'
            : 'Original publisher SHA-256:'}{' '}
          <code>{source.originalSha256 ?? 'Not verified'}</code>
        </p>
        {source.publicationUrl && (
          <a href={source.publicationUrl} target="_blank" rel="noopener noreferrer">
            Publisher publication page
          </a>
        )}
      </details>
    </section>
  );
}
