import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ZorroRanchTimeline, { zorroRanchMilestones } from '../client/components/ZorroRanchTimeline';

describe('Zorro Ranch archive timeline', () => {
  it('renders a sourced chronology independent of the evidence index', () => {
    const dates = zorroRanchMilestones.map((event) => event.date);
    expect(dates).toEqual([...dates].sort());
    expect(zorroRanchMilestones.every((event) => event.sources.length > 0)).toBe(true);
    const html = renderToStaticMarkup(<ZorroRanchTimeline />);
    expect(html).toContain('id="zorro-ranch"');
    expect(html).toContain('EFTA00067066');
    expect(html).toContain('Unverified tip');
    expect(html).toContain('as of 24 March');
    expect(html).toContain('not court findings or confirmation');
    expect(html).toContain('does not order release of the files');
  });
});
