import { describe, expect, it } from 'vitest';
import {
  originalSourceEntityCandidateIds,
  projectOriginalSourceEntityCitations,
  originalSourcePageUrl,
  originalSourceViewerUrl,
  ZORRO_ORIGINAL_DOCUMENT_ID,
  ZORRO_ORIGINAL_SHA256,
  validatedOriginalSourceEntityCitations,
} from '../shared/reviewedOriginalEntityCitations';
import { mapDocumentDetailDto } from '../server/mappers/documentsDtoMapper';
import { documentDetailSchema } from '../shared/schemas/documents';
const ids = originalSourceEntityCandidateIds();
const identities = [
  'Prince Andrew',
  'Naomi Judd',
  'Jack Horner',
  'Geoffrey West',
  'Leon Black',
  'Sultan Bin Sulayem',
  'Steve Hanson',
  'Bill Clinton',
  'Soon Yi',
  'Daniel Hillis',
  'Joshua Cooper Ramo',
  'Ed Boyden',
  'Greg Wyler',
  'Donald Trump',
  'Les Wexner',
  'Gary King',
  'Bruce King',
  'Darren Indyke',
  'Richard Kahn',
  'Sarah Kellen',
  'Nadia Marcinkova',
  'Jean Luc Brunel',
  'Jeffrey Epstein',
  'Ghislaine Maxwell',
  'Bill Richardson',
  'Woody Allen',
  'Peter Thiel',
  'Reid Hoffman',
  'Michael Bay',
].map((name, i) => ({ id: ids[i], name }));
describe('reviewed original-publisher page references', () => {
  it('binds all 29 distinct canonical identities to exact immutable original source and locators', () => {
    const links = projectOriginalSourceEntityCitations(
      ZORRO_ORIGINAL_DOCUMENT_ID,
      ZORRO_ORIGINAL_SHA256,
      identities,
    );
    expect(links).toHaveLength(29);
    expect(links.slice(0, 4).map((x) => [x.name, x.count])).toEqual([
      ['Jeffrey Epstein', 110],
      ['Gary King', 46],
      ['Bill Richardson', 37],
      ['Ghislaine Maxwell', 37],
    ]);
    expect(new Set(links.map((x) => x.id)).size).toBe(29);
    expect(links.find((x) => x.id === '9')).toMatchObject({
      count: 21,
      pages: [33, 88, 89, 90, 114, 118, 127, 231, 242, 243],
    });
    expect(links.find((x) => x.id === '565639')).toMatchObject({
      count: 15,
      pages: [25, 32, 35, 36, 45, 46, 48, 247, 248, 252],
    });
    expect(
      links.every((x) => x.pages.every((p) => originalSourcePageUrl(p).endsWith('#page=' + p))),
    ).toBe(true);
    expect(() => originalSourcePageUrl(333)).toThrow();
    expect(() => originalSourcePageUrl(0)).toThrow();
    expect(originalSourceViewerUrl(88)).toBe(
      '/documents/1429932?modalTab=viewer&viewMode=pdf&page=88&sourceCitation=original',
    );
    expect(() => originalSourceViewerUrl(333)).toThrow();
    expect(() => originalSourceViewerUrl(0)).toThrow();
  });
  it('fails closed on original drift, document mismatch, identity drift, and duplicates', () => {
    expect(projectOriginalSourceEntityCitations('999', ZORRO_ORIGINAL_SHA256, identities)).toEqual(
      [],
    );
    expect(
      projectOriginalSourceEntityCitations(ZORRO_ORIGINAL_DOCUMENT_ID, 'a'.repeat(64), identities),
    ).toEqual([]);
    expect(
      projectOriginalSourceEntityCitations(ZORRO_ORIGINAL_DOCUMENT_ID, ZORRO_ORIGINAL_SHA256, [
        { id: '9', name: 'Different person' },
      ]),
    ).toEqual([]);
    expect(
      projectOriginalSourceEntityCitations(ZORRO_ORIGINAL_DOCUMENT_ID, ZORRO_ORIGINAL_SHA256, [
        identities[0],
        identities[0],
      ]),
    ).toHaveLength(1);
  });
  it('rebuilds reviewed citations without caller-provided context, pages or offsets, separate from existing reading-copy links', () => {
    const links = projectOriginalSourceEntityCitations(
      ZORRO_ORIGINAL_DOCUMENT_ID,
      ZORRO_ORIGINAL_SHA256,
      identities,
    );
    expect(
      validatedOriginalSourceEntityCitations([
        { ...links[0], context: 'private fixture', pages: [999], offset: 123 },
      ]),
    ).toEqual([links[0]]);
    const dto = mapDocumentDetailDto({
      id: ZORRO_ORIGINAL_DOCUMENT_ID,
      metadata: {
        archive_record_kind: 'official_report_privacy_screened_reading_copy',
        source_original_sha256: ZORRO_ORIGINAL_SHA256,
      },
      originalSourceEntities: links,
      publicEntityLinksReviewed: true,
      publicEntityLinksRevisionVerified: true,
      publicEntityLinks: [{ id: '1', name: 'Jeffrey Epstein', entityType: 'Person', mentions: 48 }],
    });
    expect(dto.entities).toHaveLength(1);
    expect(dto.originalSourceEntities).toHaveLength(29);
    expect(documentDetailSchema.parse(dto).originalSourceEntities).toHaveLength(29);
    expect(mapDocumentDetailDto({ ...dto, id: '999' }).originalSourceEntities).toBeUndefined();
  });
});
