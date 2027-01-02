import { isKnownOriginalOnlyPublisherDocument } from '@shared/reviewedPublisherSource';
import React from 'react';
import Icon from '@client/components/common/Icon';
import { ProvenanceBadge } from '@client/components/common/ProvenanceBadge';
import { CloseButton } from '@client/components/common/CloseButton';
import type { ExtractionMethod, ProvenanceStatus, ReviewState } from '@shared/dto/provenance';
import { formatDate } from '../DocumentModalUtils';
import styles from './DocumentHeader.module.css';
import { LqText } from '@client/design-system/components/typography/Text';
import { Flex } from '@client/design-system/components/layout/Flex';
import { Surface } from '@client/design-system/components/surfaces/Surface';
import { Box } from '@client/design-system/components/layout/Box';

import { Button, SearchField } from '@client/design-system/lib';
import {
  reviewedPublisherSource,
  type ReviewedPublisherSource,
} from '@shared/reviewedPublisherSource';

interface DocumentHeaderProps {
  doc: {
    id?: string | number;
    metadata?: Record<string, unknown>;
    reviewedSource?: ReviewedPublisherSource;
    title?: string | null;
    fileName?: string | null;
    evidenceType?: string | null;
    fileType?: string | null;
    dateModified?: string | null;
    updatedAt?: string | null;
    sourceDocumentId?: number | null;
    sourceHash?: string | null;
    extractionMethod?: ExtractionMethod | null;
    confidence?: number | null;
    reviewState?: ReviewState;
    provenanceStatus?: ProvenanceStatus;
  };
  localSearchTerm: string;
  setLocalSearchTerm: (value: string) => void;
  canReturnToCase: boolean;
  handleBackToCase: () => void;
  downloadOriginalDocument: () => void;
  pinnedEvidence?: boolean;
  onClose: () => void;
}

export const DocumentHeader: React.FC<DocumentHeaderProps> = ({
  doc,
  localSearchTerm,
  setLocalSearchTerm,
  canReturnToCase,
  handleBackToCase,
  downloadOriginalDocument,
  pinnedEvidence = false,
  onClose,
}) => {
  const source =
    doc.reviewedSource ?? reviewedPublisherSource(doc.metadata, doc.id ?? '', doc.sourceHash);
  const originalOnly = source?.originalOnly || isKnownOriginalOnlyPublisherDocument(doc.id);
  const downloadLabel = pinnedEvidence
    ? 'Download pinned evidence asset'
    : source
      ? 'Download archive reading copy'
      : 'Download Original Document';
  return (
    <Box className={styles.header}>
      <Flex align="start" gap="md" className={styles.titleGroup}>
        <Surface variant="glass-highlight" className={styles.iconBox}>
          <Icon name="FileText" size="xl" className={styles.fileIcon} />
        </Surface>
        <Box className={styles.titleMeta}>
          <LqText
            variant="h2"
            weight="medium"
            id="document-modal-title"
            className={styles.docTitle}
          >
            {doc.title || doc.fileName}
          </LqText>
          <Flex align="center" gap="md" className={styles.badgeRow}>
            <span
              className={`${styles.typeBadge} ${
                doc.evidenceType === 'email' ? styles.emailTypeBadge : styles.defaultTypeBadge
              }`}
            >
              {doc.evidenceType || doc.fileType || 'Unclassified Record'}
            </span>
            <LqText variant="xs" weight="bold" className={styles.dateBadge}>
              <Icon name="Calendar" size="sm" className={styles.calendarIcon} />
              {formatDate(doc.dateModified || doc.updatedAt || doc.dateModified)}
            </LqText>
            <ProvenanceBadge
              sourceDocumentId={doc.sourceDocumentId}
              sourceHash={source ? source.originalSha256 : doc.sourceHash}
              reviewState={doc.reviewState}
              confidence={doc.confidence}
              extractionMethod={doc.extractionMethod}
              provenanceStatus={doc.provenanceStatus}
              showLabel={false}
            />
          </Flex>
          {source && !originalOnly && (
            <div className={styles.publisherSource}>
              {source.originalUrl ? (
                <a
                  className={styles.originalSourceLink}
                  href={source.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name="FileText" size="sm" /> Open original publisher PDF
                </a>
              ) : (
                <span>Verified original PDF link unavailable</span>
              )}
              {source.publicationUrl && source.publicationUrl !== source.originalUrl && (
                <a href={source.publicationUrl} target="_blank" rel="noopener noreferrer">
                  Publisher page
                </a>
              )}
              <details className={styles.sourceProvenance}>
                <summary>Original &amp; reading-copy hashes</summary>
                <div>
                  Original publisher SHA-256: <code>{source.originalSha256 ?? 'Not verified'}</code>
                </div>
                <div>
                  Archive reading copy SHA-256:{' '}
                  <code>{source.readingCopySha256 ?? 'Not verified'}</code>
                </div>
                {source.alternateOriginalUrl && (
                  <div>
                    <a href={source.alternateOriginalUrl} target="_blank" rel="noopener noreferrer">
                      Legislative archive copy of the original
                    </a>
                  </div>
                )}
                <div>
                  The original opens at the publisher. The archive PDF and text are a separate
                  reading copy{source.abridged ? ' (abridged)' : ''}.
                </div>
              </details>
            </div>
          )}
        </Box>
      </Flex>

      <Flex align="center" gap="sm" className={styles.controls}>
        {!originalOnly && (
          <SearchField
            placeholder="Find in record..."
            value={localSearchTerm}
            onChange={(e) => setLocalSearchTerm(e.target.value)}
            density="comfortable"
            rootClassName={styles.searchFieldRoot}
          />
        )}

        {canReturnToCase && (
          <Button unstyled onClick={handleBackToCase} className={styles.backButton}>
            <Icon name="ArrowLeft" size="sm" className={styles.backButtonIcon} />
            <span className={styles.backButtonLabel}>Case</span>
          </Button>
        )}
        {!originalOnly && (
          <Button
            unstyled
            onClick={downloadOriginalDocument}
            className={`${styles.iconButton} ${styles.downloadButton}`}
            title={downloadLabel}
            aria-label={downloadLabel}
          >
            <Icon name="Download" size="md" />
          </Button>
        )}
        <CloseButton onClick={onClose} size="md" label="Close" className={styles.closeButton} />
      </Flex>
    </Box>
  );
};
