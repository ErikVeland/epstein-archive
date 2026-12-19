export interface CoverageSnapshot {
  /** True only when the source was enumerated without known omissions or failures. */
  complete: boolean;
  ids: readonly string[];
}

export interface ReleaseCoverageInput {
  release: string;
  /** Null until a complete, current official release manifest has been verified. */
  expected: CoverageSnapshot | null;
  stored: CoverageSnapshot;
  catalogued: CoverageSnapshot;
  pageSearchable: CoverageSnapshot;
}

function ids(snapshot: CoverageSnapshot): Set<string> {
  return new Set(
    snapshot.ids.map((id) => {
      const parsed = /^(EFTA[0-9]{8})(?:\.pdf)?$/i.exec(id.trim());
      if (!parsed) throw new Error('Expected a complete EFTA file identifier');
      return parsed[1].toUpperCase();
    }),
  );
}

export function reconcileReleaseCoverage(input: ReleaseCoverageInput) {
  if (!input.release.trim()) throw new Error('Release identifier is required');
  const stated = input.expected;
  const expected = stated?.complete ? ids(stated) : null;
  const stored = ids(input.stored);
  const catalogued = ids(input.catalogued);
  const pages = ids(input.pageSearchable);
  const candidates = [...(expected ?? new Set([...stored, ...catalogued, ...pages]))].sort();
  const storedNotCatalogued: string[] = [];
  const cataloguedNotPageSearchable: string[] = [];
  const cataloguedWithoutStoredFile: string[] = [];
  const missingFromBoth: string[] = [];
  const unclassified: string[] = [];
  const pageIndexWithoutCatalogue: string[] = [];

  for (const id of candidates) {
    const file = stored.has(id);
    const row = catalogued.has(id);
    const page = pages.has(id);
    if (page && !row && input.catalogued.complete) pageIndexWithoutCatalogue.push(id);
    if (file && !row && input.catalogued.complete) storedNotCatalogued.push(id);
    if (row && !file && input.stored.complete) cataloguedWithoutStoredFile.push(id);
    if (row && !page && input.pageSearchable.complete) cataloguedNotPageSearchable.push(id);
    if (!file && !row && !page && expected && input.stored.complete && input.catalogued.complete)
      missingFromBoth.push(id);
    if (
      (!file && !input.stored.complete) ||
      (!row && !input.catalogued.complete) ||
      (!page && !input.pageSearchable.complete)
    )
      unclassified.push(id);
  }

  const countWithin = (set: Set<string>) => candidates.filter((id) => set.has(id)).length;
  const outsideManifest = expected
    ? [...new Set([...stored, ...catalogued, ...pages])].filter((id) => !expected.has(id)).sort()
    : null;
  return {
    release: input.release,
    expected: expected?.size ?? null,
    stored: countWithin(stored),
    catalogued: countWithin(catalogued),
    pageSearchable: candidates.filter((id) => catalogued.has(id) && pages.has(id)).length,
    storedNotCatalogued,
    cataloguedNotPageSearchable,
    cataloguedWithoutStoredFile,
    missingFromBoth,
    unclassified,
    outsideManifest,
    pageIndexWithoutCatalogue,
  };
}
