import { readFileSync, statSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import ArchiveSpotlights from '../client/features/spotlights/ArchiveSpotlights';
import { archiveSpotlights } from '../client/features/spotlights/archiveSpotlightsData';
import DojReleaseChangesPage from '../client/pages/DojReleaseChangesPage';
import EvidenceSpotlightPage from '../client/pages/EvidenceSpotlightPage';
import TransparencyBillPage from '../client/pages/TransparencyBillPage';
import shreddedPanels from '../client/pages/shreddedPanels.json';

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

it('lists the documented temporary DOJ withdrawal without implying the ledger is complete', () => {
  const html = render(<DojReleaseChangesPage />);
  expect(html).toContain('This list is incomplete.');
  expect(html).toContain('EFTA00000468');
  expect(html).toContain('Temporarily removed, then restored');
  expect(html).toContain('2002837849440428100');
  expect(html).toContain('href="/documents/2691"');
  expect(html).not.toContain('EFTA00000468.pdf');
});

it('links all four official FBI reports without equating witness statements with findings', () => {
  const html = render(<EvidenceSpotlightPage />);
  expect(html).toContain('the same witness four times');
  expect(html).toContain('not sworn testimony or findings');
  expect(html).toContain('DataSet%209/EFTA01245620.pdf');
  for (const id of ['EFTA02858481', 'EFTA02858491', 'EFTA02858495']) {
    expect(html).toContain(`DataSet%2012/${id}.pdf`);
  }
  expect(html).toContain('USCOURTS-dcd-1_26-cv-01417-2.pdf#page=19');
});

it('links the June 2021 FBI intake and separates its allegations from investigative findings', () => {
  const html = render(<EvidenceSpotlightPage />);
  const section = html.slice(html.indexOf('<section aria-labelledby="fbi-golf-course-tip">'));
  expect(section).toContain('href="/documents/127261"');
  expect(section).toContain('DataSet%209/EFTA01249507.pdf');
  expect(section).toContain('href="/documents/317467"');
  expect(section).toContain('unverified tip, not an FBI finding');
  expect(section).toContain('does not contain the alleged recordings');
  expect(section).toContain('another complainant whom investigators deemed not credible');
});

it('links both released emails as correspondence, with attribution and limits', () => {
  const html = render(<EvidenceSpotlightPage />);
  const section = html.slice(html.indexOf('<section aria-labelledby="released-correspondence">'));
  expect(section).toContain('DataSet%2010/EFTA01827430.pdf');
  expect(section).toContain('DataSet%209/EFTA01062797.pdf');
  expect(section).toContain('Criminal-Investigations_OGR-Maj-Report.pdf#page=126');
  expect(section).toContain('members who saw the unredacted record identified the recipient');
  expect(section).toContain('does not show what the video depicted');
  expect(section).toContain('It does not say Epstein introduced them');
});

it('ships actual source assets for the published document spotlights', () => {
  expect(shreddedPanels.length).toBeGreaterThan(0);
  for (const { id } of shreddedPanels) {
    for (const suffix of ['webp', 'png']) {
      expect(statSync(`public/jshred/${id}.${suffix}`).size).toBeGreaterThan(0);
    }
  }
  expect(readFileSync('public/legislation/BILLS-119hr185enr.pdf').subarray(0, 5).toString()).toBe(
    '%PDF-',
  );
  for (const suffix of ['.txt', '-ocr.txt']) {
    expect(
      readFileSync(`public/legislation/BILLS-119hr185enr${suffix}`, 'utf8').trim().length,
    ).toBeGreaterThan(1_000);
  }
});

it('lists the 175 official Set 12 files and their physical page counts', async () => {
  const { default: Set12Page } = await import('../client/pages/Set12Page');
  const html = render(<Set12Page />);
  const ids = html.match(/DataSet%2012\/EFTA\d{8}\.pdf/g) ?? [];
  expect(html).toContain('href="/documents?source=DOJ%20Data%20Set%2012"');
  expect(new Set(ids).size).toBe(175);
  expect([...html.matchAll(/· (\d+) pages?</g)].reduce((n, m) => n + Number(m[1]), 0)).toBe(2571);
});
