/**
 * Zero-dependency YAML-subset frontmatter parser for documentation files.
 *
 * Supported syntax:
 *   - Top-level `key: value` pairs (strings, quoted strings, booleans, numbers, null)
 *   - Inline arrays: `tags: [a, b, "c"]`
 *   - Block arrays:
 *       tags:
 *         - a
 *         - b
 *   - Comments (`# ...`) and blank lines
 */

/**
 * Parse scalar YAML value into JS primitive.
 * @param {string} raw
 * @returns {string | number | boolean | null | Array<string | number | boolean | null>}
 */
function parseScalar(raw) {
  const uncommented = stripInlineComment(raw.trim());
  if (uncommented === '' || uncommented === 'null' || uncommented === '~') return null;
  if (uncommented === 'true') return true;
  if (uncommented === 'false') return false;

  // Quoted string (keep `#` intact inside quotes)
  if (
    (uncommented.startsWith('"') && uncommented.endsWith('"') && uncommented.length >= 2) ||
    (uncommented.startsWith("'") && uncommented.endsWith("'") && uncommented.length >= 2)
  ) {
    const quote = uncommented[0];
    const inner = uncommented.slice(1, -1);
    if (quote === '"') {
      return inner
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
    }
    return inner.replace(/''/g, "'");
  }

  // Inline array: [a, b, "c"]
  if (uncommented.startsWith('[') && uncommented.endsWith(']')) {
    const inner = uncommented.slice(1, -1).trim();
    if (!inner) return [];
    return splitInlineArray(inner).map((item) => parseScalar(item));
  }

  // Number
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(uncommented)) {
    return Number(uncommented);
  }

  return uncommented;
}

/**
 * Strip unquoted trailing `# ...` comments (preceded by whitespace) while preserving `#` inside quotes.
 * @param {string} value
 * @returns {string}
 */
function stripInlineComment(value) {
  let quote = null;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < value.length) {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '#' && (i === 0 || /\s/.test(value[i - 1]))) {
      return value.slice(0, i).trimEnd();
    }
  }
  return value;
}

/**
 * Split comma-separated inline array items respecting quotes.
 * @param {string} input
 * @returns {string[]}
 */
function splitInlineArray(input) {
  const items = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < input.length) {
        current += ch + input[++i];
      } else if (ch === quote) {
        quote = null;
        current += ch;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ',') {
      items.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim() !== '') {
    items.push(current.trim());
  }
  return items;
}

/**
 * Extract frontmatter object and body content from a Markdown document.
 * @param {string} source
 * @returns {{ data: Record<string, any>, content: string }}
 */
export function parseFrontmatter(source) {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!normalized.startsWith('---\n') && normalized !== '---') {
    return { data: {}, content: normalized };
  }

  const lines = normalized.split('\n');
  let closingIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---' || lines[i].trim() === '...') {
      closingIdx = i;
      break;
    }
  }

  if (closingIdx === -1) {
    return { data: {}, content: normalized };
  }

  const fmLines = lines.slice(1, closingIdx);
  const body = lines.slice(closingIdx + 1).join('\n').replace(/^\n/, '');
  const data = {};
  let currentArrayKey = null;

  for (const line of fmLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Block array item: `  - value`
    const listMatch = line.match(/^\s+-\s+(.*)$/);
    if (listMatch && currentArrayKey) {
      data[currentArrayKey].push(parseScalar(listMatch[1]));
      continue;
    }

    currentArrayKey = null;
    const kvMatch = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kvMatch) continue;

    const [, key, rawVal] = kvMatch;
    if (rawVal.trim() === '') {
      data[key] = [];
      currentArrayKey = key;
    } else {
      data[key] = parseScalar(rawVal);
    }
  }

  return { data, content: body };
}
