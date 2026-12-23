import React from 'react';
import styles from './OfficialReleaseIndex.module.css';

const DOJ_DISCLOSURES = 'https://www.justice.gov/epstein/doj-disclosures';
const DOJ_DATA_SETS = Array.from({ length: 12 }, (_, index) => index + 1);

export function OfficialReleaseIndex() {
  return (
    <details className={styles.releaseIndex}>
      <summary>Browse all 12 official DOJ releases</summary>
      <p>
        If a document is not in archive search yet, browse the original files on the DOJ site. The
        DOJ may ask you to confirm your age. These links do not depend on this archive’s index.
      </p>
      <p>
        <a href="/data-set-12">Search Data Set 12 by file number</a>
      </p>
      <ul className={styles.releases}>
        {DOJ_DATA_SETS.map((set) => (
          <li key={set}>
            <a href={`${DOJ_DISCLOSURES}/data-set-${set}-files`}>DOJ Data Set {set}</a>
          </li>
        ))}
      </ul>
      <p>
        <a href={DOJ_DISCLOSURES}>Other DOJ disclosures and court records</a>
      </p>
    </details>
  );
}
