import {
  isOriginalOnlyPublisherDocument,
  originalPublisherTitle,
  originalPublisherCatalogueLabel,
  publicOriginalPublisherSource,
  reviewedPublisherSource,
} from '../../shared/reviewedPublisherSource.js';
type RecordValue = Record<string, unknown>;
const asRecord = (value: unknown): RecordValue | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as RecordValue) : null;
const metadataKeys = [
  'source_original_sha256',
  'source_original_digest_basis',
  'source_original_size_bytes',
  'source_original_url',
  'source_pdf_filename',
  'source_publication_page',
  'publisher_binary_url',
  'publisher_date',
  'publisher_date_precision',
  'source_release_date',
  'source_release_version',
  'source_page_count',
  'source_authority',
  'source_collection',
  'source_verified',
  'republished_original',
];
export function publicOriginalMetadata(metadata: unknown): RecordValue {
  const m = asRecord(metadata) ?? {};
  return {
    archive_record_kind: 'official_publisher_original_link',
    ...Object.fromEntries(metadataKeys.filter((k) => m[k] !== undefined).map((k) => [k, m[k]])),
  };
}
export function originalPublisherFilename(
  metadata: unknown,
  originalUrl: string | null,
  id?: unknown,
): string {
  const catalogue = originalPublisherCatalogueLabel(id);
  if (catalogue) return catalogue.fileName;
  const m = asRecord(metadata);
  if (typeof m?.source_pdf_filename === 'string') return m.source_pdf_filename;
  if (originalUrl) {
    try {
      const leaf = decodeURIComponent(new URL(originalUrl).pathname.split('/').pop() ?? '');
      if (/\.pdf$/i.test(leaf)) return leaf;
    } catch {
      /* preserve generic source filename */
    }
  }
  return 'Official publisher PDF';
}
/** Public JSON boundary for legacy list, entity evidence, related and search result shapes.
 * Only exact reviewed publisher records / explicit document references are affected.
 * No original-source payload is fetched; internal source assets and records remain untouched.
 */
const textFields = new Set([
  'content',
  'contentRefined',
  'content_refined',
  'contentPreview',
  'content_preview',
  'previewText',
  'preview_text',
  'snippet',
  'quote',
  'sentenceText',
  'sentence_text',
  'ocrText',
  'ocr_text',
  'rawText',
  'raw_text',
  'selectedText',
  'selected_text',
  'contextBefore',
  'contextAfter',
  'context_before',
  'context_after',
  'mentionContext',
  'mention_context',
  'contextSnippet',
  'context_snippet',
  'excerpt',
  'description',
  'summary',
  'aiSummary',
  'ai_summary',
  'whyFlagged',
  'why_flagged',
  'matchReason',
  'match_reason',
  'filePath',
  'file_path',
  'sourcePath',
  'source_path',
  'originalFilename',
  'cleanedPath',
]);
const arrayFields = new Set([
  'contexts',
  'passages',
  'sentences',
  'annotations',
  'claims',
  'signals',
  'redaction_spans',
  'keyEntities',
  'pages',
  'fileReferences',
]);
const safeFields = new Set([
  'id',
  'documentId',
  'document_id',
  'sourceDocumentId',
  'source_document_id',
  'title',
  'documentTitle',
  'document_title',
  'fileName',
  'filename',
  'file_name',
  'fileType',
  'file_type',
  'evidenceType',
  'evidence_type',
  'fileSize',
  'file_size',
  'wordCount',
  'word_count',
  'dateCreated',
  'date_created',
  'dateModified',
  'date_modified',
  'extractedDate',
  'sourceCollection',
  'source_collection',
  'sourceType',
  'redFlagRating',
  'red_flag_rating',
  'entitiesCount',
  'total',
  'score',
  'rank',
  'significanceScore',
  'pageNumber',
  'page_number',
  'pageId',
  'page_id',
  'confidence',
  'reviewState',
  'provenanceStatus',
  'extractionMethod',
  'lastVerifiedAt',
  'sourceHash',
  'originalFileUrl',
  'fileUrl',
  'reviewedSource',
  'metadata',
  'metadataJson',
  'metadata_json',
  'entities',
  'entityLinksStatus',
  'originalSourceEntities',
  'previewKind',
  'unredactionAttempted',
  'unredactionSucceeded',
  'redactionCoverageBefore',
  'redactionCoverageAfter',
  'unredactedTextGain',
]);
export function sanitizeOriginalOnlyPublicOutput(value: unknown): unknown {
  if (Array.isArray(value))
    return value
      .filter((item) => {
        const obj = asRecord(item);
        return !(
          obj &&
          isOriginalOnlyPublisherDocument(obj.documentId ?? obj.document_id) &&
          ('citationId' in obj || 'sentenceId' in obj || 'sentence_text' in obj)
        );
      })
      .map(sanitizeOriginalOnlyPublicOutput);
  const obj = asRecord(value);
  if (!obj || Object.getPrototypeOf(obj) !== Object.prototype) return value;
  const meta = asRecord(obj.metadata ?? obj.metadataJson ?? obj.metadata_json);
  const isDocumentShape = Boolean(
    meta ||
    'fileName' in obj ||
    'file_name' in obj ||
    'filePath' in obj ||
    'file_path' in obj ||
    'contentPreview' in obj ||
    'content_preview' in obj ||
    'snippet' in obj ||
    'evidenceType' in obj,
  );
  const id =
    obj.documentId ??
    obj.document_id ??
    obj.sourceDocumentId ??
    obj.source_document_id ??
    (isDocumentShape ? obj.id : undefined);
  if (isOriginalOnlyPublisherDocument(id, meta)) {
    const supplied = asRecord(obj.reviewedSource);
    const source = reviewedPublisherSource(meta, String(id ?? obj.id ?? ''), obj.sourceHash);
    const originalUrl =
      source?.originalUrl ??
      (typeof supplied?.originalUrl === 'string' ? supplied.originalUrl : null);
    const result: RecordValue = {};
    for (const [key, item] of Object.entries(obj)) {
      if (textFields.has(key)) {
        result[key] = typeof item === 'string' ? '' : null;
        continue;
      }
      if (arrayFields.has(key)) {
        result[key] = [];
        continue;
      }
      if (!safeFields.has(key)) continue;
      if (key === 'metadata' || key === 'metadataJson' || key === 'metadata_json')
        result[key] = publicOriginalMetadata(meta);
      else if (key === 'title' || key === 'documentTitle' || key === 'document_title')
        result[key] = originalPublisherTitle(item, id ?? obj.id);
      else if (key === 'fileName' || key === 'filename' || key === 'file_name')
        result[key] = originalPublisherFilename(meta, originalUrl, id ?? obj.id);
      else if (key === 'fileUrl' || key === 'originalFileUrl') result[key] = originalUrl;
      else if (key === 'reviewedSource')
        result[key] = source
          ? publicOriginalPublisherSource(source)
          : supplied
            ? {
                ...supplied,
                originalOnly: true,
                readingCopyUrl: '',
                readingCopySha256: null,
                abridged: false,
              }
            : null;
      else if (key === 'entities') {
        // Only the canonical reviewed entity DTO may retain name-only links; legacy contexts are not public.
        result[key] =
          obj.entityLinksStatus === 'reviewed' && Array.isArray(item)
            ? item
                .filter(
                  (entity) =>
                    asRecord(entity)?.id != null && typeof asRecord(entity)?.name === 'string',
                )
                .map((entity) => {
                  const e = asRecord(entity)!;
                  return {
                    id: String(e.id),
                    name: String(e.name),
                    entityType: String(e.entityType ?? 'Person'),
                    mentions: Number(e.mentions ?? 0),
                  };
                })
            : [];
      } else if (key === 'sourceHash')
        result[key] =
          source?.originalSha256 ??
          supplied?.originalSha256 ??
          meta?.source_original_sha256 ??
          null;
      else if (key === 'previewKind') result[key] = 'fallback';
      else if (key === 'wordCount' || key === 'word_count') result[key] = 0;
      else if (key === 'unredactionAttempted' || key === 'unredactionSucceeded')
        result[key] = false;
      else if (
        key === 'redactionCoverageBefore' ||
        key === 'redactionCoverageAfter' ||
        key === 'unredactedTextGain'
      )
        result[key] = null;
      else result[key] = item;
    }
    return result;
  }
  return Object.fromEntries(
    Object.entries(obj).map(([key, item]) => [key, sanitizeOriginalOnlyPublicOutput(item)]),
  );
}
