import { createHash } from 'node:crypto';
import { SEARCH_FORMAT_VERSION } from './client/search.js';
import { buildSearchIndex } from './search.js';

const SHARD_TARGET_BYTES = 64 * 1024;

function hash(content) {
  return createHash('sha256').update(content).digest('hex').slice(0, 32);
}

function collectPostings(docs) {
  const unigrams = new Map();
  const bigrams = new Map();
  for (const [id, doc] of docs.entries()) {
    // A space separates tags. Query tokens cannot cross it, so tag filters
    // still match within individual tags even when a tag itself contains spaces.
    const fields = [ // Field order is part of the search format.
      doc.t.toLowerCase(),
      doc.tags.map((tag) => String(tag).toLowerCase()).join(' '),
      doc.h.map((heading) => heading.t.toLowerCase()).join(' '),
      doc.d.toLowerCase(),
      doc.b.toLowerCase(),
    ];
    const masks = new Map();
    const docPositions = new Map();
    for (const [field, text] of fields.entries()) {
      const positions = new Map();
      for (let start = 0; start < text.length; start++) {
        const char = text[start];
        masks.set(char, (masks.get(char) || 0) | (1 << field));
        if (start + 1 === text.length) break;
        const key = text.slice(start, start + 2);
        let offsets = positions.get(key);
        if (!offsets) positions.set(key, (offsets = []));
        offsets.push(start);
      }
      for (const [key, offsets] of positions) {
        let entry = docPositions.get(key);
        if (!entry) docPositions.set(key, (entry = [id, 0]));
        entry[1] |= 1 << field;
        entry.push(offsets);
      }
    }
    for (const [key, mask] of masks) {
      let rows = unigrams.get(key);
      if (!rows) unigrams.set(key, (rows = []));
      rows.push(JSON.stringify([id, mask]));
    }
    for (const [key, entry] of docPositions) {
      let rows = bigrams.get(key);
      if (!rows) bigrams.set(key, (rows = []));
      // Retain the serialized row so the build does not hold a position array
      // per document/field for the entire corpus.
      rows.push(JSON.stringify(entry));
    }
  }
  return [unigrams, bigrams];
}

function writeShards(postings, kind, addAsset) {
  const ranges = [];
  let entries = [];
  let bytes = 2;
  let first;
  let last;
  function flush() {
    if (!entries.length) return;
    const content = `[${entries.join(',')}]`;
    const url = `search-data/${kind}-${hash(content)}.json`;
    addAsset(url, content);
    ranges.push([first, last, url]);
    entries = [];
    bytes = 2;
  }

  for (const key of [...postings.keys()].sort()) {
    const entry = `[${JSON.stringify(key)},[${postings.get(key).join(',')}]]`;
    const size = Buffer.byteLength(entry);
    if (bytes + (entries.length ? 1 : 0) + size > SHARD_TARGET_BYTES) flush();
    if (entries.length === 0) first = key;
    bytes += size + (entries.length ? 1 : 0);
    entries.push(entry);
    last = key;
  }
  flush();
  return ranges;
}

export function buildShardedSearchAssets(pages, context) {
  const docs = buildSearchIndex(pages);
  const assets = [];
  function addAsset(relativeUrl, content) {
    const url = context.routePrefix + relativeUrl;
    assets.push({ url, outRelPath: url.slice(1), content });
  }

  const [unigrams, bigrams] = collectPostings(docs);
  const ranges = [writeShards(unigrams, '1', addAsset), writeShards(bigrams, '2', addAsset)];
  const documents = docs.map((doc) => JSON.stringify(doc));
  const generation = createHash('sha256');
  for (const doc of documents) generation.update(doc).update('\n');
  const documentsDir = `search-data/docs-${generation.digest('hex').slice(0, 32)}/`;
  for (const [id, doc] of documents.entries()) addAsset(`${documentsDir}${id}.json`, doc);

  assets.push({
    url: context.searchIndexRoute,
    outRelPath: context.searchIndexOutRel,
    content: JSON.stringify({ version: SEARCH_FORMAT_VERSION, ranges, documentsDir }),
  });
  return assets;
}
