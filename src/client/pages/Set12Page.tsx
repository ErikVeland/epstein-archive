import { Input } from '@client/design-system/components/forms/Input';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '@client/components/common/SEO';
import records from './set12.json';
import styles from './ShreddedPage.module.css';

export default function Set12Page() {
  const [query, setQuery] = useState('');
  const term = query
    .trim()
    .toUpperCase()
    .replace(/\.PDF$/, '');
  const matches = Object.entries(records).filter(([id]) => id.includes(term));
  return (
    <article className={styles.page}>
      <SEO
        title="DOJ Data Set 12"
        description="Find a DOJ Data Set 12 document by file number."
        url="https://epstein.academy/data-set-12"
      />
      <Link to="/">← Archive home</Link>
      <header>
        <h1>DOJ Data Set 12</h1>
        <p>175 documents · 2,571 pages · DOJ listing from 19 December 2026</p>
        <p>
          <Link to="/documents?source=DOJ%20Data%20Set%2012">
            Search the text of reviewed Set 12 documents
          </Link>
        </p>
        <p>
          The directory below lists all 175 file numbers. These links open the PDFs on the
          Department of Justice website.
        </p>
        <p>
          <strong>Content warning</strong> — The documents may describe sexual abuse and violence
          against children. The DOJ may ask you to confirm your age.
        </p>
        <label>
          File number
          <br />
          <Input
            type="search"
            placeholder="EFTA02730265"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <p role="status">{matches.length} of 175 documents</p>
      </header>
      <ul className={styles.grid}>
        {matches.map(([id, pages]) => (
          <li key={id}>
            <a
              className={styles.recordLink}
              href={'https://www.justice.gov/epstein/files/DataSet%2012/' + id + '.pdf'}
            >
              {id} · {pages} {pages === 1 ? 'page' : 'pages'}
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}
