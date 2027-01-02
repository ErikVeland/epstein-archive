import type { MediaImage } from '@client/types/media.types';
import { reviewImageStamp } from '@shared/mediaReviewCollections';
import styles from './ReviewImageStamp.module.css';

export function ReviewImageStamp({ image }: { image: MediaImage }) {
  const label = reviewImageStamp(image.albumName, image.metadata);
  return label ? (
    <span className={styles.stamp} data-testid="review-image-stamp">
      {label}
    </span>
  ) : null;
}
