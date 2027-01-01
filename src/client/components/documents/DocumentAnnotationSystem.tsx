import { applyReviewedContents } from '@client/utils/reviewedReportContents';
import {
  DOCUMENT_READING_FORMAT_VERSION,
  getDocumentReadingBlocks,
} from '@client/utils/documentReadingBlocks';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon, { IconName } from '@client/components/common/Icon';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@client/services/apiClient';
import styles from './DocumentAnnotationSystem.module.css';
import type { PublicDocumentAnnotation, AnnotationType } from '@shared/dto/annotations';

// Design System
import { LqText } from '@client/design-system/components/typography/Text';
import { Flex } from '@client/design-system/components/layout/Flex';
import { Surface } from '@client/design-system/components/surfaces/Surface';
import { Box } from '@client/design-system/components/layout/Box';

import { Button, TextArea } from '@client/design-system/lib';

interface DocumentAnnotationSystemProps {
  documentId: string;
  content: string;
  searchTerm?: string;
  renderHighlightedText?: (text: string, term?: string) => React.ReactNode;
  mode?: 'inline' | 'full';
  onAnnotationCreate?: (annotation: PublicDocumentAnnotation) => void;
  showAnnotations?: boolean;
  /** When provided, skip internal React Query fetch and use these annotations instead. */
  externalAnnotations?: PublicDocumentAnnotation[];
  /** Called when the user creates a new annotation, so the parent can update externalAnnotations. */
  onAnnotationCreated?: (annotation: PublicDocumentAnnotation) => void;
}

type PendingSelection = {
  selectedText: string;
  start: number;
  end: number;
  contextBefore: string;
  contextAfter: string;
};

const annotationTypes: Array<{
  type: AnnotationType;
  label: string;
  icon: IconName;
  styleKey: keyof typeof styles;
  accent?: 'amber' | 'cyan' | 'purple' | 'rose' | 'emerald';
}> = [
  {
    type: 'highlight',
    label: 'Highlight',
    icon: 'Highlighter',
    styleKey: 'type_highlight',
    accent: 'amber',
  },
  {
    type: 'note',
    label: 'Note',
    icon: 'MessageSquare',
    styleKey: 'type_note',
    accent: 'cyan',
  },
  {
    type: 'evidence',
    label: 'Evidence',
    icon: 'CheckCircle',
    styleKey: 'type_evidence',
    accent: 'emerald',
  },
  {
    type: 'question',
    label: 'Question',
    icon: 'Flag',
    styleKey: 'type_question',
    accent: 'purple',
  },
  {
    type: 'contradiction',
    label: 'Contradiction',
    icon: 'XCircle',
    styleKey: 'type_contradiction',
    accent: 'rose',
  },
  {
    type: 'tag',
    label: 'Tag',
    icon: 'Tag',
    styleKey: 'type_tag',
    accent: 'cyan',
  },
];

const getTypeMeta = (type: AnnotationType) => {
  return annotationTypes.find((entry) => entry.type === type) || annotationTypes[0];
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const parseDateLabel = (iso: string) => {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString();
};

export const DocumentAnnotationSystem: React.FC<DocumentAnnotationSystemProps> = ({
  documentId,
  content,
  searchTerm,
  renderHighlightedText,
  mode = 'inline',
  onAnnotationCreate,
  showAnnotations = true,
  externalAnnotations,
  onAnnotationCreated,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [activeAnnotationId, setActiveAnnotationId] = useState<string | null>(null);
  const [localAnnotations, setLocalAnnotations] = useState<PublicDocumentAnnotation[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number; anchorBottom: number }>({
    x: 0,
    y: 0,
    anchorBottom: 0,
  });
  const [draftType, setDraftType] = useState<AnnotationType>('highlight');
  const [draftNote, setDraftNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const {
    data: fetchedAnnotations = [],
    isLoading,
    error: fetchError,
  } = useQuery<PublicDocumentAnnotation[]>({
    queryKey: ['documentAnnotations', documentId],
    queryFn: () => apiClient.getPublicDocumentAnnotations(documentId),
    staleTime: 30_000,
    enabled: !externalAnnotations, // skip query when parent owns the data
  });

  const annotations = useMemo(
    () => [...(externalAnnotations ?? fetchedAnnotations), ...localAnnotations],
    [externalAnnotations, fetchedAnnotations, localAnnotations],
  );

  const displayError = fetchError instanceof Error ? fetchError.message : loadError;

  const activeAnnotation = useMemo(() => {
    if (!activeAnnotationId) return null;
    return annotations.find((annotation) => annotation.id === activeAnnotationId) || null;
  }, [annotations, activeAnnotationId]);

  const clearSelectionDraft = () => {
    setPendingSelection(null);
    setDraftNote('');
    window.getSelection()?.removeAllRanges();
  };

  const handleSelection = () => {
    if (!contentRef.current) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      return;
    }

    const range = selection.getRangeAt(0);
    if (!contentRef.current.contains(range.commonAncestorContainer)) {
      return;
    }

    const rawSelection = range.toString();
    const selectedText = rawSelection.trim();
    if (!selectedText) {
      clearSelectionDraft();
      return;
    }

    const leadingWhitespaceCount = rawSelection.indexOf(selectedText);

    const preSelectionRange = range.cloneRange();
    preSelectionRange.selectNodeContents(contentRef.current);
    preSelectionRange.setEnd(range.startContainer, range.startOffset);

    const start = preSelectionRange.toString().length + Math.max(0, leadingWhitespaceCount);
    const end = start + selectedText.length;
    const safeStart = clamp(start, 0, Math.max(content.length - 1, 0));
    const safeEnd = clamp(end, safeStart + 1, Math.max(content.length, safeStart + 1));

    const rect = range.getBoundingClientRect();
    setMenuPosition({
      x: rect.left + rect.width / 2, // viewport-center-x of selection
      y: rect.top, // viewport-top of selection
      anchorBottom: rect.bottom, // viewport-bottom of selection (for flip)
    });

    setPendingSelection({
      selectedText,
      start: safeStart,
      end: safeEnd,
      contextBefore: content.slice(Math.max(0, safeStart - 120), safeStart),
      contextAfter: content.slice(safeEnd, Math.min(content.length, safeEnd + 120)),
    });
  };

  const createAnnotation = async () => {
    if (!pendingSelection || isSaving) return;
    setIsSaving(true);
    setLoadError(null);

    try {
      const saved = await apiClient.createDocumentAnnotation(documentId, {
        type: draftType,
        selectedText: pendingSelection.selectedText,
        note: draftNote.trim(),
        start: pendingSelection.start,
        end: pendingSelection.end,
        contextBefore: pendingSelection.contextBefore,
        contextAfter: pendingSelection.contextAfter,
      });

      setLocalAnnotations((prev) => [...prev, saved]);
      onAnnotationCreated?.(saved);
      setActiveAnnotationId(saved.id);
      onAnnotationCreate?.(saved);
      clearSelectionDraft();
      setDraftNote('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to save annotation');
    } finally {
      setIsSaving(false);
    }
  };

  const renderSearchHighlighted = useCallback(
    (text: string, keyPrefix: string): React.ReactNode => {
      const term = searchTerm?.trim();
      if (!term) {
        if (renderHighlightedText) return renderHighlightedText(text, searchTerm);
        return text;
      }

      const escaped = term
        .split(/\s+/)
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('\\s+');
      const regex = new RegExp(`(${escaped})`, 'gi');
      const parts = text.split(regex);

      return parts.map((part, idx) =>
        part.replace(/\s+/g, ' ').toLowerCase() === term.replace(/\s+/g, ' ').toLowerCase() ? (
          <mark key={`${keyPrefix}-mark-${idx}`} className={styles.searchMark}>
            {part}
          </mark>
        ) : (
          <React.Fragment key={`${keyPrefix}-text-${idx}`}>{part}</React.Fragment>
        ),
      );
    },
    [renderHighlightedText, searchTerm],
  );

  const renderedContent = useMemo(() => {
    if (!content) return null;

    const normalized = (showAnnotations ? annotations : [])
      .map((annotation) => ({
        ...annotation,
        start: clamp(annotation.position?.start ?? 0, 0, content.length),
        end: clamp(annotation.position?.end ?? 0, 0, content.length),
      }))
      .filter((annotation) => annotation.end > annotation.start)
      .sort((a, b) => a.start - b.start || a.end - b.end);

    const blocks = applyReviewedContents(documentId, content, getDocumentReadingBlocks(content));
    const pages = new Set(
      blocks
        .filter((block) => block.kind === 'page')
        .map((block) => Number(content.slice(block.start, block.end).match(/\d+/)?.[0])),
    );
    const renderPlain = (text: string, key: string): React.ReactNode => {
      const nodes: React.ReactNode[] = [];
      let offset = 0;
      for (const match of text.matchAll(/https?:\/\/[^\s<>"'[\]]+/gi)) {
        const value = match[0].replace(/[.,;:!?)}]+$/, '');
        if (
          /^\[(?:redacted|name withheld|number withheld|source link)/i.test(
            text.slice(match.index + match[0].length),
          )
        )
          continue;
        try {
          const url = new URL(value);
          if (
            !['https:', 'http:'].includes(url.protocol) ||
            url.username ||
            url.password ||
            !url.hostname.includes('.')
          )
            continue;
          nodes.push(
            renderSearchHighlighted(text.slice(offset, match.index), key + offset),
            <a
              key={`${key}-url-${match.index}`}
              href={value}
              target="_blank"
              rel="noopener noreferrer"
            >
              {renderSearchHighlighted(value, key + match.index)}
            </a>,
          );
          offset = match.index + value.length;
        } catch {
          /* Ambiguous or malformed addresses remain literal. */
        }
      }
      if (!nodes.length) return renderSearchHighlighted(text, key);
      nodes.push(renderSearchHighlighted(text.slice(offset), key + offset));
      return nodes;
    };
    const renderRange = (rangeStart: number, rangeEnd: number): React.ReactNode => {
      const fragments: React.ReactNode[] = [];
      let cursor = rangeStart;
      for (const annotation of normalized) {
        const start = Math.max(rangeStart, annotation.start);
        const end = Math.min(rangeEnd, annotation.end);
        if (end <= start || start < cursor) continue;
        if (start > cursor) {
          fragments.push(
            <React.Fragment key={`plain-${cursor}`}>
              {renderPlain(content.slice(cursor, start), `plain-${cursor}`)}
            </React.Fragment>,
          );
        }
        const isActive = annotation.id === activeAnnotationId;
        const typeMeta = getTypeMeta(annotation.type);
        fragments.push(
          <Button
            unstyled
            key={`ann-${annotation.id}-${start}`}
            type="button"
            className={`${styles.annotationTrigger} ${styles[typeMeta.styleKey]} ${
              isActive ? styles.annotationTriggerActive : styles.annotationTriggerHover
            }`}
            title={`${typeMeta.label}: ${annotation.note || annotation.selectedText}`}
            onClick={() => setActiveAnnotationId(annotation.id)}
          >
            {renderSearchHighlighted(content.slice(start, end), `ann-${annotation.id}-${start}`)}
          </Button>,
        );
        cursor = end;
      }
      if (cursor < rangeEnd) {
        fragments.push(
          <React.Fragment key={`tail-${cursor}`}>
            {renderPlain(content.slice(cursor, rangeEnd), `tail-${cursor}`)}
          </React.Fragment>,
        );
      }
      return fragments;
    };
    const renderedBlocks = blocks.map((block) => {
      const props = { className: styles.readingBlock, 'data-kind': block.kind };
      if (block.kind === 'table' && block.cells) {
        return (
          <div key={block.start} {...props}>
            <table className={styles.readingTable}>
              <tbody>
                {block.cells.map((row) => (
                  <tr key={row[0].start}>
                    {row.map((cell) => (
                      <td key={cell.start}>{renderRange(cell.start, cell.end)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      const body = renderRange(block.start, block.end);
      if (block.kind === 'heading') {
        const Heading = block.level === 3 ? 'h3' : 'h2';
        return (
          <Heading key={block.start} {...props}>
            {body}
          </Heading>
        );
      }
      if (block.kind === 'paragraph')
        return (
          <p key={block.start} {...props}>
            {body}
          </p>
        );
      if (block.kind === 'quote')
        return (
          <blockquote key={block.start} {...props}>
            {body}
          </blockquote>
        );
      if (block.kind === 'list')
        return (
          <div key={block.start} {...props} role="listitem" data-depth={block.depth || 0}>
            {body}
          </div>
        );
      if (block.kind === 'reviewed-toc') {
        const page = block.pageNumber!;
        const value = content.slice(block.start, block.end).replace(/\s+/g, ' ');
        const available = pages.has(page);
        const label = `${value}, original source page ${page}${available ? '' : ', not available in the screened reading copy'}`;
        return (
          <div key={block.start} {...props} data-depth={block.depth ?? 0} role="listitem">
            {available && !normalized.some((a) => a.start < block.end && a.end > block.start) ? (
              <a
                className={styles.reviewedTocRow}
                data-page-number={page}
                aria-label={label}
                href={`/documents/${encodeURIComponent(documentId)}?modalTab=viewer&viewMode=pdf&page=${page}`}
              >
                <span className={styles.reviewedTocTitle}>{body}</span>
              </a>
            ) : (
              <span className={styles.reviewedTocRow} data-page-number={page} aria-label={label}>
                <span className={styles.reviewedTocTitle}>{body}</span>
              </span>
            )}
          </div>
        );
      }
      if (block.kind === 'continuation') {
        return (
          <div key={block.start} {...props} aria-label="Continuation of source text">
            <div className={styles.continuationText}>{body}</div>
          </div>
        );
      }
      if (block.kind === 'toc') {
        const value = content.slice(block.start, block.end).trim();
        const source = content.slice(block.start, block.end);
        const leaders = [...source.matchAll(/(?:\.\s*){2,}/g)];
        let start = block.start;
        const parts: React.ReactNode[] = [];
        for (const leader of leaders) {
          const from = block.start + leader.index;
          const to = from + leader[0].length;
          if (from > start)
            parts.push(<React.Fragment key={start}>{renderRange(start, from)}</React.Fragment>);
          parts.push(
            <span key={from} className={styles.tocLeader}>
              {renderRange(from, to)}
            </span>,
          );
          start = to;
        }
        if (start < block.end)
          parts.push(<React.Fragment key={start}>{renderRange(start, block.end)}</React.Fragment>);
        const page = Number(value.match(/(?:\.\s*){2,}(\d+)$/)?.[1]);
        if (
          Number.isFinite(page) &&
          pages.has(page) &&
          leaders.length === 1 &&
          !normalized.some((a) => a.start < block.end && a.end > block.start) &&
          /^[A-Za-z]/.test(value) &&
          !/https?:\/\//i.test(value) &&
          !/\d+\s*\./.test(value.slice(0, -String(page).length))
        ) {
          return (
            <div key={block.start} {...props}>
              <a
                href={`/documents/${encodeURIComponent(documentId)}?modalTab=viewer&viewMode=pdf&page=${page}`}
              >
                {parts}
              </a>
            </div>
          );
        }
        return (
          <div key={block.start} {...props}>
            {parts}
          </div>
        );
      }
      return (
        <div key={block.start} {...props}>
          {body}
        </div>
      );
    });
    const groups: React.ReactNode[] = [];
    for (let i = 0; i < blocks.length; ) {
      if (!['list', 'reviewed-toc'].includes(blocks[i].kind)) {
        groups.push(renderedBlocks[i++]);
        continue;
      }
      let end = i + 1;
      const groupKind = blocks[i].kind;
      while (
        end < blocks.length &&
        (blocks[end].kind === groupKind ||
          (groupKind === 'reviewed-toc' && blocks[end].kind === 'toc-artifact'))
      )
        end++;
      groups.push(
        <div role="list" key={`list-${blocks[i].start}`}>
          {renderedBlocks.slice(i, end)}
        </div>,
      );
      i = end;
    }
    return groups;
  }, [
    annotations,
    content,
    activeAnnotationId,
    renderSearchHighlighted,
    showAnnotations,
    documentId,
  ]);

  return (
    <Box className={`${styles.root} ${mode === 'full' ? styles.rootFull : ''}`}>
      <Box className={`${mode === 'full' ? styles.mainPanelFull : styles.mainPanel}`}>
        <Flex align="center" justify="between" className={styles.headerRow}>
          <LqText variant="xs" color="muted">
            {annotations.length} annotation{annotations.length === 1 ? '' : 's'}
          </LqText>
          {isLoading && (
            <LqText variant="xs" color="muted">
              Loading…
            </LqText>
          )}
        </Flex>

        <Box
          ref={contentRef}
          className={styles.contentBody}
          onMouseUp={handleSelection}
          data-reading-format={DOCUMENT_READING_FORMAT_VERSION}
        >
          {renderedContent}
        </Box>

        {displayError && (
          <Surface variant="glass-highlight" className={styles.errorSurface}>
            <LqText variant="xs" color="danger">
              {displayError}
            </LqText>
          </Surface>
        )}

        {mode === 'inline' && (
          <LqText variant="xs" color="muted" className={styles.instruction}>
            Select text to add a public annotation with highlight and optional note.
          </LqText>
        )}

        {pendingSelection &&
          createPortal(
            (() => {
              const MENU_W = 288;
              const MENU_H_EST = 360;
              const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
              const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
              const fitsAbove = menuPosition.y - MENU_H_EST > 8;
              const rawTop = fitsAbove
                ? menuPosition.y - MENU_H_EST - 8
                : menuPosition.anchorBottom + 8;
              const top = Math.min(Math.max(rawTop, 8), vh - MENU_H_EST - 8);
              const rawLeft = menuPosition.x - MENU_W / 2;
              const left = Math.min(Math.max(rawLeft, 8), vw - MENU_W - 8);

              return (
                <Surface
                  variant="glass-strong"
                  className={styles.floatingMenu}
                  style={{
                    position: 'fixed',
                    left: `${left}px`,
                    top: `${top}px`,
                    width: `${MENU_W}px`,
                    zIndex: 'var(--z-tooltip, 9999)' as React.CSSProperties['zIndex'],
                  }}
                >
                  <LqText variant="xs" color="muted" className={styles.selectionPreview}>
                    "{pendingSelection.selectedText}"
                  </LqText>
                  <Box className={styles.typeGrid}>
                    {annotationTypes.map((option) => {
                      const active = draftType === option.type;
                      return (
                        <Button
                          unstyled
                          key={option.type}
                          type="button"
                          className={`${styles.typeOption} ${active ? styles.typeOptionActive : ''}`}
                          onClick={() => setDraftType(option.type)}
                        >
                          <Icon name={option.icon} className={styles.iconMicro} />
                          {option.label}
                        </Button>
                      );
                    })}
                  </Box>
                  <TextArea
                    value={draftNote}
                    onChange={(event) => setDraftNote(event.target.value)}
                    placeholder="Add note (optional)"
                    className={styles.inputField}
                    rows={3}
                    maxLength={4000}
                  />
                  <Box className={styles.formFooter}>
                    <Button
                      unstyled
                      type="button"
                      onClick={clearSelectionDraft}
                      className={styles.secondaryButton}
                    >
                      Cancel
                    </Button>
                    <Button
                      unstyled
                      type="button"
                      onClick={createAnnotation}
                      disabled={isSaving}
                      className={styles.primaryButton}
                    >
                      {isSaving ? 'Saving…' : 'Save Annotation'}
                    </Button>
                  </Box>
                </Surface>
              );
            })(),
            document.body,
          )}
      </Box>

      {mode === 'full' && (
        <aside className={styles.sidebar}>
          <Flex align="center" justify="between" className={styles.sidebarHeader}>
            <LqText variant="h4" weight="medium">
              Annotations
            </LqText>
            <LqText variant="xs" color="muted">
              {annotations.length} total
            </LqText>
          </Flex>

          <Box className={styles.annotationList}>
            {annotations.map((annotation) => {
              const typeMeta = getTypeMeta(annotation.type);
              const active = annotation.id === activeAnnotationId;
              return (
                <Surface
                  as="button"
                  key={annotation.id}
                  variant={active ? 'glass-strong' : 'glass-highlight'}
                  accent={active ? typeMeta.accent : undefined}
                  className={`${styles.annotationCard} ${
                    active ? styles.annotationCardActive : styles.annotationCardInactive
                  }`}
                  onClick={() => setActiveAnnotationId(annotation.id)}
                >
                  <Flex align="center" gap="sm" className={styles.cardHeader}>
                    <Icon name={typeMeta.icon} className={styles.cardHeaderIcon} />
                    <LqText variant="small" weight="medium">
                      {typeMeta.label}
                    </LqText>
                  </Flex>
                  <LqText variant="xs" color="secondary" className={styles.cardSelectedText}>
                    "{annotation.selectedText}"
                  </LqText>
                  {annotation.note ? (
                    <LqText variant="xs" className={styles.cardNote}>
                      {annotation.note}
                    </LqText>
                  ) : null}
                  <Box className={styles.cardFooter}>
                    <LqText variant="xs" color="muted">
                      {annotation.author || 'anonymous'}
                    </LqText>
                    <LqText variant="xs" color="muted">
                      {parseDateLabel(annotation.createdAt)}
                    </LqText>
                  </Box>
                </Surface>
              );
            })}

            {annotations.length === 0 && !isLoading && (
              <Box className={styles.emptyState}>
                <Icon name="MessageSquare" className={styles.emptyIcon} />
                <LqText variant="small" weight="medium" color="muted">
                  No annotations yet
                </LqText>
                <LqText variant="xs" color="muted" className={styles.instruction}>
                  Select text in the document to annotate it.
                </LqText>
              </Box>
            )}
          </Box>

          {activeAnnotation && (
            <Surface variant="glass-strong" className={styles.activeDetail}>
              <LqText
                variant="xs"
                weight="bold"
                color="accent"
                className={styles.activeDetailLabel}
              >
                Active annotation
              </LqText>
              <LqText variant="small" className={styles.activeDetailText}>
                "{activeAnnotation.selectedText}"
              </LqText>
              <LqText variant="xs" color="secondary" className={styles.activeDetailNote}>
                {activeAnnotation.note || 'No note text.'}
              </LqText>
            </Surface>
          )}
        </aside>
      )}
    </Box>
  );
};
