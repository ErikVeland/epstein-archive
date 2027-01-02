import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  MEDIA_REVIEW_COLLECTIONS,
  reviewCollectionForName,
  reviewCollectionForPath,
  type MediaReviewSlug,
} from '@shared/mediaReviewCollections';
import { apiClient } from '@client/services/apiClient';
import { Album, MediaImage, MediaStats, MediaTag } from '@client/types/media.types';

export type PhotoSortField =
  | 'interest'
  | 'date_added'
  | 'date_taken'
  | 'filename'
  | 'file_size'
  | 'title';
export type PhotoSortOrder = 'asc' | 'desc';

interface PersonOption {
  id: number;
  name: string;
}

interface PhotoBrowserFilters {
  selectedAlbum: number | null;
  selectedTag: number | null;
  selectedPerson: number | null;
  hasPeopleOnly: boolean;
  sortField: PhotoSortField;
  sortOrder: PhotoSortOrder;
  searchQuery: string;
  excludeTextScans: boolean;
}

interface PhotoBrowserState {
  filters: PhotoBrowserFilters;
  images: MediaImage[];
  availablePeople: PersonOption[];
  page: number;
  totalCount: number;
  hasMore: boolean;
  loading: boolean;
  pendingViewerIndex: number | null;
}

type PhotoBrowserAction =
  | {
      type: 'SET_FILTER';
      key: keyof PhotoBrowserFilters;
      value: PhotoBrowserFilters[keyof PhotoBrowserFilters];
    }
  | { type: 'SET_AVAILABLE_PEOPLE'; availablePeople: PersonOption[] }
  | { type: 'FETCH_START'; append: boolean }
  | {
      type: 'FETCH_SUCCESS';
      images: MediaImage[];
      page: number;
      totalCount: number;
      hasMore: boolean;
      append: boolean;
    }
  | { type: 'FETCH_ERROR'; append: boolean }
  | { type: 'CONSUME_PENDING_VIEWER_INDEX' }
  | { type: 'SET_PENDING_VIEWER_INDEX'; index: number | null }
  | { type: 'UPDATE_IMAGES'; updater: (images: MediaImage[]) => MediaImage[] };

const PAGE_SIZE = 24;
const PHOTO_PAGE_CACHE_TTL = 30_000;
const photoPageCache = new Map<
  string,
  { images: MediaImage[]; total: number | null; timestamp: number }
>();

function getCachedPhotoPage(key: string) {
  const entry = photoPageCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > PHOTO_PAGE_CACHE_TTL) {
    photoPageCache.delete(key);
    return null;
  }
  return entry;
}

function setCachedPhotoPage(key: string, images: MediaImage[], total: number | null) {
  photoPageCache.set(key, {
    images,
    total,
    timestamp: Date.now(),
  });
}

function parseNumericParam(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildInitialState(): PhotoBrowserState {
  const params =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();

  return {
    filters: {
      selectedAlbum: parseNumericParam(params.get('albumId')),
      selectedTag: parseNumericParam(params.get('tagId')),
      selectedPerson: parseNumericParam(params.get('personId')),
      hasPeopleOnly: params.get('hasPeople') === 'true',
      sortField: 'interest',
      sortOrder: 'desc',
      searchQuery: '',
      excludeTextScans: params.get('excludeTextScans') !== 'false', // Default to true
    },
    images: [],
    availablePeople: [],
    page: 1,
    totalCount: 0,
    hasMore: true,
    loading: true,
    pendingViewerIndex: null,
  };
}

function normalizeImage(image: Partial<MediaImage> & Record<string, unknown>): MediaImage {
  const mediaPath = String(image.path || image.file_path || '');
  const filename = String(image.filename || mediaPath.split('/').pop() || '');
  const createdAt = typeof image.createdAt === 'string' ? image.createdAt : '';
  return {
    ...(image as MediaImage),
    path: mediaPath,
    file_path: mediaPath,
    filename,
    originalFilename: String(image.originalFilename || filename),
    format: String(image.format || image.fileType || ''),
    dateAdded: String(image.dateAdded || createdAt),
    dateModified: String(image.dateModified || createdAt),
    isSensitive: Boolean(image.isSensitive),
    fileSize: Number(image.fileSize || 0),
  };
}

function reducer(state: PhotoBrowserState, action: PhotoBrowserAction): PhotoBrowserState {
  switch (action.type) {
    case 'SET_FILTER':
      return {
        ...state,
        filters: {
          ...state.filters,
          [action.key]: action.value,
        },
      };
    case 'SET_AVAILABLE_PEOPLE':
      return {
        ...state,
        availablePeople: action.availablePeople,
      };
    case 'FETCH_START':
      return {
        ...state,
        loading: true,
        ...(action.append ? {} : { images: [], page: 1, hasMore: true, pendingViewerIndex: null }),
      };
    case 'FETCH_SUCCESS':
      return {
        ...state,
        loading: false,
        images: action.append ? [...state.images, ...action.images] : action.images,
        page: action.page,
        totalCount: action.totalCount,
        hasMore: action.hasMore,
      };
    case 'FETCH_ERROR':
      return {
        ...state,
        loading: false,
        ...(action.append ? {} : { images: [], page: 1, hasMore: false }),
      };
    case 'SET_PENDING_VIEWER_INDEX':
      return {
        ...state,
        pendingViewerIndex: action.index,
      };
    case 'CONSUME_PENDING_VIEWER_INDEX':
      return {
        ...state,
        pendingViewerIndex: null,
      };
    case 'UPDATE_IMAGES':
      return {
        ...state,
        images: action.updater(state.images),
      };
    default:
      return state;
  }
}

function buildImageQuery(
  filters: PhotoBrowserFilters,
  page: number,
  reviewCollection: MediaReviewSlug | null,
  reviewItemId?: string | null,
): string {
  const params = new URLSearchParams();
  if (reviewCollection) {
    params.append('reviewCollection', reviewCollection);
    if (reviewItemId) params.append('reviewItemId', reviewItemId);
  } else if (filters.selectedAlbum) params.append('albumId', filters.selectedAlbum.toString());
  if (filters.selectedTag) params.append('tagId', filters.selectedTag.toString());
  if (filters.selectedPerson) params.append('personId', filters.selectedPerson.toString());
  if (filters.hasPeopleOnly) params.append('hasPeople', 'true');
  if (filters.excludeTextScans && !reviewCollection) params.append('excludeTextScans', 'true');
  if (filters.searchQuery.trim()) params.append('search', filters.searchQuery.trim());
  params.append('sortField', filters.sortField);
  params.append('sortOrder', filters.sortOrder);
  params.append('page', page.toString());
  params.append('limit', PAGE_SIZE.toString());
  params.append('slim', 'true');
  return `/media/images?${params.toString()}`;
}

async function fetchLibraryTotalCount(): Promise<number> {
  try {
    const response = await fetch(
      '/api/media/images?page=1&limit=1&slim=true&excludeTextScans=false',
    );
    const totalHeader = response.headers.get('X-Total-Count');
    const total = totalHeader ? Number.parseInt(totalHeader, 10) : 0;
    if (response.ok && total > 0) return total;
  } catch {
    void 0;
  }

  try {
    const stats = await apiClient.get<MediaStats>('/media/stats', { cacheTtl: 60_000 });
    if (typeof stats?.totalImages === 'number' && stats.totalImages > 0) return stats.totalImages;
  } catch {
    void 0;
  }
  return 0;
}

async function fetchBrowseableTotalCount(): Promise<number> {
  try {
    const response = await fetch(
      '/api/media/images?page=1&limit=1&slim=true&excludeTextScans=true',
    );
    const totalHeader = response.headers.get('X-Total-Count');
    const total = totalHeader ? Number.parseInt(totalHeader, 10) : 0;
    return response.ok && total > 0 ? total : 0;
  } catch {
    return 0;
  }
}

export function usePhotoBrowserData() {
  const navigate = useNavigate();
  const location = useLocation();
  const reviewCollection = reviewCollectionForPath(location.pathname);
  // A direct link may prioritize an item outside the first page. Keep that anchor
  // stable for this collection visit: the viewer replaces photoId as users browse,
  // and refetching/reordering for each selection shifts the index under the viewer.
  // MediaAndArticlesTab remounts this browser when the pathname changes.
  const [reviewItemId] = useState(() => {
    const requested = reviewCollection ? new URLSearchParams(location.search).get('photoId') : null;
    return requested && /^[1-9][0-9]{0,15}$/.test(requested) ? requested : null;
  });
  const initialPhotoConsumed = useRef(false);
  const [state, dispatch] = useReducer(reducer, undefined, buildInitialState);
  const requestKeyRef = useRef<string | null>(null);
  const loadMoreKeyRef = useRef<string | null>(null);

  const querySignature = useMemo(
    () =>
      JSON.stringify({
        reviewCollection,
        reviewItemId,
        selectedAlbum: reviewCollection ? null : state.filters.selectedAlbum,
        selectedTag: state.filters.selectedTag,
        selectedPerson: state.filters.selectedPerson,
        hasPeopleOnly: state.filters.hasPeopleOnly,
        sortField: state.filters.sortField,
        sortOrder: state.filters.sortOrder,
        searchQuery: state.filters.searchQuery.trim(),
        excludeTextScans: state.filters.excludeTextScans,
      }),
    [state.filters, reviewCollection, reviewItemId],
  );

  // Bootstrap data: albums, tags, and library total count via useQuery
  const { data: bootstrapData } = useQuery({
    queryKey: ['photo-browser-bootstrap'],
    queryFn: async () => {
      const [albumsResult, tagsResult, totalResult, browseableTotalResult] =
        await Promise.allSettled([
          apiClient.get<Album[]>('/media/albums', { cacheTtl: 60_000 }),
          apiClient.get<MediaTag[]>('/media/tags', { cacheTtl: 60_000 }),
          fetchLibraryTotalCount(),
          fetchBrowseableTotalCount(),
        ]);
      return {
        albums:
          albumsResult.status === 'fulfilled' && Array.isArray(albumsResult.value)
            ? albumsResult.value.map((album) => ({ ...album, id: Number(album.id) }))
            : ([] as Album[]),
        availableTags:
          tagsResult.status === 'fulfilled' && Array.isArray(tagsResult.value)
            ? tagsResult.value.map((tag) => ({ ...tag, id: Number(tag.id) }))
            : ([] as MediaTag[]),
        libraryTotalCount: totalResult.status === 'fulfilled' ? totalResult.value : 0,
        browseableTotalCount:
          browseableTotalResult.status === 'fulfilled' ? browseableTotalResult.value : 0,
      };
    },
    staleTime: 60_000,
  });

  const albums = useMemo(() => bootstrapData?.albums ?? [], [bootstrapData?.albums]);
  const reviewAlbum = reviewCollection
    ? albums.find((album) => album.name === MEDIA_REVIEW_COLLECTIONS[reviewCollection].name)
    : undefined;
  const availableTags = bootstrapData?.availableTags ?? [];
  const libraryTotalCount = bootstrapData?.libraryTotalCount ?? 0;
  const browseableTotalCount = bootstrapData?.browseableTotalCount ?? 0;
  const bootstrapLoaded = bootstrapData !== undefined;

  const runPageFetch = useCallback(
    async (page: number, append: boolean, signal?: AbortSignal) => {
      const endpoint = buildImageQuery(state.filters, page, reviewCollection, reviewItemId);
      const requestKey = `${querySignature}:${page}:${append ? 'append' : 'replace'}`;
      const cacheKey = `${querySignature}:${page}`;
      requestKeyRef.current = requestKey;

      dispatch({ type: 'FETCH_START', append });

      try {
        const cachedPage = reviewItemId ? null : getCachedPhotoPage(cacheKey);
        if (cachedPage) {
          dispatch({
            type: 'FETCH_SUCCESS',
            images: cachedPage.images,
            page,
            totalCount: cachedPage.total ?? cachedPage.images.length,
            hasMore:
              cachedPage.total !== null
                ? page * PAGE_SIZE < cachedPage.total
                : cachedPage.images.length === PAGE_SIZE,
            append,
          });
          return;
        }

        const response = await fetch(`/api${endpoint}`, { signal });
        if (!response.ok) throw new Error(`Media request failed: ${response.status}`);
        const data = await response.json();
        if (signal?.aborted || requestKeyRef.current !== requestKey) return;

        const normalized = Array.isArray(data) ? data.map(normalizeImage) : [];
        const totalCountHeader = response.headers.get('X-Total-Count');
        const total = totalCountHeader ? Number.parseInt(totalCountHeader, 10) : null;
        const hasMore = total !== null ? page * PAGE_SIZE < total : normalized.length === PAGE_SIZE;
        setCachedPhotoPage(cacheKey, normalized, total);

        dispatch({
          type: 'FETCH_SUCCESS',
          images: normalized,
          page,
          totalCount: total ?? normalized.length,
          hasMore,
          append,
        });

        if (
          !append &&
          page === 1 &&
          !initialPhotoConsumed.current &&
          typeof window !== 'undefined'
        ) {
          initialPhotoConsumed.current = true;
          const photoId = reviewItemId
            ? response.headers.get('X-Review-Item-Id') || reviewItemId
            : new URLSearchParams(window.location.search).get('photoId');
          if (photoId) {
            const initialIndex = normalized.findIndex((image) => image.id.toString() === photoId);
            if (initialIndex !== -1) {
              dispatch({ type: 'SET_PENDING_VIEWER_INDEX', index: initialIndex });
            }
          }
        }
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
        console.error('Failed to load images:', error);
        if (requestKeyRef.current === requestKey) {
          dispatch({ type: 'FETCH_ERROR', append });
        }
      } finally {
        if (requestKeyRef.current === requestKey) {
          loadMoreKeyRef.current = null;
        }
      }
    },
    [querySignature, reviewCollection, reviewItemId, state.filters],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);

    if (!reviewCollection && state.filters.selectedAlbum)
      url.searchParams.set('albumId', state.filters.selectedAlbum.toString());
    else url.searchParams.delete('albumId');

    if (state.filters.selectedTag)
      url.searchParams.set('tagId', state.filters.selectedTag.toString());
    else url.searchParams.delete('tagId');

    if (state.filters.selectedPerson)
      url.searchParams.set('personId', state.filters.selectedPerson.toString());
    else url.searchParams.delete('personId');

    if (state.filters.hasPeopleOnly) url.searchParams.set('hasPeople', 'true');
    else url.searchParams.delete('hasPeople');

    if (state.filters.excludeTextScans === false) url.searchParams.set('excludeTextScans', 'false');
    else url.searchParams.delete('excludeTextScans');

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl === currentUrl) return;
    navigate(nextUrl, { replace: true });
  }, [
    navigate,
    reviewCollection,
    state.filters.hasPeopleOnly,
    state.filters.selectedAlbum,
    state.filters.selectedPerson,
    state.filters.selectedTag,
    state.filters.excludeTextScans,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    loadMoreKeyRef.current = null;
    void runPageFetch(1, false, controller.signal);
    return () => controller.abort();
  }, [querySignature, runPageFetch]);

  const setSelectedAlbum = useCallback(
    (value: number | null) => {
      const album = albums.find((entry) => entry.id === value);
      const slug = album ? reviewCollectionForName(album.name) : null;
      if (slug) {
        if (reviewCollection !== slug) navigate(`/media/${slug}`);
        return;
      }
      if (reviewCollection) {
        navigate(value ? `/media/photos?albumId=${value}` : '/media/photos');
        return;
      }
      dispatch({ type: 'SET_FILTER', key: 'selectedAlbum', value });
    },
    [albums, navigate, reviewCollection],
  );

  useEffect(() => {
    if (reviewCollection || !state.filters.selectedAlbum) return;
    const album = albums.find((entry) => entry.id === state.filters.selectedAlbum);
    const slug = album ? reviewCollectionForName(album.name) : null;
    if (slug) {
      const photoId = new URLSearchParams(location.search).get('photoId');
      const suffix =
        photoId && /^[1-9][0-9]{0,15}$/.test(photoId)
          ? `?photoId=${encodeURIComponent(photoId)}`
          : '';
      navigate(`/media/${slug}${suffix}`, { replace: true });
    }
  }, [albums, location.search, navigate, reviewCollection, state.filters.selectedAlbum]);

  const setSelectedTag = useCallback((value: number | null) => {
    dispatch({ type: 'SET_FILTER', key: 'selectedTag', value });
  }, []);

  const setSelectedPerson = useCallback((value: number | null) => {
    dispatch({ type: 'SET_FILTER', key: 'selectedPerson', value });
  }, []);

  const setHasPeopleOnly = useCallback((value: boolean) => {
    dispatch({ type: 'SET_FILTER', key: 'hasPeopleOnly', value });
  }, []);

  const setSortField = useCallback((value: PhotoSortField) => {
    dispatch({ type: 'SET_FILTER', key: 'sortField', value });
  }, []);

  const setSortOrder = useCallback((value: PhotoSortOrder) => {
    dispatch({ type: 'SET_FILTER', key: 'sortOrder', value });
  }, []);

  const setSearchQuery = useCallback((value: string) => {
    dispatch({ type: 'SET_FILTER', key: 'searchQuery', value });
  }, []);

  const setExcludeTextScans = useCallback((value: boolean) => {
    dispatch({ type: 'SET_FILTER', key: 'excludeTextScans', value });
  }, []);

  const loadMore = useCallback(async () => {
    if (state.loading || !state.hasMore) return;
    const nextPage = state.page + 1;
    const loadKey = `${querySignature}:${nextPage}`;
    if (loadMoreKeyRef.current === loadKey) return;
    loadMoreKeyRef.current = loadKey;
    await runPageFetch(nextPage, true);
  }, [querySignature, runPageFetch, state.hasMore, state.loading, state.page]);

  const loadPeopleOptions = useCallback(async () => {
    if (state.availablePeople.length > 0) return;
    try {
      const response = await apiClient.get<
        | { data?: Array<{ id: number; fullName?: string; name?: string }> }
        | Array<{ id: number; fullName?: string; name?: string }>
      >('/entities?page=1&limit=100', { cacheTtl: 60_000 });
      const people = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
          ? response.data
          : [];

      dispatch({
        type: 'SET_AVAILABLE_PEOPLE',
        availablePeople: people.map((person) => ({
          id: person.id,
          name: person.fullName || person.name || `Entity ${person.id}`,
        })),
      });
    } catch {
      void 0;
    }
  }, [state.availablePeople.length]);

  const updateImages = useCallback((updater: (images: MediaImage[]) => MediaImage[]) => {
    dispatch({ type: 'UPDATE_IMAGES', updater });
  }, []);

  const consumePendingViewerIndex = useCallback(() => {
    dispatch({ type: 'CONSUME_PENDING_VIEWER_INDEX' });
  }, []);

  return {
    ...state,
    ...state.filters,
    reviewCollection,
    selectedAlbum: reviewCollection ? (reviewAlbum?.id ?? null) : state.filters.selectedAlbum,
    excludeTextScans: reviewCollection ? false : state.filters.excludeTextScans,
    albums,
    availableTags,
    libraryTotalCount,
    browseableTotalCount,
    bootstrapLoaded,
    setSelectedAlbum,
    setSelectedTag,
    setSelectedPerson,
    setHasPeopleOnly,
    setSortField,
    setSortOrder,
    setSearchQuery,
    setExcludeTextScans,
    loadPeopleOptions,
    loadMore,
    updateImages,
    consumePendingViewerIndex,
  };
}
