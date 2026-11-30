import path from 'node:path';
import { normalizeI18nConfig } from './i18n.js';
import { normalizeVersionsConfig } from './versioning.js';

function combinePrefixes(localePrefix, versionPath) {
  const localePart = localePrefix === '/' ? '' : localePrefix.replace(/^\/+|\/+$/g, '');
  const versionPart = String(versionPath || '').replace(/^\/+|\/+$/g, '');
  const joined = [localePart, versionPart].filter(Boolean).join('/');
  return joined ? `/${joined}/` : '/';
}

/**
 * Build the Cartesian product of locale and version build contexts.
 * URL precedence is basePath + locale + version, keeping independent i18n and
 * versioning behavior unchanged when either feature is not configured.
 * @param {object} config
 */
export function createBuildContexts(config) {
  const i18n = normalizeI18nConfig(config);
  const versioning = normalizeVersionsConfig(config);
  const contexts = [];
  const searchFile = config.search?.mode === 'sharded' ? 'search-manifest.json' : 'search-index.json';

  for (const locale of i18n.locales) {
    for (const version of versioning.versions) {
      let docsDirRel;
      let docsDirAbs;
      if (versioning.enabled) {
        docsDirRel = version.docsDirRel;
        docsDirAbs = version.docsDirAbs;
        if (i18n.enabled && !locale.isDefault) {
          docsDirRel = locale.hasCustomDocsDir
            ? locale.docsDirRel
            : path.posix.join('i18n', locale.locale, version.docsDirRel.split(path.sep).join('/'));
          docsDirAbs = path.resolve(config.cwd, docsDirRel);
        }
      } else {
        docsDirRel = locale.docsDirRel;
        docsDirAbs = locale.docsDirAbs;
      }

      const routePrefix = combinePrefixes(locale.routePrefix, versioning.enabled ? version.path : '');
      const searchIndexRoute = `${routePrefix}${searchFile}`;
      contexts.push({
        key: `${locale.locale}:${version.key}`,
        locale,
        version,
        routePrefix,
        rootRoute: routePrefix,
        docsDirRel,
        docsDirAbs,
        searchIndexRoute,
        searchIndexOutRel: searchIndexRoute.slice(1),
      });
    }
  }

  return { contexts, i18n, versioning };
}
