import type { DocumentReadingBlock } from './documentReadingBlocks';

/**
 * The screened report's PDF text layer interleaves the contents column's page
 * numbers and dot leaders. This reviewed transcription of the visible contents
 * labels/page references restores its section hierarchy without altering (or
 * adding to) the source text used for annotations. Only retained pages link.
 */
export const ZORRO_CONTENTS: ReadonlyArray<readonly [string, number, number]> = [
  ['Disclaimer & Disclosures', 4, 0],
  ['Summary', 6, 0],
  ['Introduction', 12, 0],
  ['HR 1 Establishes the New Mexico Survivors’ Truth Commission', 13, 1],
  ['The Work of the Commission', 15, 1],
  ['Timeline', 32, 0],
  ['Findings of the Commission’s Investigation', 42, 0],
  ['Background on Jeffrey Epstein', 42, 1],
  ['Epstein’s Wealth and Networks', 42, 2],
  ['Epstein in New Mexico', 45, 1],
  ['Epstein’s Acquisition of Ranch Land and Leases in Southern Santa Fe County', 45, 2],
  ['Epstein’s Improvements to Zorro Ranch', 52, 2],
  ['Zorro Ranch’s Operations', 58, 2],
  ['Personnel', 62, 2],
  ['Epstein’s New Mexico Guests', 80, 2],
  ['Evidence and Analysis Concerning the Substantive Topics of Interest to the Commission', 102, 1],
  ['Recruitment, Trafficking, Grooming, and Abuse', 102, 2],
  ['Institutional Failures', 137, 2],
  ['Medical and Scientific Improprieties', 264, 2],
  ['Financial Crimes and Irregularities', 292, 2],
  ['Conclusions and Recommendations', 323, 0],
  ['Attachment 1', 329, 0],
];

function titlePattern(title: string): RegExp {
  return new RegExp(
    title
      .split(/\s+/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('\\s+'),
  );
}

export function applyReviewedContents(
  documentId: string,
  text: string,
  original: DocumentReadingBlock[],
): DocumentReadingBlock[] {
  if (documentId !== '1429932') return original;
  const marker = 'Original source page 3\n';
  const markerStart = text.indexOf(marker);
  const start = markerStart + marker.length;
  const end = text.indexOf('Original source page 4\n', start);
  if (markerStart < 0 || end < start) return original;
  const page = text.slice(start, end);
  const title = /^T\s*A\s*B\s*L\s*E\s*O\s*F\s*C\s*O\s*N\s*T\s*E\s*N\s*T\s*S/i.exec(page);
  if (!title) return original;
  // Guard the original extracted page-number multiset: never invent a number
  // if a different revision or materially different source text is presented.
  const numbers = [...page.matchAll(/(?:\.\s*)+(\d{1,4})(?=\s|$)/g)].map((match) =>
    Number(match[1]),
  );
  const expected = ZORRO_CONTENTS.map((row) => row[1]);
  if (
    numbers.length !== expected.length ||
    numbers.sort((a, b) => a - b).join(',') !== expected.sort((a, b) => a - b).join(',')
  )
    return original;
  const blocks: DocumentReadingBlock[] = [];
  let cursor = 0;
  const insert = (
    from: number,
    to: number,
    kind: DocumentReadingBlock['kind'],
    extra: Partial<DocumentReadingBlock> = {},
  ) => {
    if (to > from) blocks.push({ start: start + from, end: start + to, kind, ...extra });
  };
  insert(0, title[0].length, 'heading', { level: 2 });
  cursor = title[0].length;
  const subtitle = titlePattern('What’s in This Report').exec(page.slice(cursor));
  if (!subtitle) return original;
  const subtitleStart = cursor + subtitle.index;
  insert(cursor, subtitleStart, 'toc-artifact');
  insert(subtitleStart, subtitleStart + subtitle[0].length, 'heading', { level: 3 });
  cursor = subtitleStart + subtitle[0].length;
  for (const [label, number, depth] of ZORRO_CONTENTS) {
    const match = titlePattern(label).exec(page.slice(cursor));
    if (!match) return original;
    const from = cursor + match.index;
    insert(cursor, from, 'toc-artifact');
    insert(from, from + match[0].length, 'reviewed-toc', { pageNumber: number, depth });
    cursor = from + match[0].length;
  }
  const footer = /NM\s+SURVIVORS TRUTH COMMISSION\s*\|\s*FINAL REPORT\s+3/.exec(page.slice(cursor));
  if (!footer) return original;
  const footerStart = cursor + footer.index;
  insert(cursor, footerStart, 'toc-artifact');
  insert(footerStart, footerStart + footer[0].length, 'preformatted');
  insert(footerStart + footer[0].length, page.length, 'space');
  // The exact source remains in its original order. The labelled rows use
  // presentation-generated page numbers, while the original tokens stay hidden
  // in their source ranges for annotation offset accounting.
  return [
    ...original.filter((block) => block.end <= start),
    ...blocks,
    ...original.filter((block) => block.start >= end),
  ];
}
