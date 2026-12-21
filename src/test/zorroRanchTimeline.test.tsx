import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ZorroRanchTimeline from '../client/components/ZorroRanchTimeline';

describe('Zorro Ranch archive timeline', () => {
  it('renders a sourced chronology independent of the evidence index', () => {
    const html = renderToStaticMarkup(<ZorroRanchTimeline />);
    expect(html).toContain('id="zorro-ranch"');
    expect(html).toContain('Zorro Ranch investigation timeline');
    expect(html).not.toContain('EFTA00067066');
    const data = readFileSync(
      new URL('../../public/zorro-ranch-chronology.json', import.meta.url),
      'utf8',
    );
    const zorroRanchMilestones = JSON.parse(data) as { date: string; sources: { url: string }[] }[];
    expect(zorroRanchMilestones).toHaveLength(8);
    const dates = zorroRanchMilestones.map((event) => event.date);
    expect(dates).toEqual([...dates].sort());
    expect(zorroRanchMilestones.every((event) => event.sources.length > 0)).toBe(true);
    expect(data).toContain('EFTA00067066');
    expect(data).toContain('Unverified tip');
    expect(data).toContain('as of 24 March');
    expect(data).toContain('not court findings or confirmation');
    expect(data).toContain('does not order release of the files');
  });
});
