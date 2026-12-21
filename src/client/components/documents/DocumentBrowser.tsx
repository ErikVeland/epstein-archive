import { OfficialReleaseIndex } from './OfficialReleaseIndex';
import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Surface } from '@client/design-system/components/surfaces/Surface';
import { Box } from '@client/design-system/components/layout/Box';
import { Document, BrowseFilters, DocumentCollection } from '@client/types/documents';
import { useNavigation } from '@client/services/NavigationContext';
import { useHighlightNavigation } from '@client/hooks/useHighlightNavigation';
import { HighlightNavigationControls } from './HighlightNavigationControls';
import { useFilters } from '@client/contexts/useFilters';
import { DOJ_TRANCHE_OPTIONS } from './documentTrancheOptions';
import { DocumentBrowserHeader } from './DocumentBrowserHeader';
import { DocumentBrowserFilters } from './DocumentBrowserFilters';
import { DocumentHighlights } from './DocumentHighlights';
import { DocumentList } from './DocumentList';
import { useDocumentBrowserData } from '@client/hooks/useDocumentBrowserData';
import { useBackLinkState } from '@client/hooks/useReliableBackNavigation';
import { usePageScrollRestoration } from '@client/hooks/usePageScrollRestoration';
import { useLocation, useNavigate } from 'react-router-dom';
import type { SearchMode } from '@client/services/apiClient';
import styles from './DocumentBrowser.module.css';

interface DocumentBrowserProps {
  searchTerm?: string;
  onSearchTermChange?: (term: string) => void;
  selectedDocumentId?: string;
}

const DEFAULT_EXCLUDED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/tiff',
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'audio/mpeg',
  'audio/wav',
  'application/octet-stream',
  'application/x-sql' + 'ite3',
  'application/zip',
];

const SEARCH_MODES: SearchMode[] = ['lexical', 'semantic', 'hybrid'];

const toSearchMode = (value: string | null): SearchMode => {
  // Back-compat: older deep links used user-facing labels instead of API modes.
  if (value === 'keyword') return 'lexical';
  if (value === 'conceptual') return 'semantic';
  return value && SEARCH_MODES.includes(value as SearchMode) ? (value as SearchMode) : 'lexical';
};

export const DocumentBrowser: React.FC<DocumentBrowserProps> = ({
  searchTerm: externalSearchTerm,
  onSearchTermChange,
  selectedDocumentId,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const backLinkState = useBackLinkState();
  const { filters: globalFilters } = useFilters();
  const navigation = useNavigation();
  const { searchTerm: contextSearchTerm, setSearchTerm: setContextSearchTerm } = navigation;
  const hasExternalSearchTerm = externalSearchTerm !== undefined;

  const routeSearchTerm = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return params.get('search') || params.get('q') || '';
  }, [location.search]);

  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'date' | 'red_flag' | 'fileType' | 'size'>(
    'red_flag',
  );
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [collection, _setCollection] = useState<DocumentCollection | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [hideLowCredibility, setHideLowCredibility] = useState(false);
  const [itemsPerPage, setItemsPerPage] = useState(50);
  const [densityMode, setDensityMode] = useState<'compact' | 'comfortable'>(() => {
    if (typeof window === 'undefined') return 'compact';
    const saved = window.localStorage.getItem('document-browser-density');
    return saved === 'comfortable' ? 'comfortable' : 'compact';
  });
  const [searchInput, setSearchInput] = useState(routeSearchTerm);
  const [searchMode, setSearchModeState] = useState<SearchMode>(() => {
    if (typeof window === 'undefined') return 'lexical';
    const params = new URLSearchParams(window.location.search);
    return toSearchMode(params.get('mode') || params.get('searchMode'));
  });
  const [isHeaderCondensed, setIsHeaderCondensed] = useState(false);
  const [jumpToPage, setJumpToPage] = useState('');

  const effectiveSearchTerm = searchInput;
  const availableCollections = useMemo<Array<{ id: string; name: string }>>(() => [], []);

  const [filters, setFilters] = useState<BrowseFilters>(() => {
    const params =
      typeof window === 'undefined'
        ? new URLSearchParams()
        : new URLSearchParams(window.location.search);
    const sourceParam = params.get('source');
    const includeMedia = params.get('includeMedia') === 'true';
    return {
      fileType: [],
      dateRange: {},
      entities: [],
      categories: [],
      redFlagLevel: { min: 0, max: 5 },
      confidentiality: [],
      source: sourceParam
        ? sourceParam
            .split(',')
            .map((source) => source.trim())
            .filter(Boolean)
        : [],
      includeMedia,
      excludedFileTypes: includeMedia ? [] : DEFAULT_EXCLUDED_TYPES,
    };
  });

  const documentContainerRef = useRef<HTMLDivElement>(null);
  const { currentHighlightIndex, totalHighlights, nextHighlight, prevHighlight, hasHighlights } =
    useHighlightNavigation(effectiveSearchTerm, documentContainerRef);

  useEffect(() => {
    setSearchInput(routeSearchTerm);
    if (hasExternalSearchTerm) {
      onSearchTermChange?.(routeSearchTerm);
    } else {
      setContextSearchTerm(routeSearchTerm);
    }
  }, [hasExternalSearchTerm, onSearchTermChange, routeSearchTerm, setContextSearchTerm]);
  const openDocumentRoute = useCallback(
    (document: Document) => {
      const params = new URLSearchParams(window.location.search);
      if (effectiveSearchTerm?.trim()) {
        params.set('search', effectiveSearchTerm.trim());
      } else {
        params.delete('search');
      }
      if (searchMode === 'lexical') {
        params.delete('mode');
        params.delete('searchMode');
      } else {
        params.set('mode', searchMode);
        params.delete('searchMode');
      }
      const query = params.toString();
      navigate(`/documents/${encodeURIComponent(document.id)}${query ? `?${query}` : ''}`, {
        state: backLinkState,
      });
    },
    [backLinkState, effectiveSearchTerm, navigate, searchMode],
  );

  const setSearchMode = useCallback(
    (mode: SearchMode) => {
      setSearchModeState(mode);
      const params = new URLSearchParams(window.location.search);
      if (mode === 'lexical') {
        params.delete('mode');
        params.delete('searchMode');
      } else {
        params.set('mode', mode);
        params.delete('searchMode');
      }
      const nextUrl = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ''
      }`;
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (nextUrl === currentUrl) return;
      navigate(nextUrl, { replace: true });
    },
    [navigate],
  );

  const handleHoverStart = useCallback((_doc: Document, _rect: DOMRect) => {}, []);

  const handleHoverEnd = useCallback(() => {}, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (externalSearchTerm !== undefined) {
        if (externalSearchTerm !== searchInput) onSearchTermChange?.(searchInput);
      } else if (contextSearchTerm !== searchInput) {
        setContextSearchTerm(searchInput);
      }

      const params = new URLSearchParams(location.search);
      const normalizedSearch = searchInput.trim();
      const currentSearch = params.get('search') || params.get('q') || '';
      if (normalizedSearch === currentSearch && !params.has('q')) return;
      if (normalizedSearch) {
        params.set('search', normalizedSearch);
      } else {
        params.delete('search');
      }
      params.delete('q');
      const query = params.toString();
      navigate(`${location.pathname}${query ? `?${query}` : ''}`, { replace: true });
    }, 260);
    return () => window.clearTimeout(timer);
  }, [
    contextSearchTerm,
    externalSearchTerm,
    location.pathname,
    location.search,
    navigate,
    onSearchTermChange,
    searchInput,
    setContextSearchTerm,
  ]);

  useEffect(() => {
    window.localStorage.setItem('document-browser-density', densityMode);
  }, [densityMode]);

  useEffect(() => {
    const onScroll = () => setIsHeaderCondensed(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const {
    documents,
    filteredDocuments,
    currentPage,
    setCurrentPage,
    totalDocuments,
    isFetching,
    isError,
    error,
    searchMeta,
    retry,
  } = useDocumentBrowserData({
    effectiveSearchTerm,
    globalTimeRange: globalFilters.timeRange,
    sortBy,
    sortOrder,
    filters,
    itemsPerPage,
    hideLowCredibility,
    selectedDocumentId,
    searchMode,
  });
  usePageScrollRestoration(
    `/documents:${effectiveSearchTerm || ''}:${searchMode}:${sortBy}:${sortOrder}:${currentPage}`,
  );

  const fileTypeOptions = useMemo(() => {
    if (!collection) return [];
    return Array.from(collection.fileTypes.entries()).map(([type, count]) => ({
      value: type,
      label: `${type} (${count})`,
    }));
  }, [collection]);

  const sourceOptions = useMemo(() => {
    const sources = [...new Set(documents.map((doc) => doc.metadata?.source || 'Unknown'))];
    return sources.map((source) => ({
      value: source,
      label: source,
    }));
  }, [documents]);

  const handleFilterChange = useCallback(
    (key: keyof BrowseFilters, value: BrowseFilters[keyof BrowseFilters]) => {
      setFilters((prev) => ({
        ...prev,
        [key]: value,
      }));
    },
    [],
  );

  const selectedTranche = useMemo(() => {
    const activeSources = [...(filters.source || [])].sort();
    if (activeSources.length === 0) return 'all';

    const matching = DOJ_TRANCHE_OPTIONS.find((entry) => {
      if (entry.sources.length !== activeSources.length) return false;
      return [...entry.sources].sort().every((source, idx) => source === activeSources[idx]);
    });
    return matching?.value || 'all';
  }, [filters.source]);

  const applyTrancheFilter = useCallback(
    (trancheValue: string) => {
      const option = DOJ_TRANCHE_OPTIONS.find((entry) => entry.value === trancheValue);
      const sources = option ? option.sources : [];
      handleFilterChange('source', sources);
      const params = new URLSearchParams(window.location.search);
      if (sources.length > 0) params.set('source', sources.join(','));
      else params.delete('source');
      const query = params.toString();
      navigate(`${window.location.pathname}${query ? `?${query}` : ''}`, { replace: true });
    },
    [handleFilterChange, navigate],
  );

  const handleExcludedTypeToggle = (fileType: string) => {
    const currentExcluded = filters.excludedFileTypes || [];
    const updatedExcluded = currentExcluded.includes(fileType)
      ? currentExcluded.filter((t) => t !== fileType)
      : [...currentExcluded, fileType];
    handleFilterChange('excludedFileTypes', updatedExcluded);
  };

  const handleRedFlagLevelChange = (min: number, max: number) => {
    handleFilterChange('redFlagLevel', { min, max });
  };

  return (
    <Surface variant="glass" className={styles.pageShell}>
      <Box className={styles.contentWrap}>
        <DocumentBrowserHeader
          isHeaderCondensed={isHeaderCondensed}
          searchInput={searchInput}
          setSearchInput={setSearchInput}
          selectedTranche={selectedTranche}
          applyTrancheFilter={applyTrancheFilter}
          sortBy={sortBy}
          setSortBy={setSortBy}
          sortOrder={sortOrder}
          setSortOrder={setSortOrder}
          itemsPerPage={itemsPerPage}
          setItemsPerPage={setItemsPerPage}
          setCurrentPage={setCurrentPage}
          densityMode={densityMode}
          setDensityMode={setDensityMode}
          viewMode={viewMode}
          setViewMode={setViewMode}
          showFilters={showFilters}
          setShowFilters={setShowFilters}
          isFetching={isFetching}
          filteredCount={filteredDocuments.length}
          totalDocuments={totalDocuments}
          searchMode={searchMode}
          setSearchMode={setSearchMode}
          searchMeta={searchMeta}
        />

        <OfficialReleaseIndex />

        <DocumentHighlights onOpen={openDocumentRoute} />

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className={styles.filterMotion}
            >
              <DocumentBrowserFilters
                localFilters={filters}
                handleFilterChange={handleFilterChange}
                handleRedFlagLevelChange={handleRedFlagLevelChange}
                selectedTranche={selectedTranche}
                fileTypeOptions={fileTypeOptions}
                sourceOptions={sourceOptions}
                availableCollections={availableCollections}
                hideLowCredibility={hideLowCredibility}
                setHideLowCredibility={setHideLowCredibility}
                handleExcludedTypeToggle={handleExcludedTypeToggle}
                defaultExcludedTypes={DEFAULT_EXCLUDED_TYPES}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {hasHighlights && (
          <div className={styles.highlightWrap}>
            <HighlightNavigationControls
              currentHighlightIndex={currentHighlightIndex}
              totalHighlights={totalHighlights}
              onNext={nextHighlight}
              onPrev={prevHighlight}
              className={styles.highlightControl}
            />
          </div>
        )}

        <DocumentList
          documents={documents}
          filteredDocuments={filteredDocuments}
          viewMode={viewMode}
          densityMode={densityMode}
          handleDocumentSelect={openDocumentRoute}
          handleHoverStart={handleHoverStart}
          handleHoverEnd={handleHoverEnd}
          isFetching={isFetching}
          onRetry={retry}
          isError={isError}
          error={error}
          currentPage={currentPage}
          totalDocuments={totalDocuments}
          itemsPerPage={itemsPerPage}
          setCurrentPage={setCurrentPage}
          searchTerm={searchInput}
          documentContainerRef={documentContainerRef}
          jumpToPage={jumpToPage}
          setJumpToPage={setJumpToPage}
        />
      </Box>
    </Surface>
  );
};
