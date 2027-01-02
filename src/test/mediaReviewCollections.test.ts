import { describe, expect, it } from 'vitest';
import {
  MEDIA_REVIEW_COLLECTIONS,
  reviewCollectionForName,
  reviewCollectionForPath,
  reviewImageStamp,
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

describe('review image presentation stamps', () => {
  it('labels existing confirmed fake records but never stamps ordinary or unresolved evidence', () => {
    expect(reviewImageStamp('Confirmed Fake', {})).toBe('FAKE');
    expect(reviewImageStamp('Unconfirmed Claims', {})).toBeNull();
    expect(reviewImageStamp('DOJ Data Set 10', {})).toBeNull();
    expect(reviewImageStamp(undefined, { source_collection: 'Confirmed Fake' })).toBe('FAKE');
  });
  it('distinguishes real miscaptioned images and incorrectly identified portraits', () => {
    expect(reviewImageStamp('Confirmed Fake', { reviewVerdict: 'misleading_context' })).toBe(
      'REAL IMAGE · INCORRECT TEXT',
    );
    expect(
      reviewImageStamp('Confirmed Fake', { provenance: { status: 'misleading_context' } }),
    ).toBe('REAL IMAGE · INCORRECT TEXT');
    expect(
      reviewImageStamp('Confirmed Fake', {
        reviewVerdict: 'Misidentified portrait; misleading legal caption',
      }),
    ).toBe('INCORRECT CONTEXT');
  });
});
