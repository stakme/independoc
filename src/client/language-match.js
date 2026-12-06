export function normalizeLanguageTag(value) {
  return String(value || '').trim().toLowerCase().replace(/_/g, '-');
}

function targetCandidates(target) {
  const localeTag = normalizeLanguageTag(target.locale);
  const htmlTag = normalizeLanguageTag(target.htmlLang);
  if (!localeTag) return htmlTag ? [{ tag: htmlTag }] : [];
  if (!htmlTag || localeTag === htmlTag) return [{ tag: localeTag }];
  if (localeTag.startsWith(`${htmlTag}-`)) {
    return [
      { tag: localeTag },
      { tag: htmlTag, script: localeInfo(localeTag).script },
    ];
  }
  return [{ tag: htmlTag }];
}

function fallbackLocaleInfo(tag) {
  const parts = tag.split('-');
  const primary = parts[0] || '';
  let index = 1;
  let script = null;
  if (/^[a-z]{4}$/.test(parts[index] || '')) script = parts[index++];
  let region = null;
  if (/^([a-z]{2}|[0-9]{3})$/.test(parts[index] || '')) region = parts[index++];
  const variants = [];
  while (/^([a-z0-9]{5,8}|[0-9][a-z0-9]{3})$/.test(parts[index] || '')) variants.push(parts[index++]);
  let inferredScript = script;
  if (!inferredScript && primary === 'zh') {
    inferredScript = ['tw', 'hk', 'mo'].includes(region) ? 'hant' : 'hans';
  }
  return { primary, script: inferredScript, region, variants, maximizedRegion: region };
}

function localeInfo(tag) {
  const fallback = fallbackLocaleInfo(tag);
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.Locale === 'function') {
      const locale = new Intl.Locale(tag);
      const maximized = typeof locale.maximize === 'function' ? locale.maximize() : locale;
      if (maximized.language) {
        return {
          primary: maximized.language.toLowerCase(),
          script: maximized.script?.toLowerCase() || fallback.script,
          region: fallback.region,
          variants: fallback.variants,
          maximizedRegion: maximized.region?.toLowerCase() || fallback.region,
        };
      }
    }
  } catch {
    // Fall back to the small parser below for older browsers.
  }
  return fallback;
}

function compatibleLanguage(tag, candidate) {
  const browser = localeInfo(tag);
  const target = localeInfo(candidate.tag);
  const targetScript = candidate.script || target.script;
  if (browser.primary !== target.primary) return false;
  if (browser.script && targetScript && browser.script !== targetScript) return false;
  return true;
}

function tagScore(tag, candidate) {
  if (!compatibleLanguage(tag, candidate)) return 0;
  const browser = localeInfo(tag);
  const target = localeInfo(candidate.tag);
  const specificity = candidate.tag.split('-').length;
  if (tag === candidate.tag) return 1000 + specificity;
  if (
    browser.script === target.script
    && browser.region
    && browser.region === target.region
    && browser.variants.join('-') === target.variants.join('-')
  ) return 900 + specificity;
  if (tag.startsWith(`${candidate.tag}-`)) return 700 + specificity;
  if (candidate.tag.startsWith(`${tag}-`)) return 400 + specificity;
  let score = 100 + specificity;
  if (browser.region && target.region) {
    score += browser.region === target.region ? 300 : -75;
  }
  return score;
}

function targetScore(tag, target) {
  return Math.max(...targetCandidates(target).map((candidate) => tagScore(tag, candidate)), 0);
}

function matchTag(tag, targets) {
  let best = null;
  let bestScore = 0;
  for (const target of targets) {
    const score = targetScore(tag, target);
    if (score > bestScore || (score > 0 && score === bestScore && target.current && !best.current)) {
      best = target;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Return the first target matching the browser's ordered language list.
 * Returns null when the best supported language is already current or nothing matches.
 */
export function findLanguageTarget(browserLanguages, targets) {
  const candidates = (targets || []).filter((target) => target && target.locale);
  const languages = Array.isArray(browserLanguages) ? browserLanguages : [browserLanguages];
  for (const rawLanguage of languages) {
    const tag = normalizeLanguageTag(rawLanguage);
    if (!tag) continue;
    const match = matchTag(tag, candidates);
    if (match) return match.current ? null : match;
  }
  return null;
}
