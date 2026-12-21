import React from 'react';
import styles from './ZorroRanchTimeline.module.css';

type Milestone = {
  date: string;
  label: string;
  title: string;
  status: string;
  description: string;
  sources: { label: string; url: string }[];
};

export default function ZorroRanchTimeline() {
  const [entries, setEntries] = React.useState<Milestone[]>();
  const [failed, setFailed] = React.useState(false);
  const loading = React.useRef(false);
  function load(event: React.SyntheticEvent<HTMLDetailsElement>) {
    if (!event.currentTarget.open || entries || loading.current) return;
    loading.current = true;
    setFailed(false);
    fetch('/zorro-ranch-chronology.json')
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<Milestone[]>;
      })
      .then(setEntries, () => setFailed(true))
      .finally(() => {
        loading.current = false;
      });
  }

  return (
    <details className={styles.section} id="zorro-ranch" onToggle={load}>
      <summary>Zorro Ranch investigation timeline</summary>
      <p className={styles.intro}>
        What authorities did, which allegations remain unverified, and where to read the original
        records.
      </p>
      {!entries && (
        <p role="status">
          {failed ? 'Timeline unavailable. Close and reopen to retry.' : 'Loading timeline…'}
        </p>
      )}
      <ol className={styles.entries}>
        {entries?.map((entry) => (
          <li key={entry.title}>
            <p className={styles.meta}>
              <time dateTime={entry.date}>{entry.label}</time> · {entry.status}
            </p>
            <h3>{entry.title}</h3>
            <p>{entry.description}</p>
            <ul className={styles.sources} aria-label="Sources">
              {entry.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url}>{source.label}</a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </details>
  );
}
