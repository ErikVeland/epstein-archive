const calendarDayMs = 86_400_000;
const washingtonCalendar = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

// Public Law 119–38, section 2(a): 30 days after enactment on 19 November 2025.
const actIReleaseDeadline = Date.UTC(2025, 11, 19);
// H.R. 185 became law when the Senate completed the veto override.
const actIIEnactment = Date.UTC(2026, 11, 17);

export function getTransparencyActClocks(now: Date) {
  const parts = washingtonCalendar.formatToParts(now);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const today = Date.UTC(value('year'), value('month') - 1, value('day'));
  const since = (date: number) => Math.max(0, (today - date) / calendarDayMs);
  return {
    daysSinceReleaseDeadline: since(actIReleaseDeadline),
    daysSinceActII: since(actIIEnactment),
  };
}
