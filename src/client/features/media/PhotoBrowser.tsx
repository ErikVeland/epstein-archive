import { ReviewImageStamp } from './ReviewImageStamp';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  FixedSizeGrid as Grid,
  FixedSizeList as List,
  GridChildComponentProps,
  ListChildComponentProps,
  areEqual,
} from 'react-window';
import Icon from '@client/components/common/Icon';
import {
  Surface,
  Flex,
  Box,
  Stack,
  LqText,
  Button,
  SearchField,
  Select,
  Skeleton,
  cn,
} from '@client/design-system/lib';
import AutoSizer from '@client/components/common/AutoSizer';
import { MediaImage } from '@client/types/media.types';
import MediaViewerModal from './MediaViewerModal';
import BatchToolbar from '@client/components/common/BatchToolbar';
import LazyImage from '@client/components/common/LazyImage';
import { SensitiveContent } from '@client/components/common/SensitiveContent';
import { useAuth } from '@client/contexts/AuthContext';
import { Person } from '@client/types';
import { apiClient } from '@client/services/apiClient';
import { useToasts } from '@client/components/common/useToasts';
import {
  PhotoSortField as SortField,
  usePhotoBrowserData,
} from '@client/hooks/usePhotoBrowserData';
import { AlbumSidebar } from '@client/components/shared/AlbumSidebar';
import { MobileAlbumDropdown } from '@client/components/shared/MobileAlbumDropdown';
import { EmptyCorpus } from '@client/components/common/EmptyCorpus';
import { useIsMobile } from '@client/hooks/useIsMobile';
import { buildMediaReviewContext } from '@shared/mediaReviewContext';
import { useListScrollRestoration } from '@client/hooks/useListScrollRestoration';
import styles from './PhotoBrowser.module.css';

const css = <T,>(style: T) => style;

const EvidenceModal = React.lazy(() =>
  import('@client/components/common/EvidenceModal').then((module) => ({
    default: module.EvidenceModal,
  })),
);

interface PhotoBrowserProps {
  onImageClick?: (image: MediaImage) => void;
}

type ViewMode = 'tiles' | 'rows';

interface ItemData {
  images: MediaImage[];
  selectedImages: Set<number>;
  isBatchMode: boolean;
  onImageClick: (image: MediaImage, index: number, event: React.MouseEvent) => void;
  onToggleSelection: (
    imageId: number,
    index: number,
    event: React.MouseEvent | React.KeyboardEvent,
  ) => void;
  columnCount?: number;
  formatDate: (d: string | undefined | null) => string;
  formatFileSize: (b: number | string | undefined) => string;
}

const PhotoBrowserSkeleton: React.FC = () => (
  <div className={styles.loadingGrid} aria-label="Loading images" aria-busy="true">
    <Flex align="center" gap="sm" className={styles.loadingStatus} role="status">
      <Icon name="Image" size="sm" />
      <LqText variant="xxs" color="muted">
        Loading images…
      </LqText>
    </Flex>
    {Array.from({ length: 12 }, (_, index) => (
      <Surface key={index} variant="glass-strong" className={styles.loadingCard}>
        <Skeleton
          height="var(--photo-skeleton-height)"
          style={{ borderRadius: 0, backgroundColor: 'var(--glass-bg-highlight)' }}
        />
        <div className={styles.loadingMeta}>
          <Skeleton
            variant="text"
            width="68%"
            style={{ backgroundColor: 'var(--glass-bg-highlight)' }}
          />
          <Skeleton
            variant="text"
            width="42%"
            style={{ backgroundColor: 'var(--glass-bg-highlight)' }}
          />
        </div>
      </Surface>
    ))}
  </div>
);

const MediaThumbnail: React.FC<{
  image: MediaImage;
  className: string;
  compact?: boolean;
  eager?: boolean;
}> = ({ image, className, compact = false, eager = false }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <Flex
        align="center"
        justify="center"
        className={cn(styles.thumbnailFallback, compact && styles.thumbnailFallbackCompact)}
      >
        <Stack gap="xs" align="center" className={styles.thumbnailFallbackContent}>
          <Icon name="Image" size={compact ? 'sm' : 'lg'} className={styles.iconMuted} />
          {!compact && (
            <LqText variant="xs" weight="bold" align="center">
              {image.title || 'Media preview unavailable'}
            </LqText>
          )}
        </Stack>
      </Flex>
    );
  }

  return (
    <>
      <LazyImage
        key={image.id}
        src={`/api/media/images/${image.id}/thumbnail`}
        alt={image.title}
        className={className}
        eager={eager}
        onError={() => setFailed(true)}
      />
      <ReviewImageStamp image={image} />
    </>
  );
};

const GridCell = React.memo(
  ({ columnIndex, rowIndex, style, data }: GridChildComponentProps<ItemData>) => {
    const {
      images,
      selectedImages,
      isBatchMode,
      onImageClick,
      columnCount = 1,
      formatDate,
      formatFileSize,
    } = data;
    const index = rowIndex * columnCount + columnIndex;

    if (index >= images.length) return null;

    const img = images[index];
    const isSelected = selectedImages.has(img.id);

    return (
      <div style={css({ ...style, padding: '6px' })}>
        <Surface
          variant={isSelected ? 'glass-highlight' : 'glass-strong'}
          onClick={(e) => onImageClick(img, index, e)}
          className={cn(
            styles.gridCard,
            isSelected && styles.gridCardSelected,
            isBatchMode && styles.batchModeCard,
          )}
          tabIndex={isBatchMode ? 0 : -1}
        >
          {isBatchMode && (
            <Surface variant="solid" className={styles.selectionBadge}>
              <LqText variant="xs" weight="bold" color="primary">
                {isSelected ? <Icon name="Check" size="xs" /> : index + 1}
              </LqText>
            </Surface>
          )}

          <SensitiveContent
            isSensitive={img.isSensitive}
            resetKey={img.id}
            className={styles.mediaSurface}
          >
            <MediaThumbnail image={img} className={styles.gridImage} eager={index < 12} />
          </SensitiveContent>

          <Box className={styles.titleOverlay}>
            <Stack gap="0" className={styles.overlayContent}>
              <LqText
                variant="xs"
                weight="bold"
                style={css({ WebkitLineClamp: 1, display: '-webkit-box', overflow: 'hidden' })}
                title={img.title}
              >
                {img.title}
              </LqText>
              <Flex justify="between" align="center">
                <LqText variant="xs" color="muted">
                  {formatDate(img.dateTaken)}
                </LqText>
                <LqText variant="xs" color="muted">
                  {formatFileSize(img.fileSize)}
                </LqText>
              </Flex>
            </Stack>
          </Box>
        </Surface>
      </div>
    );
  },
  areEqual,
);

const ListRow = React.memo(({ index, style, data }: ListChildComponentProps<ItemData>) => {
  const { images, selectedImages, isBatchMode, onImageClick, formatDate, formatFileSize } = data;
  const img = images[index];
  const isSelected = selectedImages.has(img.id);

  return (
    <div style={css({ ...style, padding: '2px 6px' })}>
      <Surface
        variant={isSelected ? 'glass-highlight' : 'glass-strong'}
        onClick={(e) => onImageClick(img, index, e)}
        className={cn(styles.listRow, isSelected && styles.listRowSelected)}
      >
        <Flex align="center" gap="md">
          {isBatchMode && (
            <Surface variant="solid" className={styles.listSelectionBadge}>
              <LqText variant="xs" weight="bold" color="primary">
                {isSelected ? <Icon name="Check" size="xs" /> : index + 1}
              </LqText>
            </Surface>
          )}

          <Box className={styles.listThumb}>
            <SensitiveContent
              isSensitive={img.isSensitive}
              resetKey={img.id}
              className={styles.mediaSurface}
            >
              <MediaThumbnail
                image={img}
                className={styles.listThumbImage}
                compact
                eager={index < 8}
              />
            </SensitiveContent>
          </Box>

          <Stack gap="0" style={css({ flex: 1 })}>
            <LqText
              variant="xs"
              weight="bold"
              style={css({ WebkitLineClamp: 1, display: '-webkit-box', overflow: 'hidden' })}
            >
              {img.title}
            </LqText>
            <LqText variant="xxxs" color="muted">
              {img.filename}
            </LqText>
          </Stack>

          <Flex align="center" gap="lg" className={styles.listMeta}>
            <Flex align="center" gap="xs">
              <Icon name="Clock" size="xs" className={styles.mutedIcon} />
              <LqText variant="xxxs" color="muted">
                {formatDate(img.dateTaken || img.dateAdded)}
              </LqText>
            </Flex>
            <Flex align="center" gap="xs">
              <Icon name="HardDrive" size="xs" className={styles.mutedIcon} />
              <LqText variant="xxxs" color="muted">
                {formatFileSize(img.fileSize)}
              </LqText>
            </Flex>
          </Flex>
        </Flex>
      </Surface>
    </div>
  );
}, areEqual);

export const PhotoBrowser: React.FC<PhotoBrowserProps> = React.memo(({ onImageClick }) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<ViewMode>('tiles');
  const { isAdmin } = useAuth();
  const { addToast } = useToasts();
  const [viewerStartIndex, setViewerStartIndex] = useState<number | null>(null);
  const [showAlbumDropdown, setShowAlbumDropdown] = useState(false);
  const [previewPerson, setPreviewPerson] = useState<Pick<Person, 'id' | 'name'> | null>(null);

  const [selectedImages, setSelectedImages] = useState<Set<number>>(new Set());
  const [lastSelectedIndex, setLastSelectedIndex] = useState<number | null>(null);
  const [isBatchMode, setIsBatchMode] = useState(false);

  const [batchBusy, setBatchBusy] = useState(false);
  const { initialScrollOffset: restoredScrollOffset, onScroll: handleListScroll } =
    useListScrollRestoration('/media/photos');
  const {
    albums,
    images,
    reviewCollection,
    selectedAlbum,
    selectedTag,
    selectedPerson,
    sortField,
    sortOrder,
    searchQuery,
    loading,
    hasPeopleOnly,
    availableTags,
    availablePeople,
    libraryTotalCount,
    browseableTotalCount,
    totalCount,
    hasMore,
    pendingViewerIndex,
    setSelectedAlbum,
    setSelectedTag,
    setSelectedPerson,
    setSortField,
    setSortOrder,
    setSearchQuery,
    setHasPeopleOnly,
    loadPeopleOptions,
    loadMore,
    updateImages,
    consumePendingViewerIndex,
    excludeTextScans,
    setExcludeTextScans,
  } = usePhotoBrowserData();

  const selectedTagLabel =
    selectedTag != null
      ? (availableTags.find((tag) => tag.id === selectedTag)?.name ?? `${selectedTag}`)
      : null;
  const selectedPersonLabel =
    selectedPerson != null
      ? (availablePeople.find((person) => person.id === selectedPerson)?.name ??
        `${selectedPerson}`)
      : null;
  const currentAlbum = useMemo(
    () => albums.find((album) => album.id === selectedAlbum) ?? null,
    [albums, selectedAlbum],
  );
  const adaptedAlbums = useMemo(
    () => albums.map((album) => ({ ...album, itemCount: album.imageCount ?? 0 })),
    [albums],
  );

  useEffect(() => {
    if (pendingViewerIndex === null) return;
    if (isMobile && reviewCollection) {
      const image = images[pendingViewerIndex];
      const entry = image && document.getElementById(`review-entry-${image.id}`);
      if (entry) entry.scrollIntoView({ block: 'start' });
    } else {
      setViewerStartIndex(pendingViewerIndex);
    }
    consumePendingViewerIndex();
  }, [consumePendingViewerIndex, pendingViewerIndex, images, isMobile, reviewCollection]);

  const toggleImageSelection = useCallback(
    (imageId: number, index: number, event: React.MouseEvent | React.KeyboardEvent) => {
      let newSelectedImages = new Set(selectedImages);

      if (event.shiftKey && lastSelectedIndex !== null) {
        const start = Math.min(lastSelectedIndex, index);
        const end = Math.max(lastSelectedIndex, index);
        for (let i = start; i <= end; i++) {
          newSelectedImages.add(images[i].id);
        }
      } else if (event.ctrlKey || event.metaKey) {
        if (newSelectedImages.has(imageId)) {
          newSelectedImages.delete(imageId);
        } else {
          newSelectedImages.add(imageId);
        }
        setLastSelectedIndex(index);
      } else {
        if (isBatchMode) {
          newSelectedImages = new Set([imageId]);
          setLastSelectedIndex(index);
        } else {
          if (onImageClick) {
            onImageClick(images[index]);
          } else {
            setViewerStartIndex(index);
          }
        }
      }

      setSelectedImages(newSelectedImages);
    },
    [selectedImages, lastSelectedIndex, images, isBatchMode, onImageClick],
  );

  const handleImageClick = useCallback(
    (image: MediaImage, index: number, event: React.MouseEvent) => {
      if (isBatchMode) {
        toggleImageSelection(image.id, index, event);
      } else {
        if (onImageClick) {
          onImageClick(image);
        } else {
          setViewerStartIndex(index);
        }
      }
    },
    [isBatchMode, toggleImageSelection, onImageClick],
  );

  const enterBatchMode = () => setIsBatchMode(true);
  const exitBatchMode = () => {
    setIsBatchMode(false);
    setSelectedImages(new Set());
    setLastSelectedIndex(null);
  };
  const clearSelection = () => {
    setSelectedImages(new Set());
    setLastSelectedIndex(null);
  };

  const [showCopied, setShowCopied] = useState(false);
  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setShowCopied(true);
      setTimeout(() => setShowCopied(false), 2000);
    });
  };

  const handleGridClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isBatchMode && e.target === e.currentTarget) {
      clearSelection();
    }
  };

  const selectLoadedImages = () => {
    setSelectedImages(new Set(images.map((image) => image.id)));
    setLastSelectedIndex(images.length > 0 ? images.length - 1 : null);
  };

  const describeBatchResult = (
    action: string,
    results: Array<{ success: boolean; error?: string }>,
  ) => {
    const successful = results.filter((result) => result.success).length;
    const failed = results.length - successful;
    if (failed > 0) {
      addToast({
        text: `${action}: ${successful} updated, ${failed} failed`,
        type: 'warning',
      });
      return;
    }
    addToast({ text: `${action}: ${successful} updated`, type: 'success' });
  };

  const handleBatchRotate = async (direction: 'left' | 'right') => {
    if (selectedImages.size === 0) return;
    const affectedImageIds = Array.from(selectedImages);
    try {
      setBatchBusy(true);
      const { results } = await apiClient.batchRotateMediaImages(affectedImageIds, direction);
      const updatedImages = [...images];
      for (const result of results) {
        if (result.success) {
          const index = updatedImages.findIndex((img) => img.id === result.id);
          if (index !== -1) {
            const raw = result.image;
            updatedImages[index] = { ...updatedImages[index], ...raw };
          }
        }
      }
      updateImages(() => updatedImages);
      describeBatchResult('Rotation', results);
    } catch (error) {
      console.error(error);
      addToast({
        text: error instanceof Error ? error.message : 'Failed to rotate images',
        type: 'error',
      });
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchRate = async (rating: number) => {
    if (selectedImages.size === 0) return;
    try {
      setBatchBusy(true);
      const { results } = await apiClient.batchRateMediaImages(Array.from(selectedImages), rating);
      const updatedImages = [...images];
      for (const result of results) {
        if (result.success) {
          const index = updatedImages.findIndex((img) => img.id === result.id);
          if (index !== -1) {
            updatedImages[index] = {
              ...updatedImages[index],
              rating,
              redFlagRating: rating,
              ...(result.image || {}),
            };
          }
        }
      }
      updateImages(() => updatedImages);
      describeBatchResult('Risk rating', results);
    } catch (error) {
      console.error(error);
      addToast({
        text: error instanceof Error ? error.message : 'Failed to rate images',
        type: 'error',
      });
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchTag = async (tagIds: number[], action: 'add' | 'remove') => {
    if (selectedImages.size === 0) return;
    try {
      setBatchBusy(true);
      const { results } = await apiClient.batchTagMediaItems(
        Array.from(selectedImages),
        tagIds,
        action,
      );
      describeBatchResult(action === 'add' ? 'Tags added' : 'Tags removed', results);
    } catch (error) {
      console.error(error);
      addToast({
        text: error instanceof Error ? error.message : `Failed to ${action} tags`,
        type: 'error',
      });
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchPeople = async (entityIds: number[], action: 'add' | 'remove') => {
    if (selectedImages.size === 0) return;
    try {
      setBatchBusy(true);
      const { results } = await apiClient.batchPeopleMediaItems(
        Array.from(selectedImages),
        entityIds,
        action,
      );
      describeBatchResult(action === 'add' ? 'People added' : 'People removed', results);
    } catch (error) {
      console.error(error);
      addToast({
        text: error instanceof Error ? error.message : `Failed to ${action} people`,
        type: 'error',
      });
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchMetadata = async (updates: { title?: string; description?: string }) => {
    if (selectedImages.size === 0) return;
    try {
      setBatchBusy(true);
      const { results } = await apiClient.batchUpdateMediaMetadata(
        Array.from(selectedImages),
        updates,
      );
      const updatedImages = [...images];
      for (const result of results) {
        if (result.success) {
          const index = updatedImages.findIndex((img) => img.id === result.id);
          if (index !== -1) {
            updatedImages[index] = { ...updatedImages[index], ...updates, ...(result.image || {}) };
          }
        }
      }
      updateImages(() => updatedImages);
      describeBatchResult('Metadata', results);
    } catch (error) {
      console.error(error);
      addToast({
        text: error instanceof Error ? error.message : 'Failed to update metadata',
        type: 'error',
      });
    } finally {
      setBatchBusy(false);
    }
  };

  const formatFileSize = useCallback((bytes: number | string | undefined): string => {
    const numBytes = Number(bytes);
    if (!bytes || !Number.isFinite(numBytes)) return 'Unknown';
    if (numBytes === 0) return '0 B';
    if (numBytes < 1024) return `${numBytes} B`;
    if (numBytes < 1024 * 1024) return `${(numBytes / 1024).toFixed(1)} KB`;
    return `${(numBytes / (1024 * 1024)).toFixed(1)} MB`;
  }, []);

  const formatDate = useCallback((dateString: string | undefined | null): string => {
    if (!dateString) return 'Unknown';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Unknown';
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return 'Unknown';
    }
  }, []);

  const handleCloseViewer = () => {
    setViewerStartIndex(null);
    setPreviewPerson(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('photoId');
    url.searchParams.delete('id');
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      navigate(nextUrl, { replace: true });
    }
  };

  return (
    <>
      <Surface variant="glass-container" className={styles.browser}>
        {/* Header */}
        <Surface variant="glass" className={styles.header}>
          <Flex justify="between" align="center" gap="md" fullWidth className={styles.headerRow}>
            {/* Identity */}
            <Flex align="center" gap="md">
              <Box className={styles.iconBox}>
                <Icon name="Image" size="xl" />
              </Box>
              <Stack gap="none">
                <LqText variant="h2" weight="bold">
                  {reviewCollection === 'confirmed-fake'
                    ? 'Confirmed Fake'
                    : reviewCollection === 'unconfirmed-claims'
                      ? 'Unconfirmed Claims'
                      : 'Images'}
                </LqText>
                <LqText variant="xs" color="muted" style={css({ textTransform: 'uppercase' })}>
                  {reviewCollection
                    ? `Review material • ${totalCount} records`
                    : `Forensic Archive • ${totalCount} Browseable / ${libraryTotalCount} Records`}
                </LqText>
              </Stack>
            </Flex>

            {/* Controls */}
            <Flex align="center" gap="sm" className={styles.headerControls}>
              <SearchField
                placeholder="Search images and AI descriptions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                density="compact"
                rootClassName={styles.searchRoot}
              />

              <Flex align="center" gap="xs" className={styles.desktopControls}>
                <Flex gap="xs" align="center" className={styles.filterControls}>
                  <Select
                    size="sm"
                    value={selectedTag || ''}
                    onChange={(e) =>
                      setSelectedTag(e.target.value ? parseInt(e.target.value) : null)
                    }
                    options={[
                      { value: '', label: 'All Tags' },
                      ...availableTags.map((tag) => ({ value: tag.id, label: tag.name })),
                    ]}
                    rootClassName={styles.filterRoot}
                  />
                  <Select
                    size="sm"
                    value={selectedPerson || ''}
                    onChange={(e) =>
                      setSelectedPerson(e.target.value ? parseInt(e.target.value) : null)
                    }
                    onFocus={loadPeopleOptions}
                    options={[
                      { value: '', label: 'All People' },
                      ...availablePeople.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                    rootClassName={styles.filterRoot}
                  />
                  <Button
                    variant={hasPeopleOnly ? 'accent-solid' : 'glass'}
                    size="sm"
                    onClick={() => setHasPeopleOnly(!hasPeopleOnly)}
                    title="Filter for people"
                  >
                    <Icon name="Users" size="sm" />
                  </Button>
                  {!reviewCollection && (
                    <Button
                      variant={!excludeTextScans ? 'accent-solid' : 'glass'}
                      size="sm"
                      onClick={() => setExcludeTextScans(!excludeTextScans)}
                      title={
                        excludeTextScans
                          ? 'Show all image objects'
                          : 'Hide scans and low-information graphics'
                      }
                    >
                      <Icon name="Image" size="sm" />
                    </Button>
                  )}
                </Flex>

                <Box className={styles.controlsDivider} />

                <Flex align="center" gap="xs" className={styles.sortControls}>
                  <Select
                    size="sm"
                    value={sortField}
                    onChange={(e) => setSortField(e.target.value as SortField)}
                    options={[
                      { value: 'interest', label: 'Media interest' },
                      { value: 'date_added', label: 'Added' },
                      { value: 'date_taken', label: 'Taken' },
                      { value: 'filename', label: 'Name' },
                      { value: 'file_size', label: 'Size' },
                    ]}
                    rootClassName={styles.sortRoot}
                  />
                  <Button
                    variant="glass"
                    size="sm"
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  >
                    {sortOrder === 'asc' ? (
                      <Icon name="ArrowUp" size="sm" />
                    ) : (
                      <Icon name="ArrowDown" size="sm" />
                    )}
                  </Button>
                </Flex>

                <Flex className={styles.viewToggle} align="center">
                  <Button
                    variant={viewMode === 'tiles' ? 'accent-solid' : 'glass'}
                    size="sm"
                    onClick={() => setViewMode('tiles')}
                  >
                    <Icon name="LayoutGrid" size="sm" />
                  </Button>
                  <Button
                    variant={viewMode === 'rows' ? 'accent-solid' : 'glass'}
                    size="sm"
                    onClick={() => setViewMode('rows')}
                  >
                    <Icon name="List" size="sm" />
                  </Button>
                </Flex>

                <Button
                  variant="glass"
                  size="sm"
                  onClick={handleShare}
                  title={showCopied ? 'Link copied!' : 'Share'}
                >
                  {showCopied ? (
                    <Icon name="Check" size="sm" className={styles.shareSuccess} />
                  ) : (
                    <Icon name="Share2" size="sm" />
                  )}
                </Button>

                {isAdmin && (
                  <Button
                    variant={isBatchMode ? 'accent-solid' : 'glass-highlight'}
                    size="sm"
                    onClick={isBatchMode ? exitBatchMode : enterBatchMode}
                  >
                    <Icon name="CheckSquare" size="sm" />
                    <span>{isBatchMode ? 'Finish' : 'Batch'}</span>
                  </Button>
                )}
              </Flex>
            </Flex>
          </Flex>

          {/* Mobile album dropdown */}
          <Box className={styles.mobileNav}>
            <MobileAlbumDropdown
              albums={adaptedAlbums}
              selectedAlbum={selectedAlbum}
              onSelectAlbum={setSelectedAlbum}
              isOpen={showAlbumDropdown}
              onToggle={() => setShowAlbumDropdown((v) => !v)}
              totalItemCount={browseableTotalCount}
              allLabel="Browseable Images"
              currentAlbumName={currentAlbum?.name}
            />
          </Box>
        </Surface>

        <Flex className={styles.contentLayout}>
          <AlbumSidebar
            albums={adaptedAlbums}
            selectedAlbum={selectedAlbum}
            onSelectAlbum={setSelectedAlbum}
            totalItemCount={browseableTotalCount}
            allLabel="Browseable Images"
          />

          <Stack grow className={styles.mainContent}>
            {/* Forensic Warning Banners */}
            {reviewCollection && (
              <Surface variant="glass-strong" className={styles.warningBanner}>
                <Flex align="start" gap="md">
                  <Icon name="AlertTriangle" size="lg" color="danger" />
                  <Stack gap="xs">
                    <LqText variant="small" weight="bold" color="danger">
                      {reviewCollection === 'confirmed-fake'
                        ? 'Confirmed Fake — retained for debunking'
                        : 'Unconfirmed Claims — retained for review'}
                    </LqText>
                    <LqText variant="xxs">
                      {reviewCollection === 'confirmed-fake'
                        ? 'These records contain fabricated, manipulated or miscaptioned images. They are not evidence of the claims being reviewed. Consult the context and sources for each record.'
                        : 'These images have unverified claims. Their inclusion does not establish authenticity or implicate the people depicted.'}
                    </LqText>
                  </Stack>
                </Flex>
              </Surface>
            )}

            {/* Active Filters Display */}
            {(selectedTag || selectedPerson || excludeTextScans) && (
              <Flex gap="sm" align="center" className={styles.activeFilters}>
                <LqText
                  variant="xxxs"
                  weight="bold"
                  color="muted"
                  style={css({ textTransform: 'uppercase' })}
                >
                  Active Filters:
                </LqText>
                {selectedTag && (
                  <Button variant="glass-highlight" size="sm" onClick={() => setSelectedTag(null)}>
                    <span>{selectedTagLabel}</span>
                    <Icon name="X" size="xs" />
                  </Button>
                )}
                {selectedPerson && (
                  <Button
                    variant="glass-highlight"
                    size="sm"
                    onClick={() => setSelectedPerson(null)}
                  >
                    <span>{selectedPersonLabel}</span>
                    <Icon name="X" size="xs" />
                  </Button>
                )}
                {excludeTextScans && (
                  <Button
                    variant="glass-highlight"
                    size="sm"
                    onClick={() => setExcludeTextScans(false)}
                    title="Include scans and low-information graphics"
                  >
                    <span>Scans &amp; graphics hidden</span>
                    <Icon name="X" size="xs" />
                  </Button>
                )}
                <Button
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    setSelectedTag(null);
                    setSelectedPerson(null);
                    setExcludeTextScans(false);
                  }}
                >
                  Clear All
                </Button>
              </Flex>
            )}

            <Box className={styles.browserViewport} onClick={handleGridClick}>
              {loading && images.length === 0 ? (
                <PhotoBrowserSkeleton />
              ) : images.length === 0 ? (
                <EmptyCorpus
                  icon="Image"
                  title="No Images Found"
                  body={
                    searchQuery || selectedTag || selectedPerson || hasPeopleOnly
                      ? 'No images match the current filters. Try clearing the search or tag filters to see all indexed photographs.'
                      : 'Photographs and visual evidence are indexed during media ingestion. No images have been loaded into the corpus yet — run the media ingestion pipeline to populate this section.'
                  }
                />
              ) : isMobile ? (
                <div
                  className={cn(styles.mobileFlow, reviewCollection && styles.reviewFlow)}
                  aria-label={reviewCollection ? 'Review records' : 'Images'}
                >
                  {images.map((image, index) => {
                    const context = reviewCollection
                      ? buildMediaReviewContext(image.description || '', image.metadata)
                      : null;
                    return (
                      <article
                        key={image.id}
                        id={reviewCollection ? `review-entry-${image.id}` : undefined}
                        className={styles.mobileEntry}
                      >
                        {reviewCollection && (
                          <>
                            <h2 className={styles.entryTitle}>{image.title || image.filename}</h2>
                            <p className={styles.entryVerdict}>
                              {context?.misleadingContext
                                ? 'Real image · Incorrect text'
                                : reviewCollection === 'confirmed-fake'
                                  ? 'Confirmed fake · Not authentic evidence'
                                  : 'Unconfirmed claim · Not authenticated evidence'}
                            </p>
                          </>
                        )}
                        <SensitiveContent
                          isSensitive={image.isSensitive}
                          resetKey={image.id}
                          className={styles.mobileImage}
                        >
                          <MediaThumbnail
                            image={image}
                            className={styles.mobileThumbnail}
                            eager={index < 2}
                          />
                        </SensitiveContent>
                        <Button
                          unstyled
                          type="button"
                          className={styles.mobileDetail}
                          onClick={(event) => handleImageClick(image, index, event)}
                          aria-label={`Open details: ${image.title || image.filename}`}
                        >
                          {reviewCollection ? 'View image details' : image.title || image.filename}
                          <Icon name="ChevronRight" size="sm" />
                        </Button>
                        {context && (
                          <div className={styles.reviewContext}>
                            {context.paragraphs.map((paragraph, paragraphIndex) => (
                              <p key={paragraphIndex}>{paragraph}</p>
                            ))}
                            {context.sources.length > 0 ? (
                              <div className={styles.inlineSources}>
                                <h3>Fact-check sources</h3>
                                {context.sources.map((source) => (
                                  <a
                                    key={source.url}
                                    href={source.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <span>
                                      <strong>{source.publisher}</strong>
                                      {source.title && <span>{source.title}</span>}
                                    </span>
                                    <Icon name="ExternalLink" size="sm" />
                                  </a>
                                ))}
                              </div>
                            ) : (
                              <p className={styles.entryVerdict}>
                                No independently matched fact-check source.
                              </p>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                  {hasMore && (
                    <Button
                      variant="glass"
                      size="md"
                      className={styles.loadMore}
                      onClick={() => void loadMore()}
                      disabled={loading}
                    >
                      {loading ? 'Loading…' : `Load more (${images.length} of ${totalCount})`}
                    </Button>
                  )}
                </div>
              ) : (
                <AutoSizer>
                  {({ width, height }) => {
                    if (width < 50) return null;
                    if (viewMode === 'tiles') {
                      const minColumnWidth = 220;
                      const gap = 16;
                      const availableWidth = width - 32;
                      const columnCount = Math.max(
                        1,
                        Math.floor((availableWidth + gap) / (minColumnWidth + gap)),
                      );
                      const columnWidth = (availableWidth - gap * (columnCount - 1)) / columnCount;
                      const rowCount = Math.ceil(images.length / columnCount);
                      const rowHeight = columnWidth / 1.5 + 40;
                      const maxScrollOffset = Math.max(0, rowCount * (rowHeight + gap) - height);
                      const initialScrollTop = Math.min(restoredScrollOffset, maxScrollOffset);

                      const itemData = {
                        images,
                        selectedImages,
                        isBatchMode,
                        onImageClick: handleImageClick,
                        onToggleSelection: toggleImageSelection,
                        columnCount,
                        formatDate,
                        formatFileSize,
                      };

                      return (
                        <Grid
                          columnCount={columnCount}
                          columnWidth={columnWidth + gap}
                          height={height}
                          initialScrollTop={initialScrollTop}
                          rowCount={rowCount}
                          rowHeight={rowHeight + gap}
                          width={width}
                          itemData={itemData}
                          className={styles.virtualScroller}
                          onScroll={({ scrollTop }) => {
                            handleListScroll({ scrollTop });
                          }}
                          onItemsRendered={({ visibleRowStopIndex }) => {
                            if (
                              visibleRowStopIndex * columnCount >= images.length - 20 &&
                              hasMore &&
                              !loading
                            ) {
                              void loadMore();
                            }
                          }}
                        >
                          {GridCell}
                        </Grid>
                      );
                    } else {
                      const itemData = {
                        images,
                        selectedImages,
                        isBatchMode,
                        onImageClick: handleImageClick,
                        onToggleSelection: toggleImageSelection,
                        formatDate,
                        formatFileSize,
                      };

                      return (
                        <List
                          height={height}
                          initialScrollOffset={Math.min(
                            restoredScrollOffset,
                            Math.max(0, images.length * 84 - height),
                          )}
                          itemCount={images.length}
                          itemSize={84}
                          width={width}
                          itemData={itemData}
                          className={styles.virtualScroller}
                          onScroll={handleListScroll}
                          onItemsRendered={({ visibleStopIndex }) => {
                            if (visibleStopIndex >= images.length - 10 && hasMore && !loading) {
                              void loadMore();
                            }
                          }}
                        >
                          {ListRow}
                        </List>
                      );
                    }
                  }}
                </AutoSizer>
              )}

              {isBatchMode &&
                createPortal(
                  <Box className={styles.batchToolbarPortal}>
                    <Surface variant="glass-container" className={styles.batchToolbarWrap}>
                      <BatchToolbar
                        selectedCount={selectedImages.size}
                        loadedCount={images.length}
                        isBusy={batchBusy}
                        onRotate={handleBatchRotate}
                        onAssignTags={handleBatchTag}
                        onAssignPeople={handleBatchPeople}
                        onAssignRating={handleBatchRate}
                        onEditMetadata={(field, val) => handleBatchMetadata({ [field]: val })}
                        onCancel={exitBatchMode}
                        onDeselect={clearSelection}
                        onSelectLoaded={selectLoadedImages}
                      />
                    </Surface>
                  </Box>,
                  document.body,
                )}
            </Box>
          </Stack>
        </Flex>

        {/* Footer Status Bar */}
        <Flex justify="between" align="center" px="md" py="xs" className={styles.footer}>
          <LqText
            variant="xs"
            color="muted"
            style={css({ textTransform: 'uppercase' })}
            weight="bold"
          >
            {images.length} of {totalCount} Objects Loaded
          </LqText>
          <LqText
            variant="xs"
            color="muted"
            style={css({ textTransform: 'uppercase' })}
            weight="bold"
          >
            Catalog: {selectedAlbum ? currentAlbum?.name : 'Master Archive'}
          </LqText>
        </Flex>

        {/* Full Screen Viewer */}
        {viewerStartIndex !== null && (
          <MediaViewerModal
            images={images}
            initialIndex={viewerStartIndex}
            onClose={handleCloseViewer}
            onImageUpdate={(updated) => {
              const newImages = [...images];
              const idx = newImages.findIndex((img) => img.id === updated.id);
              if (idx !== -1) {
                newImages[idx] = updated;
                updateImages(() => newImages);
              }
            }}
            onEntityClick={(p) => setPreviewPerson({ id: p.id, name: p.name || '' })}
          />
        )}

        {previewPerson && (
          <React.Suspense fallback={null}>
            <Box className={styles.previewModal}>
              <EvidenceModal
                entityId={String(previewPerson.id)}
                isOpen={!!previewPerson}
                onClose={() => setPreviewPerson(null)}
              />
            </Box>
          </React.Suspense>
        )}
      </Surface>
    </>
  );
});

export default PhotoBrowser;
