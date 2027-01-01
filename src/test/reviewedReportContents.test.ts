import { describe, expect, it } from 'vitest';
import { getDocumentReadingBlocks } from '../client/utils/documentReadingBlocks';
import { applyReviewedContents, ZORRO_CONTENTS } from '../client/utils/reviewedReportContents';

const text =
  'Original source page 3\nTA B L E O F C O N T E N T S What’s in This Report ' +
  ZORRO_CONTENTS.map(([label, page]) => `${label} . . ${page}`).join(' ') +
  ' NM\nSURVIVORS TRUTH COMMISSION | FINAL REPORT 3\n\nOriginal source page 4\nDisclaimer & Disclosures\n';

describe('reviewed source contents', () => {
  it('restores 22 exact labels and the reviewed hierarchy without adding or moving source text', () => {
    const result = applyReviewedContents('1429932', text, getDocumentReadingBlocks(text));
    const toc = result.filter((b) => b.kind === 'reviewed-toc');
    expect(toc).toHaveLength(22);
    expect(toc.map((b) => [text.slice(b.start, b.end), b.pageNumber, b.depth])).toEqual(
      ZORRO_CONTENTS.map((row) => [...row]),
    );
    expect(result.map((b) => text.slice(b.start, b.end)).join('')).toBe(text);
  });
  it('does not apply a reviewed hierarchy to a different document or revised source', () => {
    const original = getDocumentReadingBlocks(text);
    expect(applyReviewedContents('999', text, original)).toBe(original);
    const changed = text.replace(
      'Disclaimer & Disclosures . . 4',
      'Disclaimer & Disclosures . . 99',
    );
    const changedOriginal = getDocumentReadingBlocks(changed);
    expect(applyReviewedContents('1429932', changed, changedOriginal)).toBe(changedOriginal);
  });
});
