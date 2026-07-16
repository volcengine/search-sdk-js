# Publishing to npm

Use the release script to publish `@volcengine/search-sdk-js` to npm.

## Before Publishing

Make sure npm login succeeds, the current branch has an upstream, and tracked files are clean:

```bash
npm whoami
git rev-parse --abbrev-ref --symbolic-full-name @{u}
git status --short
```

The npm registry must be `https://registry.npmjs.org/`. Run `npm login` if `npm whoami` fails.

## Dry Run

Always run a dry run first. Use the same options as the publish command, but replace `release:npm` with `release:npm:dry-run`:

```bash
# Stable minor dry run
npm run release:npm:dry-run -- --bump minor

# Beta minor dry run
npm run release:npm:dry-run -- --bump minor --preid beta
```

A dry run checks the release without changing files, creating tags, publishing, or pushing.

## Stable Releases

```bash
# Patch: 1.2.3 -> 1.2.4
npm run release:npm -- --bump patch

# Minor: 1.2.3 -> 1.3.0
npm run release:npm -- --bump minor

# Major: 1.2.3 -> 2.0.0
npm run release:npm -- --bump major
```

Stable releases use the npm `latest` tag.

## Beta Releases

Add `--preid beta` to the same bump command. The version and npm `beta` tag are selected automatically.

```bash
# Patch beta: 1.2.3 -> 1.2.4-beta.0
npm run release:npm -- --bump patch --preid beta

# Minor beta: 1.2.3 -> 1.3.0-beta.0
npm run release:npm -- --bump minor --preid beta

# Major beta: 1.2.3 -> 2.0.0-beta.0
npm run release:npm -- --bump major --preid beta
```

Install the current beta with:

```bash
npm install @volcengine/search-sdk-js@beta
```

## Other Release Options

Continue an existing beta, for example `1.3.0-beta.0 -> 1.3.0-beta.1`:

```bash
npm run release:npm:dry-run -- --bump prerelease
npm run release:npm -- --bump prerelease
```

Promote a beta to its stable version:

```bash
npm run release:npm:dry-run -- --version 1.3.0 --tag latest
npm run release:npm -- --version 1.3.0 --tag latest
```

Publish an alpha or release candidate with a matching npm tag:

```bash
npm run release:npm -- --bump minor --preid alpha --tag alpha
npm run release:npm -- --bump minor --preid rc --tag rc
```

Skip the interactive confirmation in a non-interactive environment:

```bash
npm run release:npm -- --bump patch --yes
```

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

Dirty tracked files:

```bash
git status --short
```

Missing upstream:

```bash
# Create the current branch on origin and track it
git push -u origin HEAD

# Or track an existing remote branch
git branch --set-upstream-to=origin/<branch> <branch>
```

Version already exists:

```bash
git tag --list vX.Y.Z
npm view @volcengine/search-sdk-js@X.Y.Z version
```
