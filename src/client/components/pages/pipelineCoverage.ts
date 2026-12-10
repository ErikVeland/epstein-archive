/** Display a percentage without rounding an incomplete count to 100%. */
export function formatPipelinePercent(processed: number, total: number): string {
  if (total <= 0) return '—';
  if (processed >= total) return '100.0%';
  return `${Math.min(99.9, (Math.max(0, processed) / total) * 100).toFixed(1)}%`;
}
