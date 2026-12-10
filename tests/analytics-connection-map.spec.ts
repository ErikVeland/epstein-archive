import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('firstRunOnboardingCompleted', 'true');
    localStorage.setItem('board_onboarding_seen', 'true');
  });
  await page.route('**/api/graph/global?*', (route) =>
    route.fulfill({
      json: {
        nodes: [
          { id: '1', label: 'Alex Morgan', type: 'Lawyer', risk: 0, connectionCount: 2 },
          { id: '2', label: 'Harbour Trust', type: 'Organisation', risk: 0, connectionCount: 1 },
          { id: '3', label: 'Riley Chen', type: 'Journalist', risk: 0, connectionCount: 1 },
        ],
        edges: [
          {
            source: '1',
            target: '2',
            type: 'financial_transaction',
            signalType: 'financial',
            weight: 2,
            confidence: 1,
            classification: 'EVIDENCE_BACKED',
          },
          {
            source: '1',
            target: '3',
            type: 'co_mention',
            signalType: 'relationship',
            weight: 1,
            confidence: 0.5,
            classification: 'INFERRED',
          },
        ],
      },
    }),
  );
  await page.route('**/api/graph/edge-evidence?*', (route) =>
    route.fulfill({
      json: {
        documents: [
          { documentId: 42, title: 'Bank exhibit', snippet: 'Reference to both parties.' },
        ],
        relationship: null,
      },
    }),
  );
});

test('opens the connection map from Analytics and follows an edge to the source', async ({
  page,
}) => {
  await page.goto('/analytics');
  const mapTab = page.getByRole('radio', { name: 'Connection map' });
  await expect(mapTab).toHaveAttribute('aria-checked', 'true');
  await mapTab.click();
  await expect(page).toHaveURL(/view=connections/);

  const map = page.getByRole('region', { name: 'Connection map' });
  await map.getByRole('button', { name: 'Financial', exact: true }).click();
  await expect(map.getByRole('button', { name: /Riley Chen/ })).toHaveCount(0);
  await map.getByRole('button', { name: /Alex Morgan.*Harbour Trust/ }).click();

  const source = map.getByRole('link', { name: 'Bank exhibit' });
  await expect(source).toHaveAttribute('href', '/documents?id=42');
  await expect(map.getByRole('link', { name: 'Open connection dossier' })).toHaveAttribute(
    'href',
    '/connections?a=1&b=2',
  );

  await page.getByRole('radio', { name: 'People', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Find a person' })).toBeVisible();
  await page.goBack();
  await expect(mapTab).toHaveAttribute('aria-checked', 'true');
});

test('standalone Network uses the same connection map', async ({ page }) => {
  await page.goto('/network');
  const map = page.getByRole('region', { name: 'Connection map' });
  await expect(map.getByPlaceholder('Search entities...')).toBeVisible();
  await expect(map.getByRole('button', { name: /Alex Morgan.*Riley Chen/ })).toBeVisible();
  await expect(
    map.getByRole('button', { name: /Alex Morgan.*Riley Chen/ }).getByText('Shared mentions'),
  ).toBeVisible();
});

test('hides Floor New York and its pair without hiding New York', async ({ page }) => {
  await page.route(/\/api\/health(?:\/ready)?(?:\?.*)?$/, (route) =>
    route.fulfill({ json: { status: 'ok', checks: { db: { ok: true } } } }),
  );
  await page.route('**/api/graph/global?*', (route) =>
    route.fulfill({
      json: {
        nodes: [
          { id: '1', label: 'Alex Morgan', type: 'Person' },
          { id: '2', label: 'New York', type: 'Location' },
          { id: '3', label: 'Floor New York', type: 'Location' },
        ],
        edges: [
          { source: '1', target: '2', type: 'travel' },
          { source: '1', target: '3', type: 'travel' },
        ],
      },
    }),
  );
  await page.goto('/analytics?view=connections');
  const map = page.getByRole('region', { name: 'Connection map' });
  await expect(map.getByRole('button', { name: /Alex Morgan.*New York/ })).toBeVisible();
  await expect(map.getByText('Floor New York', { exact: false })).toHaveCount(0);
});

test('searches archive names and focuses on a result outside the overview', async ({ page }) => {
  await page.route('**/api/entities/search?*', (route) =>
    route.fulfill({
      json: { results: [{ id: '4', name: 'Cedar Holdings' }] },
    }),
  );
  await page.route('**/api/entities/4', (route) =>
    route.fulfill({
      json: {
        id: '4',
        name: 'Cedar Holdings',
        fullName: 'Cedar Holdings',
        entityType: 'Organisation',
        primaryRole: 'Company',
        secondaryRoles: [],
        mentions: 1,
        files: 1,
        contexts: [],
        evidenceTypes: [],
        likelihoodScore: '',
        redFlagScore: 0,
        redFlagRating: 0,
        redFlagPeppers: '',
        redFlagDescription: '',
        connectionsToEpstein: '',
        fileReferences: [],
        timelineEvents: [],
        networkConnections: [],
        blackBookEntries: [],
        bio: '',
        description: '',
        photos: [],
        significantPassages: [],
        birthDate: null,
        deathDate: null,
      },
    }),
  );
  await page.route('**/api/entities/4/connections?*', (route) =>
    route.fulfill({
      json: {
        totalCount: 1,
        connections: [
          {
            entityId: '2',
            entityName: 'Harbour Trust',
            entityType: 'Organisation',
            totalScore: 20,
            riskRating: 0,
            communityId: null,
            signals: {
              relationship: { score: 0, type: null, confidence: null },
              financial: { score: 20, count: 1 },
              communications: { score: 0, count: 0 },
              flights: { score: 0, count: 0 },
              documents: { score: 0, count: 0 },
            },
          },
        ],
      },
    }),
  );

  await page.goto('/analytics?view=connections');
  const map = page.getByRole('region', { name: 'Connection map' });
  const search = map.getByPlaceholder('Search entities...');
  await search.pressSequentially('Cedar Holdings');
  await map.getByRole('button', { name: 'Map Cedar Holdings' }).click();
  await expect(page).toHaveURL(/focus=4/);
  await expect(map.getByRole('heading', { name: 'Connections for Cedar Holdings' })).toBeVisible();
  await expect(map.getByRole('button', { name: /Cedar Holdings.*Harbour Trust/ })).toBeVisible();
  await map.getByRole('button', { name: 'Back to overview' }).click();
  await expect(page).toHaveURL(/view=connections$/);
});

test('resolves names to IDs before requesting a path', async ({ page }) => {
  await page.route('**/api/entities/search?*', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q');
    return route.fulfill({
      json: {
        results: [
          query === 'Alex Morgan'
            ? { id: '1', name: 'Alex Morgan' }
            : { id: '2', name: 'Harbour Trust' },
        ],
      },
    });
  });
  await page.route('**/api/relationships/path?*', (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get('source')).toBe('1');
    expect(params.get('target')).toBe('2');
    return route.fulfill({
      json: {
        path: [
          { id: '1', label: 'Alex Morgan' },
          { id: '2', label: 'Harbour Trust' },
        ],
      },
    });
  });
  await page.goto('/network');
  const map = page.getByRole('region', { name: 'Connection map' });
  await map.getByText('Find a connection path', { exact: true }).click();
  await map.getByRole('textbox', { name: 'Starting entity' }).fill('Alex Morgan');
  await map.getByRole('textbox', { name: 'Target entity' }).fill('Harbour Trust');
  await map.getByRole('button', { name: 'Find path' }).click();
  await expect(map.getByRole('link', { name: 'Harbour Trust', exact: true })).toHaveAttribute(
    'href',
    '/entity/2',
  );
});

test('groups connections by role and keeps the evidence filters independent', async ({ page }) => {
  await page.goto('/analytics?view=connections');
  const map = page.getByRole('region', { name: 'Connection map' });
  await map.getByRole('button', { name: 'Group by role' }).click();
  await expect(map.getByRole('heading', { name: 'Legal professionals' })).toBeVisible();
  await expect(map.getByRole('heading', { name: 'Media and public relations' })).toBeVisible();
  await map.getByRole('combobox', { name: 'Role group' }).selectOption('media');
  await expect(page).toHaveURL(/layout=roles&role=media/);
  await expect(map.getByRole('button', { name: /Harbour Trust/ })).toHaveCount(0);
  await expect(map.getByRole('button', { name: /Riley Chen/ })).toContainText('Shared mentions');
  await map.getByRole('button', { name: 'Financial', exact: true }).click();
  await expect(map.getByText('No connections match this view.')).toBeVisible();
});
