export const DOCUMENT_READING_FORMAT_VERSION = 2;

export interface DocumentReadingBlock {
  level?: 2 | 3;
  depth?: number;
  pageNumber?: number;
  cells?: { start: number; end: number }[][];
  start: number;
  end: number;
  kind:
    | 'paragraph'
    | 'heading'
    | 'page'
    | 'running-heading'
    | 'header'
    | 'quote'
    | 'list'
    | 'table'
    | 'toc'
    | 'reviewed-toc'
    | 'continuation'
    | 'toc-artifact'
    | 'preformatted'
    | 'space';
}

/**
 * Presentation only: ranges partition the exact source text so annotations, citations,
 * and copy/selection offsets still address the original. Err on the side of preserving
 * ambiguous line breaks; never rewrite OCR characters, punctuation or redactions.
 */
export function getDocumentReadingBlocks(text: string): DocumentReadingBlock[] {
  type Line = { start: number; end: number; raw: string; value: string };
  const lines: Line[] = [];
  for (const match of text.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g)) {
    if (!match[0]) continue;
    const raw = match[0].replace(/(?:\r\n|\r|\n)$/, '');
    lines.push({ start: match.index, end: match.index + match[0].length, raw, value: raw.trim() });
  }

  const pageMarker = /^(?:Original source page|Page)\s+\d+(?:\s+of\s+\d+)?$/i;
  const footer = /^(?:[A-Z][A-Z\s&’'-]+\s*\|\s*[A-Z][A-Z\s&’'-]+(?:\s+\d+)?|\d+)$/;
  const header = /^(?:From|To|Cc|Bcc|Sent|Date|Subject):/i;
  const quoted = /^(?:>|On .+wrote:|-{2,}\s*(?:Original|Forwarded) message)/i;
  const list = /^(?:[-*•▪‣]|\d+[.)]|\([a-z0-9]+\)|[a-z][.)])\s+/i;
  const tabular = /\S(?:\t| {2,})\S|(?:\.\s*){3,}|^\.?\s*\d+\s*$|^\.$/;
  const terminal = /[.!?](?:["'”’)\]]+)?$/;
  const isAllCaps = (value: string) =>
    value.length <= 110 &&
    /[A-Z]{2}/.test(value) &&
    !/[a-z]/.test(value) &&
    !terminal.test(value) &&
    !tabular.test(value);
  const headingKey = (value: string) => value.toLocaleLowerCase('en').replace(/\s+/g, ' ').trim();
  const blocks: DocumentReadingBlock[] = [];
  let inToc = false;
  let headingLevel: 2 | 3 = 2;
  const tocPrefix = /^T\s*A\s*B\s*L\s*E\s*O\s*F\s*C\s*O\s*N\s*T\s*E\s*N\s*T\s*S/i;
  const isTocTitle = /^(?:table of contents|contents|what.s in this report)$/i;
  const dotted = /(?:\.\s*){3,}/;
  const tableColumns = /\S(?:\t+| {2,})\S/;
  const isTitleCase = (value: string) => {
    const words = value.split(/\s+/);
    return (
      value.length <= 90 &&
      words.length >= 2 &&
      words.length <= 12 &&
      !terminal.test(value) &&
      /^[A-Z]/.test(value) &&
      words.filter((w) => /^[A-Z]/.test(w)).length >= Math.ceil(words.length * 0.66)
    );
  };
  let group: Line[] = [];
  let groupKind: DocumentReadingBlock['kind'] | undefined;

  const push = (group: Line[], kind: DocumentReadingBlock['kind']) => {
    if (!group.length) return;
    const block: DocumentReadingBlock = {
      start: group[0].start,
      end: group[group.length - 1].end,
      kind,
    };
    if (kind === 'heading') block.level = headingLevel;
    if (kind === 'list')
      block.depth = Math.min(
        3,
        Math.floor((group[0].raw.length - group[0].raw.trimStart().length) / 2),
      );
    if (kind === 'table') {
      block.cells = group.map((line) => {
        const cells: { start: number; end: number }[] = [];
        let start = line.start;
        for (const match of line.raw.matchAll(/\t+| {2,}/g)) {
          const end = line.start + match.index + match[0].length;
          if (end > start && line.raw.slice(start - line.start, end - line.start).trim()) {
            cells.push({ start, end });
            start = end;
          }
        }
        cells.push({ start, end: line.end });
        return cells;
      });
      // A single apparent row or inconsistent columns may be prose or a form.
      if (
        block.cells.length < 2 ||
        block.cells[0].length < 2 ||
        block.cells.some((row) => row.length !== block.cells![0].length)
      ) {
        block.kind = 'preformatted';
        delete block.cells;
      }
    }
    if (kind === 'toc') {
      const value = text.slice(block.start, block.end);
      let cursor = 0;
      const title = value.match(tocPrefix);
      if (title && title[0].length) {
        blocks.push({
          start: block.start,
          end: block.start + title[0].length,
          kind: 'heading',
          level: 2,
        });
        cursor = title[0].length;
      }
      // PDF generators can flatten an entire contents page into a continuous stream.
      // Break only at explicit dot-leader/page-number sequences, retaining unattached
      // page numbers and uncertain ordering rather than inferring an association.
      for (const match of value.matchAll(/(?:\.\s*){2,}\d{1,4}(?=\s|$)/g)) {
        const end = match.index + match[0].length;
        if (end <= cursor) continue;
        blocks.push({ start: block.start + cursor, end: block.start + end, kind: 'toc' });
        cursor = end;
      }
      if (cursor < value.length) {
        blocks.push({ start: block.start + cursor, end: block.end, kind: 'toc' });
      }
    } else blocks.push(block);
  };

  const flush = () => {
    if (!group.length || !groupKind) return;
    if (groupKind !== 'paragraph' || group.length === 1) {
      push(group, groupKind);
    } else {
      // Look for evidence of justified/narrow-column prose, not just any multiline
      // passage: short verse, addresses, signatures, and aligned text keep their lines.
      const widths = group.map((line) => line.value.length).sort((a, b) => a - b);
      const typical = widths[Math.floor(widths.length * 0.7)];
      const longLines = group.filter(
        (line) => line.value.length >= Math.max(45, typical * 0.72),
      ).length;
      if (
        typical < 45 ||
        (longLines < Math.min(2, group.length) &&
          !group.slice(1).some((line) => /^[a-z]/.test(line.value)))
      ) {
        push(group, 'preformatted');
      } else {
        let cursor = 0;
        for (let i = 1; i < group.length; i++) {
          const previous = group[i - 1].value;
          const next = group[i].value;
          // A substantially short, sentence-ending line followed by a fresh sentence
          // is evidence of a paragraph break even when PDF extraction lost the blank.
          if (
            terminal.test(previous) &&
            previous.length < typical * 0.76 &&
            /^[A-Z“"‘(]/.test(next)
          ) {
            push(group.slice(cursor, i), 'paragraph');
            cursor = i;
          }
        }
        push(group.slice(cursor), 'paragraph');
      }
    }
    group = [];
    groupKind = undefined;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const value = line.value;
    const next = lines[i + 1]?.value || '';
    const previous = lines[i - 1]?.value || '';
    let kind: DocumentReadingBlock['kind'] = 'paragraph';
    if (!value) {
      kind = 'space';
      inToc = false;
    } else if (pageMarker.test(value)) {
      kind = 'page';
      inToc = false;
    } else if (
      tocPrefix.test(value) &&
      !isTocTitle.test(value) &&
      !/^tableofcontents$/i.test(value.replace(/\s/g, ''))
    ) {
      kind = 'toc';
      inToc = true;
    } else if (isTocTitle.test(value) || /^tableofcontents$/i.test(value.replace(/\s/g, ''))) {
      kind = 'heading';
      inToc = true;
    } else if (inToc && !footer.test(value)) kind = 'toc';
    else if (dotted.test(value) && /\d+$/.test(value)) kind = 'toc';
    else if (tableColumns.test(line.raw) && !list.test(value)) kind = 'table';
    else if (footer.test(value)) kind = 'preformatted';
    else if (header.test(value)) kind = 'header';
    else if (quoted.test(value)) kind = 'quote';
    else if (list.test(value)) kind = 'list';
    else if (tabular.test(line.raw) || /^\s{2,}\S/.test(line.raw)) kind = 'preformatted';
    else if (isAllCaps(value) && next && value !== next && headingKey(value) === headingKey(next)) {
      // Retain a redundant case-only running header in the exact source DOM, but don't
      // repeat the same section title in the reading presentation.
      kind = 'running-heading';
    } else if (
      isAllCaps(value) ||
      (previous && isAllCaps(previous) && headingKey(previous) === headingKey(value))
    ) {
      kind = 'heading';
    } else if (
      isTitleCase(value) &&
      next.length >= 45 &&
      (!previous || pageMarker.test(previous) || isAllCaps(previous))
    ) {
      kind = 'heading';
    }

    // Wrapped list continuations remain in their original list block. A new marker or
    // a clearly separate paragraph is not part of the preceding item.
    if (
      kind === 'paragraph' &&
      groupKind === 'list' &&
      group.length &&
      !terminal.test(group[group.length - 1].value)
    )
      kind = 'list';
    if (
      groupKind !== kind ||
      kind === 'page' ||
      kind === 'heading' ||
      kind === 'running-heading' ||
      (kind === 'list' && list.test(value))
    )
      flush();
    if (kind === 'heading')
      headingLevel =
        /^\d+\.\d+|^[a-z][.)]\s/i.test(value) || (isTitleCase(value) && !isAllCaps(value)) ? 3 : 2;
    groupKind = kind;
    group.push(line);
  }
  flush();
  // Lowercase-starting prose is usually a lost line/page boundary. Only join
  // when the immediately prior prose is clearly unfinished, in the same source
  // region; otherwise explicitly present it as a continuation fragment.
  const coherent: DocumentReadingBlock[] = [];
  for (const block of blocks) {
    const value = text.slice(block.start, block.end).trimStart();
    if (block.kind === 'paragraph' && /^[a-z]/.test(value)) {
      const preceding = coherent[coherent.length - 1];
      const prior = preceding?.kind === 'space' ? coherent[coherent.length - 2] : preceding;
      if (
        prior?.kind === 'paragraph' &&
        !terminal.test(text.slice(prior.start, prior.end).trimEnd()) &&
        /^\s*$/.test(text.slice(prior.end, block.start))
      ) {
        if (preceding?.kind === 'space') coherent.pop();
        prior.end = block.end;
        continue;
      }
      coherent.push({ ...block, kind: 'continuation' });
    } else coherent.push(block);
  }
  return coherent;
}
