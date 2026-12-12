/**
 * Zero-dependency build-time syntax highlighter.
 * Produces static HTML `<span class="hl-*">` tokens with zero browser JavaScript.
 */

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const JS_KEYWORDS =
  'async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|let|new|null|of|return|static|super|switch|this|throw|true|try|typeof|undefined|var|void|while|with|yield|as';

const TS_KEYWORDS = JS_KEYWORDS + '|type|interface|implements|readonly|enum|keyof|satisfies';

const GO_KEYWORDS =
  'break|case|chan|const|continue|default|defer|else|fallthrough|for|func|go|goto|if|import|interface|map|package|range|return|select|struct|switch|type|var|true|false|nil|iota';

const RUST_KEYWORDS =
  'as|async|await|break|const|continue|crate|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self|static|struct|super|trait|true|type|unsafe|use|where|while';

const PY_KEYWORDS =
  'and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield';

const BASH_KEYWORDS =
  'if|then|else|elif|fi|for|do|done|while|until|case|esac|in|function|return|exit|export|local|readonly|set|unset|shift|source';

const LANG_ALIASES = {
  js: 'js',
  mjs: 'js',
  cjs: 'js',
  javascript: 'js',
  ts: 'ts',
  mts: 'ts',
  typescript: 'ts',
  jsx: 'js',
  tsx: 'ts',
  json: 'json',
  jsonc: 'json',
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  html: 'html',
  xml: 'html',
  svg: 'html',
  css: 'css',
  go: 'go',
  golang: 'go',
  rust: 'rust',
  rs: 'rust',
  py: 'python',
  python: 'python',
  yml: 'yaml',
  yaml: 'yaml',
  md: 'markdown',
  markdown: 'markdown',
};

/**
 * Tokenize using an ordered list of `{ type, regex }` rules.
 * Every regex MUST use the sticky (`y`) flag.
 * @param {string} code
 * @param {Array<{ type: string, regex: RegExp, render?: (text: string) => string }>} rules
 * @returns {string}
 */
function tokenize(code, rules) {
  let pos = 0;
  let out = '';
  const len = code.length;

  while (pos < len) {
    let matched = false;
    for (const rule of rules) {
      rule.regex.lastIndex = pos;
      const m = rule.regex.exec(code);
      if (m && m[0].length > 0) {
        if (rule.render) {
          out += rule.render(m[0]);
        } else {
          const text = escapeHtml(m[0]);
          out += rule.type ? `<span class="hl-${rule.type}">${text}</span>` : text;
        }
        pos += m[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += escapeHtml(code[pos]);
      pos++;
    }
  }
  return out;
}

// Split simple interpolations only. Keep more complex expressions in the
// string token rather than guessing where a nested expression ends.
function renderTemplate(text) {
  const escaped = escapeHtml(text);
  const body = escaped.replace(/\\[\s\S]|\$\{([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\}/g,
    (match, name) => name ? '${</span>' + name + '<span class="hl-str">}' : match);
  return `<span class="hl-str">${body}</span>`;
}

function buildCLikeRules(keywords, javascript = false) {
  // A single dot introduces a member name. Spread (...) starts an expression.
  const keywordPrefix = javascript ? String.raw`(?<!(?<!\.)\.\s*)` : '';
  return [
    { type: 'com', regex: /\/\/[^\n]*/y },
    { type: 'com', regex: /\/\*[\s\S]*?\*\//y },
    { type: 'str', render: javascript ? renderTemplate : undefined, regex: /`(?:\\[\s\S]|[^`\\])*`/y },
    { type: 'str', regex: /"(?:\\[\s\S]|[^"\\\n])*"/y },
    { type: 'str', regex: /'(?:\\[\s\S]|[^'\\\n])*'/y },
    { type: 'kw', regex: new RegExp(`${keywordPrefix}\\b(?:${keywords})\\b`, 'y') },
    { type: 'num', regex: /\b(?:0x[0-9a-fA-F_]+|0b[01_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?)\b/y },
    { type: 'fn', regex: /\b[A-Za-z_$][A-Za-z0-9_$]*(?=\s*\()/y },
    { type: '', regex: /[A-Za-z_$][A-Za-z0-9_$]*/y },
    { type: '', regex: /\s+/y },
  ];
}

const RULES = {
  js: buildCLikeRules(JS_KEYWORDS, true),
  ts: buildCLikeRules(TS_KEYWORDS, true),
  go: buildCLikeRules(GO_KEYWORDS),
  rust: buildCLikeRules(RUST_KEYWORDS),
  python: [
    { type: 'com', regex: /#[^\n]*/y },
    { type: 'str', regex: /"""[\s\S]*?"""|'''[\s\S]*?'''/y },
    { type: 'str', regex: /"(?:\\[\s\S]|[^"\\\n])*"/y },
    { type: 'str', regex: /'(?:\\[\s\S]|[^'\\\n])*'/y },
    { type: 'kw', regex: new RegExp(`\\b(?:${PY_KEYWORDS})\\b`, 'y') },
    { type: 'num', regex: /\b\d+(?:\.\d+)?\b/y },
    { type: 'fn', regex: /\b[A-Za-z_][A-Za-z0-9_]*(?=\s*\()/y },
    { type: '', regex: /[A-Za-z_][A-Za-z0-9_]*/y },
    { type: '', regex: /\s+/y },
  ],
  json: [
    { type: 'com', regex: /\/\/[^\n]*/y },
    { type: 'attr', regex: /"(?:\\.|[^"\\\n])*"(?=\s*:)/y },
    { type: 'str', regex: /"(?:\\.|[^"\\\n])*"/y },
    { type: 'kw', regex: /\b(?:true|false|null)\b/y },
    { type: 'num', regex: /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y },
    { type: '', regex: /\s+/y },
  ],
  bash: [
    { type: 'com', regex: /#[^\n]*/y },
    { type: 'str', regex: /"(?:\\[\s\S]|[^"\\])*"/y },
    { type: 'str', regex: /'[^']*'/y },
    { type: 'attr', regex: /\$(?:\{[^}]+\}|[A-Za-z_][A-Za-z0-9_]*|[0-9?*@#$-])/y },
    { type: 'kw', regex: new RegExp(`\\b(?:${BASH_KEYWORDS})\\b`, 'y') },
    { type: 'fn', regex: /--?[A-Za-z0-9][A-Za-z0-9-]*/y },
    { type: '', regex: /[A-Za-z0-9_./:-]+/y },
    { type: '', regex: /\s+/y },
  ],
  html: [
    { type: 'com', regex: /<!--[\s\S]*?-->/y },
    { type: 'tag', regex: /<\/?[A-Za-z][A-Za-z0-9-]*/y },
    { type: 'tag', regex: /\/?>/y },
    { type: 'str', regex: /"[^"]*"|'[^']*'/y },
    { type: 'attr', regex: /\b[A-Za-z_:][A-Za-z0-9_.:-]*(?=\s*=)/y },
    { type: '', regex: /[^<>"'=\s]+/y },
    { type: '', regex: /\s+/y },
  ],
  css: [
    { type: 'com', regex: /\/\*[\s\S]*?\*\//y },
    { type: 'str', regex: /"[^"\n]*"|'[^'\n]*'/y },
    { type: 'kw', regex: /@[A-Za-z-]+/y },
    { type: 'attr', regex: /--[A-Za-z0-9-]+|[A-Za-z-]+(?=\s*:)/y },
    { type: 'num', regex: /#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|s|ms|fr|deg)?\b/y },
    { type: '', regex: /[A-Za-z0-9_-]+/y },
    { type: '', regex: /\s+/y },
  ],
  yaml: [
    { type: 'com', regex: /#[^\n]*/y },
    { type: 'attr', regex: /(?<=^[ \t]*(?:-[ \t]+)?)[A-Za-z0-9_-]+(?=[ \t]*:)/ym },
    { type: 'str', regex: /"(?:\\.|[^"\\\n])*"|'[^'\n]*'/y },
    { type: 'kw', regex: /\b(?:true|false|null|~)\b/y },
    { type: 'num', regex: /\b\d+(?:\.\d+)?\b/y },
    { type: '', regex: /\s+/y },
  ],
  markdown: [
    { type: 'kw', regex: /^#{1,6}[ \t]+[^\n]*/ym },
    { type: 'com', regex: /^```[^\n]*/ym },
    { type: 'tag', regex: /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^>]*)?\/?>/y, render: (tag) => tokenize(tag, RULES.html) },
    { type: 'str', regex: /(?<!`)(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/y },
    { type: '', regex: /\s+/y },
  ],
};

/**
 * Highlight code into safe HTML.
 * @param {string} code
 * @param {string} [lang]
 * @returns {string}
 */
export function highlightCode(code, lang = '') {
  const normalized = String(lang || '').toLowerCase().trim();
  if (normalized === 'diff') {
    return highlightDiffLines(code).join('\n');
  }
  if (normalized.startsWith('diff-')) {
    return highlightDiffLines(code, normalized.slice(5)).join('\n');
  }
  const key = LANG_ALIASES[normalized];
  if (!key || !RULES[key]) {
    return escapeHtml(code);
  }
  return tokenize(code, RULES[key]);
}

function highlightDiffLines(code, targetLang = '') {
  const lines = String(code).split('\n');
  const key = targetLang ? LANG_ALIASES[targetLang] : '';
  const hasTargetRules = Boolean(key && RULES[key]);

  const metaFlags = [];
  const prefixes = [];
  const bodies = [];
  for (const line of lines) {
    if (line.startsWith('@@')) {
      metaFlags.push(true);
      prefixes.push('');
      bodies.push('');
    } else if (line.startsWith('+') || line.startsWith('-') || line.startsWith(' ')) {
      metaFlags.push(false);
      prefixes.push(line[0]);
      bodies.push(line.slice(1));
    } else {
      metaFlags.push(false);
      prefixes.push('');
      bodies.push(line);
    }
  }

  const highlightedBodies = hasTargetRules
    ? splitHighlightedHtmlLines(tokenize(bodies.join('\n'), RULES[key]))
    : bodies.map((body) => escapeHtml(body));

  return lines.map((line, i) => {
    if (metaFlags[i]) {
      return `<span class="hl-meta">${escapeHtml(line)}</span>`;
    }
    const prefix = prefixes[i];
    const prefixHtml = prefix
      ? `<span class="nd-code__diff-prefix" aria-hidden="true">${escapeHtml(prefix)}</span>`
      : '';
    const bodyHtml = highlightedBodies[i] ?? '';
    if (!hasTargetRules && prefix === '+') {
      return `<span class="hl-add">${prefixHtml}${bodyHtml}</span>`;
    }
    if (!hasTargetRules && prefix === '-') {
      return `<span class="hl-del">${prefixHtml}${bodyHtml}</span>`;
    }
    return `${prefixHtml}${bodyHtml}`;
  });
}

/**
 * Split highlighter output into valid per-line HTML fragments. The tokenizer
 * emits flat, non-nested spans; when a token spans a newline this closes active
 * spans at the end of the line and re-opens equivalent spans on the next line,
 * keeping multi-line comments and strings HTML-valid.
 * @param {string} highlightedHtml
 * @returns {string[]}
 */
export function splitHighlightedHtmlLines(highlightedHtml) {
  const html = String(highlightedHtml);
  const lines = [''];
  const openTags = [];

  const append = (text) => {
    lines[lines.length - 1] += text;
  };
  const closeOpenTags = () => {
    for (let i = openTags.length - 1; i >= 0; i--) append('</span>');
  };
  const reopenTags = () => {
    for (const tag of openTags) append(tag);
  };
  const newline = () => {
    closeOpenTags();
    lines.push('');
    reopenTags();
  };

  const tokenRe = /<span\s+class="([^"]+)">|<\/span>|[^<]+/g;
  let match;
  while ((match = tokenRe.exec(html)) !== null) {
    const token = match[0];
    if (token.startsWith('<span')) {
      openTags.push(token);
      append(token);
      continue;
    }
    if (token === '</span>') {
      openTags.pop();
      append(token);
      continue;
    }
    const parts = token.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) newline();
      append(parts[i]);
    }
  }
  return lines;
}

/**
 * Highlight code and return valid per-line HTML fragments.
 * @param {string} code
 * @param {string} lang
 * @returns {string[]}
 */
export function highlightCodeLines(code, lang = '') {
  const normalized = String(lang || '').toLowerCase().trim();
  if (normalized === 'diff') {
    return highlightDiffLines(code);
  }
  if (normalized.startsWith('diff-')) {
    return highlightDiffLines(code, normalized.slice(5));
  }
  return splitHighlightedHtmlLines(highlightCode(code, lang));
}
