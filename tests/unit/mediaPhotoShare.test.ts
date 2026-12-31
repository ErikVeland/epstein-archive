import { describe, expect, it } from 'vitest';
import { buildPhotoShareMetadata } from '../../src/shared/mediaPhotoShare';

const base = 'https://example.test';
const ordinary = {
  id: 123,
  title: 'Benign fixture',
  filePath: 'data/media/images/fixtures/blue-square.png',
  fileType: 'image/png',
  isSensitive: false,
};
const stamped = {
  ...ordinary,
  id: 124,
  filePath: 'data/media/images/Confirmed Fake/fixture-stamped.png',
  metadata: { derived_file_sha256: 'a'.repeat(64) },
};

describe('photo-specific social metadata', () => {
  it('uses the exact public file and MIME type for ordinary visible photos', () => {
    expect(buildPhotoShareMetadata(base, ordinary)).toMatchObject({
      title: ordinary.title,
      image: base + '/api/media/images/123/file',
      imageType: 'image/png',
    });
  });
  it('uses the stamped canonical derivative for verified non-sensitive confirmed fakes', () => {
    expect(buildPhotoShareMetadata(base, stamped, 'confirmed-fake')).toMatchObject({
      title: expect.stringContaining('Confirmed Fake'),
      image: base + '/api/media/images/124/file',
    });
  });
  it('describes the false caption, not the genuine image, as misleading', () => {
    const misleading = {
      ...stamped,
      isSensitive: true,
      metadata: { ...stamped.metadata, reviewVerdict: 'misleading_context' },
    };
    expect(buildPhotoShareMetadata(base, misleading, 'confirmed-fake')).toMatchObject({
      title: 'Misleading context: Benign fixture',
      image: base + '/epstein-files.jpg',
      description: 'Real image, incorrect text. See the verified source and correction.',
    });
  });
  it('never uses a raw unmarked review image even from the ordinary photo route', () => {
    const unmarked = { ...stamped, filePath: 'data/media/images/Confirmed Fake/fixture.png' };
    expect(buildPhotoShareMetadata(base, unmarked).image).toBe(base + '/epstein-files.jpg');
    expect(buildPhotoShareMetadata(base, stamped, 'unconfirmed-claims').image).toBe(
      base + '/epstein-files.jpg',
    );
  });
  it('withholds image content when sensitive, unknown, private, duplicate, missing or unstamped', () => {
    for (const photo of [
      { ...stamped, isSensitive: true },
      { ...stamped, isSensitive: undefined },
      { ...ordinary, metadata: { isSensitive: true } },
      { ...ordinary, metadata: { visibility: 'private' } },
      { ...ordinary, metadata: { source_file_status: 'missing' } },
      { ...ordinary, metadata: { duplicate_of_media_id: '111' } },
      { ...stamped, metadata: {} },
    ]) {
      expect(buildPhotoShareMetadata(base, photo).image).toBe(base + '/epstein-files.jpg');
    }
  });
});
