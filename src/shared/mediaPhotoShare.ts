import {
  MEDIA_REVIEW_COLLECTIONS,
  reviewCollectionForName,
  type MediaReviewSlug,
} from './mediaReviewCollections.js';

type PhotoShareRecord = {
  id: number | string;
  title?: string | null;
  description?: string | null;
  fileType?: string | null;
  filePath?: string | null;
  isSensitive?: boolean;
  metadata?: Record<string, unknown>;
};

/** Social crawlers never receive a user's local media consent. Review images need
 * independently verified public stamped-copy provenance before being shared. */
export function buildPhotoShareMetadata(
  baseUrl: string,
  photo: PhotoShareRecord,
  collection: MediaReviewSlug | null = null,
) {
  const metadata = photo.metadata || {};
  const pathCollection = /(?:^|\/)(Confirmed Fake|Unconfirmed Claims)\//.exec(
    photo.filePath || '',
  )?.[1];
  const inferredCollection =
    reviewCollectionForName(
      String(metadata.source_collection || metadata.sourceCollection || ''),
    ) ||
    reviewCollectionForName(pathCollection || '') ||
    (metadata.evidenceRole === 'debunking'
      ? 'confirmed-fake'
      : metadata.evidenceRole === 'claim_review'
        ? 'unconfirmed-claims'
        : null);
  const effectiveCollection = collection || inferredCollection;
  const review = effectiveCollection ? MEDIA_REVIEW_COLLECTIONS[effectiveCollection] : null;
  const title = photo.title || `Epstein Photo ${photo.id}`;
  const provenance =
    typeof metadata.provenance === 'object' && metadata.provenance !== null
      ? (metadata.provenance as Record<string, unknown>)
      : {};
  const misleadingContext =
    metadata.reviewVerdict === 'misleading_context' || provenance.status === 'misleading_context';
  const sensitive =
    photo.isSensitive !== false || metadata.isSensitive === true || metadata.isSensitive === 'true';
  const available =
    /^image\/(jpeg|png|webp|gif)$/.test(photo.fileType || '') &&
    Boolean(photo.filePath) &&
    metadata.source_file_status !== 'missing' &&
    !metadata.duplicate_of_media_id &&
    metadata.visibility !== 'private' &&
    metadata.storage_policy !== 'private' &&
    metadata.storage_policy !== 'withheld';
  const stampedReviewCopy =
    effectiveCollection === 'confirmed-fake' &&
    /(?:^|\/)Confirmed Fake\/[^/]+-stamped\.(?:jpe?g|png|webp)$/i.test(photo.filePath || '') &&
    typeof metadata.derived_file_sha256 === 'string' &&
    /^[a-f0-9]{64}$/i.test(metadata.derived_file_sha256);
  const showImage = !sensitive && available && (!effectiveCollection || stampedReviewCopy);
  return {
    title: misleadingContext
      ? `Misleading context: ${title}`
      : review
        ? `${review.title}: ${title}`
        : title,
    description: misleadingContext
      ? 'Real image, incorrect text. See the verified source and correction.'
      : review?.description ||
        photo.description ||
        'Shared image from the Epstein Files media archive.',
    image: showImage
      ? `${baseUrl}/api/media/images/${encodeURIComponent(String(photo.id))}/file`
      : `${baseUrl}/epstein-files.jpg`,
    imageAlt: showImage
      ? title
      : sensitive
        ? 'Sensitive content: preview withheld'
        : 'Epstein Files archive',
    imageType: showImage ? photo.fileType! : 'image/jpeg',
  };
}
