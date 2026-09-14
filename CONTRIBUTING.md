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

`npm test` is the full local verification gate. It runs type checking, unit tests,
live API tests, the production build, and the package smoke test. Live API
failures block release verification by default.

During local development, these narrower commands are useful:

```bash
npm run typecheck      # Check TypeScript types.
npm run test:unit      # Run the Vitest unit suite with mocked fetch responses.
npm run test:live      # Run the real API integration suite.
npm run test:watch     # Run Vitest in watch mode while developing.
npm run test:coverage  # Generate a coverage report for hand-written runtime code.
npm run test:pack      # Build and verify ESM/CJS exports, declarations, and package contents.
npm run verify        # Same verification sequence used by npm test.
```

Unit tests use mocked API responses and do not require a Volcengine API key or
network access. Coverage reporting excludes generated OpenAPI code under
`src/generated` and does not enforce a coverage threshold.

### Live API tests

Live tests call real Viking AI Search APIs and are included in `npm run verify`
and `npm test`. Configure them with shell environment variables or copy
`test/live/.env.example` to `test/live/.env`.

Authentication values, choose one mode:

```bash
SEARCH_NODE_LIVE_API_KEY=
# Or:
# SEARCH_NODE_LIVE_ACCESS_KEY_ID=
# SEARCH_NODE_LIVE_SECRET_ACCESS_KEY=
```

Other required values:

```bash
SEARCH_NODE_LIVE_APPLICATION=
SEARCH_NODE_LIVE_SEARCH_SCENE_ID=
SEARCH_NODE_LIVE_RECOMMEND_SCENE_ID=
SEARCH_NODE_LIVE_DATASET_ID=
SEARCH_NODE_LIVE_ITEM_ID=
SEARCH_NODE_LIVE_QUERY=
```

Optional values:

```bash
SEARCH_NODE_LIVE_REGION=cn-beijing
SEARCH_NODE_LIVE_BASE_URL=
SEARCH_NODE_LIVE_TIMEOUT_MS=30000
SEARCH_NODE_LIVE_PAGE_SIZE=1
SEARCH_NODE_LIVE_LIST_MAX_RESULTS=1
SEARCH_NODE_LIVE_EXPECTED_MIN_RESULTS=1
```

The default live suite covers `search`, `recommend`, `getItem`, and `listItems`.
It also runs `queryCompletion`, `queryRecommendation`, and `chatSearch`.
`recommend()` uses `SEARCH_NODE_LIVE_RECOMMEND_SCENE_ID`; search-family APIs use
`SEARCH_NODE_LIVE_SEARCH_SCENE_ID`.

To skip live tests explicitly when credentials, network, or quota are
temporarily unavailable:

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
