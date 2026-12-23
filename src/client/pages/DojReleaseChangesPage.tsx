import { Link } from 'react-router-dom';
import { SEO } from '@client/components/common/SEO';
import styles from './ShreddedPage.module.css';

export default function DojReleaseChangesPage() {
  return (
    <article className={styles.page}>
      <SEO
        title="DOJ release changes"
        description="Track verified removals and alterations in the public DOJ Epstein files."
        url="https://epstein.academy/doj-release-changes"
      />
      <Link to="/">← Archive home</Link>
      <header>
        <h1>Removed / Altered Documents</h1>
        <p>
          Records the Department of Justice has removed or changed since release, where we can
          verify what happened.
        </p>
        <Link to="/data-set-12">Browse all 175 DOJ Data Set 12 records</Link>
      </header>
      <section>
        <h2>Documented changes</h2>
        <p>
          This list is incomplete. We are reconciling earlier archive records with dated sources.
        </p>
        <article>
          <h3>EFTA00000468 · Data Set 1</h3>
          <p>
            <strong>Temporarily removed, then restored</strong>
          </p>
          <p>
            Published on 19 December 2025, unavailable on 20 December, and reposted on 21 December.
            The DOJ said it reposted the file without changes.
          </p>
          <p>
            <Link to="/documents/2691">Open EFTA00000468 in the archive</Link>
          </p>
          <ul>
            <li>
              <a href="https://khanna.house.gov/media/press-releases/reps-khanna-and-massie-call-appointment-special-master-compel-department">
                Congressional letter identifying the file
              </a>
            </li>
            <li>
              <a href="https://x.com/TheJusticeDept/status/2002837849440428100">
                DOJ statement on the restoration
              </a>
            </li>
          </ul>
        </article>
      </section>
      <section>
        <h2>How we verify a change</h2>
        <p>
          We record dated changes by document ID and distinguish documented withdrawals,
          restorations and revisions. A failed download, a new filename or a lower document count
          does not prove a removal. We do not republish private material from superseded files.
        </p>
        <a href="https://www.justice.gov/epstein/doj-disclosures">DOJ disclosures</a>
      </section>
    </article>
  );
}
