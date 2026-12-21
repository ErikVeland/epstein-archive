import React from 'react';
import styles from './ZorroRanchTimeline.module.css';

const interimReport =
  'https://www.nmlegis.gov/handouts/HISC%20080526%20Item%201%20Interim%20Report.pdf';

export const zorroRanchMilestones = [
  {
    date: '2019-11-25',
    label: '25 Nov 2019',
    status: 'Unverified tip',
    title: 'Radio host forwards anonymous email to the FBI',
    description:
      'Albuquerque radio host Eddy Aragon forwarded a message from someone claiming to have worked at Zorro Ranch. The sender alleged two girls were buried near the ranch and sought payment for purported recordings. Aragon forwarded the claim; he did not make it. The state truth commission found no record showing whether the FBI investigated this tip.',
    sources: [
      {
        label: 'DOJ release EFTA00067066',
        url: 'https://www.justice.gov/epstein/files/DataSet%209/EFTA00067066.pdf',
      },
      { label: 'Truth Commission interim report, p. 82', url: interimReport + '#page=82' },
    ],
  },
  {
    date: '2026-02-19',
    label: '19 Feb 2026',
    status: 'Investigation',
    title: 'New Mexico reopens the criminal investigation',
    description:
      'New Mexico DOJ says the earlier state investigation closed in 2019 at the request of federal prosecutors in New York. It reopens the case after the federal release of previously sealed FBI files.',
    sources: [
      {
        label: 'New Mexico DOJ reopening statement',
        url: 'https://nmdoj.gov/press-release/statement-from-the-new-mexico-department-of-justice-regarding-zorro-ranch/',
      },
    ],
  },
  {
    date: '2026-03-09',
    label: '9–10 Mar 2026',
    status: 'Search',
    title: 'New Mexico authorities search Zorro Ranch',
    description:
      'State investigators search the property with assistance from New Mexico State Police and a county K-9 team. The truth commission records that no human remains had been found as of 24 March. That is a dated finding, not a final determination about the tip.',
    sources: [
      {
        label: 'New Mexico DOJ search statement',
        url: 'https://nmdoj.gov/press-release/statement-from-new-mexico-department-of-justice-spokesperson-regarding-todays-search-of-the-former-zorro-ranch/',
      },
      { label: 'Truth Commission interim report, p. 102', url: interimReport + '#page=102' },
    ],
  },
  {
    date: '2026-08-05',
    label: '5 Aug 2026',
    status: 'Interim report',
    title: 'State truth commission documents the tip and search',
    description:
      'The New Mexico Survivors’ Truth Commission publishes its interim report. It treats the forwarded email as an anonymous, unverified allegation and distinguishes it from law-enforcement records and witness testimony.',
    sources: [{ label: 'New Mexico Legislature: interim report', url: interimReport }],
  },
  {
    date: '2026-08-05',
    label: '5 Aug 2026',
    status: 'Records lawsuit',
    title: 'New Mexico sues for access to federal investigative records',
    description:
      'The state asks a federal court to compel access to unredacted Epstein investigative files for its Zorro Ranch probe. The lawsuit concerns access to records; filing it does not establish the underlying allegations.',
    sources: [
      {
        label: 'New Mexico’s filed complaint',
        url: 'https://nmdoj.gov/wp-content/uploads/NM-Epstein-Touhy-Cmp_FILED.pdf',
      },
    ],
  },
  {
    date: '2026-10-12',
    label: '12 Oct 2026',
    status: 'Court filing',
    title: 'Federal DOJ moves to dismiss the records lawsuit',
    description:
      'The federal defendants move to dismiss or, alternatively, seek summary judgment. This is a request from a party, not a ruling from the court.',
    sources: [
      {
        label: 'Federal defendants’ memorandum, docket entry 8-1',
        url: 'https://clearinghouse-umich-production.s3.amazonaws.com/media/doc/176083.pdf',
      },
    ],
  },
  {
    date: '2026-10-21',
    label: '21 Oct 2026',
    status: 'Separate civil case',
    title: 'New Mexico sues two Epstein estate executors',
    description:
      'New Mexico files a separate civil action against Darren Indyke and Richard Kahn, alleging they helped finance or conceal Epstein’s operation, including abuse at Zorro Ranch. These are allegations in a civil complaint, not court findings or confirmation of the anonymous tip.',
    sources: [
      {
        label: 'New Mexico DOJ announcement and complaint',
        url: 'https://nmdoj.gov/press-release/attorney-general-torrez-sues-epstein-associates-indyke-and-kahn-to-block-estate-payments-and-recover-damages-for-survivors/',
      },
    ],
  },
  {
    date: '2026-11-09',
    label: '9 Nov 2026',
    status: 'Court order',
    title: 'Federal court sets the briefing schedule',
    description:
      'The judge sets deadlines in the federal records case. The order concerns briefing and the administrative record; it does not order release of the files or decide the motion.',
    sources: [
      {
        label: 'Federal docket, case 1:26-cv-02762',
        url: 'https://clearinghouse.net/case/48388/',
      },
    ],
  },
] as const;

export default function ZorroRanchTimeline() {
  return (
    <details className={styles.section} id="zorro-ranch">
      <summary>Zorro Ranch investigation timeline</summary>
      <p className={styles.intro}>
        What authorities did, which allegations remain unverified, and where to read the original
        records.
      </p>
      <ol className={styles.entries}>
        {zorroRanchMilestones.map((entry) => (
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
