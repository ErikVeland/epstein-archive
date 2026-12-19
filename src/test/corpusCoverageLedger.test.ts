import { describe, expect, it } from 'vitest';
import { reconcileReleaseCoverage } from '../shared/corpusCoverageLedger.js';

const snapshot = (...ids: string[]) => ({ complete: true, ids });
const fixture = {
  release: 'DOJ Data Set 12',
  expected: snapshot('EFTA02730265', 'EFTA02731082', 'EFTA02731485'),
  stored: snapshot('EFTA02730265.pdf', 'efta02730265', 'EFTA02731082', 'EFTA02730267'),
  catalogued: snapshot('EFTA02731082'),
  pageSearchable: snapshot(),
};

describe('release coverage ledger', () => {
  it('distinguishes exact stored, catalogued, page-searchable and missing file identities', () => {
    expect(reconcileReleaseCoverage(fixture)).toMatchObject({
      expected: 3,
      stored: 2,
      catalogued: 1,
      pageSearchable: 0,
      storedNotCatalogued: ['EFTA02730265'],
      cataloguedNotPageSearchable: ['EFTA02731082'],
      missingFromBoth: ['EFTA02731485'],
      outsideManifest: ['EFTA02730267'],
    });
  });

  it('does not call absent items missing when source enumeration is incomplete', () => {
    expect(
      reconcileReleaseCoverage({ ...fixture, stored: { complete: false, ids: [] } }),
    ).toMatchObject({
      missingFromBoth: [],
      cataloguedWithoutStoredFile: [],
      unclassified: ['EFTA02730265', 'EFTA02731082', 'EFTA02731485'],
    });
  });

  it('does not infer a denominator or claim absent paths from a partial official manifest', () => {
    expect(
      reconcileReleaseCoverage({
        ...fixture,
        expected: { complete: false, ids: fixture.expected.ids },
      }),
    ).toMatchObject({
      expected: null,
      missingFromBoth: [],
      outsideManifest: null,
    });
  });

  it('flags a page-index orphan without counting it as findable', () => {
    expect(
      reconcileReleaseCoverage({ ...fixture, pageSearchable: snapshot('EFTA02731485') }),
    ).toMatchObject({
      pageSearchable: 0,
      missingFromBoth: [],
      pageIndexWithoutCatalogue: ['EFTA02731485'],
    });
  });
});
