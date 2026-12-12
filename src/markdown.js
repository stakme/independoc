import { escapeHtml, highlightCode, highlightCodeLines } from './highlight.js';
import { formatMessage } from './i18n.js';
import { decodeHtmlEntities, scanHtmlStartTags } from './link-checker.js';

/**
 * Zero-dependency Markdown renderer designed for documentation sites.
 *
 * Supported Markdown features:
 *   - ATX headings (`#`..`######`) with Unicode-safe slug IDs & ToC extraction
 *   - Fenced code blocks (` ``` ` / `~~~`) with language, optional `title="..."`, and build-time syntax highlighting
 *   - Admonitions (`:::note`, `:::tip`, `:::info`, `:::warning`, `:::caution`, `:::danger`)
 *   - Blockquotes (`>`) with nested Markdown
 *   - Ordered & unordered lists (including nested lists & GFM task lists `- [x]` / `- [ ]`)
 *   - GFM tables with left/center/right alignment
 *   - Horizontal rules (`---`, `***`, `___`)
 *   - Web Components / Custom Elements (`<nd-tabs>`, `<nd-tab>`, `<nd-callout>`, `<any-element>`)
 *     and `<details>` containers with nested Markdown support
 *   - Inline: escapes, inline code, links, images, autolinks, bold, italic, strikethrough, inline HTML/custom elements
 *   - Security: blocks dangerous URL schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml`)
 */

const ADMONITION_LABELS = {
  note: 'Note',
  tip: 'Tip',
  info: 'Info',
  warning: 'Warning',
  caution: 'Caution',
  danger: 'Danger',
};

const DANGEROUS_URL_RE = /^\s*(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg\+xml))/i;

// Matches HTML attributes, including quoted values that contain angle brackets.
const HTML_ATTRIBUTE_PATTERN = "(?:\\s+[^\\s\"'=<>`]+(?:\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s\"'=<>`]+))?)*";
const INLINE_HTML_TAG_RE = new RegExp(`</?([a-z][a-z0-9-]*)${HTML_ATTRIBUTE_PATTERN}\\s*/?>`, 'gi');

const CONTAINER_HTML_TAGS = new Set(['details']);
const RAW_HTML_BLOCK_TAGS = new Set([
  'address', 'article', 'aside', 'blockquote', 'canvas', 'dd', 'div', 'dl', 'dt',
  'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'header', 'hr', 'iframe', 'main', 'nav', 'noscript', 'ol', 'p', 'pre', 'section',
  'style', 'script', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul', 'video', 'audio',
]);

/**
 * Sanitize URL for href/src attributes. Returns null if the scheme is dangerous.
 * @param {string} url
 * @returns {string | null}
 */
export function sanitizeUrl(url) {
  const trimmed = String(url ?? '').trim();
  if (!trimmed) return '';
  // Remove ASCII control chars / whitespace before scheme check
  const compact = trimmed.replace(/[\u0000-\u0020]+/g, '');
  if (DANGEROUS_URL_RE.test(compact)) {
    return null;
  }
  return trimmed;
}

/**
 * Generate a URL/anchor-safe slug preserving Unicode letters and numbers (including Japanese).
 * @param {string} text
 * @returns {string}
 */
export function slugify(text) {
  const cleaned = String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'section';
}

/**
 * Strip basic inline Markdown markers to obtain plain text (used for headings/ToC),
 * while preserving literal text inside inline code spans (e.g. `` `<nd-tabs>` ``).
 * @param {string} text
 * @returns {string}
 */
export function stripInlineMarkdown(text) {
  const codeSpans = [];
  let s = String(text).replace(/`([^`]+)`/g, (_, code) => {
    const id = `\u0000C${codeSpans.length}\u0000`;
    codeSpans.push(code);
    return id;
  });

  s = s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1');

  s = s.replace(/\u0000C(\d+)\u0000/g, (_, idx) => codeSpans[Number(idx)] ?? '');
  return s.trim();
}

/**
 * Dedent lines by their smallest common leading whitespace (ignoring blank lines).
 * @param {string[]} lines
 * @returns {string[]}
 */
function dedentLines(lines) {
  let minIndent = Infinity;
  for (const line of lines) {
    if (!line.trim()) continue;
    const m = line.match(/^[ \t]*/);
    if (m) minIndent = Math.min(minIndent, m[0].length);
  }
  if (!Number.isFinite(minIndent) || minIndent === 0) return lines;
  return lines.map((line) => (line.trim() ? line.slice(minIndent) : ''));
}

/**
 * Render Markdown text to HTML and extract document metadata.
 * @param {string} markdown
 * @param {object} [options]
 * @param {(url: string, isImage: boolean) => string} [options.resolveLink]
 * @returns {{
 *   html: string,
 *   headings: Array<{ level: number, text: string, id: string }>,
 *   links: Array<{ raw: string, resolved: string, isImage: boolean }>,
 *   customElements: string[],
 *   hasCodeBlocks: boolean,
 * }}
 */
export function renderMarkdown(markdown, options = {}) {
  const ctx = {
    headings: [],
    slugCounts: new Map(),
    links: [],
    customElements: new Set(),
    hasCodeBlocks: false,
    resolveLink: options.resolveLink || ((u) => u),
    messages: options.messages || {},
  };

  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const html = parseBlocks(lines, ctx);

  return {
    html,
    headings: ctx.headings,
    links: ctx.links,
    customElements: [...ctx.customElements],
    hasCodeBlocks: ctx.hasCodeBlocks,
  };
}

function uniqueSlug(text, ctx) {
  const base = slugify(text);
  const count = ctx.slugCounts.get(base) || 0;
  ctx.slugCounts.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

function parseBlocks(lines, ctx) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (/^\s*$/.test(line)) {
      i++;
      continue;
    }

    // 1. Fenced code block (``` or ~~~)
    const fenceMatch = matchFenceOpening(line);
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const info = fenceMatch[2].trim();
      const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`);
      const fenceIndent = line.match(/^ */)[0].length;
      const codeLines = [];
      i++;
      while (i < lines.length && !closeRe.test(lines[i])) {
        const codeLine = lines[i];
        const leadingSpaces = codeLine.match(/^ */)[0].length;
        codeLines.push(codeLine.slice(Math.min(fenceIndent, leadingSpaces)));
        i++;
      }
      if (i < lines.length) i++; // consume closing fence
      out.push(renderCodeBlock(codeLines.join('\n'), info, ctx));
      continue;
    }

    // 2. Admonition (:::note, :::tip, :::warning, etc.)
    const admonMatch = line.match(
      /^ {0,3}(:{3,})(note|tip|info|warning|caution|danger)(?:\[([^\]]*)\]|\s+(.+))?\s*$/i,
    );
    if (admonMatch) {
      const colonsLen = admonMatch[1].length;
      const type = admonMatch[2].toLowerCase();
      const customTitle = (admonMatch[3] ?? admonMatch[4] ?? '').trim();
      const admonitionMessageKey = `admonition${type[0].toUpperCase()}${type.slice(1)}`;
      const defaultTitle = ctx.messages?.[admonitionMessageKey] || ADMONITION_LABELS[type] || type;
      const titleHtml = customTitle ? parseInline(customTitle, ctx) : escapeHtml(defaultTitle);
      const closeRe = new RegExp(`^ {0,3}:{${colonsLen},}\\s*$`);
      const bodyLines = [];
      let depth = 1;
      let openFence = null;
      let inHtmlComment = false;
      let fenceBoundaryCandidate = null;
      let admonitionClosed = false;
      i++;

      let scanning = true;
      while (scanning) {
        scanning = false;
        while (i < lines.length) {
          const cur = lines[i];
          if (openFence) {
            const fenceCloseRe = new RegExp(`^\\s*${openFence.char}{${openFence.len},}\\s*$`);
            if (!fenceBoundaryCandidate && closeRe.test(cur)) {
              fenceBoundaryCandidate = { lineIndex: i, bodyIndex: bodyLines.length, depth, inHtmlComment };
            }
            if (fenceCloseRe.test(cur)) {
              openFence = null;
              fenceBoundaryCandidate = null;
            }
            bodyLines.push(cur);
            i++;
            continue;
          }

          let fenceMatch = !inHtmlComment ? matchFenceOpening(cur.trimStart()) : null;
          if (!fenceMatch && !inHtmlComment) {
            const listMarker = matchListMarker(cur);
            if (listMarker) fenceMatch = matchFenceOpening(listMarker.content.trimStart());
          }
          if (fenceMatch) {
            openFence = { char: fenceMatch[1][0], len: fenceMatch[1].length };
            bodyLines.push(cur);
            i++;
            continue;
          }

          const scanSource = inHtmlComment
            ? cur
            : maskInlineCodeSpans(maskQuotedAttributeValues(cur));
          const commentScan = maskHtmlComments(scanSource, inHtmlComment);
          inHtmlComment = commentScan.inComment;
          const scanLine = commentScan.text;

          if (/^ {0,3}:{3,}(?:note|tip|info|warning|caution|danger)/i.test(scanLine)) {
            depth++;
          } else if (closeRe.test(scanLine)) {
            depth--;
            if (depth === 0) {
              const closeIndex = scanLine.indexOf(':');
              const beforeClose = closeIndex > 0 ? cur.slice(0, closeIndex) : '';
              if (beforeClose.trim()) bodyLines.push(beforeClose);
              admonitionClosed = true;
              i++;
              break;
            }
          }
          bodyLines.push(cur);
          i++;
        }

        if (!admonitionClosed && openFence && fenceBoundaryCandidate) {
          i = fenceBoundaryCandidate.lineIndex;
          bodyLines.length = fenceBoundaryCandidate.bodyIndex;
          depth = fenceBoundaryCandidate.depth;
          inHtmlComment = fenceBoundaryCandidate.inHtmlComment;
          openFence = null;
          fenceBoundaryCandidate = null;
          scanning = true;
        }
      }
      const innerHtml = parseBlocks(bodyLines, ctx);
      out.push(
        `<aside class="nd-callout nd-callout--${type}" data-type="${type}">` +
          `<div class="nd-callout__title">${titleHtml}</div>` +
          `<div class="nd-callout__body">${innerHtml}</div>` +
          `</aside>`,
      );
      continue;
    }

    // 3. ATX Heading (# .. ######)
    const headingMatch = line.match(/^ {0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawText = (headingMatch[2] || '').trim();
      const plainText = stripInlineMarkdown(rawText);
      const id = uniqueSlug(plainText, ctx);
      ctx.headings.push({ level, text: plainText, id });
      const inlineHtml = parseInline(rawText, ctx);
      out.push(
        `<h${level} id="${escapeHtml(id)}">${inlineHtml}` +
          `<a class="nd-anchor" href="#${escapeHtml(id)}" aria-label="${escapeHtml(formatMessage(ctx.messages?.headingAnchor || 'Link to {heading}', { heading: plainText }))}">#</a>` +
          `</h${level}>`,
      );
      i++;
      continue;
    }

    // 4. Horizontal rule
    if (/^ {0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    // 5. Blockquote
    if (/^ {0,3}>/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && (/^ {0,3}>/.test(lines[i]) || (!/^\s*$/.test(lines[i]) && quoteLines.length > 0 && !isBlockStart(lines[i])))) {
        quoteLines.push(lines[i].replace(/^ {0,3}>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${parseBlocks(quoteLines, ctx)}</blockquote>`);
      continue;
    }

    // 6. GFM Table
    if (i + 1 < lines.length && isTableHeader(line, lines[i + 1])) {
      const { html: tableHtml, nextIndex } = parseTable(lines, i, ctx);
      out.push(tableHtml);
      i = nextIndex;
      continue;
    }

    // 7. Lists (ordered / unordered)
    if (isListItem(line)) {
      const { html: listHtml, nextIndex } = parseList(lines, i, ctx);
      out.push(listHtml);
      i = nextIndex;
      continue;
    }

    // 8. HTML Comment
    if (/^ {0,3}<!--/.test(line)) {
      const commentLines = [line];
      i++;
      while (i < lines.length && !commentLines[commentLines.length - 1].includes('-->')) {
        commentLines.push(lines[i]);
        i++;
      }
      out.push(commentLines.join('\n'));
      continue;
    }

    // 9. Custom Element (<my-tag ...>) or container HTML (<details>) with nested Markdown support
    const containerMatch = line.match(/^ {0,3}<([a-z][a-z0-9-]*)(\s[^>]*?)?>\s*$/i);
    if (containerMatch) {
      const tagName = containerMatch[1].toLowerCase();
      const isCustom = tagName.includes('-');
      if (isCustom || CONTAINER_HTML_TAGS.has(tagName)) {
        if (isCustom) ctx.customElements.add(tagName);
        const openTag = line.trim();
        if (openTag.endsWith('/>')) {
          out.push(openTag);
          i++;
          continue;
        }
        const openRe = new RegExp(`^\\s*<${tagName}(?:\\s[^>]*)?>`, 'i');
        const closeRe = new RegExp(`^\\s*<\\/${tagName}\\s*>\\s*$`, 'i');
        const innerLines = [];
        let depth = 1;
        let openFence = null;
        let inHtmlComment = false;
        let fenceBoundaryCandidate = null;
        let containerClosed = false;
        let containerCloseTrailing = '';
        i++;

        let scanning = true;
        while (scanning) {
          scanning = false;
          while (i < lines.length) {
            const cur = lines[i];
            if (openFence) {
              const fenceCloseRe = new RegExp(`^\\s*${openFence.char}{${openFence.len},}\\s*$`);
              if (!fenceBoundaryCandidate && closeRe.test(cur)) {
                fenceBoundaryCandidate = {
                  lineIndex: i,
                  innerIndex: innerLines.length,
                  depth,
                  inHtmlComment,
                };
              }
              if (fenceCloseRe.test(cur)) {
                openFence = null;
                fenceBoundaryCandidate = null;
              }
              innerLines.push(cur);
              i++;
              continue;
            }

            let fenceMatch = !inHtmlComment ? matchFenceOpening(cur.trimStart()) : null;
            if (!fenceMatch && !inHtmlComment) {
              const listMarker = matchListMarker(cur);
              if (listMarker) fenceMatch = matchFenceOpening(listMarker.content.trimStart());
            }
            if (fenceMatch) {
              openFence = { char: fenceMatch[1][0], len: fenceMatch[1].length };
              innerLines.push(cur);
              i++;
              continue;
            }

            const scanSource = inHtmlComment
              ? cur
              : maskInlineCodeSpans(maskQuotedAttributeValues(cur));
            const commentScan = maskHtmlComments(scanSource, inHtmlComment);
            inHtmlComment = commentScan.inComment;
            const scanLine = commentScan.text;

            if (closeRe.test(scanLine)) {
              depth--;
              if (depth === 0) {
                const visibleClose = scanLine.match(new RegExp(`<\\/${tagName}\\s*>`, 'i'));
                if (visibleClose) {
                  const beforeClose = cur.slice(0, visibleClose.index);
                  if (beforeClose.trim()) {
                    let minIndent = Infinity;
                    for (const innerLine of innerLines) {
                      if (!innerLine.trim()) continue;
                      const indent = innerLine.match(/^[ \t]*/)[0].length;
                      minIndent = Math.min(minIndent, indent);
                    }
                    const originalIndent = beforeClose.match(/^[ \t]*/)[0].length;
                    const minRequiredIndent = Number.isFinite(minIndent) ? minIndent : 0;
                    const adjustedIndent = ' '.repeat(Math.max(originalIndent, minRequiredIndent));
                    innerLines.push(adjustedIndent + beforeClose.slice(originalIndent));
                  }
                  const trailing = cur.slice(visibleClose.index + visibleClose[0].length);
                  containerCloseTrailing = trailing.trim() ? trailing : '';
                }
                containerClosed = true;
                i++;
                break;
              }
            } else if (
              openRe.test(cur) &&
              openRe.test(scanLine) &&
              !cur.trim().endsWith('/>') &&
              !matchClosingTag(cur, tagName)
            ) {
              depth++;
            }
            innerLines.push(cur);
            i++;
          }

          if (!containerClosed && openFence && fenceBoundaryCandidate) {
            i = fenceBoundaryCandidate.lineIndex;
            innerLines.length = fenceBoundaryCandidate.innerIndex;
            depth = fenceBoundaryCandidate.depth;
            inHtmlComment = fenceBoundaryCandidate.inHtmlComment;
            openFence = null;
            fenceBoundaryCandidate = null;
            scanning = true;
          }
        }
        const dedented = dedentLines(innerLines);
        const innerHtml = parseBlocks(dedented, ctx);
        const prepared = prepareCardOpenTag(openTag, ctx);
        out.push(`${prepared.openTag}\n${prepared.innerPrefix}${innerHtml}\n</${tagName}>${containerCloseTrailing}`);
        continue;
      }
    }

    // 10. Single-line Custom Element or Raw HTML block
    const rawHtmlMatch = line.match(/^ {0,3}<\/?([a-z][a-z0-9-]*)(?:[\s/>]|$)/i);
    if (rawHtmlMatch) {
      const tagName = rawHtmlMatch[1].toLowerCase();
      const isCustom = tagName.includes('-');
      if (isCustom) ctx.customElements.add(tagName);

      const inlineCustomWithText =
        isCustom &&
        (isCompleteInlineCustomElement(line, tagName) || hasInlineTextAfterClosingTag(line, tagName));
      if ((isCustom && !inlineCustomWithText) || RAW_HTML_BLOCK_TAGS.has(tagName)) {
        // Single-line custom element with inner text: e.g., <nd-callout type="tip">Hi **there**</nd-callout>
        const trailingComments = "(?:\\s|<!--[\\s\\S]*?-->)*";
        const sameLineMatch = line.match(
          new RegExp(
            `^ {0,3}(<${tagName}${HTML_ATTRIBUTE_PATTERN}\\s*>)(.*?)(<\\/${tagName}\\s*>)(${trailingComments})$`,
            'i',
          ),
        );
        if (sameLineMatch && (isCustom || CONTAINER_HTML_TAGS.has(tagName))) {
          const [, open, inner, close, trailing] = sameLineMatch;
          const prepared = prepareCardOpenTag(open, ctx);
          out.push(`${prepared.openTag}${prepared.innerPrefix}${parseInline(inner, ctx)}${close}${trailing}`);
          i++;
          continue;
        }

        const htmlLines = [];
        while (i < lines.length && !/^\s*$/.test(lines[i])) {
          collectCustomElementTags(lines[i], ctx);
          htmlLines.push(lines[i]);
          i++;
        }
        out.push(transformRawHtmlCards(htmlLines.join('\n'), ctx));
        continue;
      }
    }

    // 11. Paragraph
    const paraLines = [];
    while (i < lines.length && !/^\s*$/.test(lines[i])) {
      if (paraLines.length > 0 && isBlockStart(lines[i], lines[i + 1])) {
        break;
      }
      paraLines.push(lines[i]);
      i++;
    }
    const paraHtml = renderParagraphLines(paraLines, ctx);
    out.push(`<p>${paraHtml}</p>`);
  }

  return out.join('\n');
}

function maskInlineCodeSpans(line) {
  return line.replace(/(`+)([\s\S]*?)\1/g, (full) => ' '.repeat(full.length));
}

function maskQuotedAttributeValues(line) {
  const chars = line.split('');
  let inTag = false;
  let quote = null;

  for (let index = 0; index < line.length; index++) {
    const ch = line[index];
    if (!inTag) {
      const next = line[index + 1] ?? '';
      const afterSlash = line[index + 2] ?? '';
      if (ch === '<' && (/[a-z]/i.test(next) || (next === '/' && /[a-z]/i.test(afterSlash)))) {
        inTag = true;
      }
      continue;
    }

    if (quote) {
      chars[index] = ' ';
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      chars[index] = ' ';
      continue;
    }
    if (ch === '>') inTag = false;
  }

  return chars.join('');
}

function maskHtmlComments(line, inComment) {
  const chars = line.split('');
  let active = inComment;
  let position = 0;

  const blank = (from, to) => {
    for (let index = from; index < to; index++) chars[index] = ' ';
  };

  while (position < line.length) {
    if (active) {
      const end = line.indexOf('-->', position);
      if (end < 0) {
        blank(position, line.length);
        return { text: chars.join(''), inComment: true };
      }
      blank(position, end + 3);
      position = end + 3;
      active = false;
      continue;
    }

    const start = line.indexOf('<!--', position);
    if (start < 0) break;
    const end = line.indexOf('-->', start + 4);
    if (end < 0) {
      blank(start, line.length);
      active = true;
      break;
    }
    blank(start, end + 3);
    position = end + 3;
  }

  return { text: chars.join(''), inComment: active };
}

function matchClosingTag(line, tagName) {
  return line.match(new RegExp(`</${tagName}\\s*>`, 'i'));
}

function hasInlineTextAfterClosingTag(line, tagName) {
  const closeMatch = matchClosingTag(line, tagName);
  if (!closeMatch) return false;
  const trailing = line
    .slice(closeMatch.index + closeMatch[0].length)
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  return trailing.length > 0;
}

function isCompleteInlineCustomElement(line, tagName) {
  return tagName === 'nd-badge' && matchClosingTag(line, tagName) !== null;
}

function collectCustomElementTags(htmlFragment, ctx) {
  const re = /<([a-z][a-z0-9]*-[a-z0-9-]*)(?=[\s/>])/gi;
  let m;
  while ((m = re.exec(htmlFragment)) !== null) {
    ctx.customElements.add(m[1].toLowerCase());
  }
}

function isBlockStart(line, nextLine = '') {
  if (matchFenceOpening(line)) return true;
  if (/^ {0,3}:{3,}(?:note|tip|info|warning|caution|danger)/i.test(line)) return true;
  if (/^ {0,3}#{1,6}(?:\s|$)/.test(line)) return true;
  if (/^ {0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line)) return true;
  if (/^ {0,3}>/.test(line)) return true;
  if (isListItem(line)) return true;
  if (nextLine && isTableHeader(line, nextLine)) return true;
  const htmlMatch = line.match(/^ {0,3}<\/?([a-z][a-z0-9-]*)(?:[\s/>]|$)/i);
  if (htmlMatch) {
    const tag = htmlMatch[1].toLowerCase();
    if (tag.includes('-')) {
      if (!isCompleteInlineCustomElement(line, tag) && !hasInlineTextAfterClosingTag(line, tag)) {
        return true;
      }
    } else if (RAW_HTML_BLOCK_TAGS.has(tag) || CONTAINER_HTML_TAGS.has(tag)) {
      return true;
    }
  }
  return false;
}

function getHtmlAttribute(tag, name) {
  const re = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
  const match = tag.match(re);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? '';
}

function replaceHtmlAttribute(tag, name, value) {
  const re = new RegExp(`\\s${name}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'>]+)`, 'i');
  return tag.replace(re, ` ${name}="${escapeHtml(value)}"`);
}

function removeHtmlAttribute(tag, name) {
  const re = new RegExp(`\\s${name}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'>]+)`, 'i');
  return tag.replace(re, '');
}

function prepareCardOpenTag(openTag, ctx) {
  if (!/^<nd-card(?:\s|>)/i.test(openTag.trim())) return { openTag, innerPrefix: '' };
  const rawHrefAttr = getHtmlAttribute(openTag, 'href');
  const rawHref = rawHrefAttr === null ? null : decodeHtmlEntities(rawHrefAttr);
  const titleAttrValue = getHtmlAttribute(openTag, 'title');
  const titleAttr = titleAttrValue === null ? null : decodeHtmlEntities(titleAttrValue);
  const staticTitlePrefix = titleAttr
    ? `<div class="nd-card__title">${escapeHtml(titleAttr)}</div>\n`
    : '';
  if (!rawHref) return { openTag, innerPrefix: staticTitlePrefix };
  const safe = sanitizeUrl(rawHref);
  if (safe === null) {
    return { openTag: removeHtmlAttribute(openTag, 'href'), innerPrefix: staticTitlePrefix };
  }
  const resolved = ctx.resolveLink(safe, false);
  ctx.links.push({ raw: safe, resolved, isImage: false });
  const rewritten = replaceHtmlAttribute(openTag, 'href', resolved);
  const title = titleAttr || resolved;
  const innerPrefix =
    `<a class="nd-card__link" href="${escapeHtml(resolved)}">` +
    `<span class="nd-card__title">${escapeHtml(title)}</span>` +
    `</a>\n`;
  return { openTag: rewritten, innerPrefix };
}

function transformRawHtmlCards(html, ctx) {
  const source = String(html || '');
  const cardTags = scanHtmlStartTags(source).filter((part) => part.tag === 'nd-card');
  if (cardTags.length === 0) return source;

  let transformed = '';
  let cursor = 0;
  for (const part of cardTags) {
    const openTag = source.slice(part.start, part.end);
    transformed += source.slice(cursor, part.start);
    cursor = part.end;

    const following = source.slice(part.end).replace(/^\s+/, '');
    if (/^<a\s[^>]*class=(?:"[^"]*\bnd-card__link\b[^"]*"|'[^']*\bnd-card__link\b[^']*')/i.test(following)) {
      transformed += openTag;
      continue;
    }
    const prepared = prepareCardOpenTag(openTag, ctx);
    transformed += `${prepared.openTag}${prepared.innerPrefix}`;
  }
  return transformed + source.slice(cursor);
}

export function parseLineRanges(raw) {
  const lines = new Set();
  for (const part of String(raw || '').split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const range = trimmed.match(/^(\d+)(?:-(\d+))?$/);
    if (!range) continue;
    const start = Number(range[1]);
    const end = range[2] ? Number(range[2]) : start;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start) continue;
    for (let line = start; line <= end; line++) lines.add(line);
  }
  return lines;
}

function parseCodeFenceInfo(info) {
  const langMatch = info.match(/^([A-Za-z0-9_+-]+)/);
  const lang = langMatch ? langMatch[1] : '';
  const titleMatch = info.match(/title=(?:"([^"]+)"|'([^']+)'|(\S+))/);
  const title = titleMatch ? titleMatch[1] || titleMatch[2] || titleMatch[3] : '';
  const rangeMatch = info.match(/\{([\d,\s-]+)\}/);
  const highlightedLines = rangeMatch ? parseLineRanges(rangeMatch[1]) : new Set();
  const lineNumbersMatch = info.match(/\bshowLineNumbers(?:=(\d+))?\b/);
  return {
    lang,
    title,
    highlightedLines,
    showLineNumbers: Boolean(lineNumbersMatch),
    lineNumberStart: lineNumbersMatch?.[1] ? Number(lineNumbersMatch[1]) : 1,
  };
}

const MAGIC_CODE_COMMENT_RE =
  /(?:(?:^|\s)(?:\/\/|#)\s*\[!code\s+(highlight|\+\+|--)\]|\s*\/\*\s*\[!code\s+(highlight|\+\+|--)\]\s*\*\/|\s*<!--\s*\[!code\s+(highlight|\+\+|--)\]\s*-->)\s*$/;

function stripMagicCodeComments(code, lang) {
  const decorations = new Map();
  const isMarkdown = /^(?:md|markdown)$/i.test(lang);
  let closingFence;
  const cleaned = String(code).split('\n').map((line, index) => {
    // Markers inside a documented fence belong to the example the reader copies.
    if (closingFence) {
      if (closingFence.test(line)) closingFence = null;
      return line;
    }
    const fence = isMarkdown && matchFenceOpening(line.trimStart());
    if (fence) {
      closingFence = new RegExp(`^\\s*${fence[1][0]}{${fence[1].length},}\\s*$`);
      return line;
    }
    const marker = line.match(MAGIC_CODE_COMMENT_RE);
    if (!marker) return line;
    const token = marker[1] || marker[2] || marker[3];
    const kind = token === 'highlight' ? 'hl' : token === '++' ? 'add' : 'del';
    decorations.set(index + 1, kind);
    return line.slice(0, marker.index).trimEnd();
  });
  return { cleaned: cleaned.join('\n'), decorations };
}

function renderCodeBlock(code, info, ctx) {
  ctx.hasCodeBlocks = true;
  const meta = parseCodeFenceInfo(info);
  const { lang, title, highlightedLines, showLineNumbers, lineNumberStart } = meta;
  const { cleaned, decorations } = stripMagicCodeComments(code, lang);
  const isDiff = /^diff(?:-|$)/i.test(lang);
  const rawLines = String(cleaned).split('\n');
  const diffLineKinds = new Map();
  if (isDiff) {
    for (let i = 0; i < rawLines.length; i++) {
      if (rawLines[i].startsWith('@@')) diffLineKinds.set(i + 1, 'meta');
      else if (rawLines[i].startsWith('+')) diffLineKinds.set(i + 1, 'add');
      else if (rawLines[i].startsWith('-')) diffLineKinds.set(i + 1, 'del');
    }
  }

  const needsLineMarkup =
    showLineNumbers || highlightedLines.size > 0 || decorations.size > 0 || isDiff;
  const langClass = lang ? ` class="language-${escapeHtml(lang.toLowerCase())}"` : '';
  const headerLabel = title || lang;
  const copyLabel = ctx.messages?.copy || 'Copy';
  const copyCodeLabel = ctx.messages?.copyCode || `${copyLabel} code`;

  let highlighted;
  if (needsLineMarkup) {
    const lineHtml = highlightCodeLines(cleaned, lang);
    highlighted = lineHtml
      .map((line, index) => {
        const lineNo = index + 1;
        const classes = ['nd-code__line'];
        const decoration = decorations.get(lineNo);
        const diffKind = diffLineKinds.get(lineNo);
        if (highlightedLines.has(lineNo) || decoration === 'hl') classes.push('nd-code__line--hl');
        if (diffKind === 'add' || decoration === 'add') classes.push('nd-code__line--add');
        if (diffKind === 'del' || decoration === 'del') classes.push('nd-code__line--del');
        if (diffKind === 'meta') classes.push('nd-code__line--meta');
        const displayNo = lineNumberStart + index;
        return `<span class="${classes.join(' ')}" data-line="${displayNo}">${line}</span>`;
      })
      .join('\n');
  } else {
    highlighted = highlightCode(cleaned, lang);
  }

  const rootClasses = ['nd-code'];
  if (needsLineMarkup) rootClasses.push('nd-code--lines');
  if (showLineNumbers) rootClasses.push('nd-code--line-numbers');

  return (
    `<div class="${rootClasses.join(' ')}">` +
    `<div class="nd-code__header">` +
    `<span class="nd-code__label">${escapeHtml(headerLabel)}</span>` +
    `<button type="button" class="nd-copy-btn" aria-label="${escapeHtml(copyCodeLabel)}">${escapeHtml(copyLabel)}</button>` +
    `</div>` +
    `<pre><code${langClass}>${highlighted}</code></pre>` +
    `</div>`
  );
}

function isTableHeader(line, nextLine) {
  if (!line || !nextLine || !line.includes('|')) return false;
  return /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(nextLine) ||
    /^\s*\|\s*:?-{3,}:?\s*\|\s*$/.test(nextLine);
}

function splitTableRow(row) {
  let trimmed = row.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);

  const cells = [];
  let cur = '';
  let inCode = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (ch === '`') {
      inCode = !inCode;
      cur += ch;
    } else if (ch === '|' && !inCode) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseTable(lines, startIndex, ctx) {
  const headerCells = splitTableRow(lines[startIndex]);
  const alignCells = splitTableRow(lines[startIndex + 1]).map((cell) => {
    const t = cell.trim();
    const left = t.startsWith(':');
    const right = t.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return '';
  });

  const rows = [];
  let i = startIndex + 2;
  while (
    i < lines.length &&
    !/^\s*$/.test(lines[i]) &&
    !isBlockStart(lines[i]) &&
    lines[i].includes('|')
  ) {
    rows.push(splitTableRow(lines[i]));
    i++;
  }

  const ths = headerCells
    .map((cell, idx) => {
      const align = alignCells[idx] ? ` style="text-align:${alignCells[idx]}"` : '';
      return `<th${align}>${parseInline(cell, ctx)}</th>`;
    })
    .join('');

  const tbodyRows = rows
    .map((row) => {
      const tds = headerCells
        .map((_, idx) => {
          const align = alignCells[idx] ? ` style="text-align:${alignCells[idx]}"` : '';
          return `<td${align}>${parseInline(row[idx] ?? '', ctx)}</td>`;
        })
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('\n');

  const html =
    `<div class="nd-table-wrap"><table><thead><tr>${ths}</tr></thead>` +
    (tbodyRows ? `<tbody>\n${tbodyRows}\n</tbody>` : '') +
    `</table></div>`;

  return { html, nextIndex: i };
}

function measureColumns(str) {
  let col = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '\t') {
      col += 4 - (col % 4);
    } else {
      col += 1;
    }
  }
  return col;
}

function leadingIndentColumns(line) {
  const m = line.match(/^[ \t]*/);
  return m ? measureColumns(m[0]) : 0;
}

function stripLeadingColumns(line, maxCols) {
  const m = line.match(/^[ \t]*/);
  const leading = m ? m[0] : '';
  const totalCols = measureColumns(leading);
  const remainingCols = Math.max(0, totalCols - maxCols);
  return ' '.repeat(remainingCols) + line.slice(leading.length);
}

function stripLeadingColumnsPreservingWhitespace(line, maxCols) {
  let col = 0;
  let index = 0;
  let partialTabSpaces = 0;

  while (index < line.length) {
    const ch = line[index];
    if (ch !== ' ' && ch !== '\t') break;

    const width = ch === '\t' ? 4 - (col % 4) : 1;
    if (col + width <= maxCols) {
      col += width;
      index++;
      continue;
    }

    if (col < maxCols) {
      partialTabSpaces = col + width - maxCols;
      index++;
    }
    break;
  }

  return ' '.repeat(partialTabSpaces) + line.slice(index);
}

function matchFenceOpening(line) {
  const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
  if (!match) return null;
  const info = match[2];
  const infoWithoutQuotedTitle = info.replace(/title=(?:"[^"]*"|'[^']*')/, 'title=');
  if (match[1][0] === '`' && infoWithoutQuotedTitle.includes('`')) return null;
  return match;
}

function isListItem(line) {
  const m = matchListMarker(line);
  return m !== null && m.indent <= 3;
}

function matchListMarker(line) {
  const ul = line.match(/^(([ \t]*)([-*+])[ \t]+)(.*)$/);
  if (ul) {
    return {
      indent: measureColumns(ul[2]),
      contentIndent: measureColumns(ul[1]),
      ordered: false,
      start: 1,
      content: ul[4],
    };
  }
  const ol = line.match(/^(([ \t]*)(\d{1,9})[.)][ \t]+)(.*)$/);
  if (ol) {
    return {
      indent: measureColumns(ol[2]),
      contentIndent: measureColumns(ol[1]),
      ordered: true,
      start: Number(ol[3]),
      content: ol[4],
    };
  }
  return null;
}

function parseList(lines, startIndex, ctx) {
  const first = matchListMarker(lines[startIndex]);
  const baseIndent = first.indent;
  const ordered = first.ordered;
  const startAttr = ordered && first.start !== 1 ? ` start="${first.start}"` : '';

  const items = [];
  let i = startIndex;

  while (i < lines.length) {
    const marker = matchListMarker(lines[i]);
    if (!marker || marker.indent !== baseIndent || marker.ordered !== ordered) {
      break;
    }

    const itemLines = [marker.content];
    const initialFence = matchFenceOpening(marker.content);
    let openFence = initialFence
      ? { char: initialFence[1][0], len: initialFence[1].length, ownerIndent: marker.contentIndent }
      : null;
    i++;

    while (i < lines.length) {
      const line = lines[i];
      if (/^\s*$/.test(line)) {
        if (openFence) {
          itemLines.push(stripLeadingColumnsPreservingWhitespace(line, marker.contentIndent));
          i++;
          continue;
        }
        // Peek ahead: if the next non-blank line is indented further, keep it in this list item
        let j = i + 1;
        while (j < lines.length && /^\s*$/.test(lines[j])) j++;
        if (j < lines.length) {
          const nextIndent = leadingIndentColumns(lines[j]);
          if (nextIndent > baseIndent) {
            itemLines.push('');
            i++;
            continue;
          }
          const nextMarker = matchListMarker(lines[j]);
          if (nextMarker && nextMarker.indent === baseIndent && nextMarker.ordered === ordered) {
            i = j;
            break;
          }
        }
        break;
      }

      const lineIndent = leadingIndentColumns(line);
      if (openFence && lineIndent < openFence.ownerIndent) {
        if (openFence.ownerIndent === marker.contentIndent) break;
        openFence = null;
      }

      const nextMarker = matchListMarker(line);
      if (nextMarker && nextMarker.indent === baseIndent && nextMarker.ordered === ordered) {
        break;
      }

      if (!openFence && lineIndent < marker.contentIndent && isBlockStart(line)) {
        break;
      }

      if (lineIndent > baseIndent) {
        const structuralLine = stripLeadingColumns(line, marker.contentIndent);
        let itemLine = structuralLine;
        const fenceMatch = matchFenceOpening(structuralLine);
        const nestedMarker = openFence ? null : matchListMarker(structuralLine);
        const nestedFenceMatch = nestedMarker ? matchFenceOpening(nestedMarker.content) : null;

        if (openFence) {
          const closeRe = new RegExp(`^ {0,3}${openFence.char}{${openFence.len},}\\s*$`);
          if (closeRe.test(structuralLine)) {
            openFence = null;
          } else {
            itemLine = stripLeadingColumnsPreservingWhitespace(line, marker.contentIndent);
          }
        } else if (nestedFenceMatch) {
          openFence = {
            char: nestedFenceMatch[1][0],
            len: nestedFenceMatch[1].length,
            ownerIndent: marker.contentIndent + nestedMarker.contentIndent,
          };
        } else if (fenceMatch) {
          openFence = {
            char: fenceMatch[1][0],
            len: fenceMatch[1].length,
            ownerIndent: marker.contentIndent,
          };
        }

        itemLines.push(itemLine);
        i++;
      } else {
        // Lazy continuation only if not a block start
        if (openFence || isBlockStart(line)) break;
        itemLines.push(line);
        i++;
      }
    }

    items.push(itemLines);
  }

  const tag = ordered ? 'ol' : 'ul';
  const renderedItems = items
    .map((itemLines) => {
      // Check GFM task list item: [ ] or [x] / [X]
      const taskMatch = itemLines[0].match(/^\[([ xX])\]\s+(.*)$/);
      let checkbox = '';
      if (taskMatch) {
        const checked = taskMatch[1].toLowerCase() === 'x';
        checkbox = `<input type="checkbox" disabled${checked ? ' checked' : ''} class="nd-task-cb"> `;
        itemLines[0] = taskMatch[2];
      }

      const hasNestedBlock =
        Boolean(matchFenceOpening(itemLines[0])) ||
        (itemLines.length > 1 &&
          (itemLines.some((l) => /^\s*$/.test(l)) ||
            itemLines.slice(1).some((l) => isBlockStart(l))));

      if (hasNestedBlock) {
        const inner = parseBlocks(itemLines, ctx);
        const withCb = checkbox ? inner.replace(/^<p>/, `<p>${checkbox}`) : inner;
        return `<li${checkbox ? ' class="nd-task-item"' : ''}>${withCb}</li>`;
      }

      const text = itemLines.join('\n');
      return `<li${checkbox ? ' class="nd-task-item"' : ''}>${checkbox}${parseInline(text, ctx)}</li>`;
    })
    .join('\n');

  return { html: `<${tag}${startAttr}>\n${renderedItems}\n</${tag}>`, nextIndex: i };
}

function renderParagraphLines(paraLines, ctx) {
  let result = '';
  for (let i = 0; i < paraLines.length; i++) {
    const raw = paraLines[i];
    const isLast = i === paraLines.length - 1;
    if (!isLast && (raw.endsWith('  ') || raw.endsWith('\\'))) {
      const stripped = raw.endsWith('\\') ? raw.slice(0, -1) : raw.replace(/ +$/, '');
      result += `${parseInline(stripped, ctx)}<br>\n`;
    } else {
      result += parseInline(raw, ctx) + (isLast ? '' : '\n');
    }
  }
  return result;
}

/**
 * Parse inline Markdown syntax while preserving code spans, links, and inline HTML/custom elements.
 * Uses placeholder tokens to avoid cross-rule corruption.
 * @param {string} text
 * @param {object} ctx
 * @returns {string}
 */
export function parseInline(text, ctx) {
  if (!text) return '';

  const tokens = [];
  const stash = (html) => {
    const id = `\u0000T${tokens.length}\u0000`;
    tokens.push(html);
    return id;
  };

  let s = String(text);

  // Consume escapes and code spans in source order. A backslash inside a
  // code span is literal, even immediately before the closing backtick.
  s = s.replace(/\\([\\`*_{}[\]()#+\-.!~|<>])|(`+)(?!`)([\s\S]*?)(?<!`)\2(?!`)/g, (_, ch, _ticks, code) => {
    if (ch) return stash(escapeHtml(ch));
    const trimmed = code.startsWith(' ') && code.endsWith(' ') && code.trim().length > 0
      ? code.slice(1, -1)
      : code;
    return stash(`<code>${escapeHtml(trimmed)}</code>`);
  });

  // 3. HTML comments are raw HTML; their contents are not Markdown or links.
  s = s.replace(/<!--[\s\S]*?-->/g, (full) => stash(full));

  // 4. Inline images: ![alt](url "title")
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, alt, rawUrl, title) => {
    const safe = sanitizeUrl(rawUrl);
    if (safe === null) {
      return stash(escapeHtml(alt));
    }
    const resolved = ctx.resolveLink(safe, true);
    ctx.links.push({ raw: safe, resolved, isImage: true });
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    return stash(
      `<img src="${escapeHtml(resolved)}" alt="${escapeHtml(alt)}"${titleAttr} loading="lazy">`,
    );
  });

  // 4. Inline links: [label](url "title")
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, label, rawUrl, title) => {
    const safe = sanitizeUrl(rawUrl);
    const labelHtml = parseInlineFormatting(label, tokens);
    if (safe === null) {
      return stash(labelHtml);
    }
    const resolved = ctx.resolveLink(safe, false);
    ctx.links.push({ raw: safe, resolved, isImage: false });
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    const externalAttr = /^https?:\/\//i.test(resolved)
      ? ' target="_blank" rel="noopener noreferrer"'
      : '';
    return stash(`<a href="${escapeHtml(resolved)}"${titleAttr}${externalAttr}>${labelHtml}</a>`);
  });

  // 5. Autolinks: <https://...> or <mailto:...>
  s = s.replace(/<(https?:\/\/[^\s<>]+)>/gi, (_, url) => {
    const safe = sanitizeUrl(url);
    if (!safe) return stash(escapeHtml(url));
    return stash(
      `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safe)}</a>`,
    );
  });

  // 6. Inline HTML tags & inline Custom Elements (e.g., <kbd>, <br>, <nd-badge>)
  s = s.replace(INLINE_HTML_TAG_RE, (full, tagName) => {
    const lower = tagName.toLowerCase();
    if (lower.includes('-')) {
      ctx.customElements.add(lower);
    }
    return stash(full);
  });

  // 7. Escape remaining raw HTML characters before emphasis formatting
  s = escapeHtml(s);

  // 8. Inline emphasis & strikethrough
  s = parseInlineFormatting(s, tokens);

  return restoreTokens(s, tokens);
}

function parseInlineFormatting(s, tokens) {
  let out = s;
  // Bold + Italic
  out = out.replace(/\*\*\*([^*]+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  // Bold
  out = out.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^\p{L}\p{N}])__([^_]+?)__(?=[^\p{L}\p{N}]|$)/gu, '$1<strong>$2</strong>');
  // Italic
  out = out.replace(/\*([^*]+?)\*/g, '<em>$1</em>');
  out = out.replace(/(^|[^\p{L}\p{N}])_([^_]+?)_(?=[^\p{L}\p{N}]|$)/gu, '$1<em>$2</em>');
  // Strikethrough
  out = out.replace(/~~([^~]+?)~~/g, '<del>$1</del>');
  return restoreTokens(out, tokens);
}

function restoreTokens(s, tokens) {
  // Repeat in case stashed tokens contain nested placeholders (e.g. code inside link)
  let prev;
  let cur = s;
  do {
    prev = cur;
    cur = cur.replace(/\u0000T(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] ?? '');
  } while (cur !== prev);
  return cur;
}
