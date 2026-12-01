import path from 'node:path';
import { assertSafeSegment, validateEditBaseUrl } from './i18n.js';

export function validateVersionName(name) {
  return assertSafeSegment(name, 'version name');
}

function validateVersionPath(value, label) {
  if (value === '') return '';
  return assertSafeSegment(value, label);
}

/**
 * Normalize optional multi-version configuration. Without `versions`, a single
 * compatibility version descriptor is returned and output remains unchanged.
 * @param {object} config
 */
export function normalizeVersionsConfig(config) {
  const raw = config.versions;
  if (!raw) {
    return {
      enabled: false,
      latest: null,
      versions: [
        {
          key: 'default',
          name: null,
          label: '',
          path: '',
          routePrefix: '/',
          docsDirRel: null,
          docsDirAbs: null,
          isLatest: true,
          isCurrent: false,
          banner: null,
          editBaseUrl: '',
        },
      ],
    };
  }

  const items = Array.isArray(raw.items) ? raw.items : [];
  if (items.length === 0) {
    throw new Error('versions.items must contain at least one released version.');
  }
  const latest = raw.latest || items[0]?.name;
  if (!items.some((item) => item?.name === latest)) {
    throw new Error(`versions.latest "${latest}" is not present in versions.items.`);
  }

  const versions = [];
  const seenNames = new Set();
  const seenPaths = new Set();

  if (raw.current) {
    const currentPath = validateVersionPath(raw.current.path ?? 'next', 'current version path');
    if (seenPaths.has(currentPath)) throw new Error(`Duplicate version path "${currentPath}".`);
    seenPaths.add(currentPath);
    versions.push({
      key: 'current',
      name: 'current',
      label: raw.current.label || 'Next',
      path: currentPath,
      docsDirRel: raw.current.docsDir || config.docsDir,
      docsDirAbs: path.resolve(config.cwd, raw.current.docsDir || config.docsDir),
      isLatest: false,
      isCurrent: true,
      banner: raw.current.banner || 'unreleased',
      editBaseUrl: validateEditBaseUrl(raw.current.editBaseUrl, 'versions.current.editBaseUrl'),
    });
  }

  for (const item of items) {
    const name = validateVersionName(item?.name || '');
    if (seenNames.has(name)) throw new Error(`Duplicate version "${name}".`);
    seenNames.add(name);
    const isLatest = name === latest;
    const versionPath = isLatest ? '' : validateVersionPath(item.path ?? name, `path for version "${name}"`);
    if (seenPaths.has(versionPath)) throw new Error(`Duplicate version path "${versionPath || '/'}".`);
    seenPaths.add(versionPath);
    const docsDirRel = item.docsDir || path.posix.join('versioned_docs', name);
    versions.push({
      key: name,
      name,
      label: item.label || name,
      path: versionPath,
      docsDirRel,
      docsDirAbs: path.resolve(config.cwd, docsDirRel),
      isLatest,
      isCurrent: false,
      banner: isLatest ? null : item.banner || 'unmaintained',
      editBaseUrl: validateEditBaseUrl(item.editBaseUrl, `versions.items.${name}.editBaseUrl`),
    });
  }

  return { enabled: true, latest, versions };
}
