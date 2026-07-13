# Contributing

Thanks for helping improve `@volcengine/search-sdk-js`. Keep changes focused,
tested, and consistent with the existing TypeScript style.

## Contributor License Agreement (CLA)

Before we can accept a pull request, contributors must sign the Contributor License Agreement (CLA).
- If your pull request triggers a CLA check, open the link shown in the PR status or comment.
- Review the agreement and complete the signature flow with your GitHub account.
- You only need to sign once. Later pull requests from the same account do not require repeating the process.
If the CLA check is missing or looks incorrect, mention it in the pull request so a maintainer can investigate.

## Setup

Use Node.js 18 or newer.

```bash
npm install
```

## Development

- Source code lives in `src`.
- Tests live next to the code or under `test`.
- Generated OpenAPI code lives in `src/generated`. Avoid editing it by hand.
- Regenerate OpenAPI output when `generated/openapi.yaml` changes:

```bash
npm run gen:openapi
```

## Verification

Before opening a pull request, run:

```bash
npm test
```

This runs type checking, unit tests, live API tests, the production build, and
the package smoke test. During local development, these narrower commands are
useful:

```bash
npm run typecheck
npm run test:unit
npm run test:watch
npm run test:coverage
npm run test:pack
```

Live tests require real Viking AI Search credentials. Configure them with
environment variables or `test/live/.env`. If live credentials, network, or
quota are temporarily unavailable, skip them explicitly:

```bash
SEARCH_NODE_SKIP_LIVE_TESTS=1 npm run verify
```

## Pull Requests

- Describe the user-visible behavior change.
- Include or update tests for behavior changes.
- Keep generated-code changes separate from hand-written runtime changes when
  possible.
- Do not commit secrets, credentials, logs, or local `.env` files.

## Security

Do not report security issues in public issues or pull requests. Follow
`SECURITY.md` for private disclosure instructions.
