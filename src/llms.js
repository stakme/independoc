import { absoluteSiteUrl } from './seo.js';
import { withBasePath } from './config.js';

function pageUrl(config, route) {
  return config.siteUrl ? absoluteSiteUrl(config, route) : withBasePath(route, config.basePath);
}

function flattenSidebar(nodes, out = []) {
  for (const node of nodes || []) {
    if (node.type === 'doc') {
      out.push({ kind: 'doc', node });
    } else if (node.type === 'category') {
      out.push({ kind: 'category', node });
      flattenSidebar(node.items || [], out);
    }
  }
  return out;
}

/**
 * Build llms.txt, a compact Markdown index optimized for AI agents.
 * @param {Array<{ context: object, pages: Array<object>, sidebar: Array<object> }>} contextResults
 * @param {object} config
 */
export function buildLlmsTxt(contextResults, config) {
  const lines = [`# ${config.title}`, ''];
  if (config.tagline) lines.push(`> ${config.tagline}`, '');
  lines.push('## Documentation', '');

  const emitted = new Set();
  for (const result of contextResults) {
    for (const item of flattenSidebar(result.sidebar)) {
      if (item.kind !== 'doc') continue;
      const page = result.pages.find((p) => p.route === item.node.route);
      if (!page || emitted.has(page.route)) continue;
      emitted.add(page.route);
      const suffix = page.description ? `: ${page.description}` : '';
      lines.push(`- [${page.title}](${pageUrl(config, page.route)})${suffix}`);
    }
    for (const page of result.pages) {
      if (emitted.has(page.route)) continue;
      emitted.add(page.route);
      const suffix = page.description ? `: ${page.description}` : '';
      lines.push(`- [${page.title}](${pageUrl(config, page.route)})${suffix}`);
    }
  }
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`;
}

/**
 * Build llms-full.txt with titles, URLs, and source Markdown in sidebar order.
 * @param {Array<{ pages: Array<object> }>} contextResults
 * @param {object} config
 */
export function buildLlmsFullTxt(contextResults, config) {
  const sections = [];
  const emitted = new Set();
  for (const result of contextResults) {
    for (const page of result.pages) {
      if (emitted.has(page.route)) continue;
      emitted.add(page.route);
      sections.push(
        `# ${page.title}\n\nURL: ${pageUrl(config, page.route)}\n\n${page.content.trim()}\n`,
      );
    }
  }
  return `${sections.join('\n---\n\n')}\n`;
}
