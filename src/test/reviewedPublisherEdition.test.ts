import { describe, expect, it } from 'vitest';
import {
  reviewedPublisherEdition,
  reviewedPublisherMonth,
} from '../client/utils/reviewedPublisherEdition';
const metadata = {
  archive_record_kind: 'official_publisher_privacy_screened_reading_copy',
  source_page_count: 26,
  searchable_source_page_count: 2,
  withheld_source_page_count: 24,
  source_original_url: 'https://official.example/report',
  source_text_method: 'Verified publisher text',
};
describe('reviewed edition presentation', () => {
  it('shows exact coverage and explicit official source, not a complete original', () => {
    expect(reviewedPublisherEdition(metadata)).toEqual({
      total: 26,
      retained: 2,
      withheld: 24,
      partial: 0,
      partialPages: [],
      source: 'https://official.example/report',
      isOcr: false,
    });
  });
  it('fails closed for ordinary material, invalid counts, or unsafe source links', () => {
    expect(reviewedPublisherEdition({ ...metadata, archive_record_kind: 'ordinary' })).toBeNull();
    expect(reviewedPublisherEdition({ ...metadata, withheld_source_page_count: 25 })).toBeNull();
    expect(
      reviewedPublisherEdition({ ...metadata, source_original_url: 'javascript:alert(1)' })?.source,
    ).toBeNull();
  });
});

it('distinguishes partial retained pages from wholly withheld positions', () => {
  const partial = {
    ...metadata,
    retained_source_pages: [1, 26],
    partial_source_pages: [26],
    partial_source_page_count: 1,
  };
  expect(reviewedPublisherEdition(partial)).toMatchObject({
    retained: 2,
    withheld: 24,
    partial: 1,
    partialPages: [26],
  });
  expect(reviewedPublisherEdition({ ...partial, partial_source_pages: [25] })).toBeNull();
  expect(
    reviewedPublisherEdition({
      ...partial,
      partial_source_pages: [26, 26],
      partial_source_page_count: 2,
    }),
  ).toBeNull();
});
it('shows publisher month without inventing a day', () => {
  expect(
    reviewedPublisherMonth({
      ...metadata,
      publisher_date_precision: 'month',
      publisher_date: '2023-06',
    }),
  ).toBe('June 2023');
  expect(
    reviewedPublisherMonth({
      ...metadata,
      publisher_date_precision: 'month',
      publisher_date: '2023-06-01',
    }),
  ).toBeNull();
  expect(
    reviewedPublisherMonth({
      ...metadata,
      publisher_date_precision: 'day',
      publisher_date: '2023-06-01',
    }),
  ).toBeNull();
});
