import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OfficialReleaseIndex } from '../client/components/documents/OfficialReleaseIndex';

describe('OfficialReleaseIndex', () => {
  it('renders all official numbered release links without archive data or a search response', () => {
    const html = renderToStaticMarkup(<OfficialReleaseIndex />);
    const urls = Array.from(
      html.matchAll(
        /href="(https:\/\/www\.justice\.gov\/epstein\/doj-disclosures\/data-set-\d+-files)"/g,
      ),
      (match) => match[1],
    );
    expect(urls).toEqual(
      Array.from(
        { length: 12 },
        (_, index) => `https://www.justice.gov/epstein/doj-disclosures/data-set-${index + 1}-files`,
      ),
    );
    expect(html).toContain('The DOJ may ask you to confirm your age.');
  });
});
