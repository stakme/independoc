import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildSite } from '../src/builder.js';
import { findLanguageTarget, normalizeLanguageTag } from '../src/client/language-match.js';

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-language-banner-'));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

async function writeDocs(tmp, files) {
  for (const [name, content] of Object.entries(files)) {
    const abs = path.join(tmp, name);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content);
  }
}

function configWithBanner(enabled) {
  return {
    title: 'T',
    lang: 'ja',
    basePath: '/docs/',
    onBrokenLinks: 'error',
    i18n: {
      defaultLocale: 'ja',
      locales: ['ja', 'en', 'zh'],
      fallbackToDefault: false,
      ...(enabled === undefined ? {} : { browserLanguageBanner: enabled }),
      localeConfigs: {
        en: { label: 'English', htmlLang: 'en' },
        zh: { label: '中文', htmlLang: 'zh-CN' },
      },
    },
  };
}

describe('browser language banner', () => {
  it('matches ordered browser languages without treating the current locale as a suggestion', () => {
    const targets = [
      { locale: 'ja', htmlLang: 'ja', current: true },
      { locale: 'en', htmlLang: 'en' },
      { locale: 'zh', htmlLang: 'zh-CN' },
    ];

    assert.equal(normalizeLanguageTag('EN_us'), 'en-us');
    assert.equal(findLanguageTarget(['en-US', 'en'], targets).locale, 'en');
    assert.equal(findLanguageTarget(['zh-CN', 'zh'], targets).locale, 'zh');
    assert.equal(findLanguageTarget(['fr', 'en-US'], targets).locale, 'en');
    assert.equal(findLanguageTarget(['zh-Hant-TW'], targets), null);
    assert.equal(findLanguageTarget(['zh-CN'], [{ locale: 'zh', htmlLang: 'zh-TW' }]), null);
    assert.equal(findLanguageTarget(['zh-Hant-TW'], [{ locale: 'zh', htmlLang: 'zh-TW' }]).locale, 'zh');
    assert.equal(findLanguageTarget(['en-US'], [{ locale: 'en-GB', htmlLang: 'en-GB' }]).locale, 'en-GB');
    assert.equal(
      findLanguageTarget(['en-GB'], [
        { locale: 'en-US', htmlLang: 'en', current: true },
        { locale: 'en-GB', htmlLang: 'en' },
      ]).locale,
      'en-GB',
    );
    assert.equal(
      findLanguageTarget(['en'], [
        { locale: 'en-GB', htmlLang: 'en' },
        { locale: 'en-US', htmlLang: 'en', current: true },
      ]),
      null,
    );
    assert.equal(
      findLanguageTarget(['zh-CN', 'en'], [
        { locale: 'zh-TW', htmlLang: 'zh' },
        { locale: 'en', htmlLang: 'en' },
      ]).locale,
      'en',
    );
    assert.equal(
      findLanguageTarget(['zh-Hant-HK'], [
        { locale: 'zh-TW', htmlLang: 'zh' },
        { locale: 'zh-Hant', htmlLang: 'zh-Hant' },
      ]).locale,
      'zh-Hant',
    );
    assert.equal(
      findLanguageTarget(['zh-Hant-TW'], [
        { locale: 'zh-TW', htmlLang: 'zh-TW', current: true },
        { locale: 'zh-Hant-HK', htmlLang: 'zh-Hant-HK' },
      ]),
      null,
    );
    assert.equal(
      findLanguageTarget(['en'], [
        { locale: 'en-US', htmlLang: 'en-US' },
        { locale: 'en-GB', htmlLang: 'en-GB', current: true },
      ]),
      null,
    );
    assert.equal(
      findLanguageTarget(['ca-ES'], [
        { locale: 'ca-valencia', htmlLang: 'ca-valencia' },
        { locale: 'ca', htmlLang: 'ca', current: true },
      ]),
      null,
    );
    assert.equal(findLanguageTarget(['ja', 'en'], targets), null);
    assert.equal(findLanguageTarget(['fr', 'de'], targets), null);
  });

  it('emits localized banner data only when explicitly enabled', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# ホーム',
        'docs/guide.md': '# ガイド',
        'i18n/en/docs/index.md': '# Home',
        'i18n/zh/docs/index.md': '# 主页',
        'independoc.config.json': JSON.stringify(configWithBanner(true)),
      });

      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');
      await fs.access(path.join(out, 'assets', 'language-match.js'));

      const html = await fs.readFile(path.join(out, 'index.html'), 'utf8');
      const match = html.match(/<script type="application\/json" id="nd-language-banner-data">([\s\S]*?)<\/script>/);
      assert.ok(match, 'expected browser language banner data');
      const payload = JSON.parse(match[1]);
      assert.equal(payload.currentLocale, 'ja');
      assert.equal(payload.targets.length, 3);
      assert.equal(payload.targets.find((target) => target.locale === 'ja').current, true);
      const en = payload.targets.find((target) => target.locale === 'en');
      assert.equal(en.href, '/docs/en/');
      assert.equal(en.action, 'View in English');
      assert.equal(en.dismiss, 'Dismiss language suggestion');

      const untranslatedGuide = await fs.readFile(path.join(out, 'guide', 'index.html'), 'utf8');
      const untranslatedMatch = untranslatedGuide.match(/<script type="application\/json" id="nd-language-banner-data">([\s\S]*?)<\/script>/);
      assert.ok(untranslatedMatch, 'expected marker data so manual language switches are remembered');
      const untranslatedPayload = JSON.parse(untranslatedMatch[1]);
      assert.deepEqual(untranslatedPayload.targets.map((target) => target.locale), ['ja']);

      await fs.writeFile(
        path.join(tmp, 'independoc.config.json'),
        JSON.stringify(configWithBanner(undefined)),
      );
      await buildSite({ cwd: tmp, write: true });
      const disabledHtml = await fs.readFile(path.join(out, 'index.html'), 'utf8');
      assert.doesNotMatch(disabledHtml, /nd-language-banner-data/);
    });
  });

  it('keeps the mobile drawer below the visible banner area', async () => {
    const siteJs = await fs.readFile(path.resolve('src/client/site.js'), 'utf8');
    const themeCss = await fs.readFile(path.resolve('src/client/theme.css'), 'utf8');
    assert.match(siteJs, /--nd-language-banner-offset/);
    assert.match(siteJs, /window\.addEventListener\('scroll', updateBannerOffset/);
    assert.match(themeCss, /top:\s*calc\(var\(--nd-nav-height\) \+ var\(--nd-language-banner-offset, 0px\)\)/);
    assert.match(themeCss, /height:\s*calc\(100vh - var\(--nd-nav-height\) - var\(--nd-language-banner-offset, 0px\)\)/);
  });

  it('rejects a non-boolean browserLanguageBanner value', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, { 'docs/index.md': '# Home' });
      await assert.rejects(
        () => buildSite({
          cwd: tmp,
          overrides: {
            i18n: {
              defaultLocale: 'en',
              locales: ['en'],
              browserLanguageBanner: 'true',
            },
          },
        }),
        /Invalid i18n\.browserLanguageBanner/,
      );
    });
  });
});
