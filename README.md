# @volcengine/search-sdk-js

Node.js SDK for Viking AI Search Open APIs.

## Install

```bash
npm install @volcengine/search-sdk-js
```

The package supports both ESM and CommonJS.

## Usage

```ts
import { createSearchClient } from "@volcengine/search-sdk-js";

const client = createSearchClient({
  apiKey: process.env.API_KEY!,
  region: "cn-beijing"
});

const result = await client.search({
  application: "76414365027",
  scene_id: "g0BAC4BM",
  dataset_id: "106265704",
  query: { text: "running shoes" },
  page_number: 1,
  page_size: 20
});

console.log(result.search_results);
```

### Authentication

Use either an API key or AK/SK credentials. The two modes are mutually exclusive.

API key authentication sends a Bearer token:

```ts
const client = createSearchClient({
  apiKey: process.env.API_KEY!,
  region: "cn-beijing"
});
```

AK/SK authentication signs each request with Volcengine OpenAPI signing:

```ts
const client = createSearchClient({
  accessKeyId: process.env.VOLC_ACCESSKEY!,
  secretAccessKey: process.env.VOLC_SECRETKEY!,
  region: "cn-beijing"
});
```

`baseUrl` can override the region-derived endpoint:

```ts
const client = createSearchClient({
  apiKey: process.env.API_KEY!,
  baseUrl: "https://aisearch.cn-beijing.volces.com"
});
```

When overriding `baseUrl` to another region while using AK/SK credentials, pass
the matching `region` as well so the signature scope is correct.

### Timeout

Timeout is optional and measured in milliseconds.

- Set `timeout` on the client to use a default.
- Pass `{ timeout }` as the second argument to override one request.
- Omit it to avoid SDK-level timeout handling.
- For `chatSearch()`, timeout only covers the initial request before response
  headers arrive.

```ts
const client = createSearchClient({
  apiKey: process.env.API_KEY!,
  region: "cn-beijing",
  timeout: 30_000
});

await client.search(searchParams, { timeout: 10_000 });
```

## Chat Search

`chatSearch()` is streaming-only and returns an `AsyncIterable`.

```ts
for await (const chunk of client.chatSearch({
  application: "76414365027",
  session_id: "session_123",
  input_message: {
    content: [{ type: "text", text: "推荐几件外套" }]
  }
})) {
  process.stdout.write(chunk.content ?? "");
}
```

## Data API

Dataset APIs use `dataset_id` for the path parameter and keep request body fields
in the OpenAPI wire format.

```ts
await client.writeData({
  dataset_id: "106265704",
  fields: [
    {
      _id: "item_123",
      title: "running shoes",
      price: 129
    }
  ]
});

const item = await client.getItem({
  dataset_id: "106265704",
  _id: "item_123",
  output_fields: ["title", "price"]
});

console.log(item.item);
```

## Methods

- `search({ application, scene_id, ...body })`
- `recommend({ application, scene_id, version = "v1", ...body })`
- `chatSearch({ application, ...body })`
- `queryCompletion({ application, scene_id, ...body })`
- `queryRecommendation({ application, scene_id, ...body })`
- `rerank({ application, scene_id, version = "v1", ...body })`
- `deduplicate({ application, version = "v1", ...body })`
- `writeData({ dataset_id, version = "v1", ...body })`
- `deleteData({ dataset_id, version = "v1", ...body })`
- `getItem({ dataset_id, version = "v1", ...body })`
- `listItems({ dataset_id, version = "v1", ...body })`
- `createBatchImport({ dataset_id, version = "v1", ...body })`
- `batchImport({ dataset_id, version = "v1", ...body })`
- `completeBatchImportTask({ dataset_id, version = "v1", ...body })`
- `getBatchImportStatus({ dataset_id, version = "v1", ...body })`

All methods accept an optional second argument for request options, including a
per-request timeout override.

Request body fields use the OpenAPI wire format, including snake_case field names such as `dataset_id`, `page_number`, and `input_message`.

## Errors

Non-2xx responses throw `SearchApiError`.

```ts
import { SearchApiError } from "@volcengine/search-sdk-js";

try {
  await client.search({
    application: "76414365027",
    scene_id: "g0BAC4BM",
    dataset_id: "106265704",
    query: { text: "running shoes" },
    page_number: 1,
    page_size: 20
  });
} catch (error) {
  if (error instanceof SearchApiError) {
    console.error(error.status, error.code, error.requestId, error.message);
  }
}
```

SDK timeouts throw `SearchTimeoutError` when timeout options are used.

## License

Apache-2.0
