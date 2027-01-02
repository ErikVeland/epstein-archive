/** Source-page citations are reviewed separately from reading-copy text offsets. */
export const ZORRO_ORIGINAL_DOCUMENT_ID = '1429932';
export const ZORRO_ORIGINAL_SHA256 =
  'dc09c11c04140a7888626971cabc797fa6ededef98b92f7fdb62b5254b3815e8';
export const ZORRO_ORIGINAL_URL =
  'https://www.nmtruthcommission.com/s/HR1_Final-Report_COMPLETE_v51.pdf';
export interface OriginalSourceEntityCitation {
  id: string;
  name: string;
  entityType: string;
  count: number;
  pages: number[];
  context: string;
}
interface ReviewedCitation extends OriginalSourceEntityCitation {
  canonicalName: string;
}
// Explicitly reviewed and authorised name-only matches against the immutable original.
// Counts are literal full-name matches, not reading-copy offsets or allegations.
const reviewed: ReviewedCitation[] = [
  {
    id: '9',
    canonicalName: 'Prince Andrew',
    name: 'Andrew Mountbatten-Windsor (Prince Andrew)',
    entityType: 'Person',
    count: 21,
    pages: [33, 88, 89, 90, 114, 118, 127, 231, 242, 243],
    context:
      'Named in the Commission report; context varies by page. A mention does not establish wrongdoing.',
  },
  {
    id: '484242',
    canonicalName: 'Naomi Judd',
    name: 'Naomi Judd',
    entityType: 'Person',
    count: 1,
    pages: [88],
    context: 'Reported witness recollection on page 88; not an adjudicated finding.',
  },
  {
    id: '487131',
    canonicalName: 'Jack Horner',
    name: 'Jack Horner',
    entityType: 'Person',
    count: 10,
    pages: [27, 36, 88, 94, 95, 96, 98, 269],
    context: 'Professional and research context; page 88 includes reported recollections.',
  },
  {
    id: '29181',
    canonicalName: 'Geoffrey West',
    name: 'Geoffrey West',
    entityType: 'Person',
    count: 8,
    pages: [27, 243, 267, 273, 275, 279, 286],
    context: 'Professional and research context.',
  },
  {
    id: '16244',
    canonicalName: 'Leon Black',
    name: 'Leon Black',
    entityType: 'Person',
    count: 8,
    pages: [43, 87, 293, 303, 304, 305],
    context:
      'Page 87 reports group plans to visit or confirmed stays, not an individual visit finding.',
  },
  {
    id: '10403',
    canonicalName: 'Sultan Bin Sulayem',
    name: 'Sultan bin Sulayem',
    entityType: 'Person',
    count: 2,
    pages: [87, 236],
    context:
      'Page 87 reports group plans to visit or confirmed stays, not an individual visit finding.',
  },
  {
    id: '10233',
    canonicalName: 'Steve Hanson',
    name: 'Steve Hanson',
    entityType: 'Person',
    count: 1,
    pages: [87],
    context:
      'Page 87 reports group plans to visit or confirmed stays, not an individual visit finding.',
  },
  {
    id: '4',
    canonicalName: 'Bill Clinton',
    name: 'Bill Clinton',
    entityType: 'Person',
    count: 7,
    pages: [82, 86, 111, 114, 117, 128, 228],
    context:
      'Page 82 references flight records, not proof of a ranch visit; other pages contain attributed accounts.',
  },
  {
    id: '18794',
    canonicalName: 'Soon Yi',
    name: 'Soon-Yi Previn',
    entityType: 'Person',
    count: 3,
    pages: [36, 82, 99],
    context: 'Referenced in report accounts; a mention is not a finding.',
  },
  {
    id: '57384',
    canonicalName: 'Daniel Hillis',
    name: 'Daniel Hillis',
    entityType: 'Person',
    count: 4,
    pages: [82, 91, 92],
    context: 'Page 82 references flight records, not proof of a ranch visit.',
  },
  {
    id: '11182',
    canonicalName: 'Joshua Cooper Ramo',
    name: 'Joshua Cooper Ramo',
    entityType: 'Person',
    count: 6,
    pages: [77, 82, 89, 133],
    context: 'Page 82 references flight records, not proof of a ranch visit.',
  },
  {
    id: '19656',
    canonicalName: 'Ed Boyden',
    name: 'Ed Boyden',
    entityType: 'Person',
    count: 2,
    pages: [82, 94],
    context: 'Page 82 references flight records, not proof of a ranch visit.',
  },
  {
    id: '199434',
    canonicalName: 'Greg Wyler',
    name: 'Greg Wyler',
    entityType: 'Person',
    count: 3,
    pages: [54, 82],
    context: 'Page 82 references flight records, not proof of a ranch visit.',
  },
  {
    id: '3',
    canonicalName: 'Donald Trump',
    name: 'Donald Trump',
    entityType: 'Person',
    count: 5,
    pages: [103, 114, 118, 126, 146],
    context:
      'Named in the Commission report; context varies by page. A mention does not establish wrongdoing.',
  },
  {
    id: '12',
    canonicalName: 'Les Wexner',
    name: 'Leslie Wexner',
    entityType: 'Person',
    count: 4,
    pages: [43, 102, 128, 312],
    context:
      'Named in the Commission report; context varies by page. A mention does not establish wrongdoing.',
  },
  {
    id: '68457',
    canonicalName: 'Gary King',
    name: 'Gary King',
    entityType: 'Person',
    count: 46,
    pages: [
      25, 34, 35, 36, 37, 46, 128, 224, 247, 248, 249, 250, 251, 252, 253, 254, 255, 256, 257, 258,
      259, 260, 261, 262,
    ],
    context: 'Former New Mexico attorney general; official and historical context.',
  },
  {
    id: '565639',
    canonicalName: 'Bruce King',
    name: 'Bruce King',
    entityType: 'Person',
    count: 15,
    pages: [25, 32, 35, 36, 45, 46, 48, 247, 248, 252],
    context: 'Former New Mexico governor; historical and official context.',
  },
  {
    id: '9864',
    canonicalName: 'Darren Indyke',
    name: 'Darren Indyke',
    entityType: 'Person',
    count: 21,
    pages: [27, 59, 63, 64, 65, 66, 145, 163, 203, 204, 227, 249, 255, 302, 303, 321],
    context: 'Legal and estate-administration context.',
  },
  {
    id: '9953',
    canonicalName: 'Richard Kahn',
    name: 'Richard Kahn',
    entityType: 'Person',
    count: 22,
    pages: [27, 28, 56, 58, 60, 64, 65, 73, 74, 79, 162, 203, 204, 227, 255, 256, 258, 303, 321],
    context: 'Legal and estate-administration context.',
  },
  {
    id: '62',
    canonicalName: 'Sarah Kellen',
    name: 'Sarah Kellen',
    entityType: 'Person',
    count: 14,
    pages: [28, 67, 68, 74, 77, 81, 83, 87, 102, 117, 122, 175, 234],
    context:
      'Named in the Commission report; context varies by page. A mention does not establish wrongdoing.',
  },
  {
    id: '54',
    canonicalName: 'Nadia Marcinkova',
    name: 'Nadia Marcinkova',
    entityType: 'Person',
    count: 4,
    pages: [68, 81, 83, 234],
    context:
      'Named in the Commission report; context varies by page. A mention does not establish wrongdoing.',
  },
  {
    id: '18518',
    canonicalName: 'Jean Luc Brunel',
    name: 'Jean-Luc Brunel',
    entityType: 'Person',
    count: 1,
    pages: [85],
    context:
      'Named in the Commission report; context varies by page. A mention does not establish wrongdoing.',
  },
  {
    id: '1',
    canonicalName: 'Jeffrey Epstein',
    name: 'Jeffrey Epstein',
    entityType: 'Person',
    count: 110,
    pages: [
      1, 3, 4, 6, 7, 12, 14, 16, 17, 20, 29, 30, 31, 36, 42, 43, 44, 45, 59, 67, 69, 70, 72, 79, 82,
      85, 90, 92, 95, 99, 110, 113, 133, 142, 151, 156, 172, 175, 176, 180, 191, 193, 194, 195, 196,
      199, 200, 201, 221, 224, 226, 228, 229, 235, 237, 244, 246, 249, 258, 259, 260, 263, 264, 266,
      269, 270, 274, 275, 278, 288, 289, 293, 297, 298, 310, 319, 320, 323, 324, 325,
    ],
    context: 'Subject of the Commission report; source pages are literal full-name references.',
  },
  {
    id: '2',
    canonicalName: 'Ghislaine Maxwell',
    name: 'Ghislaine Maxwell',
    entityType: 'Person',
    count: 37,
    pages: [
      6, 33, 39, 47, 63, 65, 70, 78, 79, 102, 105, 107, 114, 127, 133, 175, 182, 197, 206, 208, 221,
      259, 274, 277, 278, 281, 294, 296, 299, 301,
    ],
    context: 'Named in the Commission report; the citations identify exact full-name occurrences.',
  },
  {
    id: '7',
    canonicalName: 'Bill Richardson',
    name: 'Bill Richardson',
    entityType: 'Person',
    count: 37,
    pages: [
      26, 27, 32, 33, 36, 37, 82, 88, 127, 146, 177, 178, 224, 226, 227, 228, 230, 236, 237, 240,
    ],
    context:
      'Former New Mexico governor; source references include official and historical context.',
  },
  {
    id: '13764',
    canonicalName: 'Woody Allen',
    name: 'Woody Allen',
    entityType: 'Person',
    count: 11,
    pages: [36, 82, 88, 91, 99, 238],
    context: 'Page 88 includes reported witness recollections, not an adjudicated finding.',
  },
  {
    id: '19',
    canonicalName: 'Peter Thiel',
    name: 'Peter Thiel',
    entityType: 'Person',
    count: 1,
    pages: [87],
    context:
      'Page 87 reports group plans to visit or confirmed stays, not an individual visit finding.',
  },
  {
    id: '10707',
    canonicalName: 'Reid Hoffman',
    name: 'Reid Hoffman',
    entityType: 'Person',
    count: 1,
    pages: [87],
    context:
      'Page 87 reports group plans to visit or confirmed stays, not an individual visit finding.',
  },
  {
    id: '565638',
    canonicalName: 'Michael Bay',
    name: 'Michael Bay',
    entityType: 'Person',
    count: 1,
    pages: [88],
    context: 'Reported witness recollection on page 88; not an adjudicated finding.',
  },
];
/** One comparable original-source count per canonical identity; stable deterministic ordering. */
export function sortOriginalSourceEntityCitations(
  citations: OriginalSourceEntityCitation[],
): OriginalSourceEntityCitation[] {
  const byId = new Map(citations.map((citation) => [citation.id, citation]));
  return Array.from(byId.values()).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id),
  );
}
export function originalSourceEntityCandidateIds(): string[] {
  return reviewed.map((x) => x.id);
}
export function projectOriginalSourceEntityCitations(
  documentId: string,
  originalSha: unknown,
  identities: Array<{ id: string; name: string }>,
): OriginalSourceEntityCitation[] {
  if (documentId !== ZORRO_ORIGINAL_DOCUMENT_ID || originalSha !== ZORRO_ORIGINAL_SHA256) return [];
  const identitiesById = new Map(identities.map((x) => [x.id, x.name]));
  return sortOriginalSourceEntityCitations(
    reviewed
      .filter((x) => identitiesById.get(x.id) === x.canonicalName)
      .map(({ canonicalName: _canonicalName, ...x }) => x),
  );
}
/** Only reconstruct the reviewed manifest; never pass caller-supplied context or offsets through the DTO. */
export function validatedOriginalSourceEntityCitations(
  values: unknown[],
): OriginalSourceEntityCitation[] {
  const ids = new Set(
    values
      .filter(
        (value): value is { id: string; name: string } =>
          !!value &&
          typeof value === 'object' &&
          typeof (value as { id?: unknown }).id === 'string' &&
          typeof (value as { name?: unknown }).name === 'string',
      )
      .filter((value) => reviewed.some((x) => x.id === value.id && x.name === value.name))
      .map((value) => value.id),
  );
  return sortOriginalSourceEntityCitations(
    reviewed.filter((x) => ids.has(x.id)).map(({ canonicalName: _canonicalName, ...x }) => x),
  );
}
/** PDF fragment is a physical source-page locator, not a website hash route. */
export function originalSourcePageUrl(page: number): string {
  if (!Number.isInteger(page) || page < 1 || page > 332) throw new Error('Invalid source page');
  return ZORRO_ORIGINAL_URL + '#page=' + page;
}

/** Same-site document reader route; the external publisher action remains separate. */
export function originalSourceViewerUrl(page: number): string {
  if (!Number.isInteger(page) || page < 1 || page > 332) throw new Error('Invalid source page');
  return `/documents/${ZORRO_ORIGINAL_DOCUMENT_ID}?modalTab=viewer&viewMode=pdf&page=${page}&sourceCitation=original`;
}
