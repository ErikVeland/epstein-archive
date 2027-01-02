import type { OriginalSourceEntityCitation } from '../reviewedOriginalEntityCitations';
import type { ProvenanceFieldsDto } from './provenance';
import type { ReviewedPublisherSource } from '../reviewedPublisherSource';

export interface DocumentListItemDto extends ProvenanceFieldsDto {
  reviewedSource?: ReviewedPublisherSource;
  id: string;
  fileName: string;
  title: string;
  fileType: string;
  fileSize: number;
  dateCreated: string | null;
  evidenceType: string;
  metadata: Record<string, unknown>;
  aiSummary?: string | null;
  redFlagRating: number;
  wordCount: number;
  entitiesCount: number;
  keyEntities: { id: string; name: string }[];
  sourceType: string;
  previewText: string;
  previewKind: 'ai_summary' | 'excerpt' | 'fallback' | string;
  whyFlagged: string;
  unredactionAttempted: boolean;
  unredactionSucceeded: boolean;
  redactionCoverageBefore: number | null;
  redactionCoverageAfter: number | null;
  unredactedTextGain: number | null;
}

export interface DocumentsListCursorMeta {
  total: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface DocumentsListResponseDto {
  data: DocumentListItemDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  searchMeta?: {
    requestedMode: 'lexical' | 'semantic' | 'hybrid';
    effectiveMode: 'lexical' | 'semantic' | 'hybrid';
    semanticAvailable: boolean;
    semanticReason?: string;
    message?: string;
  };
  meta?: DocumentsListCursorMeta;
}

export interface PublicDocumentEntityLinkDto {
  id: string;
  name: string;
  entityType: string;
  mentions: number;
}

export interface DocumentDetailDto extends ProvenanceFieldsDto {
  reviewedSource?: ReviewedPublisherSource;
  entities?: PublicDocumentEntityLinkDto[];
  originalSourceEntities?: OriginalSourceEntityCitation[];
  entityLinksStatus?: 'reviewed' | 'not_reviewed';
  id: string;
  fileName: string;
  filePath: string | null;
  fileType: string;
  fileSize: number;
  dateCreated: string | null;
  title: string;
  content: string;
  contentRefined: string | null;
  contentPreview: string | null;
  metadata: Record<string, unknown>;
  aiSummary?: string | null;
  evidenceType: string;
  redFlagRating: number;
  sourceCollection: string | null;
  fileUrl: string | null;
  originalFileUrl: string | null;
}
