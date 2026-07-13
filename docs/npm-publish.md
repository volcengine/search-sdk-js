# Publishing to npm

Use the release script to publish `@volcengine/search-sdk-js` to the internal npm registry.

The script checks the registry, npm login, and git upstream; verifies the package locally; bumps the package version; syncs the OpenAPI generator `npmVersion`; creates the release commit and tag; publishes to npm; smoke-tests the published package; and pushes the release commit and tag.

## Prerequisites

Sign in before publishing:

```bash
npm login
npm whoami
```

The release script requires a clean tracked git worktree and a configured upstream for the current branch. Untracked files are allowed, but changes to tracked files must be committed or reverted before running a release.

## Dry Run

Run the full preflight and local verification flow without changing tracked files, creating git tags, publishing, or pushing:

```bash
npm run release:npm:dry-run -- --bump patch
```

Other examples:

```bash
npm run release:npm:dry-run -- --bump minor
npm run release:npm:dry-run -- --bump prerelease --preid beta
npm run release:npm:dry-run -- --version 0.3.0
```

## Publish

Patch release:

```bash
npm run release:npm -- --bump patch
```

Minor release:

```bash
npm run release:npm -- --bump minor
```

Major release:

```bash
npm run release:npm -- --bump major
```

Beta prerelease:

```bash
npm run release:npm -- --bump prerelease --preid beta --tag beta
```

Explicit version:

```bash
npm run release:npm -- --version 0.3.0
```

Use `--yes` in non-interactive environments:

```bash
npm run release:npm -- --bump patch --yes
```

Without `--yes`, the script asks for a final `y` confirmation before changing version files, creating git metadata, or publishing.

Stable releases publish with the `latest` dist-tag by default. Prereleases publish with the `beta` dist-tag by default unless `--tag` is provided.

## What the Script Does

The publish flow:

1. Requires the current branch to have a git upstream.
2. Requires `npm config get registry` to equal `https://registry.npmjs.org/`.
3. Runs `npm whoami`.
4. Fails if the target `vX.Y.Z` git tag already exists.
5. Fails if `@volcengine/search-sdk-js@X.Y.Z` is already published.
6. Runs `npm version X.Y.Z --no-git-tag-version`.
7. Updates `package.json` so `scripts.gen:openapi` uses the same `npmVersion=X.Y.Z`.
8. Runs `npm run verify`.
9. Creates commit `chore: release vX.Y.Z` and tag `vX.Y.Z`.
10. Runs `npm publish --tag <tag>`.
11. Verifies `npm view @volcengine/search-sdk-js@X.Y.Z version`, prints dist-tags, and smoke-tests an exact-version install with CJS and ESM imports.
12. Pushes the release commit to the configured upstream and pushes the `vX.Y.Z` tag.

If a step fails, the script stops and does not auto-revert version changes, commits, tags, or published packages.

If npm publish succeeds but git push fails, push the release commit and tag manually after resolving the git error.

## Troubleshooting

Wrong registry:

```bash
npm config set registry https://registry.npmjs.org/
```

Not signed in:

```bash
npm login
npm whoami
```

Dirty tracked worktree:

```bash
git status --short
```

Missing or wrong upstream:

```bash
git branch --show-current
git rev-parse --abbrev-ref --symbolic-full-name @{u}
git branch --set-upstream-to=origin/master master
```

Existing release version:

```bash
git tag --list vX.Y.Z
npm view @volcengine/search-sdk-js@X.Y.Z version
```

## Local Package Inspection

To inspect the package contents without running the release flow:

```bash
npm run build
npm pack --dry-run
```

Only `dist` and `README.md` are published through the `files` field.
