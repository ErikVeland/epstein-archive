import { Link } from 'react-router-dom';
import {
  originalSourcePageUrl,
  type OriginalSourceEntityCitation,
} from '@shared/reviewedOriginalEntityCitations';
import styles from './OriginalSourceCitations.module.css';
export function OriginalSourceCitations({
  citations,
  linkEntity = true,
}: {
  citations: OriginalSourceEntityCitation[];
  linkEntity?: boolean;
}) {
  return (
    <section className={styles.section} aria-label="Original publisher source page citations">
      <h3>Original publisher source citations ({citations.length})</h3>
      <p>
        Verified literal name matches in the complete publisher PDF. These references are separate
        from reading-copy text and do not establish wrongdoing. Page numbers refer to original PDF
        positions.
      </p>
      {citations.map((citation) => (
        <article className={styles.entry} key={citation.id}>
          <h4>
            {linkEntity ? (
              <Link to={`/entity/${citation.id}`}>{citation.name}</Link>
            ) : (
              citation.name
            )}
          </h4>
          <p>
            {citation.count} full-name {citation.count === 1 ? 'mention' : 'mentions'} in original ·{' '}
            {citation.context}
          </p>
          <div className={styles.pages}>
            {citation.pages.map((page) => (
              <a
                key={page}
                href={originalSourcePageUrl(page)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open original report, PDF page ${page}`}
              >
                p. {page}
              </a>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
