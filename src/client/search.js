export const SEARCH_FORMAT_VERSION = 1;

// Field order determines the bits in postings and the order of position lists.
const FIELD_WEIGHTS = [12, 8, 7, 4, 2];
const TAG_FIELD = 1;
const DESCRIPTION_FIELD = 3;
const ALL_FIELDS = (1 << FIELD_WEIGHTS.length) - 1;
const TAG_MASK = 1 << TAG_FIELD;
const FUZZY_FIELDS = ALL_FIELDS ^ (1 << DESCRIPTION_FIELD);
const MAX_RESULTS = 12;

function bigrams(text) {
  const keys = [];
  for (let i = 0; i < text.length - 1; i++) {
    keys.push(text.slice(i, i + 2));
  }
  return keys;
}

export function parseSearchQuery(query) {
  const tagFilters = [];
  const terms = [];
  for (const token of query.trim().toLowerCase().split(/\s+/).filter(Boolean)) {
    if (token.startsWith('tag:') && token.length > 4) tagFilters.push(token.slice(4));
    else terms.push(token);
  }
  return { terms, tagFilters };
}

// The simple mode keeps the full scan as the reference for search behavior.
function scoreDoc(doc, terms, tagFilters) {
  const titleLower = doc.t.toLowerCase();
  const descLower = (doc.d || '').toLowerCase();
  const bodyLower = (doc.b || '').toLowerCase();
  const headingText = (doc.h || []).map((h) => h.t.toLowerCase()).join(' ');
  const tags = (doc.tags || []).map((tag) => String(tag).toLowerCase());
  const tagText = tags.join(' ');

  for (const filter of tagFilters) {
    if (!tags.some((tag) => tag.includes(filter))) return 0;
  }

  let score = 8 * tagFilters.length;
  for (const term of terms) {
    let termScore = 0;
    if (titleLower.includes(term)) termScore += 12;
    if (tagText.includes(term)) termScore += 8;
    if (headingText.includes(term)) termScore += 7;
    if (descLower.includes(term)) termScore += 4;
    if (bodyLower.includes(term)) termScore += 2;

    if (termScore === 0 && term.length >= 3 && /[^\x00-\x7F]/.test(term)) {
      const grams = bigrams(term);
      let hits = 0;
      for (const g of grams) {
        if (titleLower.includes(g) || headingText.includes(g) || bodyLower.includes(g) || tagText.includes(g)) {
          hits++;
        }
      }
      const ratio = hits / grams.length;
      if (ratio >= 0.6) termScore = Math.round(ratio * 3);
    }
    if (termScore === 0) return 0;
    score += termScore;
  }
  return score;
}

function topResults(scores) {
  return Array.from(scores, ([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .slice(0, MAX_RESULTS);
}

function rankSimple(docs, { terms, tagFilters }) {
  const scores = new Map();
  for (const [id, doc] of docs.entries()) {
    const score = scoreDoc(doc, terms, tagFilters);
    if (score > 0) scores.set(id, score);
  }
  return topResults(scores);
}

export class MissingSearchAssetError extends Error {}

function findShard(ranges, key) {
  let start = 0;
  let end = ranges.length - 1;
  while (start <= end) {
    const mid = (start + end) >>> 1;
    const [first, last, url] = ranges[mid];
    if (key < first) end = mid - 1;
    else if (key > last) start = mid + 1;
    else return url;
  }
}

function hasPosition(positions, target) {
  let start = 0;
  let end = positions.length - 1;
  while (start <= end) {
    const mid = (start + end) >>> 1;
    if (positions[mid] < target) start = mid + 1;
    else if (positions[mid] > target) end = mid - 1;
    else return true;
  }
  return false;
}

function positionsFor(row, fieldBit) {
  let index = 2;
  for (let bit = 1; bit < fieldBit; bit <<= 1) {
    if (row[1] & bit) index++;
  }
  return row[index];
}

function exactScores(postings, tagOnly) {
  const scores = new Map();
  for (const [id, first] of postings[0]) {
    let mask = first[1] & (tagOnly ? TAG_MASK : ALL_FIELDS);
    const rows = [first];
    for (let i = 1; i < postings.length && mask; i++) {
      const row = postings[i].get(id);
      mask &= row?.[1] || 0;
      rows.push(row);
    }

    let score = 0;
    for (const [field, weight] of FIELD_WEIGHTS.entries()) {
      const bit = 1 << field;
      if (!(mask & bit)) continue;
      if (rows.length === 1) {
        score += weight;
        continue;
      }
      const offsets = rows.map((row) => positionsFor(row, bit));
      if (offsets[0].some((start) =>
        offsets.every((positions, i) => i === 0 || hasPosition(positions, start + i)),
      )) score += weight;
    }
    if (score) scores.set(id, score);
  }
  return scores;
}

function addFuzzyScores(scores, postings) {
  const hitsByDoc = new Map();
  // A candidate can hit only some grams and those hits can span fields.
  // Iterating the query offsets also counts repeated grams with multiplicity.
  for (const posting of postings) {
    for (const [id, row] of posting) {
      if (!scores.has(id) && (row[1] & FUZZY_FIELDS)) {
        hitsByDoc.set(id, (hitsByDoc.get(id) || 0) + 1);
      }
    }
  }
  for (const [id, hits] of hitsByDoc) {
    const ratio = hits / postings.length;
    if (ratio >= 0.6) scores.set(id, Math.round(3 * ratio));
  }
}

async function rankSharded({ terms, tagFilters }, getPostings, signal) {
  const keysFor = (word) => word.length === 1 ? [word] : bigrams(word);
  const keys = new Set([...terms, ...tagFilters].flatMap(keysFor));
  const loaded = new Map(await Promise.all([...keys].map(async (key) => [key, await getPostings(key)])));
  if (signal?.aborted) return [];

  let scores;
  for (const [words, tagOnly] of [[terms, false], [tagFilters, true]]) {
    for (const word of words) {
      const postings = keysFor(word).map((key) => loaded.get(key));
      const candidates = exactScores(postings, tagOnly);
      if (!tagOnly && word.length >= 3 && /[^\x00-\x7F]/.test(word)) {
        addFuzzyScores(candidates, postings);
      }
      if (!scores) {
        scores = candidates;
        continue;
      }
      for (const [id, score] of scores) {
        const next = candidates.get(id);
        if (next) scores.set(id, score + next);
        else scores.delete(id);
      }
      if (scores.size === 0) return [];
    }
  }
  return topResults(scores);
}

export function createSearchEngine(indexUrl, fetchResource = globalThis.fetch) {
  const requests = new Map();
  const decodedPostings = new Map();
  const emptyPosting = new Map();

  function request(url, decode) {
    if (!requests.has(url)) {
      const pending = Promise.resolve().then(async () => {
        const response = await fetchResource(url);
        if (!response.ok) {
          const message = `Search request failed (${response.status})`;
          if (url !== indexUrl && [404, 410].includes(response.status)) {
            throw new MissingSearchAssetError(message);
          }
          throw new Error(message);
        }
        return decode(await response.json());
      }).catch((error) => {
        requests.delete(url);
        throw error;
      });
      requests.set(url, pending);
    }
    return requests.get(url);
  }

  function load() {
    return request(indexUrl, (data) => {
      if (Array.isArray(data)) return data;
      if (data?.version !== SEARCH_FORMAT_VERSION || !Array.isArray(data.ranges?.[0]) ||
          !Array.isArray(data.ranges?.[1]) || typeof data.documentsDir !== 'string') {
        throw new Error('Unsupported search manifest');
      }
      return data;
    });
  }

  function getPostings(manifest, key) {
    const relative = findShard(manifest.ranges[key.length - 1], key);
    if (!relative) return emptyPosting;
    const url = new URL(relative, indexUrl).href;
    return request(url, (data) => {
      if (!Array.isArray(data)) throw new Error('Invalid search shard');
      return new Map(data);
    }).then((shard) => {
      if (!decodedPostings.has(key)) {
        const rows = shard.get(key);
        decodedPostings.set(key, rows ? new Map(rows.map((row) => [row[0], row])) : emptyPosting);
      }
      return decodedPostings.get(key);
    });
  }

  return {
    load,
    async rank(query, { signal } = {}) {
      if (signal?.aborted || (!query.terms.length && !query.tagFilters.length)) return [];
      const index = await load();
      if (signal?.aborted) return [];
      return Array.isArray(index)
        ? rankSimple(index, query)
        : rankSharded(query, (key) => getPostings(index, key), signal);
    },
    async readDocuments(ranked, { signal } = {}) {
      if (signal?.aborted || ranked.length === 0) return [];
      const index = await load();
      if (signal?.aborted) return [];
      if (Array.isArray(index)) return ranked.map(({ id }) => index[id]);
      return Promise.all(ranked.map(({ id }) => {
        const url = new URL(`${index.documentsDir}${id}.json`, indexUrl).href;
        return request(url, (doc) => {
          if (typeof doc?.r !== 'string' || typeof doc.t !== 'string') throw new Error('Invalid search document');
          return doc;
        });
      }));
    },
  };
}

function selectSnippetSource(doc, terms) {
  const desc = doc.d || '';
  const body = doc.b || '';
  if (terms.length === 0) return desc || body;
  const descLower = desc.toLowerCase();
  if (desc && terms.some((term) => descLower.includes(term))) {
    return desc;
  }
  const bodyLower = body.toLowerCase();
  if (body && terms.some((term) => bodyLower.includes(term))) {
    return body;
  }
  if (body) {
    const cjkTerms = terms.filter((term) => term.length >= 3 && /[^\x00-\x7F]/.test(term));
    if (cjkTerms.length > 0) {
      const descHasGram = desc && cjkTerms.some((term) => bigrams(term).some((g) => descLower.includes(g)));
      const bodyHasGram = cjkTerms.some((term) => bigrams(term).some((g) => bodyLower.includes(g)));
      if (!descHasGram && bodyHasGram) return body;
    }
  }
  return desc || body;
}

function makeSnippet(text, terms) {
  const lower = text.toLowerCase();
  let idx = -1;
  for (const term of terms) {
    const pos = lower.indexOf(term);
    if (pos >= 0 && (idx === -1 || pos < idx)) idx = pos;
  }
  if (idx === -1) {
    for (const term of terms) {
      if (term.length < 3 || !/[^\x00-\x7F]/.test(term)) continue;
      for (const gram of bigrams(term)) {
        const pos = lower.indexOf(gram);
        if (pos >= 0 && (idx === -1 || pos < idx)) idx = pos;
      }
    }
  }
  const start = idx > 40 ? idx - 40 : 0;
  const end = Math.min(text.length, start + 140);
  return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightMatches(text, terms) {
  let html = escapeHtml(text);
  for (const term of terms) {
    if (!term) continue;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(escaped, 'gi'), (m) => `<mark>${m}</mark>`);
  }
  return html;
}

export function renderSearchResults(docs, { terms, tagFilters }, toHref) {
  const highlightTerms = [...terms, ...tagFilters];
  return docs.map((doc, index) => {
    const heading = (doc.h || []).find((h) => terms.some((term) => String(h.t || '').toLowerCase().includes(term)));
    const targetRoute = heading ? `${doc.r}#${heading.id}` : doc.r;
    const snippet = makeSnippet(selectSnippetSource(doc, terms), terms);
    const tags = (doc.tags || [])
      .filter((tag) => tagFilters.length === 0 || tagFilters.some((filter) => String(tag).toLowerCase().includes(filter)))
      .slice(0, 4)
      .map((tag) => `<span class="nd-search-item__tag">${escapeHtml(tag)}</span>`)
      .join('');
    return (
      `<a class="nd-search-item" id="nd-search-option-${index}" role="option" aria-selected="false" href="${escapeHtml(toHref(targetRoute))}">` +
      `<div class="nd-search-item__title">${highlightMatches(doc.t, highlightTerms)}</div>` +
      (heading ? `<div class="nd-search-item__heading"># ${highlightMatches(heading.t, highlightTerms)}</div>` : '') +
      `<div class="nd-search-item__snippet">${highlightMatches(snippet, highlightTerms)}</div>` +
      (tags ? `<div class="nd-search-item__tags">${tags}</div>` : '') +
      `</a>`
    );
  }).join('');
}
