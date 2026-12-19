import React from 'react';
import { Link } from 'react-router-dom';
import { Input } from '@client/design-system/lib';
import styles from './ShreddedPage.module.css';

const base = '/legislation/BILLS-119hr185enr';

export default function TransparencyBillPage() {
  const [query, setQuery] = React.useState('');
  const [pages, setPages] = React.useState<string[]>();
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    const controller = new AbortController();
    fetch(base + '.txt', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const text = await response.text();
        const parts = text.trim().split('\f');
        if (parts.length !== 7) throw new Error();
        setPages(parts);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  const term = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const results = pages
    ?.map((text, index) => ({ text, page: index + 1 }))
    .filter(({ text }) =>
      text.toLowerCase().replace(/-\n/g, '').replace(/\s+/g, ' ').includes(term),
    );
  return (
    <article className={styles.page}>
      <Link to="/epstein-documents">← Epstein Documents</Link>
      <header>
        <small>119TH CONGRESS · H.R. 185 · 4 DECEMBER 2026</small>
        <h1>The Transparency Acts</h1>
        <h2 id="act-i">Epstein Files Transparency Act</h2>
        <p>
          The original 2025 law (H.R. 4405, Public Law 119–38) requires the Justice Department to
          release covered records related to Jeffrey Epstein. Its public-release deadline was 19
          December 2025, 30 days after enactment.
        </p>
        <p>
          <a href="https://www.govinfo.gov/app/details/PLAW-119publ38">Read the original law</a>
        </p>
        <h2 id="act-ii">Epstein Files Transparency Act II</h2>
        <p>
          This is the enrolled bill that Congress sent to the President. The text below comes from
          the official PDF. The separate OCR file may contain recognition errors.
        </p>
        <p>
          On 17 December 2026, Congress overrode the presidential veto. The House voted 415–5 and
          the Senate voted 98–1. The bill became law that day.
        </p>
        <p>
          Act II adds enforcement and congressional access. It does not set a new blanket
          public-release deadline. Its seven-day access and 30-day response periods start when the
          Attorney General receives the relevant written request or notice.
        </p>
        <p>
          <a href="https://pactrack.glasscode.academy/votes#house-379">
            House roll call on PACtrack
          </a>
          {' · '}
          <a href="https://pactrack.glasscode.academy/votes#senate-316">
            Senate roll call on PACtrack
          </a>
        </p>
        <a href={base + '.pdf'}>Official PDF</a> · <a href={base + '.txt'}>Full text</a> ·{' '}
        <a href={base + '-ocr.txt'}>Raw OCR</a> ·{' '}
        <a href="https://www.govinfo.gov/app/details/BILLS-119hr185enr">GovInfo record</a>
      </header>
      <Input
        type="search"
        aria-label="Search the bill"
        placeholder="Search the bill"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p role="status">
        {failed
          ? 'The text could not load. Open the official PDF above.'
          : results
            ? results.length + ' of 7 pages'
            : 'Loading the bill…'}
      </p>
      {results?.map(({ text, page }) => (
        <section key={page}>
          <h2>
            <a href={base + '.pdf#page=' + page}>Page {page}</a>
          </h2>
          <p className={styles.transcript}>{text}</p>
        </section>
      ))}
    </article>
  );
}
