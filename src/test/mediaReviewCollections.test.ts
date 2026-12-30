import { describe, expect, it } from 'vitest';
import {
  MEDIA_REVIEW_COLLECTIONS,
  reviewCollectionForName,
  reviewCollectionForPath,
} from '../shared/mediaReviewCollections';

describe('permanent review gallery routes', () => {
  it('matches exact routes and album names, never ordinary Media or arbitrary paths', () => {
    expect(reviewCollectionForPath('/media/confirmed-fake')).toBe('confirmed-fake');
    expect(reviewCollectionForPath('/media/unconfirmed-claims/')).toBe('unconfirmed-claims');
    expect(reviewCollectionForPath('/media/photos')).toBeNull();
    expect(reviewCollectionForPath('/media/confirmed-fake/other')).toBeNull();
    expect(reviewCollectionForName('Confirmed Fake')).toBe('confirmed-fake');
    expect(reviewCollectionForName('Unconfirmed Claims')).toBe('unconfirmed-claims');
    expect(reviewCollectionForName('DOJ Data Set 10')).toBeNull();
    for (const review of Object.values(MEDIA_REVIEW_COLLECTIONS)) {
      expect(review.description.toLowerCase()).toContain('not');
    }
  });
});
