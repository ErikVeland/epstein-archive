import { expect, test } from '@playwright/test';

import { mockEmailApis, mockHealthyApi } from './helpers/routeUiSyncFixtures';

const fixtureSources = [
  { publisher: 'Test fact-check', url: 'https://example.org/fact-check', title: 'Example source' },
];
const fixtureRecords = Array.from({ length: 25 }, (_, index) => ({
  id: index + 1,
  filename: 'fixture.svg',
  title: `Review fixture ${index + 1}`,
  description: 'Fixture review context. This is synthetic test data, not evidence.',
  albumName: 'Confirmed Fake',
  albumId: 7,
  isSensitive: index === 0,
  metadata: {
    ...(index === 0
      ? { reviewVerdict: 'misleading_context', provenance: { status: 'misleading_context' } }
      : {}),
    review_summary: ['Synthetic fixture used to check reading order and source links.'],
    fact_check_sources: fixtureSources,
  },
  fileSize: 100,
  width: 400,
  height: 300,
  format: 'svg',
}));

test.describe('Mobile media document flow', () => {
  test.beforeEach(async ({ page }) => {
    // Never let the synthetic fixtures fetch live archive material or external resources.
    const fixtureOrigin = new URL(process.env.PW_BASE_URL || 'http://127.0.0.1:4173').origin;
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === fixtureOrigin ? route.continue() : route.abort(),
    );
    await mockHealthyApi(page);
    await page.addInitScript(() => {
      localStorage.setItem('firstRunOnboardingCompleted', 'true');
      localStorage.setItem('epstein-archive-show-sensitive', 'false');
      sessionStorage.setItem('epstein-archive-show-sensitive', 'true');
    });
    await page.route('**/api/media/images**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/thumbnail') || url.pathname.endsWith('/file')) {
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#64748b"/></svg>',
        });
      }
      const exact = /^\/api\/media\/images\/(\d+)$/.exec(url.pathname);
      if (exact)
        return route.fulfill({
          json: {
            ...fixtureRecords[Number(exact[1]) - 1],
            fileType: 'image/png',
            filePath: 'data/media/images/fixtures/blue-square.png',
          },
        });
      if (url.pathname !== '/api/media/images') return route.fulfill({ json: [] });
      const pageNumber = Number(url.searchParams.get('page') || 1);
      const limit = Number(url.searchParams.get('limit') || 24);
      const anchor = Number(url.searchParams.get('reviewItemId'));
      const ordered = anchor
        ? [
            ...fixtureRecords.filter((r) => r.id === anchor),
            ...fixtureRecords.filter((r) => r.id !== anchor),
          ]
        : fixtureRecords;
      return route.fulfill({
        json: ordered.slice((pageNumber - 1) * limit, pageNumber * limit),
        headers: {
          'X-Total-Count': String(fixtureRecords.length),
          ...(anchor ? { 'X-Review-Item-Id': String(anchor) } : {}),
        },
      });
    });
    await page.route('**/api/media/albums', (route) =>
      route.fulfill({ json: [{ id: 7, name: 'Confirmed Fake', imageCount: 25 }] }),
    );
    await page.route('**/api/media/tags', (route) => route.fulfill({ json: [] }));
  });

  test('opening a non-first review record does not reorder or redirect the viewer', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/media/confirmed-fake');
    if (isMobile) {
      await page
        .getByRole('button', { name: 'Open details: Review fixture 3', exact: true })
        .click();
    } else {
      await page.getByRole('img', { name: 'Review fixture 3', exact: true }).click();
    }
    const viewer = page.getByRole('dialog', { name: 'Image details' });
    await expect(page).toHaveURL(/photoId=3$/);
    await expect(viewer.getByRole('img', { name: 'Review fixture 3', exact: true })).toBeVisible();
    await expect(viewer.getByTestId('review-image-stamp')).toHaveText('FAKE');
    await viewer.getByRole('button', { name: 'Next image', exact: true }).click();
    await expect(page).toHaveURL(/photoId=4$/);
    await expect(viewer.getByRole('img', { name: 'Review fixture 4', exact: true })).toBeVisible();
    await viewer.getByRole('button', { name: 'Close viewer' }).click();
    await expect(viewer).toHaveCount(0);
    await expect(page).toHaveURL(/\/media\/confirmed-fake$/);
  });

  test('global consent reveals a synthetic image in feed and viewer; revocation reapplies barrier', async ({
    page,
    isMobile,
  }) => {
    const revealName = 'Click to reveal sensitive content';
    await page.goto('/media/confirmed-fake');
    const barrier = page.getByRole('button', { name: revealName }).first();
    await expect(barrier).toBeVisible();

    // A local, keyboard-activated reveal must never change the global preference.
    await barrier.focus();
    await barrier.press('Enter');
    await expect(page.getByRole('button', { name: revealName })).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('epstein-archive-show-sensitive'))).toBe(
      'false',
    );

    // Simulate a real cross-tab preference update using the existing storage event.
    const setGlobal = (show: boolean) =>
      page.evaluate((value) => {
        const key = 'epstein-archive-show-sensitive';
        localStorage.setItem(key, String(value));
        window.dispatchEvent(
          new StorageEvent('storage', {
            key,
            newValue: String(value),
            storageArea: localStorage,
          }),
        );
      }, show);
    await setGlobal(true);
    if (isMobile) {
      await page
        .getByRole('button', { name: 'Open details: Review fixture 1', exact: true })
        .click();
    } else {
      await page.getByRole('img', { name: 'Review fixture 1', exact: true }).click();
    }
    const viewer = page.getByRole('dialog', { name: 'Image details' });
    await expect(viewer).toBeVisible();
    await expect(viewer.getByText('Real image · Incorrect text', { exact: true })).toBeVisible();
    await expect(viewer.getByRole('button', { name: revealName })).toHaveCount(0);
    await setGlobal(false);
    await expect(viewer.getByRole('button', { name: revealName })).toBeVisible();
    await viewer.getByRole('button', { name: 'Close viewer' }).click();
    await expect(page.getByRole('button', { name: revealName }).first()).toBeVisible();
  });

  test('review feed grows the document, preserves sensitive reveal and clickable sources', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Mobile layout regression');
    await page.goto('/media/confirmed-fake');
    const feed = page.getByLabel('Review records');
    await expect(
      feed.getByRole('heading', { name: 'Review fixture 1', exact: true }),
    ).toBeVisible();
    await expect(
      feed.getByRole('button', { name: 'Click to reveal sensitive content' }),
    ).toHaveCount(1);
    await expect(feed.getByRole('link', { name: /Test fact-check/ }).first()).toHaveAttribute(
      'href',
      fixtureSources[0].url,
    );

    // The gallery and every ancestor up to body must not trap vertical scrolling.
    const traps = await feed.evaluate((node) => {
      const result: string[] = [];
      for (
        let item: HTMLElement | null = node as HTMLElement;
        item && item !== document.body;
        item = item.parentElement
      ) {
        if (
          /^(auto|scroll)$/.test(getComputedStyle(item).overflowY) &&
          item.scrollHeight > item.clientHeight + 2
        ) {
          result.push(item.className);
        }
      }
      return result;
    });
    expect(traps).toEqual([]);
    await page.getByRole('button', { name: /Load more/ }).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await page.getByRole('button', { name: /Load more/ }).click();
    await expect(
      feed.getByRole('heading', { name: 'Review fixture 25', exact: true }),
    ).toBeVisible();
  });

  test('mobile detail is one scrolling sheet, with context and sources in the same flow', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Mobile layout regression');
    await page.goto('/media/confirmed-fake?photoId=1');
    const entry = page.locator('#review-entry-1');
    await expect(entry).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Image details' })).toHaveCount(0);
    await entry.getByRole('button', { name: /Open details/ }).click();
    const viewer = page.getByRole('dialog', { name: 'Image details' });
    await expect(viewer).toBeVisible();
    await expect(
      viewer.getByRole('button', { name: 'Click to reveal sensitive content' }),
    ).toBeVisible();
    const source = viewer.getByRole('link', { name: /Test fact-check/ });
    await source.scrollIntoViewIfNeeded();
    await expect(source).toBeVisible();
    const traps = await viewer.evaluate((node) =>
      [...node.querySelectorAll<HTMLElement>('*')]
        .filter(
          (item) =>
            /^(auto|scroll)$/.test(getComputedStyle(item).overflowY) &&
            item.scrollHeight > item.clientHeight + 2,
        )
        .map((item) => item.className),
    );
    expect(traps).toEqual([]);
    await viewer.getByRole('button', { name: 'Close viewer' }).click();
    await expect(viewer).toHaveCount(0);
  });
});

test('mobile mail shows threads and message body in a single page flow', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile layout regression');
  await mockHealthyApi(page);
  await mockEmailApis(page);
  await page.addInitScript(() => {
    localStorage.setItem('firstRunOnboardingCompleted', 'true');
  });
  await page.goto('/emails?collection=all&pane=threads');
  await expect(
    page.getByText('Fixture thread subject', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await page.getByText('Fixture thread subject', { exact: true }).click();
  await expect(page).toHaveURL(/pane=messages/);
  await expect(
    page.getByText('Fixture thread subject', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByText('Fixture cleaned email body', { exact: true })).toBeVisible();
  const traps = await page
    .locator('#main-content')
    .evaluate((node) =>
      [...node.querySelectorAll<HTMLElement>('*')]
        .filter(
          (item) =>
            item.clientHeight > 60 &&
            item.clientWidth > 100 &&
            /^(auto|scroll)$/.test(getComputedStyle(item).overflowY) &&
            item.scrollHeight > item.clientHeight + 8,
        )
        .map((item) => item.className),
    );
  expect(traps).toEqual([]);
  await page.goBack();
  await expect(page).toHaveURL(/pane=threads/);
  await expect(
    page.getByText('Fixture thread subject', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
});
