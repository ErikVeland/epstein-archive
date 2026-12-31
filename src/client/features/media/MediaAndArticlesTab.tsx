import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '@client/components/common/Icon';
import ScopedErrorBoundary from '@client/components/common/ScopedErrorBoundary';
import { useAuth } from '@client/contexts/AuthContext';
import { useBackLinkState } from '@client/hooks/useReliableBackNavigation';
import { SEO } from '@client/components/common/SEO';
import { cn } from '@client/utils/cn';
import styles from './MediaAndArticlesTab.module.css';
import { MEDIA_REVIEW_COLLECTIONS, reviewCollectionForPath } from '@shared/mediaReviewCollections';
import { buildPhotoShareMetadata } from '@shared/mediaPhotoShare';

import { Button } from '@client/design-system/lib';

// Lazy load the tabs to prevent crashes
const ArticlesTab = React.lazy(() => import('./ArticlesTab'));
const MediaTab = React.lazy(() => import('./MediaTab'));
const AudioTab = React.lazy(() => import('./AudioTab'));
const VideoTab = React.lazy(() => import('./VideoTab'));
const FaceGallery = React.lazy(() =>
  import('@client/components/faces/FaceGallery').then((m) => ({ default: m.FaceGallery })),
);

export const MediaAndArticlesTab: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const backLinkState = useBackLinkState();
  const { isAdmin } = useAuth();
  const [shareMetadata, setShareMetadata] = useState<{
    route: string;
    title: string;
    description: string;
    image?: string;
    imageAlt?: string;
  } | null>(null);

  // Determine active sub-tab from URL path
  const getActiveSubTab = (): 'articles' | 'photos' | 'audio' | 'video' | 'faces' => {
    if (location.pathname === '/media/articles') return 'articles';
    if (location.pathname === '/media/photos') return 'photos';
    if (location.pathname === '/media/audio') return 'audio';
    if (location.pathname === '/media/video') return 'video';
    if (location.pathname === '/media/faces') return 'faces';
    return 'photos'; // default
  };

  const activeSubTab = getActiveSubTab();
  const reviewCollection = reviewCollectionForPath(location.pathname);
  const reviewMeta = reviewCollection ? MEDIA_REVIEW_COLLECTIONS[reviewCollection] : null;
  const route = location.pathname + location.search;
  const effectiveShareMetadata =
    shareMetadata?.route === route
      ? shareMetadata
      : reviewMeta
        ? {
            title: reviewMeta.title,
            description: reviewMeta.description,
            image: `${window.location.origin}/epstein-files.jpg`,
            imageAlt: 'Epstein Files archive',
          }
        : null;
  const shareUrl = useMemo(
    () => `${window.location.origin}${location.pathname}${location.search}`,
    [location.pathname, location.search],
  );

  // Redirect /media to /media/photos by default
  useEffect(() => {
    if (location.pathname === '/media') {
      const params = new URLSearchParams(location.search);
      const hasAudioHints = !params.has('photoId') && (params.has('albumId') || params.has('id'));
      navigate(
        {
          pathname: hasAudioHints ? '/media/audio' : '/media/photos',
          search: location.search,
        },
        { replace: true, state: backLinkState },
      );
    }
  }, [backLinkState, location.pathname, location.search, navigate]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(location.search);
    const albumId = params.get('albumId');
    const mediaId = params.get('photoId') || params.get('id');
    const baseUrl = window.location.origin;

    const resolve = async () => {
      try {
        if (
          (location.pathname === '/media/photos' || reviewCollection) &&
          mediaId &&
          /^[1-9][0-9]{0,15}$/.test(mediaId)
        ) {
          const endpoint = reviewCollection
            ? `/api/media/images?reviewCollection=${reviewCollection}&reviewItemId=${mediaId}&page=1&limit=24`
            : `/api/media/images/${mediaId}`;
          const response = await fetch(endpoint);
          if (!response.ok || cancelled) return;
          const payload = await response.json();
          const photo = reviewCollection
            ? Array.isArray(payload)
              ? payload.find((item) => String(item.id) === mediaId)
              : null
            : payload;
          if (!photo || String(photo.id) !== mediaId || cancelled) return;
          // Review route data is independently validated by its collection list.
          // SSR resolves aliases and determines stamped preview eligibility for crawlers.
          const details = buildPhotoShareMetadata(baseUrl, photo, reviewCollection);
          if (!cancelled) setShareMetadata({ route, ...details });
          return;
        }

        if (reviewCollection) return;
        if (location.pathname === '/media/audio' && mediaId) {
          if (!cancelled)
            setShareMetadata({
              route,
              title: `Epstein Audio ${mediaId}`,
              description: 'Shared audio record from the Epstein Files media archive.',
              image: `${baseUrl}/epstein-files.jpg`,
              imageAlt: `Audio recording ${mediaId}`,
            });
          return;
        }

        if (location.pathname === '/media/video' && mediaId) {
          if (!cancelled)
            setShareMetadata({
              route,
              title: `Epstein Video ${mediaId}`,
              description: 'Shared video record from the Epstein Files media archive.',
              image: `${baseUrl}/epstein-files.jpg`,
              imageAlt: `Video recording ${mediaId}`,
            });
          return;
        }

        if (albumId) {
          if (!cancelled)
            setShareMetadata({
              route,
              title: `Epstein Media Album ${albumId}`,
              description: 'Shared media album from the Epstein Files archive.',
              image: `${baseUrl}/epstein-files.jpg`,
              imageAlt: `Album ${albumId} preview`,
            });
        }
      } catch {
        // The route-level neutral preview remains safe if details are unavailable.
      }
    };

    void resolve();
    return () => {
      cancelled = true;
    };
  }, [location.pathname, location.search, reviewCollection, route]);

  const navigateToTab = (tab: string) => {
    navigate(
      {
        pathname: `/media/${tab}`,
        search: reviewCollection ? '' : location.search,
      },
      { state: backLinkState },
    );
  };

  const tabClassName = (tab: 'articles' | 'photos' | 'audio' | 'video' | 'faces') =>
    cn(styles.tabButton, activeSubTab === tab && styles.tabButtonActive);

  return (
    <div className={styles.container}>
      <SEO
        title={effectiveShareMetadata?.title || 'Epstein Media Archive'}
        description={
          effectiveShareMetadata?.description ||
          'Explore photos, audio, and video records linked to the Epstein files archive.'
        }
        image={effectiveShareMetadata?.image || `${window.location.origin}/epstein-files.jpg`}
        imageAlt={effectiveShareMetadata?.imageAlt || 'Epstein media archive'}
        type="article"
        url={shareUrl}
        canonical={shareUrl}
        schema={{
          '@context': 'https://schema.org',
          '@type': 'MediaGallery',
          name: effectiveShareMetadata?.title || 'Epstein Media Archive',
          description:
            effectiveShareMetadata?.description ||
            'Photos, audio, and video records from the Epstein Files archive.',
          url: shareUrl,
        }}
      />
      {/* Sub-tab Navigation */}
      <div className={styles.tabBar}>
        <Button unstyled onClick={() => navigateToTab('photos')} className={tabClassName('photos')}>
          <Icon name="Image" className={styles.tabIcon} />
          <span className={styles.tabLabel}>Images</span>
        </Button>
        <Button unstyled onClick={() => navigateToTab('audio')} className={tabClassName('audio')}>
          <Icon name="Music" className={styles.tabIcon} />
          <span className={styles.tabLabel}>Audio</span>
        </Button>
        <Button unstyled onClick={() => navigateToTab('video')} className={tabClassName('video')}>
          <Icon name="Film" className={styles.tabIcon} />
          <span className={styles.tabLabel}>Video</span>
        </Button>
        <Button
          unstyled
          onClick={() => navigateToTab('articles')}
          className={tabClassName('articles')}
        >
          <Icon name="Newspaper" className={styles.tabIcon} />
          <span className={styles.tabLabel}>Articles</span>
        </Button>
        {isAdmin && (
          <Button unstyled onClick={() => navigateToTab('faces')} className={tabClassName('faces')}>
            <Icon name="User" className={styles.tabIcon} />
            <span className={styles.tabLabel}>Faces (Admin)</span>
          </Button>
        )}
      </div>

      {/* Content Area with isolation */}
      <div className={styles.contentArea}>
        <ScopedErrorBoundary>
          <Suspense
            fallback={
              <div className={styles.loadingOverlay}>
                <div className={styles.loadingContent}>
                  <div className={styles.spinner} />
                  <p className={styles.loadingLabel}>Decryption in progress...</p>
                </div>
              </div>
            }
          >
            {activeSubTab === 'articles' && (
              <div className={styles.tabPanel}>
                <ScopedErrorBoundary>
                  <ArticlesTab />
                </ScopedErrorBoundary>
              </div>
            )}
            {activeSubTab === 'photos' && (
              <div className={styles.tabPanel} key={location.pathname}>
                <ScopedErrorBoundary>
                  <MediaTab />
                </ScopedErrorBoundary>
              </div>
            )}
            {activeSubTab === 'audio' && (
              <div className={styles.tabPanel}>
                <ScopedErrorBoundary>
                  <AudioTab />
                </ScopedErrorBoundary>
              </div>
            )}
            {activeSubTab === 'video' && (
              <div className={styles.tabPanel}>
                <ScopedErrorBoundary>
                  <VideoTab />
                </ScopedErrorBoundary>
              </div>
            )}
            {activeSubTab === 'faces' && isAdmin && (
              <div className={styles.tabPanel}>
                <ScopedErrorBoundary>
                  <FaceGallery />
                </ScopedErrorBoundary>
              </div>
            )}
          </Suspense>
        </ScopedErrorBoundary>
      </div>
    </div>
  );
};
