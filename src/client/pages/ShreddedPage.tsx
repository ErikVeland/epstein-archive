import { Input } from '@client/design-system/lib';
import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import panels from './shreddedPanels.json';
import styles from './ShreddedPage.module.css';

export default function ShreddedPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const matches = panels.filter((p) =>
    [p.id, p.title, p.type, p.summary].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = panels.find((p) => String(p.id) === params.get('panel'));
  const link = (id?: number) => {
    const next = new URLSearchParams(params);
    if (id) next.set('panel', String(id));
    else next.delete('panel');
    return '/shredded?' + next.toString();
  };
  return (
    <article className={styles.page}>
      <Link to="/epstein-documents">← Epstein Documents</Link>
      <header>
        <small>LITTLE ST. JAMES · EVIDENCE 1B104</small>
        <h1>Shredded papers</h1>
        <p>
          Flight bookings, staff schedules and petty cash logs are among the papers recovered in
          Room Q. Thijs Simonian used GPT‑6.3 Astra to help assemble fragments from 109 scans into{' '}
          {panels.length} panels.
        </p>
        <p>
          <strong>Read with care.</strong> Gaps remain. Fragments may be misplaced. The descriptions
          come from JShred and may contain errors.
        </p>
        <a href="https://jmail.world/jshred">JShred collection</a> ·{' '}
        <a href="https://media-cdn.rollcall.com/epstein-files/EFTA00259587.pdf">
          Source scans · EFTA00259587 (PDF)
        </a>
      </header>
      {selected ? (
        <section key={selected.id}>
          <Link to={link()}>← Back to results</Link>
          <h2>{selected.title}</h2>
          <small>
            JShred #{selected.id} · {selected.type} · {selected.count} fragments{' '}
            {Number(selected.reference) > 0 && ' · Room Q panel ' + selected.reference}
          </small>
          <p>{selected.summary}</p>
          {selected.related && <p>{selected.related}</p>}
          {panels.some((p) => p.id === selected.flip) && (
            <Link to={link(selected.flip)}>View reverse side</Link>
          )}
          <a className={styles.full} href={'/jshred/' + selected.id + '.png'}>
            Open full image ({selected.width} × {selected.height})
            <img src={'/jshred/' + selected.id + '.png'} alt={selected.title} />
          </a>
        </section>
      ) : (
        <>
          <Input
            type="search"
            aria-label="Search panel descriptions or IDs"
            placeholder="Search descriptions or IDs"
            value={query}
            onChange={(e) =>
              setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })
            }
          />
          <p role="status">
            {matches.length} of {panels.length} panels
          </p>
          <div className={styles.grid}>
            {matches.map((p) => (
              <Link key={p.id} to={link(p.id)}>
                <img loading="lazy" src={'/jshred/' + p.id + '.webp'} alt="" />
                <small>
                  #{p.id} · {p.count} fragments
                </small>
                <h2>{p.title}</h2>
                <span>{p.type}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </article>
  );
}
