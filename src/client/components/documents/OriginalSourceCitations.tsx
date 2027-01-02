import { Link } from 'react-router-dom';
import {
  originalSourcePageUrl,
  sortOriginalSourceEntityCitations,
  type OriginalSourceEntityCitation,
} from '@shared/reviewedOriginalEntityCitations';
import styles from './OriginalSourceCitations.module.css';
export function OriginalSourceCitations({
  citations,
  linkEntity = true,
  unifiedPeople = false,
  uncitedPeople = [],
}: {
  citations: OriginalSourceEntityCitation[];
  linkEntity?: boolean;
  unifiedPeople?: boolean;
  uncitedPeople?: Array<{ id: string; name: string }>;
}) {
  const ordered = sortOriginalSourceEntityCitations(citations);
  return (
    <section className={styles.section} aria-label="Original publisher source page citations">
      <h3>
        {unifiedPeople ? 'People' : 'Original publisher source citations'} (
        {ordered.length + uncitedPeople.length})
      </h3>
      <p>
        Verified complete-name and explicitly reviewed alias matches in the complete publisher PDF,
        ordered by match count. Names alone do not establish wrongdoing. Page numbers refer to
        original PDF positions.
      </p>
      {ordered.map((citation) => (
        <article className={styles.entry} key={citation.id}>
          <h4>
            {linkEntity ? (
              <Link to={`/entity/${citation.id}`}>{citation.name}</Link>
            ) : (
              citation.name
            )}
          </h4>
          <p>
            {citation.count} complete-name/alias {citation.count === 1 ? 'match' : 'matches'} in
            original · {citation.context}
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
      {uncitedPeople.map((person) => (
        <article className={styles.entry} key={person.id}>
          <h4>
            <Link to={`/entity/${person.id}`}>{person.name}</Link>
          </h4>
          <p>Reading-copy search evidence; original-source citation not currently verified.</p>
        </article>
      ))}
    </section>
  );
}
