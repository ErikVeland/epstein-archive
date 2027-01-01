import { describe, expect, it } from 'vitest';
import { mapDocumentDetailDto, mapDocumentListItemDto } from '../server/mappers/documentsDtoMapper';
import { reviewedPublisherDateLabel } from '../client/utils/reviewedPublisherEdition';

const metadata = {
  archive_record_kind: 'official_publisher_privacy_screened_reading_copy',
  source_page_count: 4,
  searchable_source_page_count: 4,
  withheld_source_page_count: 0,
  source_original_url: 'https://official.example/report',
};
const dateMetadata = (publisher_date: unknown, publisher_date_precision: unknown) => ({
  ...metadata,
  publisher_date,
  publisher_date_precision,
});
const both = (doc: Record<string, unknown>) => [
  mapDocumentListItemDto(doc).dateCreated,
  mapDocumentDetailDto(doc).dateCreated,
];

describe('reviewed publisher source calendar dates', () => {
  it('maps reviewed exact day metadata from a PostgreSQL Date without a calendar-day shift', () => {
    const meta = dateMetadata('2025-11-19', 'day');
    expect(both({ dateCreated: new Date('2025-11-19T00:00:00+10:00'), metadata: meta })).toEqual([
      '2025-11-19',
      '2025-11-19',
    ]);
    expect(reviewedPublisherDateLabel(meta)).toBe('19 November 2025');
  });
  it('maps an exact publisher day with a raw string representation without guessing timezones', () => {
    const meta = dateMetadata('2026-12-17', 'day');
    expect(both({ dateCreated: '2026-12-17 00:00:00', metadata: meta })).toEqual([
      '2026-12-17',
      '2026-12-17',
    ]);
    expect(reviewedPublisherDateLabel(meta)).toBe('17 December 2026');
  });
  it('does not manufacture a day for month-only publication', () => {
    const meta = dateMetadata('2023-06', 'month');
    expect(both({ dateCreated: new Date('2023-06-01'), metadata: meta })).toEqual([null, null]);
    expect(reviewedPublisherDateLabel(meta)).toBe('June 2023');
  });
  it.each([
    ['2026-02-29', 'day'],
    ['2026-04-31', 'day'],
    ['2026-12', 'day'],
    ['2026-12-01', 'month'],
    ['2026', 'year'],
    ['2026-12-17T00:00:00Z', 'day'],
    ['0000-01-01', 'day'],
    [null, 'unknown'],
  ])('does not promote malformed or unknown publication date %s (%s)', (value, precision) => {
    const meta = dateMetadata(value, precision);
    expect(both({ dateCreated: '2026-12-01', metadata: meta })).toEqual([null, null]);
    expect(reviewedPublisherDateLabel(meta)).toBeNull();
  });
  it('accepts a real leap day', () => {
    const meta = dateMetadata('2024-02-29', 'day');
    expect(both({ dateCreated: new Date('2024-02-29'), metadata: meta })).toEqual([
      '2024-02-29',
      '2024-02-29',
    ]);
    expect(reviewedPublisherDateLabel(meta)).toBe('29 February 2024');
  });
  it('preserves legacy documents and screened editions predating date precision metadata', () => {
    expect(both({ dateCreated: '1999-12-31' })).toEqual(['1999-12-31', '1999-12-31']);
    expect(both({ dateCreated: new Date('1999-12-31'), metadata: {} })).toEqual([null, null]);
    expect(both({ dateCreated: '1999-12-31', metadata })).toEqual(['1999-12-31', '1999-12-31']);
    expect(
      both({
        dateCreated: '1999-12-31',
        metadata: { ...dateMetadata('2025-11-19', 'day'), archive_record_kind: 'ordinary' },
      }),
    ).toEqual(['1999-12-31', '1999-12-31']);
    expect(reviewedPublisherDateLabel(metadata)).toBeNull();
  });
});
