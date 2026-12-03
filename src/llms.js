import { absoluteSiteUrl } from './seo.js';
import { withBasePath } from './config.js';

function pageUrl(config, route) {
  return config.siteUrl ? absoluteSiteUrl(config, route) : withBasePath(route, config.basePath);
}

function llmsRouteForPrefix(routePrefix, fileName) {
  const clean = String(routePrefix || '/').replace(/^\/+|\/+$/g, '');
  return clean ? `/${clean}/${fileName}` : `/${fileName}`;
}

function selectPrimaryContext(contextResults) {
  const list = Array.isArray(contextResults) ? contextResults : [];
  return (
    list.find((r) => r.context?.locale?.isDefault && r.context?.version?.isLatest) ||
    list.find((r) => r.context?.locale?.isDefault) ||
    list.find((r) => r.context?.version?.isLatest) ||
    list[0] ||
    null
  );
}

function orderedContextPages(result) {
  const pagesByRoute = new Map((result?.pages || []).map((page) => [page.route, page]));
  const ordered = [];
  const seen = new Set();

  function walk(nodes) {
    for (const node of nodes || []) {
      if (node.type === 'doc') {
        const page = pagesByRoute.get(node.route);
        if (page && !seen.has(page.route)) {
          seen.add(page.route);
          ordered.push(page);
        }
      } else if (node.type === 'category') {
        if (node.href) {
          const indexPage = pagesByRoute.get(node.href);
          if (indexPage && !seen.has(indexPage.route)) {
            seen.add(indexPage.route);
            ordered.push(indexPage);
          }
        }
        walk(node.items || []);
      }
    }
  }

  walk(result?.sidebar);
  for (const page of result?.pages || []) {
    if (!seen.has(page.route) && !page.excludeFromNav) {
      seen.add(page.route);
      ordered.push(page);
    }
  }
  return ordered;
}

function contextDimensions(contextResults) {
  const locales = new Set();
  const versions = new Set();
  for (const r of contextResults || []) {
    if (r.context?.locale?.locale) locales.add(r.context.locale.locale);
    if (r.context?.version?.key) versions.add(r.context.version.key);
  }
  return {
    multiLocale: locales.size > 1,
    multiVersion: versions.size > 1,
  };
}

function formatContextLabel(context, dims) {
  const localeLabel = context?.locale?.label || context?.locale?.locale || '';
  const versionLabel = context?.version?.label || context?.version?.key || '';
  if (dims.multiLocale && dims.multiVersion) {
    return [localeLabel, versionLabel].filter(Boolean).join(' — ') || context?.key || 'Documentation';
  }
  if (dims.multiLocale) return localeLabel || context?.key || 'Documentation';
  if (dims.multiVersion) return versionLabel || context?.key || 'Documentation';
  return context?.key || 'Documentation';
}

function formatPageBullet(page, config) {
  const suffix = page.description ? `: ${page.description}` : '';
  return `- [${page.title}](${pageUrl(config, page.route)})${suffix}`;
}

function categoryHasEmittablePage(node, pagesByRoute, emitted) {
  if (node.href) {
    const indexPage = pagesByRoute.get(node.href);
    if (indexPage && !emitted.has(indexPage.route)) return true;
  }
  for (const child of node.items || []) {
    if (child.type === 'doc') {
      const page = pagesByRoute.get(child.route);
      if (page && !emitted.has(page.route)) return true;
    } else if (child.type === 'category') {
      if (categoryHasEmittablePage(child, pagesByRoute, emitted)) return true;
    }
  }
  return false;
}

function renderContextLlmsTxt(result, config, allContextResults = [result]) {
  const title = result?.context?.locale?.title || config.title;
  const tagline = result?.context?.locale?.tagline ?? config.tagline;
  const lines = [`# ${title}`, ''];
  if (tagline) lines.push(`> ${tagline}`, '');

  const pagesByRoute = new Map((result?.pages || []).map((page) => [page.route, page]));
  const emitted = new Set();
  let topSectionState = 'none'; // 'none' | 'root' | 'category'
  let emittedRootHeading = false;

  const ensureTopDocHeading = () => {
    if (topSectionState === 'root') return;
    if (lines[lines.length - 1] !== '') lines.push('');
    lines.push(emittedRootHeading ? '## Other' : '## Documentation', '');
    emittedRootHeading = true;
    topSectionState = 'root';
  };

  function walkSidebar(nodes, depth) {
    for (const node of nodes || []) {
      if (node.type === 'doc') {
        const page = pagesByRoute.get(node.route);
        if (!page || emitted.has(page.route)) continue;
        if (depth === 0) ensureTopDocHeading();
        emitted.add(page.route);
        lines.push(formatPageBullet(page, config));
      } else if (node.type === 'category') {
        if (!categoryHasEmittablePage(node, pagesByRoute, emitted)) continue;
        if (lines[lines.length - 1] !== '') lines.push('');
        const level = Math.min(6, 2 + depth);
        lines.push(`${'#'.repeat(level)} ${node.label}`, '');
        if (depth === 0) topSectionState = 'category';

        if (node.href) {
          const indexPage = pagesByRoute.get(node.href);
          if (indexPage && !emitted.has(indexPage.route)) {
            emitted.add(indexPage.route);
            lines.push(formatPageBullet(indexPage, config));
          }
        }
        walkSidebar(node.items || [], depth + 1);
      }
    }
  }

  walkSidebar(result?.sidebar, 0);

  const remaining = (result?.pages || []).filter(
    (page) => !emitted.has(page.route) && !page.excludeFromNav,
  );
  if (remaining.length > 0) {
    ensureTopDocHeading();
    for (const page of remaining) {
      emitted.add(page.route);
      lines.push(formatPageBullet(page, config));
    }
  }

  const others = (allContextResults || []).filter((candidate) => candidate !== result);
  if (others.length > 0) {
    const dims = contextDimensions(allContextResults);
    const sectionTitle =
      dims.multiLocale && dims.multiVersion
        ? 'Other Languages & Versions'
        : dims.multiLocale
          ? 'Other Languages'
          : 'Other Versions';
    if (lines[lines.length - 1] !== '') lines.push('');
    lines.push(`## ${sectionTitle}`, '');
    for (const other of others) {
      const otherRoute = llmsRouteForPrefix(other.context?.routePrefix, 'llms.txt');
      const label = formatContextLabel(other.context, dims);
      lines.push(`- [${label}](${pageUrl(config, otherRoute)})`);
    }
  }

  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}

/**
 * Build llms.txt, a compact Markdown index optimized for AI agents.
 * Preserves sidebar ordering and category headings for the primary context,
 * and links to per-locale / per-version llms.txt files when multiple contexts exist.
 * @param {Array<{ context?: object, pages: Array<object>, sidebar?: Array<object> }>} contextResults
 * @param {object} config
 */
export function buildLlmsTxt(contextResults, config) {
  const primary = selectPrimaryContext(contextResults);
  if (!primary) {
    const lines = [`# ${config.title}`, ''];
    if (config.tagline) lines.push(`> ${config.tagline}`, '');
    return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
  }
  return renderContextLlmsTxt(primary, config, contextResults);
}

/**
 * Build llms-full.txt with titles, URLs, and source Markdown in sidebar order
 * for the primary context (or the single provided context).
 * @param {Array<{ context?: object, pages: Array<object>, sidebar?: Array<object> }>} contextResults
 * @param {object} config
 */
export function buildLlmsFullTxt(contextResults, config) {
  const primary = selectPrimaryContext(contextResults);
  if (!primary) return '\n';
  const sections = [];
  for (const page of orderedContextPages(primary)) {
    sections.push(
      `# ${page.title}\n\nURL: ${pageUrl(config, page.route)}\n\n${page.content.trim()}\n`,
    );
  }
  return `${sections.join('\n---\n\n')}\n`;
}

/**
 * Build all root and per-context llms.txt / llms-full.txt output descriptors.
 * @param {Array<{ context?: object, pages: Array<object>, sidebar?: Array<object> }>} contextResults
 * @param {object} config
 * @returns {Array<{ url: string, outRelPath: string, content: string, source: string }>}
 */
export function buildLlmsOutputs(contextResults, config) {
  const generateLlms = config.llmsTxt?.enabled !== false;
  if (!generateLlms) return [];
  const generateLlmsFull = config.llmsTxt?.full !== false;

  const outputs = [
    {
      url: '/llms.txt',
      outRelPath: 'llms.txt',
      content: buildLlmsTxt(contextResults, config),
      source: 'generated llms.txt',
    },
  ];
  if (generateLlmsFull) {
    outputs.push({
      url: '/llms-full.txt',
      outRelPath: 'llms-full.txt',
      content: buildLlmsFullTxt(contextResults, config),
      source: 'generated llms-full.txt',
    });
  }

  for (const result of contextResults || []) {
    const llmsRoute = llmsRouteForPrefix(result.context?.routePrefix, 'llms.txt');
    if (llmsRoute === '/llms.txt') continue;
    const contextKey = result.context?.key || llmsRoute;
    outputs.push({
      url: llmsRoute,
      outRelPath: llmsRoute.slice(1),
      content: renderContextLlmsTxt(result, config, contextResults),
      source: `generated llms.txt (${contextKey})`,
    });
    if (generateLlmsFull) {
      const fullRoute = llmsRouteForPrefix(result.context?.routePrefix, 'llms-full.txt');
      outputs.push({
        url: fullRoute,
        outRelPath: fullRoute.slice(1),
        content: buildLlmsFullTxt([result], config),
        source: `generated llms-full.txt (${contextKey})`,
      });
    }
  }

  return outputs;
}
