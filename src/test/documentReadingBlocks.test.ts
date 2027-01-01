import { describe, expect, it } from 'vitest';
import { getDocumentReadingBlocks } from '../client/utils/documentReadingBlocks';

function blocks(text: string) {
  const result = getDocumentReadingBlocks(text);
  expect(result.map((b) => text.slice(b.start, b.end)).join('')).toBe(text);
  return result.map((b) => ({ kind: b.kind, text: text.slice(b.start, b.end) }));
}

describe('document reading presentation', () => {
  it('retains page references and deduplicates variant-case running heading visually', () => {
    const input =
      'Original source page 4\nDISCLAIMER & DISCLOSURES\nDisclaimer & Disclosures\n' +
      'The committee reviewed the circumstances stated in the following material, including\n' +
      'documents submitted by the relevant public bodies and evidence made available to\n' +
      'its members.\nThis report describes the conclusions reached by the committee during its inquiry and\n' +
      'the circumstances surrounding the investigation and its recommendations.\n';
    const result = blocks(input);
    expect(result.map((b) => b.kind)).toEqual([
      'page',
      'running-heading',
      'heading',
      'paragraph',
      'paragraph',
    ]);
    expect(result[3].text).toContain('including\ndocuments');
  });

  it('preserves empty paragraph boundaries, quotation marks, hyphenation and redactions', () => {
    const input =
      'These remarks contain an exact quotation of the submitted transcript, “with a\n' +
      'hard-wrapped line and a well-\nknown term”, plus [REDACTED].\n\n' +
      'The subsequent testimony is reproduced as submitted without any substitutions.\n';
    const result = blocks(input);
    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'space', text: '\n' }),
        expect.objectContaining({
          kind: 'paragraph',
          text: expect.stringContaining('well-\nknown'),
        }),
      ]),
    );
  });

  it('retains poetry, addresses, table alignments, list markers and quoted lines', () => {
    const input =
      'A poem\nWith no assumption\nAbout its form\n\n' +
      'Item   Amount\nPaper  12\n\n' +
      '1. First item\n   Continued list text\n2. Second item\n\n' +
      '> exact quote\n> next line\n';
    const result = blocks(input);
    expect(result).toEqual(
      expect.arrayContaining([
        { kind: 'preformatted', text: 'A poem\nWith no assumption\nAbout its form\n' },
        { kind: 'table', text: 'Item   Amount\nPaper  12\n' },
        { kind: 'quote', text: '> exact quote\n> next line\n' },
      ]),
    );
    expect(result.filter((b) => b.kind === 'list')).toHaveLength(2);
  });

  it('preserves CRLF and does not invent paragraph break for wide terminal lines', () => {
    const input =
      'This sentence fills the full line width and ends in punctuation.\r\n' +
      'A second sentence starts on the next line, as occurs in a PDF.\r\n';
    expect(blocks(input)).toEqual([{ kind: 'paragraph', text: input }]);
  });
});

it('creates exact source table cells and separates flattened contents entries', () => {
  const table = 'Item   Amount\nPaper  12\n';
  const [block] = getDocumentReadingBlocks(table);
  expect(block.kind).toBe('table');
  expect(block.cells?.map((row) => row.map((cell) => table.slice(cell.start, cell.end)))).toEqual([
    ['Item   ', 'Amount\n'],
    ['Paper  ', '12\n'],
  ]);
  const text =
    'Original source page 2\nT A B L E O F C O N T E N T S First entry . . 3 Second entry . . 4\n\nOriginal source page 3\nFirst entry\n';
  const result = blocks(text);
  expect(result.filter((b) => b.kind === 'toc' && /entry/.test(b.text))).toHaveLength(2);
  expect(result.filter((b) => b.kind === 'heading')).toHaveLength(1);
});

it('rejoins an unfinished lowercase wrap only in the same prose region', () => {
  const source =
    'A source paragraph has an unfinished sentence that continues through the\n\nnext captured line and reaches a complete ending.\n';
  expect(blocks(source)).toEqual([{ kind: 'paragraph', text: source }]);
});

it('keeps a lowercase source fragment after omitted page positions separate', () => {
  const source =
    'Original source page 4\nThe previous retained passage ends before the complete\n\nOriginal source page 8\nremaining source fragment from an omitted intervening page.\n';
  const result = blocks(source);
  expect(result.filter((b) => b.kind === 'continuation')).toEqual([
    { kind: 'continuation', text: 'remaining source fragment from an omitted intervening page.\n' },
  ]);
  expect(result.filter((b) => b.kind === 'page')).toHaveLength(2);
});
