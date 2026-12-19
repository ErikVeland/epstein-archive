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
      </header>
      <section>
        <h2>Verified changes</h2>
        <p>
          No individual files have been verified for this list yet. That does not mean no files
          changed.
        </p>
      </section>
      <section>
        <h2>How we verify a change</h2>
        <p>
          We compare dated official releases by document ID. A failed download, a new filename or a
          lower document count does not prove a removal. We do not republish private material from
          superseded files.
        </p>
        <a href="https://www.justice.gov/epstein/doj-disclosures">DOJ disclosures</a>
      </section>
    </article>
  );
}
