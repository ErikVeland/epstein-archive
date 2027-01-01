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
    source,
    isOcr:
      typeof metadata.source_text_method === 'string' &&
      metadata.source_text_method.startsWith('Reviewed OCR'),
  };
}
