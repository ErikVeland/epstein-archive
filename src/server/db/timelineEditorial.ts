type Source = { label: string; url: string; documentId?: number };
type Editorial = {
  id: string;
  date: string;
  title: string;
  description: string;
  type: 'legal' | 'document' | 'testimony' | 'financial';
  sources: Source[];
  precision?: 'month';
};

const source = (label: string, url: string): Source => ({ label, url });
const corpus = (label: string, documentId: number): Source => ({
  label,
  documentId,
  url: `/documents?id=${documentId}`,
});
const opr = source(
  'DOJ Office of Professional Responsibility review',
  'https://www.justice.gov/opr/page/file/1336471/dl?inline=#page=2',
);
const oprArchive = corpus('DOJ OPR executive summary · archive copy', 37621);
const oprReport = corpus('DOJ OPR full report · archive copy', 37620);
const oprRelease = source(
  'DOJ announcement, 12 November 2020',
  'https://www.justice.gov/archives/opa/pr/statement-doj-office-professional-responsibility-report-jeffrey-epstein-2006-2008',
);
const arrest = source(
  'SDNY charging announcement',
  'https://www.justice.gov/usao-sdny/pr/jeffrey-epstein-charged-manhattan-federal-court-sex-trafficking-minors',
);
const indictment = source(
  '2019 federal indictment (redacted)',
  'https://www.justice.gov/d9/press-releases/attachments/2019/07/09/u.s._v._jeffrey_epstein_indictment_redacted_0.pdf',
);
const verdict = source(
  'SDNY statement on the verdict',
  'https://www.justice.gov/usao-sdny/pr/statement-us-attorney-damian-williams-verdict-us-v-ghislaine-maxwell',
);
const sentence = source(
  'SDNY sentencing announcement',
  'https://www.justice.gov/usao-sdny/pr/ghislaine-maxwell-sentenced-20-years-prison-conspiring-jeffrey-epstein-sexually-abuse',
);
const appeal = source(
  'Second Circuit opinion, No. 22-1426',
  'https://www.govinfo.gov/app/details/USCOURTS-ca2-22-01426/USCOURTS-ca2-22-01426-0',
);
const cert = source(
  'U.S. Supreme Court docket, No. 24-1073',
  'https://www.supremecourt.gov/docket/docketfiles/html/public/24-1073.html',
);
const maxwellInterview = source(
  'DOJ recordings and redacted transcripts',
  'https://www.justice.gov/maxwell-interview',
);
const dea = corpus('DEA report · EFTA00173953', 1204755);
const deaOfficial = source(
  'DOJ copy of the redacted DEA report',
  'https://www.justice.gov/epstein/files/DataSet%209/EFTA00173953.pdf',
);
const wydenDea = source(
  'Senate Finance letter to DEA',
  'https://www.finance.senate.gov/imo/media/doc/letter_from_senator_wyden_to_dea_2-25-26.pdf',
);
const nmComplaint = source(
  'New Mexico’s filed complaint, paragraphs 27–29',
  'https://nmdoj.gov/wp-content/uploads/NM-Epstein-Touhy-Cmp_FILED.pdf#page=7',
);
const releaseLog = source(
  'DOJ disclosure index',
  'https://www.justice.gov/epstein/doj-disclosures',
);

const additions: Editorial[] = [
  {
    id: 'draft-federal-indictment',
    date: '2007-05-01',
    precision: 'month',
    title: 'Federal prosecutor submits a draft 60-count indictment',
    description:
      'A federal prosecutor submitted a proposed 60-count indictment to supervisors. It was not filed. Prosecutors negotiated a separate non-prosecution agreement later that year.',
    type: 'legal',
    sources: [oprArchive, opr],
  },
  {
    id: 'giuffre-sydney-interview',
    date: '2011-03-17',
    title: 'FBI interviews Virginia Giuffre in Sydney',
    description:
      'The FBI records an interview with Virginia Giuffre at the U.S. consulate in Sydney. The interview date is distinct from its later entry into the FBI case system.',
    type: 'testimony',
    sources: [
      corpus('FBI interview transcription · EFTA01249101', 127441),
      corpus('FBI interview record · EFTA00269896', 1178755),
      source(
        'DOJ copy of the interview record',
        'https://www.justice.gov/epstein/files/DataSet%209/EFTA00269896.pdf',
      ),
    ],
  },
  {
    id: 'dea-chain-reaction-report',
    date: '2015-05-18',
    title: 'Operation Chain Reaction report profiles Epstein',
    description:
      'A federal intelligence report profiles Epstein as Target 4 and cites an FBI interview record. Its public redacted copy refers to supporting spreadsheets that are not included in that PDF.',
    type: 'document',
    sources: [dea, deaOfficial, wydenDea],
  },
  {
    id: 'zorro-federal-stand-down',
    date: '2019-07-23',
    title: 'Federal prosecutors ask New Mexico to stand down',
    description:
      'According to New Mexico’s filed complaint, federal prosecutors asked the state to stand down on 23 July. New Mexico transferred its investigative file on 17 September. Neither date is a separately documented closure order.',
    type: 'legal',
    sources: [nmComplaint, corpus('Federal investigation record · EFTA00019183', 35096)],
  },
  {
    id: 'doj-maxwell-interviews',
    date: '2025-07-24',
    title: 'DOJ interviews Ghislaine Maxwell over two days',
    description:
      'Deputy Attorney General Todd Blanche interviewed Maxwell on 24 and 25 July. The DOJ published redacted transcripts and recordings on 22 August. Statements in the interviews are not independent findings.',
    type: 'testimony',
    sources: [maxwellInterview],
  },
  {
    id: 'maxwell-cert-denied',
    date: '2025-10-06',
    title: 'Supreme Court declines to hear Maxwell’s appeal',
    description:
      'The U.S. Supreme Court denied the petition for certiorari. This was separate from the Second Circuit’s decision affirming the conviction in September 2024.',
    type: 'legal',
    sources: [cert, appeal],
  },
  {
    id: 'house-estate-release',
    date: '2025-11-12',
    title: 'House Oversight releases another 20,000 pages from the estate',
    description:
      'The committee released additional documents it had received from Epstein’s estate. This was a congressional release, not a DOJ production under the later Transparency Act.',
    type: 'document',
    sources: [
      source(
        'House Oversight release',
        'https://oversight.house.gov/release/oversight-committee-releases-additional-epstein-estate-documents/',
      ),
    ],
  },
  {
    id: 'efta-enacted',
    date: '2025-11-19',
    title: 'Epstein Files Transparency Act becomes law',
    description:
      'Public Law 119-38 gives the Attorney General 30 days to publish covered unclassified DOJ records, subject to permitted withholdings.',
    type: 'legal',
    sources: [
      source(
        'Enacted law · Public Law 119-38',
        'https://www.govinfo.gov/content/pkg/PLAW-119publ38/pdf/PLAW-119publ38.pdf',
      ),
    ],
  },
  {
    id: 'efta-first-doj-production',
    date: '2025-12-19',
    title: 'DOJ makes its first Transparency Act production',
    description:
      'The DOJ released records at the statutory deadline and sent Congress a letter describing the production and review work still underway.',
    type: 'document',
    sources: [
      source(
        'DOJ letter to Congress, 19 December 2025',
        'https://www.justice.gov/opa/media/1434851/dl?inline=',
      ),
      releaseLog,
    ],
  },
  {
    id: 'bny-wire-inquiry',
    date: '2026-01-15',
    title: 'Senate Finance inquiry examines BNY Mellon transfers',
    description:
      'Senator Ron Wyden said investigators reviewed a 2019 bank filing flagging 270 wire transfers totalling $378 million in and out of Epstein’s accounts. The figure is the reported transaction total, not an adjudicated finding about every transfer.',
    type: 'financial',
    sources: [
      source(
        'Senate Finance announcement and bank letter',
        'https://www.finance.senate.gov/ranking-members-news/wyden-expands-epstein-investigation-with-probe-of-hundreds-of-suspicious-bank-of-new-york-mellon-transactions/',
      ),
    ],
  },
  {
    id: 'efta-january-doj-production',
    date: '2026-01-30',
    title: 'DOJ announces more than three million additional pages',
    description:
      'The DOJ said the new production took its cumulative release to nearly 3.5 million pages. This is the agency’s reported total, not a count of distinct pages or this archive’s coverage.',
    type: 'document',
    sources: [
      source(
        'DOJ production announcement',
        'https://www.justice.gov/opa/pr/department-justice-publishes-35-million-responsive-pages-compliance-epstein-files',
      ),
      releaseLog,
    ],
  },
  {
    id: 'wyden-requests-unredacted-dea-report',
    date: '2026-02-25',
    title: 'Wyden asks the DEA for an unredacted report',
    description:
      'Senator Ron Wyden requested the unredacted May 2015 Operation Chain Reaction memorandum. The request does not itself establish that any materials were destroyed or why they were withheld.',
    type: 'legal',
    sources: [wydenDea, dea, deaOfficial],
  },
  {
    id: 'house-final-investigation-report',
    date: '2026-11-10',
    title: 'House Oversight publishes its investigation report',
    description:
      'The committee released its report about the federal handling of the Epstein and Maxwell investigations, following a 15-month inquiry.',
    type: 'document',
    sources: [
      source(
        'House Oversight report announcement',
        'https://oversight.house.gov/release/house-oversight-committee-releases-report-on-the-federal-governments-mishandling-of-epstein-and-maxwell-criminal-investigations/',
      ),
    ],
  },
];

const cited: Record<string, Source[]> = {
  'evt-100': [
    oprReport,
    opr,
    corpus('Negotiation record · EFTA00204794', 1202339),
    corpus('Related negotiation materials · EFTA00204850', 1202283),
  ],
  'evt-102': [oprArchive, opr],
  'evt-108': [arrest],
  'evt-109': [indictment, arrest],
  'evt-114': [
    source(
      'SDNY charging announcement',
      'https://www.justice.gov/usao-sdny/pr/ghislaine-maxwell-charged-manhattan-federal-court-conspiring-jeffrey-epstein-sexually',
    ),
    source(
      'Federal indictment',
      'https://www.justice.gov/d9/press-releases/attachments/2020/07/02/u.s._v._ghislaine_maxwell_indictment.pdf',
    ),
  ],
  'evt-123': [oprReport, oprArchive, oprRelease],
  'evt-113': [
    source(
      'DOJ Inspector General report summary',
      'https://oig.justice.gov/news/doj-oig-releases-report-bops-custody-care-and-supervision-jeffrey-epstein-metropolitan',
    ),
  ],
  'evt-116': [verdict],
  'evt-118': [sentence],
  'evt-78': [appeal],
};

type TimelineRow = { id: string; date: string; title: unknown; description: unknown };
type Filters = { startDate?: string; endDate?: string };

const corrections: Record<string, Partial<Omit<TimelineRow, 'id'>>> = {
  'evt-78': {
    date: '2024-09-17',
    title: 'Second Circuit affirms Maxwell’s conviction',
    description:
      'The federal appeals court affirmed the District Court’s judgment. The later Supreme Court denial of review is a separate event.',
  },
  'evt-123': {
    date: '2020-11-12',
    title: 'DOJ releases the summary of its review of the non-prosecution agreement',
    description:
      'The Office of Professional Responsibility investigated the handling of the 2006–2008 federal case. The DOJ released the executive summary to affected victims.',
  },
};

export function withTimelineEditorial<T extends TimelineRow>(rows: T[], filters: Filters = {}) {
  const legacy = rows
    .filter((row) => row.id !== 'evt-39' && row.id !== 'evt-95')
    .map((row) => ({
      ...row,
      ...corrections[row.id],
      sources: cited[row.id] ?? [],
      date_precision: 'day',
    }));
  return [
    ...legacy,
    ...additions.map((entry) => ({
      id: `evt-editorial-${entry.id}`,
      date: entry.date,
      date_precision: entry.precision ?? 'day',
      title: entry.title,
      description: entry.description,
      type: entry.type,
      sources: entry.sources,
      entities: [],
      significance_score: 'high',
      file_path: null,
      is_curated: true,
      related_document: null,
      support: { evidence_count: 0, document_count: 0, media_count: 0, top_documents: [] },
    })),
  ]
    .filter(
      ({ date }) =>
        (!filters.startDate || date >= filters.startDate) &&
        (!filters.endDate || date <= filters.endDate),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
