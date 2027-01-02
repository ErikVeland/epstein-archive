import {
  publicOriginalMetadata,
  originalPublisherFilename,
} from '../utils/originalOnlyPublisher.js';
import {
  ZORRO_ORIGINAL_DOCUMENT_ID,
  ZORRO_ORIGINAL_SHA256,
  validatedOriginalSourceEntityCitations,
} from '../../shared/reviewedOriginalEntityCitations.js';
import type {
  DocumentDetailDto,
  DocumentListItemDto,
  DocumentsListResponseDto,
  PublicDocumentEntityLinkDto,
} from '@shared/dto/documents';
import { mapProvenanceFieldsDto } from './provenanceDtoMapper.js';
import {
  reviewedPublisherSource,
  publicOriginalPublisherSource,
  originalPublisherTitle,
} from '../../shared/reviewedPublisherSource.js';

const sourceReview = (doc: Record<string, unknown>) =>
  reviewedPublisherSource(
    typeof doc.metadata === 'object' && doc.metadata !== null
      ? (doc.metadata as Record<string, unknown>)
      : null,
    String(doc.id || ''),
    mapProvenanceFieldsDto(doc).sourceHash,
  );
import { deriveDocumentTitle } from '../../shared/documentTitle.js';
import {
  hasReviewedPublisherDateMetadata,
  readReviewedPublisherDate,
} from '../../shared/reviewedPublisherDate.js';

/** Reviewed publication dates are calendar strings; do not convert a PostgreSQL Date to a timezone-dependent day. */
const mappedDocumentDate = (doc: Record<string, unknown>): string | null => {
  if (hasReviewedPublisherDateMetadata(doc.metadata)) {
    const publisherDate = readReviewedPublisherDate(doc.metadata);
    return publisherDate?.precision === 'day' ? publisherDate.value : null;
  }
  return typeof doc.dateCreated === 'string' ? doc.dateCreated : null;
};

const mappedTitle = (doc: Record<string, unknown>): string =>
  deriveDocumentTitle({
    id: String(doc.id || 'source'),
    title: typeof doc.title === 'string' ? doc.title : null,
    fileName:
      typeof doc.fileName === 'string'
        ? doc.fileName
        : typeof doc.file_name === 'string'
          ? doc.file_name
          : null,
    aiSummary:
      typeof doc.aiSummary === 'string'
        ? doc.aiSummary
        : typeof doc.ai_summary === 'string'
          ? doc.ai_summary
          : null,
    ocrText:
      typeof doc.contentRefined === 'string'
        ? doc.contentRefined
        : typeof doc.content === 'string'
          ? doc.content
          : null,
  }).title;

export const mapDocumentListItemDto = (doc: Record<string, unknown>): DocumentListItemDto => ({
  ...mapProvenanceFieldsDto(doc),
  ...(sourceReview(doc)
    ? {
        reviewedSource: publicOriginalPublisherSource(sourceReview(doc)!),
        sourceHash: sourceReview(doc)!.originalSha256,
      }
    : {}),
  id: String(doc.id || ''),
  fileName: sourceReview(doc)
    ? originalPublisherFilename(doc.metadata, sourceReview(doc)!.originalUrl, doc.id)
    : String(doc.fileName || ''),
  title: sourceReview(doc) ? originalPublisherTitle(mappedTitle(doc), doc.id) : mappedTitle(doc),
  fileType: String(doc.fileType || 'unknown'),
  fileSize: Number(doc.fileSize || 0),
  dateCreated: mappedDocumentDate(doc),
  evidenceType: String(doc.evidenceType || 'document'),
  metadata: sourceReview(doc)
    ? publicOriginalMetadata(doc.metadata)
    : typeof doc.metadata === 'object' && doc.metadata !== null
      ? {
          ...(doc.metadata as Record<string, unknown>),
          ...(doc.matchReason ? { matchReason: String(doc.matchReason) } : {}),
        }
      : doc.matchReason
        ? { matchReason: String(doc.matchReason) }
        : {},
  aiSummary: sourceReview(doc)
    ? null
    : typeof doc.aiSummary === 'string'
      ? doc.aiSummary
      : typeof doc.ai_summary === 'string'
        ? doc.ai_summary
        : null,
  redFlagRating: Number(doc.redFlagRating || 0),
  wordCount: sourceReview(doc) ? 0 : Number(doc.wordCount || 0),
  entitiesCount: Number(doc.entitiesCount || 0),
  keyEntities: Array.isArray(doc.keyEntities)
    ? doc.keyEntities.map((v: unknown) => {
        if (typeof v === 'object' && v !== null && 'id' in v && 'name' in v) {
          return {
            id: String((v as Record<string, unknown>).id),
            name: String((v as Record<string, unknown>).name),
          };
        }
        return { id: '', name: String(v) };
      })
    : [],
  sourceType: String(doc.sourceType || ''),
  previewText: sourceReview(doc) ? '' : String(doc.previewText || doc.snippet || ''),
  previewKind: sourceReview(doc) ? 'fallback' : String(doc.previewKind || 'fallback'),
  whyFlagged: sourceReview(doc) ? '' : String(doc.whyFlagged || ''),
  unredactionAttempted: Boolean(doc.unredactionAttempted),
  unredactionSucceeded: Boolean(doc.unredactionSucceeded),
  redactionCoverageBefore:
    doc.redactionCoverageBefore == null ? null : Number(doc.redactionCoverageBefore),
  redactionCoverageAfter:
    doc.redactionCoverageAfter == null ? null : Number(doc.redactionCoverageAfter),
  unredactedTextGain: doc.unredactedTextGain == null ? null : Number(doc.unredactedTextGain),
});

export const mapDocumentsListResponseDto = (
  result: Record<string, unknown>,
): DocumentsListResponseDto => {
  const items = Array.isArray(result?.documents)
    ? result.documents
    : Array.isArray(result?.data)
      ? result.data
      : [];
  const pageSize = Number(result?.pageSize || result?.limit || 0);
  const total = Number(result?.total || 0);
  const page = Number(result?.page || 1);

  const response: DocumentsListResponseDto = {
    data: items.map(mapDocumentListItemDto),
    total,
    page,
    pageSize,
    totalPages: Number(result?.totalPages || Math.ceil(total / Math.max(1, pageSize))),
  };
  if (result?.searchMeta && typeof result.searchMeta === 'object') {
    response.searchMeta = result.searchMeta as DocumentsListResponseDto['searchMeta'];
  }
  return response;
};
function mapPublishedEntityLinks(doc: Record<string, unknown>): PublicDocumentEntityLinkDto[] {
  // Only the trusted repository can populate this internal projection flag.
  if (
    doc.publicEntityLinksRevisionVerified === true &&
    doc.publicEntityLinksReviewed === true &&
    Array.isArray(doc.publicEntityLinks)
  ) {
    const result: PublicDocumentEntityLinkDto[] = [];
    const ids = new Set<string>();
    for (const value of doc.publicEntityLinks) {
      if (!value || typeof value !== 'object') return [];
      const item = value as Record<string, unknown>;
      const id = String(item.id || '');
      const mentions = Number(item.mentions);
      if (
        !/^\d+$/.test(id) ||
        ids.has(id) ||
        typeof item.name !== 'string' ||
        !item.name.trim() ||
        !['Person', 'Organization', 'Institution'].includes(String(item.entityType)) ||
        !Number.isSafeInteger(mentions) ||
        mentions <= 0
      )
        return [];
      ids.add(id);
      result.push({ id, name: item.name, entityType: String(item.entityType), mentions });
    }
    return result;
  }
  // Never return internal doc.entities, aliases, contextual excerpts or contacts.
  if (
    String(doc.id) !== '1429932' ||
    doc.publicEntityLinksReviewed !== true ||
    !Array.isArray(doc.publicEntityLinks)
  )
    return [];
  const expected = new Map([
    ['1', { name: 'Jeffrey Epstein', mentions: 48 }],
    ['2', { name: 'Ghislaine Maxwell', mentions: 4 }],
  ]);
  const links: PublicDocumentEntityLinkDto[] = [];
  for (const value of doc.publicEntityLinks) {
    if (typeof value !== 'object' || value === null) return [];
    const item = value as Record<string, unknown>;
    const id = String(item.id || '');
    const approved = expected.get(id);
    if (
      !approved ||
      item.name !== approved.name ||
      Number(item.mentions) !== approved.mentions ||
      String(item.entityType).toLowerCase() !== 'person'
    )
      return [];
    links.push({ id, name: approved.name, entityType: 'Person', mentions: approved.mentions });
    expected.delete(id);
  }
  return expected.size === 0 ? links : [];
}

export const mapDocumentDetailDto = (doc: Record<string, unknown>): DocumentDetailDto => ({
  ...mapProvenanceFieldsDto(doc),
  ...(sourceReview(doc)
    ? {
        reviewedSource: publicOriginalPublisherSource(sourceReview(doc)!),
        sourceHash: sourceReview(doc)!.originalSha256,
      }
    : {}),
  entities: mapPublishedEntityLinks(doc),
  ...(String(doc.id) === ZORRO_ORIGINAL_DOCUMENT_ID &&
  sourceReview(doc)?.originalSha256 === ZORRO_ORIGINAL_SHA256 &&
  Array.isArray(doc.originalSourceEntities)
    ? { originalSourceEntities: validatedOriginalSourceEntityCitations(doc.originalSourceEntities) }
    : {}),
  entityLinksStatus:
    mapPublishedEntityLinks(doc).length ||
    (doc.publicEntityLinksRevisionVerified === true &&
      doc.publicEntityLinksReviewed === true &&
      Array.isArray(doc.publicEntityLinks) &&
      doc.publicEntityLinks.length === 0)
      ? 'reviewed'
      : 'not_reviewed',
  id: String(doc.id || ''),
  fileName: sourceReview(doc)
    ? originalPublisherFilename(doc.metadata, sourceReview(doc)!.originalUrl, doc.id)
    : String(doc.fileName || doc.file_name || ''),
  filePath: sourceReview(doc) ? null : typeof doc.filePath === 'string' ? doc.filePath : null,
  fileType: String(doc.fileType || doc.file_type || 'unknown'),
  fileSize: Number(doc.fileSize || doc.file_size || 0),
  dateCreated: mappedDocumentDate(doc),
  title: sourceReview(doc) ? originalPublisherTitle(mappedTitle(doc), doc.id) : mappedTitle(doc),
  content: sourceReview(doc) ? '' : String(doc.content || ''),
  contentRefined: sourceReview(doc)
    ? null
    : typeof doc.contentRefined === 'string'
      ? doc.contentRefined
      : null,
  contentPreview: sourceReview(doc)
    ? null
    : typeof doc.contentPreview === 'string'
      ? doc.contentPreview
      : null,
  metadata: sourceReview(doc)
    ? publicOriginalMetadata(doc.metadata)
    : typeof doc.metadata === 'object' && doc.metadata !== null
      ? (doc.metadata as Record<string, unknown>)
      : {},
  aiSummary: sourceReview(doc)
    ? null
    : typeof doc.aiSummary === 'string'
      ? doc.aiSummary
      : typeof doc.ai_summary === 'string'
        ? doc.ai_summary
        : null,
  evidenceType: String(doc.evidenceType || doc.evidence_type || 'document'),
  redFlagRating: Number(doc.redFlagRating || doc.red_flag_rating || 0),
  sourceCollection: typeof doc.sourceCollection === 'string' ? doc.sourceCollection : null,
  fileUrl: sourceReview(doc)
    ? sourceReview(doc)!.originalUrl
    : typeof doc.fileUrl === 'string'
      ? doc.fileUrl
      : null,
  originalFileUrl: sourceReview(doc)
    ? sourceReview(doc)!.originalUrl
    : typeof doc.originalFileUrl === 'string'
      ? doc.originalFileUrl
      : null,
});
