export function normalizeLanguageTag(value) {
  return String(value || '').trim().toLowerCase().replace(/_/g, '-');
}

function targetTags(target) {
  const localeTag = normalizeLanguageTag(target.locale);
  const htmlTag = normalizeLanguageTag(target.htmlLang);
  if (!localeTag) return htmlTag ? [htmlTag] : [];
  if (!htmlTag || localeTag === htmlTag) return [localeTag];
  if (localeTag.startsWith(`${htmlTag}-`)) return [localeTag, htmlTag];
  return [htmlTag];
}

function fallbackLocaleInfo(tag) {
  const parts = tag.split('-');
  const primary = parts[0] || '';
  const script = parts[1]?.length === 4 ? parts[1] : null;
  const region = script ? parts[2] : parts[1];
  let inferredScript = script;
  if (!inferredScript && primary === 'zh') {
    inferredScript = ['tw', 'hk', 'mo'].includes(region) ? 'hant' : 'hans';
  }
  return { primary, script: inferredScript };
}

function localeInfo(tag) {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.Locale === 'function') {
      const locale = new Intl.Locale(tag);
      const maximized = typeof locale.maximize === 'function' ? locale.maximize() : locale;
      if (maximized.language) {
        return {
          primary: maximized.language.toLowerCase(),
          script: maximized.script?.toLowerCase() || fallbackLocaleInfo(tag).script,
        };
      }
    }
  } catch {
    // Fall back to the small parser below for older browsers.
  }
  return fallbackLocaleInfo(tag);
}

function compatibleLanguage(tag, candidate) {
  const browser = localeInfo(tag);
  const target = localeInfo(candidate);
  if (browser.primary !== target.primary) return false;
  if (browser.script && target.script && browser.script !== target.script) return false;
  return true;
}

function tagScore(tag, candidate) {
  if (!compatibleLanguage(tag, candidate)) return 0;
  if (tag === candidate) return 4;
  if (tag.startsWith(`${candidate}-`)) return 3;
  if (candidate.startsWith(`${tag}-`)) return 2;
  return 1;
}

function targetScore(tag, target) {
  return Math.max(...targetTags(target).map((candidate) => tagScore(tag, candidate)), 0);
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
