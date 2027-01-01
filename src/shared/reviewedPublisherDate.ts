export type ReviewedPublisherDate = { precision: 'day' | 'month'; value: string };

/** Only screened publisher editions with explicit date metadata participate. Legacy dates are unchanged. */
export function hasReviewedPublisherDateMetadata(valueMetadata: unknown): boolean {
  if (!valueMetadata || typeof valueMetadata !== 'object') return false;
  const metadata = valueMetadata as Record<string, unknown>;
  return (
    (metadata.archive_record_kind === 'official_publisher_privacy_screened_reading_copy' ||
      metadata.archive_record_kind === 'official_report_privacy_screened_reading_copy') &&
    ('publisher_date' in metadata || 'publisher_date_precision' in metadata)
  );
}

/** Parse a source calendar date without interpreting a timestamp or converting timezones. */
export function readReviewedPublisherDate(valueMetadata: unknown): ReviewedPublisherDate | null {
  if (!hasReviewedPublisherDateMetadata(valueMetadata)) return null;
  const metadata = valueMetadata as Record<string, unknown>;
  const value = metadata.publisher_date;
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(value);
  if (!match || Number(match[1]) < 1) return null;
  if (metadata.publisher_date_precision === 'month' && !match[3])
    return { precision: 'month', value };
  if (metadata.publisher_date_precision !== 'day' || !match[3]) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1] ? { precision: 'day', value } : null;
}
