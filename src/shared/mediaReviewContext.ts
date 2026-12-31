export interface ReviewSource {
  url: string;
  publisher: string;
  title?: string;
  date?: string;
  matchScope?: string;
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const asText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

function safeSourceUrl(value: unknown): string | null {
  try {
    const url = new URL(asText(value).replace(/[),.;]+$/, ''));
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n|\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .flatMap((p) => {
      if (p.length < 360) return [p];
      const sentences = p.split(/(?<=[.!?])\s+(?=[A-Z])/);
      const result: string[] = [];
      let current = '';
      for (const sentence of sentences) {
        current += (current ? ' ' : '') + sentence;
        if (current.length >= 180) {
          result.push(current);
          current = '';
        }
      }
      if (current) result.push(current);
      return result;
    });
}

export function buildMediaReviewContext(description: string, metadataValue: unknown) {
  const metadata = asRecord(metadataValue);
  const provenance = asRecord(metadata.provenance);
  const sources = new Map<string, ReviewSource>();
  const add = (entry: unknown) => {
    const source = asRecord(entry);
    const url = safeSourceUrl(source.url);
    if (!url || sources.has(url)) return;
    sources.set(url, {
      url,
      publisher: asText(source.publisher) || new URL(url).hostname.replace(/^www\./, ''),
      title: asText(source.title) || undefined,
      date: asText(source.date) || undefined,
      matchScope: asText(source.matchScope) || undefined,
    });
  };
  if (Array.isArray(provenance.sources)) provenance.sources.forEach(add);
  if (Array.isArray(metadata.fact_check_sources)) metadata.fact_check_sources.forEach(add);
  const sourceBlocks = Array.isArray(metadata.review_summary)
    ? metadata.review_summary.map(asText).filter(Boolean)
    : typeof metadata.review_summary === 'string'
      ? paragraphs(metadata.review_summary)
      : [];
  for (const url of description.matchAll(/https?:\/\/[^\s<>"']+/gi)) add({ url: url[0] });
  // Existing free text may end in a bare Sources block. Render those URLs once as
  // named links, while retaining the underlying description in storage.
  const readable = description
    .replace(/\bSources?:\s*(?:https?:\/\/[^\s<>"']+\s*[;,]?\s*)+$/i, '')
    .replace(/https?:\/\/[^\s<>"']+/gi, (raw) => (safeSourceUrl(raw) ? '' : raw))
    .replace(/\s+([.,;])/g, '$1')
    .trim();
  const verdict = asText(metadata.reviewVerdict);
  const status = asText(provenance.status);
  const misleadingContext = verdict === 'misleading_context' || status === 'misleading_context';
  const unresolved = verdict === 'unresolved' || status === 'unresolved';
  return {
    paragraphs: sourceBlocks.length ? sourceBlocks : paragraphs(readable),
    sources: [...sources.values()],
    unresolved,
    misleadingContext,
    status,
  };
}
