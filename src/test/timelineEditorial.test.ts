import { describe, expect, it } from 'vitest';
import { withTimelineEditorial } from '../server/db/timelineEditorial';

const row = (id: string, date: string) => ({ id, date, title: id, description: '' });

describe('Source-linked global timeline', () => {
  it('preserves stable records, suppresses the duplicate verdict and drops the unsourced anniversary', () => {
    const rows = withTimelineEditorial([
      row('evt-39', '2021-12-29'),
      row('evt-116', '2021-12-29'),
      row('evt-118', '2022-06-28'),
      row('evt-95', '2025-12-29'),
      row('evt-26', '1990-01-01'),
    ]);
    expect(rows.map((entry) => entry.id)).not.toContain('evt-39');
    expect(rows.map((entry) => entry.id)).not.toContain('evt-95');
    expect(rows.find((entry) => entry.id === 'evt-116')?.date).toBe('2021-12-29');
    expect(rows.find((entry) => entry.id === 'evt-118')?.date).toBe('2022-06-28');
    expect(rows.find((entry) => entry.id === 'evt-26')?.date).toBe('1990-01-01');
  });

  it('filters corrected and added dates together and orders the results by calendar date', () => {
    const rows = withTimelineEditorial([row('evt-78', '2024-06-28')], {
      startDate: '2024-09-17',
      endDate: '2025-10-06',
    });
    expect(rows.map((entry) => entry.id)).toEqual([
      'evt-editorial-maxwell-cert-denied',
      'evt-editorial-doj-maxwell-interviews',
      'evt-78',
    ]);
  });

  it('keeps unique identifiers, source links and month precision without fake evidence counts', () => {
    const rows = withTimelineEditorial([]);
    expect(rows).toHaveLength(13);
    expect(new Set(rows.map((entry) => entry.id)).size).toBe(rows.length);
    expect(rows.every((entry) => entry.sources.length > 0)).toBe(true);
    expect(
      rows.find((entry) => entry.id === 'evt-editorial-draft-federal-indictment')?.date_precision,
    ).toBe('month');
    expect(
      rows.find((entry) => entry.id === 'evt-editorial-dea-chain-reaction-report')?.sources,
    ).toContainEqual({
      label: 'DEA report · EFTA00173953',
      documentId: 1204755,
      url: '/documents?id=1204755',
    });
  });
});
