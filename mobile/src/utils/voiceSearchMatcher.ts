import type { CategoryRecord, ProductRecord } from '../domain/catalogModels';

const SPOKEN_COMMAND_PREFIXES = [
  /^please\s+/i,
  /^can you\s+/i,
  /^(search\s+for|search|find\s+me|find|show\s+me|show|open|look\s+for|get\s+me|get)\s+/i,
  /^(చూపించు|వెతుకు|ఓపెన్\s+చేయి)\s+/i,
];

const SPOKEN_NUMBER_WORDS: Record<string, string> = {
  zero: '0',
  oh: '0',
  one: '1',
  won: '1',
  two: '2',
  too: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  ఒకటి: '1',
  రెండు: '2',
  మూడు: '3',
  నాలుగు: '4',
  ఐదు: '5',
  ఆరు: '6',
  ఏడు: '7',
  ఎనిమిది: '8',
  తొమ్మిది: '9',
  పది: '10',
};

const SPOKEN_CODE_SERIES_PREFIXES = new Set([
  'tpf',
  'tsh',
  'tsl',
  'tmh',
  'tap',
  'tav',
  'tam',
  'ta',
  'tvc',
  'tsp',
  'tps',
  'tskh',
  'tclr',
  'tdk',
  'til',
  'twsf',
  'ofs',
]);

/**
 * Strips spaces/hyphens/underscores and lowercases for exact alphanumeric
 * comparison across typed/spoken TAITON product codes (`TPF-1` vs `tpf 1`).
 */
export function normalizeCompactCode(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Normalizes a natural spoken transcript (English / Telugu) into either a canonical
 * matching product code from the catalogue or a clean trimmed keyword query.
 */
export function normalizeSpokenSearchQuery(
  rawTranscript: string,
  products: ProductRecord[],
): string {
  let cleaned = rawTranscript.trim().replace(/[.,!?]+$/g, '');
  if (!cleaned) return '';

  // Strip common voice command prefixes twice in case of compound phrases ("Please show me ...")
  for (let pass = 0; pass < 2; pass += 1) {
    for (const prefixRegex of SPOKEN_COMMAND_PREFIXES) {
      cleaned = cleaned.replace(prefixRegex, '').trim();
    }
  }
  cleaned = cleaned.replace(/\b(in\s+taiton|from\s+taiton|taiton\s+products?)\b/gi, '').trim();
  if (!cleaned) return rawTranscript.trim();

  // Convert number words inside alphanumeric product code utterances
  const rawTokens = cleaned.split(/\s+/);
  const convertedTokens = rawTokens.map((tok, idx) => {
    const lower = tok.toLowerCase();
    const mapped = SPOKEN_NUMBER_WORDS[lower];
    if (!mapped) return tok;
    const prevLower = idx > 0 ? rawTokens[idx - 1].toLowerCase() : '';
    const nextLower = idx + 1 < rawTokens.length ? rawTokens[idx + 1].toLowerCase() : '';
    const nearCode =
      SPOKEN_CODE_SERIES_PREFIXES.has(prevLower) ||
      SPOKEN_CODE_SERIES_PREFIXES.has(nextLower) ||
      /^[a-z]{1,4}\d*$/i.test(prevLower) ||
      /^\d+$/.test(prevLower);
    return nearCode || rawTokens.length <= 4 ? mapped : tok;
  });

  // Also collapse spaced single letters like "t p f 1" -> "tpf1"
  const mergedLetters: string[] = [];
  for (let i = 0; i < convertedTokens.length; i += 1) {
    const tok = convertedTokens[i];
    if (/^[a-zA-Z]$/.test(tok)) {
      let run = tok;
      while (i + 1 < convertedTokens.length && /^[a-zA-Z]$/.test(convertedTokens[i + 1])) {
        i += 1;
        run += convertedTokens[i];
      }
      mergedLetters.push(run);
    } else {
      mergedLetters.push(tok);
    }
  }

  const joinedWords = mergedLetters.join(' ').trim();
  const compactSpoken = normalizeCompactCode(joinedWords);

  // If the utterance closely matches an actual product code, return canonical code string
  if (compactSpoken.length >= 2) {
    const exactMatch = products.find(
      (p) => normalizeCompactCode(p.productCode || p.title) === compactSpoken,
    );
    if (exactMatch) {
      return exactMatch.productCode || exactMatch.title;
    }

    // Reformat common pattern like "tpf 1" or "tsh ofs 1" -> "TPF-1" / "TSH-OFS-1"
    const firstLower = mergedLetters[0]?.toLowerCase() ?? '';
    if (
      mergedLetters.length >= 2 &&
      mergedLetters.length <= 4 &&
      SPOKEN_CODE_SERIES_PREFIXES.has(firstLower) &&
      mergedLetters.every((t) => /^[a-z0-9-]+$/i.test(t))
    ) {
      return mergedLetters.map((t) => t.toUpperCase()).join('-');
    }
  }

  return joinedWords;
}

interface IndexedProductSearchEntry {
  codeLower: string;
  codeCompact: string;
  catId: string;
  catName: string;
  haystack: string;
}

const productSearchIndexCache = new WeakMap<ProductRecord, IndexedProductSearchEntry>();

function getIndexedProductSearchEntry(
  product: ProductRecord,
  categoryById: Map<string, CategoryRecord>,
): IndexedProductSearchEntry {
  const catName = categoryById.get(product.categoryId)?.name ?? '';
  const cached = productSearchIndexCache.get(product);
  if (cached && cached.catId === product.categoryId && cached.catName === catName) {
    return cached;
  }
  const code = (product.productCode || product.title || '').trim();
  const specsText = product.specifications
    ? product.specifications.map((s) => `${s.label} ${s.value}`).join(' ')
    : '';
  const finishesText = product.finishes
    ? product.finishes.map((f) => `${f.name} ${f.code ?? ''}`).join(' ')
    : '';
  const entry: IndexedProductSearchEntry = {
    codeLower: code.toLowerCase(),
    codeCompact: normalizeCompactCode(code),
    catId: product.categoryId,
    catName,
    haystack:
      `${code} ${product.title} ${product.subtitle ?? ''} ${product.description} ${catName} ${product.availabilityLabel ?? ''} ${specsText} ${finishesText}`.toLowerCase(),
  };
  productSearchIndexCache.set(product, entry);
  return entry;
}

/**
 * Matches and ranks products with strict priority for exact productCode match,
 * prefix productCode match, substring code match, and multi-token category/title match.
 */
export function filterAndRankProducts(
  products: ProductRecord[],
  query: string,
  categoryById: Map<string, CategoryRecord>,
): ProductRecord[] {
  const trimmed = query.trim();
  if (!trimmed) return products;

  const qLower = trimmed.toLowerCase();
  const qCompact = normalizeCompactCode(trimmed);
  const tokens = qLower.split(/\s+/).filter(Boolean);

  const scored: Array<{ product: ProductRecord; score: number }> = [];

  for (const product of products) {
    const { codeLower, codeCompact, haystack } = getIndexedProductSearchEntry(product, categoryById);

    let score = 0;
    if (qCompact.length >= 2 && codeCompact === qCompact) {
      score = 1000;
    } else if (qCompact.length >= 2 && codeCompact.startsWith(qCompact)) {
      score = 700;
    } else if (codeLower.includes(qLower) || (qCompact.length >= 3 && codeCompact.includes(qCompact))) {
      score = 500;
    } else if (haystack.includes(qLower)) {
      score = 300;
    } else if (tokens.length > 1 && tokens.every((tok) => haystack.includes(tok))) {
      score = 200;
    }

    if (score > 0) {
      scored.push({ product, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.product);
}
