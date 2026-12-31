export const MEDIA_REVIEW_COLLECTIONS = {
  'confirmed-fake': {
    name: 'Confirmed Fake',
    title: 'Confirmed Fake: Epstein Files image debunking',
    description:
      'Fabricated, manipulated or miscaptioned images retained for debunking. They are not evidence of the claims being reviewed.',
  },
  'unconfirmed-claims': {
    name: 'Unconfirmed Claims',
    title: 'Unconfirmed Claims: Epstein Files image review',
    description: 'Images with unverified claims, retained for review. Not authenticated evidence.',
  },
} as const;

export type MediaReviewSlug = keyof typeof MEDIA_REVIEW_COLLECTIONS;

export function reviewCollectionForPath(pathname: string): MediaReviewSlug | null {
  const match = /^\/media\/(confirmed-fake|unconfirmed-claims)\/?$/.exec(pathname);
  return match ? (match[1] as MediaReviewSlug) : null;
}

export function reviewCollectionForName(name: string): MediaReviewSlug | null {
  return (
    (Object.keys(MEDIA_REVIEW_COLLECTIONS) as MediaReviewSlug[]).find(
      (slug) => MEDIA_REVIEW_COLLECTIONS[slug].name === name,
    ) ?? null
  );
}
