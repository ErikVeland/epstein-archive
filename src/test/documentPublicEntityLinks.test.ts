import { describe, expect, it } from 'vitest';
import { documentDetailSchema } from '../shared/schemas/documents';
import { mapDocumentDetailDto } from '../server/mappers/documentsDtoMapper';

const approved = [
  {
    id: '1',
    name: 'Jeffrey Epstein',
    entityType: 'Person',
    mentions: '48',
    contexts: ['not public'],
  },
  {
    id: '2',
    name: 'Ghislaine Maxwell',
    entityType: 'Person',
    mentions: '4',
    aliases: ['not public'],
  },
];

describe('public document entity contract', () => {
  it('publishes only exact reviewed public Zorro links', () => {
    const dto = mapDocumentDetailDto({
      id: 1429932,
      publicEntityLinksReviewed: true,
      publicEntityLinks: approved,
      entities: [{ id: 999, name: 'Private fixture', contexts: ['private fixture'] }],
    });
    expect(dto.entities).toEqual([
      { id: '1', name: 'Jeffrey Epstein', entityType: 'Person', mentions: 48 },
      { id: '2', name: 'Ghislaine Maxwell', entityType: 'Person', mentions: 4 },
    ]);
    expect(dto.entityLinksStatus).toBe('reviewed');
    const parsed = documentDetailSchema.parse(dto);
    expect(parsed.entities).toEqual(dto.entities);
    expect(parsed.entityLinksStatus).toBe('reviewed');
    expect(JSON.stringify(dto.entities)).not.toContain('private');
  });
  it('never publishes the internal entity or context arrays', () => {
    const result = mapDocumentDetailDto({
      id: 10,
      entities: approved,
      mentionedEntities: approved,
    });
    expect(result.entities).toEqual([]);
    expect(result.entityLinksStatus).toBe('not_reviewed');
    expect(documentDetailSchema.parse(result).entities).toEqual([]);
  });
  it('fails closed on another document, unknown identities, mistaken type, incomplete links, duplicates or changed counts', () => {
    const cases = [
      { id: 11, publicEntityLinksReviewed: true, publicEntityLinks: approved },
      { id: 1429932, publicEntityLinksReviewed: false, publicEntityLinks: approved },
      {
        id: 1429932,
        publicEntityLinksReviewed: true,
        publicEntityLinks: [{ ...approved[0], id: '999' }, approved[1]],
      },
      {
        id: 1429932,
        publicEntityLinksReviewed: true,
        publicEntityLinks: [{ ...approved[0], entityType: 'email' }, approved[1]],
      },
      { id: 1429932, publicEntityLinksReviewed: true, publicEntityLinks: [approved[0]] },
      {
        id: 1429932,
        publicEntityLinksReviewed: true,
        publicEntityLinks: [approved[0], approved[0]],
      },
      {
        id: 1429932,
        publicEntityLinksReviewed: true,
        publicEntityLinks: [{ ...approved[0], mentions: 47 }, approved[1]],
      },
    ];
    for (const fixture of cases) {
      const dto = mapDocumentDetailDto(fixture);
      expect(dto.entities).toEqual([]);
      expect(dto.entityLinksStatus).toBe('not_reviewed');
    }
  });
});
