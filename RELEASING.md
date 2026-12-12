# Releasing independoc

**Publish to npm manually, verify the registry, then announce on GitHub.**
Merging a PR updates the documentation site. Publishing a GitHub Release runs a read-only check. Neither action uploads a package to npm.

## 1. Prepare the release commit

Update the version in `package.json` through a PR. After CI passes and the PR is merged, use a clean checkout of the merged commit. Run the commands below from the repository root in the same shell.

```sh
git switch main
git pull --ff-only origin main
git status --short
sha=$(git rev-parse HEAD)
version=$(node -p 'require("./package.json").version')
tag=$(node -p 'require("./package.json").version.split("+")[0].includes("-") ? "next" : "latest"')
printf '%s\n' "independoc@$version ($tag) $sha"
npm test
npm run check
npm pack --dry-run
npm view independoc versions dist-tags --prefer-online --registry=https://registry.npmjs.org
```

Stop if the checkout has changes, the commit is wrong, a check fails, or the package includes unexpected files. Stable releases use `latest` and prereleases use `next`. If this version already exists, skip publication and verify it in step 3.

## 2. Publish once

Use the npm account that maintains `independoc`. For a temporary login, use a separate configuration file and keep it outside the checkout.

```sh
config=$(mktemp -d)/npmrc
npm login --auth-type=web --registry=https://registry.npmjs.org --userconfig="$config"
npm whoami --registry=https://registry.npmjs.org --userconfig="$config"
npm owner ls independoc --registry=https://registry.npmjs.org --userconfig="$config"
```

Confirm the owner and the release commit before running the next command. Complete the browser approval for the publish operation if prompted.

```sh
test "$(git rev-parse HEAD)" = "$sha" && test -z "$(git status --porcelain)" &&
  npm publish --access public --tag "$tag" --ignore-scripts --registry=https://registry.npmjs.org --userconfig="$config"
```

When finished with this temporary login, including after a failed attempt, run `npm logout --registry=https://registry.npmjs.org --userconfig="$config"`.

## 3. Verify delivery

```sh
node scripts/verify-npm-release.js
```

The verifier reads the public npm registry and compares the version and `gitHead` on the expected dist-tag with this checkout. Run it on the release commit. A later commit on `main` can have the same package version and a different SHA.

- If npm accepted the upload but is still processing it, wait a few minutes and repeat **only the verification**.
- If the mismatch persists, inspect `npm view "independoc@$version" version gitHead dist-tags --prefer-online --registry=https://registry.npmjs.org`. Resolve any discrepancy before announcing. Never republish an existing version.
- Once verification passes, install from the public registry in a fresh directory and check the CLI version.

```sh
(
  cd "$(mktemp -d)" &&
  npm install --ignore-scripts --no-audit --no-fund --no-save --registry=https://registry.npmjs.org "independoc@$tag" &&
  test "$(./node_modules/.bin/independoc --version)" = "$version"
)
```

## 4. Announce the verified version

Create a [GitHub Release](https://github.com/stakme/independoc/releases/new) for `v<version>` at the exact verified SHA. Mark prereleases accordingly. Include the changes, upgrade notes, and a link to the [npm package](https://www.npmjs.com/package/independoc).

Confirm that **Verify npm release (read-only)** passes. For a transient registry error, rerun the verification job. It has no publish step.
