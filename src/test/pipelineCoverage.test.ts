import { describe, expect, it } from 'vitest';
import { formatPipelinePercent } from '../client/components/pages/pipelineCoverage';

describe('pipeline progress', () => {
  it('shows incomplete work without rounding to 100%', () => {
    expect(formatPipelinePercent(331659, 331681)).toBe('99.9%');
    expect(formatPipelinePercent(99418, 100303)).toBe('99.1%');
    expect(formatPipelinePercent(0, 342)).toBe('0.0%');
  });

  it('distinguishes completion from an unknown total', () => {
    expect(formatPipelinePercent(202, 202)).toBe('100.0%');
    expect(formatPipelinePercent(0, 0)).toBe('—');
  });
});
