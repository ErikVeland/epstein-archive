import { readReviewedPublisherDate } from '@shared/reviewedPublisherDate';

/** The file for a reviewed publisher edition is a screened derivative, not the original PDF. */
export function reviewedPublisherEdition(metadata: Record<string, unknown> | null | undefined) {
  if (
    !metadata ||
    ![
      'official_report_privacy_screened_reading_copy',
      'official_publisher_privacy_screened_reading_copy',
    ].includes(String(metadata.archive_record_kind))
  )
    return null;
  const total = Number(metadata.source_page_count);
  const retained = Number(metadata.searchable_source_page_count);
  const withheld = Number(metadata.withheld_source_page_count);
  if (
    ![total, retained, withheld].every(Number.isSafeInteger) ||
    total < 1 ||
    retained < 1 ||
    withheld < 0 ||
    retained + withheld !== total
  )
    return null;
  const partial =
    metadata.partial_source_page_count === undefined
      ? 0
      : Number(metadata.partial_source_page_count);
  const partialPages =
    metadata.partial_source_pages === undefined ? [] : metadata.partial_source_pages;
  const retainedPages = metadata.retained_source_pages;
  if (
    !Number.isSafeInteger(partial) ||
    partial < 0 ||
    partial > retained ||
    !Array.isArray(partialPages) ||
    partialPages.length !== partial ||
    new Set(partialPages).size !== partial ||
    partialPages.some(
      (page) =>
        !Number.isSafeInteger(page) ||
        page < 1 ||
        page > total ||
        !Array.isArray(retainedPages) ||
        !retainedPages.includes(page),
    )
  )
    return null;
  let source: string | null = null;
  try {
    const url = new URL(String(metadata.source_original_url || ''));
    if (url.protocol === 'https:' && !url.username && !url.password) source = url.toString();
  } catch {
    /* no invented source link */
  }
  return {
    total,
    retained,
    withheld,
    partial,
    partialPages: partialPages as number[],
    source,
    isOcr:
      typeof metadata.source_text_method === 'string' &&
      metadata.source_text_method.startsWith('Reviewed OCR'),
  };
}

/** Label source calendar dates exactly, independent of the browser's timezone. */
export function reviewedPublisherDateLabel(valueMetadata: object | null | undefined) {
  const metadata = valueMetadata as Record<string, unknown> | null | undefined;
  if (!reviewedPublisherEdition(metadata)) return null;
  const date = readReviewedPublisherDate(metadata);
  if (!date) return null;
  const [year, month, day] = date.value.split('-');
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const label = `${months[Number(month) - 1]} ${year}`;
  return date.precision === 'day' ? `${Number(day)} ${label}` : label;
}

/** Keep the existing month-only helper available for its existing contract. */
export function reviewedPublisherMonth(valueMetadata: object | null | undefined) {
  return readReviewedPublisherDate(valueMetadata)?.precision === 'month'
    ? reviewedPublisherDateLabel(valueMetadata)
    : null;
}
