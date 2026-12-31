import type { ProductRecord } from '../domain/catalogModels';

export interface WorkerIndexItem {
  id: string;
  codeLower: string;
  codeCompact: string;
  haystack: string;
}

export type CatalogWorkerRequest =
  | {
      type: 'index';
      generation: number;
      products: Array<{
        id: string;
        categoryId: string;
        productCode?: string;
        title: string;
        subtitle?: string;
        description?: string;
        availabilityLabel?: string;
        specifications?: Array<{ label: string; value: string }>;
        finishes?: Array<{ name: string; code?: string }>;
      }>;
      categoryNames: Record<string, string>;
    }
  | {
      type: 'search';
      reqId: number;
      query: string;
      allowedIds?: string[] | null;
    };

export type CatalogWorkerResponse =
  | {
      type: 'indexed';
      generation: number;
      count: number;
      buildMs: number;
    }
  | {
      type: 'result';
      reqId: number;
      orderedIds: string[];
      queryMs: number;
    };

function normalizeCompact(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

let entries: WorkerIndexItem[] = [];
const tokenPosting = new Map<string, number[]>();

function buildIndex(
  products: Extract<CatalogWorkerRequest, { type: 'index' }>['products'],
  categoryNames: Record<string, string>,
): number {
  const start = performance.now();
  entries = new Array(products.length);
  tokenPosting.clear();

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const code = (p.productCode || p.title || '').trim();
    const specsText = p.specifications
      ? p.specifications.map((s) => `${s.label} ${s.value}`).join(' ')
      : '';
    const finishesText = p.finishes
      ? p.finishes.map((f) => `${f.name} ${f.code ?? ''}`).join(' ')
      : '';
    const catName = categoryNames[p.categoryId] ?? '';
    const haystack =
      `${code} ${p.title} ${p.subtitle ?? ''} ${p.description ?? ''} ${catName} ${p.availabilityLabel ?? ''} ${specsText} ${finishesText}`.toLowerCase();

    const item: WorkerIndexItem = {
      id: p.id,
      codeLower: code.toLowerCase(),
      codeCompact: normalizeCompact(code),
      haystack,
    };
    entries[i] = item;

    // Inverted token index (prefix >= 2 chars) so multi-thousand catalog queries avoid full scans
    const tokens = haystack.split(/[^a-z0-9]+/);
    const seenTokens = new Set<string>();
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (tok.length < 2 || seenTokens.has(tok)) continue;
      seenTokens.add(tok);
      let list = tokenPosting.get(tok);
      if (!list) {
        list = [];
        tokenPosting.set(tok, list);
      }
      list.push(i);
    }
  }

  return performance.now() - start;
}

function runSearch(query: string, allowedIds?: string[] | null): { orderedIds: string[]; queryMs: number } {
  const start = performance.now();
  const trimmed = query.trim();
  const allowedSet = allowedIds ? new Set(allowedIds) : null;

  if (!trimmed) {
    const all: string[] = [];
    for (let i = 0; i < entries.length; i++) {
      const id = entries[i].id;
      if (!allowedSet || allowedSet.has(id)) all.push(id);
    }
    return { orderedIds: all, queryMs: performance.now() - start };
  }

  const qLower = trimmed.toLowerCase();
  const qCompact = normalizeCompact(trimmed);
  const tokens = qLower.split(/\s+/).filter(Boolean);

  // Use exact inverted token list to narrow candidates when multi-char first token exists as standalone word,
  // falling back to full scan for short substrings / infix queries.
  let candidateIndices: number[] | null = null;
  if (tokens.length > 0 && tokens[0].length >= 4 && tokenPosting.has(tokens[0])) {
    const posting = tokenPosting.get(tokens[0])!;
    if (posting.length < entries.length * 0.4) {
      candidateIndices = posting;
    }
  }

  const scored: Array<{ id: string; score: number }> = [];
  const count = candidateIndices ? candidateIndices.length : entries.length;

  for (let k = 0; k < count; k++) {
    const idx = candidateIndices ? candidateIndices[k] : k;
    const item = entries[idx];
    if (allowedSet && !allowedSet.has(item.id)) continue;

    let score = 0;
    if (qCompact.length >= 2 && item.codeCompact === qCompact) {
      score = 1000;
    } else if (qCompact.length >= 2 && item.codeCompact.startsWith(qCompact)) {
      score = 700;
    } else if (
      item.codeLower.includes(qLower) ||
      (qCompact.length >= 3 && item.codeCompact.includes(qCompact))
    ) {
      score = 500;
    } else if (item.haystack.includes(qLower)) {
      score = 300;
    } else if (tokens.length > 1 && tokens.every((tok) => item.haystack.includes(tok))) {
      score = 200;
    }

    if (score > 0) {
      scored.push({ id: item.id, score });
    }
  }

  // If token optimization was overly narrow (e.g. partial word prefix `hing`), re-scan safely
  if (candidateIndices && scored.length === 0) {
    for (let i = 0; i < entries.length; i++) {
      const item = entries[i];
      if (allowedSet && !allowedSet.has(item.id)) continue;
      let score = 0;
      if (qCompact.length >= 2 && item.codeCompact === qCompact) score = 1000;
      else if (qCompact.length >= 2 && item.codeCompact.startsWith(qCompact)) score = 700;
      else if (item.codeLower.includes(qLower) || (qCompact.length >= 3 && item.codeCompact.includes(qCompact))) score = 500;
      else if (item.haystack.includes(qLower)) score = 300;
      else if (tokens.length > 1 && tokens.every((tok) => item.haystack.includes(tok))) score = 200;
      if (score > 0) scored.push({ id: item.id, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return {
    orderedIds: scored.map((s) => s.id),
    queryMs: performance.now() - start,
  };
}

// Allow direct import of pure logic by unit/scale tests as well as Web Worker host
export type { ProductRecord };

if (typeof self !== 'undefined' && typeof (self as { postMessage?: unknown }).postMessage === 'function') {
  self.onmessage = (ev: MessageEvent<CatalogWorkerRequest>) => {
    const msg = ev.data;
    if (msg.type === 'index') {
      const buildMs = buildIndex(msg.products, msg.categoryNames);
      const reply: CatalogWorkerResponse = {
        type: 'indexed',
        generation: msg.generation,
        count: msg.products.length,
        buildMs,
      };
      self.postMessage(reply);
    } else if (msg.type === 'search') {
      const { orderedIds, queryMs } = runSearch(msg.query, msg.allowedIds);
      const reply: CatalogWorkerResponse = {
        type: 'result',
        reqId: msg.reqId,
        orderedIds,
        queryMs,
      };
      self.postMessage(reply);
    }
  };
}
