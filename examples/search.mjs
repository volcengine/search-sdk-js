#!/usr/bin/env node

import { createSearchClient } from "@volcengine/search-sdk-js";

// Local test usage:
// 1. Fill in the required values below.
// 2. Run: node examples/search.mjs
// 3. Do not commit real credentials after editing this file.
const API_KEY = "";
const ACCESS_KEY_ID = "";
const SECRET_ACCESS_KEY = "";
const APPLICATION_ID = "";
const SCENE_ID = "";
const DATASET_ID = "";

// Optional values.
const REGION = "cn-beijing";
const BASE_URL = undefined;
const QUERY = "running shoes";
const PAGE_NUMBER = 1;
const PAGE_SIZE = 1;

const client = API_KEY
  ? createSearchClient({
      apiKey: API_KEY,
      region: REGION,
      baseUrl: BASE_URL,
    })
  : createSearchClient({
      accessKeyId: ACCESS_KEY_ID,
      secretAccessKey: SECRET_ACCESS_KEY,
      region: REGION,
      baseUrl: BASE_URL,
    });

const result = await client.search({
  application: APPLICATION_ID,
  scene_id: SCENE_ID,
  dataset_id: DATASET_ID,
  query: { text: QUERY },
  page_number: PAGE_NUMBER,
  page_size: PAGE_SIZE,
});

console.log(JSON.stringify(result, null, 2));
