import { expect, it } from 'vitest';
import { getTransparencyActClocks } from '../client/utils/transparencyActClocks';

it('counts from the Act I deadline, not its date of enactment', () => {
  expect(getTransparencyActClocks(new Date('2025-12-19T23:59:00-05:00'))).toEqual({
    daysSinceReleaseDeadline: 0,
    daysSinceActII: 0,
  });
  expect(
    getTransparencyActClocks(new Date('2025-12-20T00:00:00-05:00')).daysSinceReleaseDeadline,
  ).toBe(1);
});

it('uses Washington calendar dates and keeps Act II separate', () => {
  expect(getTransparencyActClocks(new Date('2026-12-19T04:59:00Z'))).toEqual({
    daysSinceReleaseDeadline: 364,
    daysSinceActII: 1,
  });
  expect(getTransparencyActClocks(new Date('2026-12-19T05:00:00Z'))).toEqual({
    daysSinceReleaseDeadline: 365,
    daysSinceActII: 2,
  });
});
