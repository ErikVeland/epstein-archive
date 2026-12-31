import { describe, expect, it } from 'vitest';
import { buildMediaReviewContext } from '../shared/mediaReviewContext';

describe('media review source context', () => {
  it('renders structured review paragraphs and deduplicates named clickable sources', () => {
    const result = buildMediaReviewContext(
      'Old description. Sources: https://example.com/fact-check; https://example.org/report.',
      {
        provenance: {
          status: 'fact_checked_not_authentic',
          sources: [
            {
              url: 'https://example.com/fact-check',
              publisher: 'Fact check',
              title: 'Matching image',
            },
          ],
        },
        fact_check_sources: [
          { url: 'https://example.com/fact-check', publisher: 'Duplicate' },
          { url: 'javascript:alert(1)', publisher: 'Invalid' },
          { url: 'https://user:password@example.net/report', publisher: 'Invalid' },
        ],
        review_summary: [
          'Matching image was investigated.',
          'Original provenance not established.',
        ],
      },
    );
    expect(result.paragraphs).toEqual([
      'Matching image was investigated.',
      'Original provenance not established.',
    ]);
    expect(result.sources.map((source) => [source.url, source.publisher])).toEqual([
      ['https://example.com/fact-check', 'Fact check'],
      ['https://example.org/report', 'example.org'],
    ]);
    expect(result.unresolved).toBe(false);
  });

  it('distinguishes an authentic image with misleading context from fabricated imagery', () => {
    const result = buildMediaReviewContext('Benign fixture.', {
      provenance: { status: 'misleading_context' },
      reviewVerdict: 'misleading_context',
    });
    expect(result.misleadingContext).toBe(true);
    expect(result.unresolved).toBe(false);
  });

  it('keeps unresolved provenance distinct and removes legacy URL walls', () => {
    const result = buildMediaReviewContext(
      'The creator and origin are not established. Sources: https://example.com/check',
      { provenance: { status: 'unresolved' } },
    );
    expect(result.unresolved).toBe(true);
    expect(result.paragraphs).toEqual(['The creator and origin are not established.']);
    expect(result.sources).toHaveLength(1);
  });
});
