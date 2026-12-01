import { existsSync } from 'node:fs';
import path from 'node:path';
import { normalizeI18nConfig } from './i18n.js';
import { normalizeVersionsConfig } from './versioning.js';

function combinePrefixes(localePrefix, versionPath) {
  const localePart = localePrefix === '/' ? '' : localePrefix.replace(/^\/+|\/+$/g, '');
  const versionPart = String(versionPath || '').replace(/^\/+|\/+$/g, '');
  const joined = [localePart, versionPart].filter(Boolean).join('/');
  return joined ? `/${joined}/` : '/';
}

function toPosixRelDir(value) {
  return String(value || '')
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/\/+$/g, '');
}

function encodeRelDir(value) {
  return toPosixRelDir(value)
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
}

function resolveLocalizedVersionDocsDir(config, locale, version, { singleVersion = false } = {}) {
  const explicit = locale.versionDocsDirs?.[version.key];
  if (explicit) return toPosixRelDir(explicit);
  if (!locale.hasCustomDocsDir) {
    return path.posix.join('i18n', locale.locale, toPosixRelDir(version.docsDirRel));
  }
  if (toPosixRelDir(version.docsDirRel) === toPosixRelDir(config.docsDir)) {
    return toPosixRelDir(locale.docsDirRel);
  }
  const localeParent = path.posix.dirname(toPosixRelDir(locale.docsDirRel));
  const versionDocsDir = toPosixRelDir(version.docsDirRel);
  const siblingDocsDir = localeParent === '.' ? versionDocsDir : path.posix.join(localeParent, versionDocsDir);
  const standardDocsDir = path.posix.join('i18n', locale.locale, versionDocsDir);
  const siblingAbs = path.resolve(config.cwd, siblingDocsDir);
  const defaultVersionAbs = path.resolve(config.cwd, versionDocsDir);
  if (existsSync(path.resolve(config.cwd, standardDocsDir))) return standardDocsDir;
  if (siblingAbs !== defaultVersionAbs && existsSync(siblingAbs)) return siblingDocsDir;
  return singleVersion ? toPosixRelDir(locale.docsDirRel) : standardDocsDir;
}

function deriveEditBaseUrl(config, docsDirRel) {
  if (!config.editBaseUrl) return '';
  const trimmed = String(config.editBaseUrl).replace(/\/+$/g, '');
  const defaultSuffix = `/${encodeRelDir(config.docsDir)}`;
  if (!trimmed.endsWith(defaultSuffix)) {
    return config.editBaseUrl;
  }
  const root = trimmed.slice(0, trimmed.length - defaultSuffix.length);
  return `${root}/${encodeRelDir(docsDirRel)}/`;
}

function resolveContextEditBaseUrl(config, i18n, versioning, locale, version, docsDirRel) {
  const versionSpecificLocaleBase = locale.versionEditBaseUrls?.[version.key];
  if (versionSpecificLocaleBase) return versionSpecificLocaleBase;
  if (!versioning.enabled && locale.editBaseUrl) return locale.editBaseUrl;
  if ((!i18n.enabled || locale.isDefault) && version.editBaseUrl) return version.editBaseUrl;
  return deriveEditBaseUrl(config, docsDirRel);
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
        const explicitLocaleDocsDir = locale.versionDocsDirs?.[version.key];
        if (explicitLocaleDocsDir) {
          docsDirRel = toPosixRelDir(explicitLocaleDocsDir);
        } else if (i18n.enabled && !locale.isDefault) {
          docsDirRel = resolveLocalizedVersionDocsDir(config, locale, version, {
            singleVersion: versioning.versions.length === 1,
          });
        }
        docsDirAbs = path.resolve(config.cwd, docsDirRel);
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
        editBaseUrl: resolveContextEditBaseUrl(config, i18n, versioning, locale, version, docsDirRel),
      });
    }
  }

  return { contexts, i18n, versioning };
}
