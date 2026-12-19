import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import ArchiveSpotlights from '../client/features/spotlights/ArchiveSpotlights';
import { archiveSpotlights } from '../client/features/spotlights/archiveSpotlightsData';
import DojReleaseChangesPage from '../client/pages/DojReleaseChangesPage';
import EvidenceSpotlightPage from '../client/pages/EvidenceSpotlightPage';
import TransparencyBillPage from '../client/pages/TransparencyBillPage';

const render = (element: React.ReactNode) =>
  renderToStaticMarkup(
    <HelmetProvider>
      <MemoryRouter>{element}</MemoryRouter>
    </HelmetProvider>,
  );

it('keeps the leading hero and both no-script fallbacks in the requested order', () => {
  expect(archiveSpotlights.map(({ href }) => href)).toEqual([
    '/shredded',
    '/doj-release-changes',
    '/evidence-spotlight',
    '/hr185',
  ]);
  for (const html of [
    render(<ArchiveSpotlights />),
    readFileSync('index.html', 'utf8'),
    readFileSync('public/the-epstein-files/index.html', 'utf8'),
  ]) {
    expect(html).toContain('Spotlights');
    const positions = archiveSpotlights.map(({ href, title }) => {
      expect(html).toContain(title);
      return html.indexOf(`href="${href}"`);
    });
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  }
});

it('distinguishes conviction from an untried charge and links to both acts', () => {
  const evidence = render(<EvidenceSpotlightPage />);
  expect(evidence).toContain('Maxwell conviction upheld');
  expect(evidence).toContain('He died before trial');
  expect(evidence).toContain('govinfo.gov/app/details/USCOURTS-ca2-22-01426');
  const acts = render(<TransparencyBillPage />);
  expect(acts).toContain('govinfo.gov/app/details/PLAW-119publ38');
  expect(acts).toContain('/legislation/BILLS-119hr185enr.pdf');
});

it('does not claim a clean release when the DOJ change log has no reviewed records', () => {
  const html = render(<DojReleaseChangesPage />);
  expect(html).toContain('No individual files have been verified for this list yet.');
  expect(html).toContain('That does not mean no files changed.');
});
