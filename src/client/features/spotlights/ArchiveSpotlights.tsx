import { Link } from 'react-router-dom';
import styles from './ArchiveSpotlights.module.css';

import { archiveSpotlights } from './archiveSpotlightsData';

export default function ArchiveSpotlights() {
  return (
    <section className={styles.hero} aria-labelledby="archive-spotlights-title">
      <h2 id="archive-spotlights-title">Spotlights</h2>
      <ul className={styles.index}>
        {archiveSpotlights.map(({ href, title, description }) => (
          <li key={href} className={styles.entry}>
            <Link
              to={href}
              aria-describedby={`spotlight-note-${href.slice(1)}`}
              className={styles.link}
            >
              {title}
              <span aria-hidden="true">↗</span>
            </Link>
            <p id={`spotlight-note-${href.slice(1)}`}>{description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
