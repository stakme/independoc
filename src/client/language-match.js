export function normalizeLanguageTag(value) {
  return String(value || '').trim().toLowerCase().replace(/_/g, '-');
}

function targetTags(target) {
  return [...new Set([target.locale, target.htmlLang].map(normalizeLanguageTag).filter(Boolean))];
}

function exactMatch(tag, target) {
  return targetTags(target).includes(tag);
}

function prefixMatch(tag, target) {
  return targetTags(target).some((candidate) =>
    tag.startsWith(`${candidate}-`) || candidate.startsWith(`${tag}-`),
  );
}

function primaryMatch(tag, target) {
  const primary = tag.split('-')[0];
  return targetTags(target).some((candidate) => candidate.split('-')[0] === primary);
}

function matchTag(tag, targets) {
  for (const matcher of [exactMatch, prefixMatch, primaryMatch]) {
    const match = targets.find((target) => matcher(tag, target));
    if (match) return match;
  }
  return null;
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
