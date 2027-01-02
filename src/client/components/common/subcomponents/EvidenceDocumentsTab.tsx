import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@client/services/apiClient';
import {
  originalSourceEntityCandidateIds,
  ZORRO_ORIGINAL_DOCUMENT_ID,
} from '@shared/reviewedOriginalEntityCitations';
import { OriginalSourceCitations } from '@client/components/documents/OriginalSourceCitations';
import { Link } from 'react-router-dom';
import React from 'react';
import Icon from '@client/components/common/Icon';
import { FixedSizeList as List } from 'react-window';
import { InfiniteLoader } from 'react-window-infinite-loader';
import { AutoSizer } from 'react-virtualized-auto-sizer';
import { EvidenceCard } from './EvidenceCard';
import { useListScrollRestoration } from '@client/hooks/useListScrollRestoration';
import s from './EvidenceDocumentsTab.module.css';

// Type-safe wrappers for virtualized components to bypass React 18/TS mismatches
const TypedAutoSizer = AutoSizer as unknown as React.ComponentType<{
  children: (props: { width: number; height: number }) => React.ReactNode;
}>;

const TypedInfiniteLoader = InfiniteLoader as unknown as React.ComponentType<{
  isItemLoaded: (index: number) => boolean;
  itemCount: number;
  loadMoreItems: (startIndex: number, stopIndex: number) => Promise<void> | void;
  children: (props: {
    onItemsRendered: (props: {
      visibleStartIndex: number;
      visibleStopIndex: number;
      overscanStartIndex: number;
      overscanStopIndex: number;
    }) => void;
    ref: React.Ref<List>;
  }) => React.ReactNode;
}>;

import { EvidenceDocument } from '../EvidenceModal';

import { Button, Input } from '@client/design-system/lib';

interface DocFilterUpdates {
  search?: string;
  source?: string;
  sort?: string;
}

interface EvidenceDocumentsTabProps {
  docFilters: { search: string; source: string; sort: string };
  handleFilterChange: (updates: DocFilterUpdates) => void;
  isDocsLoading: boolean;
  totalDocs: number;
  documents: EvidenceDocument[];
  loadNextPage: (startIndex: number) => Promise<void>;
  hasNextPage: boolean;
  isItemLoaded: (index: number) => boolean;
  isNextPageLoading: boolean;
  usePlainEvidenceList: boolean;
  entityId: string;
  entityName: string;
  openDocument: (id: string | number | undefined, options?: { newTab?: boolean }) => void;
}

const getEvidenceRowKey = (doc: EvidenceDocument, index: number) => {
  const record = doc as EvidenceDocument & {
    document_id?: string | number;
    evidenceId?: string | number;
    evidence_id?: string | number;
  };
  const stableId = record.evidenceId ?? record.evidence_id ?? record.id ?? record.document_id;
  return `${stableId ?? 'evidence'}-${index}`;
};

export const EvidenceDocumentsTab: React.FC<EvidenceDocumentsTabProps> = ({
  docFilters,
  handleFilterChange,
  isDocsLoading,
  totalDocs,
  documents,
  loadNextPage,
  hasNextPage,
  isItemLoaded,
  isNextPageLoading,
  usePlainEvidenceList,
  entityId,
  entityName,
  openDocument,
}) => {
  const { initialScrollOffset, onScroll } = useListScrollRestoration(
    `evidence-documents-${entityId}`,
  );

  const eligible = originalSourceEntityCandidateIds().includes(entityId);
  const { data: originalDocument } = useQuery({
    queryKey: ['document', ZORRO_ORIGINAL_DOCUMENT_ID],
    queryFn: () => apiClient.getDocument(ZORRO_ORIGINAL_DOCUMENT_ID),
    enabled: eligible,
    staleTime: 30000,
  });
  const sourceCitations =
    originalDocument?.originalSourceEntities?.filter((item) => item.id === entityId) ?? [];
  return (
    <div className={s.tabContainer} data-testid="entity-modal-tab-evidence">
      {sourceCitations.length > 0 && (
        <section>
          <Link to={`/documents/${ZORRO_ORIGINAL_DOCUMENT_ID}?modalTab=entities`}>
            New Mexico Survivors Truth Commission final report
          </Link>
          <OriginalSourceCitations citations={sourceCitations} linkEntity={false} />
        </section>
      )}
      {/* FILTERS TOOLBAR */}
      <div className={s.toolbar}>
        <div className={s.searchWrapper}>
          <Icon name="Search" className={s.searchIcon} size="md" />
          <Input
            type="text"
            placeholder="Search relevant documents..."
            className={s.searchInput}
            value={docFilters.search}
            onChange={(e) => handleFilterChange({ search: e.target.value })}
          />
        </div>
        <div className={s.countBadge}>
          <span data-testid="entity-evidence-count">
            {isDocsLoading
              ? 'Loading evidence...'
              : `${totalDocs.toLocaleString()} evidence sources`}
          </span>
        </div>
      </div>

      <div className={s.listContainer}>
        {isDocsLoading && documents.length === 0 ? (
          <div className={s.skeletonStack}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={s.skeletonCard}>
                <div className={s.skeletonIcon} />
                <div className={s.skeletonText}>
                  <div className={s.skeletonLine} />
                  <div className={s.skeletonSubline} />
                </div>
              </div>
            ))}
          </div>
        ) : !isDocsLoading && documents.length === 0 && totalDocs === 0 ? (
          <div className={s.emptyState}>
            <Icon name="FileText" size="xl" className={s.emptyIcon} />
            <h4 className={s.emptyTitle}>No Linked Evidence Found</h4>
            <p className={s.emptyText}>
              We could not find evidence items for "{entityName}" using current filters.
            </p>
          </div>
        ) : (
          <div className={s.listWrapper} data-testid="entity-evidence-list-container">
            {usePlainEvidenceList ? (
              <div className={s.plainList} data-testid="entity-evidence-plain-list">
                {documents.map((doc, index) => (
                  <div key={getEvidenceRowKey(doc, index)} className={s.itemWrapper}>
                    <EvidenceCard
                      document={doc}
                      onOpen={openDocument}
                      entityName={entityName}
                      testId="entity-evidence-row"
                    />
                  </div>
                ))}
                {hasNextPage && (
                  <div className={s.loadMoreWrapper}>
                    <Button
                      unstyled
                      type="button"
                      className={s.loadMoreBtn}
                      disabled={isNextPageLoading}
                      onClick={() => void loadNextPage(documents.length)}
                      data-testid="entity-evidence-load-more"
                    >
                      {isNextPageLoading ? 'Loading more…' : 'Load more evidence'}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <TypedAutoSizer>
                {({ height, width }: { height: number; width: number }) => {
                  const effectiveHeight = height > 0 ? height : 400; // Fallback if height is 0
                  const effectiveWidth = width > 0 ? width : 800;

                  return !Number.isFinite(height) ||
                    !Number.isFinite(width) ||
                    height < 120 ||
                    width < 200 ? (
                    <div className={s.plainList} data-testid="entity-evidence-fallback-list">
                      {documents.length > 0 ? (
                        documents.slice(0, 20).map((doc, index) => (
                          <div key={getEvidenceRowKey(doc, index)} className={s.itemWrapper}>
                            <EvidenceCard
                              document={doc}
                              onOpen={openDocument}
                              entityName={entityName}
                            />
                          </div>
                        ))
                      ) : (
                        <div className={s.emptyState}>
                          <Icon name="FileText" size="xl" className={s.emptyIcon} />
                          <h4 className={s.emptyTitle}>Syncing Evidence Records...</h4>
                          <p className={s.emptyText}>
                            The archive is currently retrieving and indexing evidence for "
                            {entityName}". This may take a moment for high-exposure entities.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <TypedInfiniteLoader
                      isItemLoaded={isItemLoaded}
                      itemCount={totalDocs}
                      loadMoreItems={loadNextPage}
                    >
                      {({ onItemsRendered, ref }) => (
                        <List
                          className={s.virtualList}
                          data-testid="entity-evidence-virtual-list"
                          height={effectiveHeight}
                          initialScrollOffset={initialScrollOffset}
                          itemCount={totalDocs}
                          itemSize={215}
                          width={effectiveWidth}
                          onItemsRendered={onItemsRendered}
                          onScroll={onScroll}
                          ref={ref}
                        >
                          {({ index, style }) => {
                            const doc = documents[index];
                            if (!doc) {
                              return (
                                <div style={style} className={s.virtualPadding}>
                                  <div className={s.virtualSkeleton} />
                                </div>
                              );
                            }
                            return (
                              <div style={style} className={s.virtualPadding}>
                                <EvidenceCard
                                  document={doc}
                                  onOpen={openDocument}
                                  entityName={entityName}
                                />
                              </div>
                            );
                          }}
                        </List>
                      )}
                    </TypedInfiniteLoader>
                  );
                }}
              </TypedAutoSizer>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
