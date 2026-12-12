import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

async function verify() {
  const { name, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const releaseTag = process.argv[2];
  if (releaseTag !== undefined && releaseTag !== `v${version}`) {
    throw new Error(`GitHub tag ${releaseTag} does not match package.json (v${version}).`);
  }

  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', cwd: import.meta.dirname }).trim();
  const tag = version.split('+')[0].includes('-') ? 'next' : 'latest';
  const url = `https://registry.npmjs.org/${encodeURIComponent(name)}/${tag}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`GET ${url} returned HTTP ${response.status}.`);
  const published = await response.json();
  if (published.version !== version || published.gitHead !== sha) {
    throw new Error(
      `Expected ${name}@${version} (${sha}). npm ${tag} reports ${published.version} (${published.gitHead || 'no gitHead'}).`,
    );
  }
  console.log(`Verified ${name}@${version} on npm (${tag}, ${sha}).`);
}

verify().catch((error) => {
  console.error(error.message);
  console.error('This check is read-only. See RELEASING.md before retrying.');
  process.exitCode = 1;
});
