import { existsSync } from "node:fs";
import path from "node:path";
import { config as loadDotenv } from "dotenv";

const projectRoot = process.cwd();
const liveEnvPath = path.join(projectRoot, "test", "live", ".env");

export type LiveAuthConfig =
  | {
      apiKey: string;
      accessKeyId?: never;
      secretAccessKey?: never;
    }
  | {
      accessKeyId: string;
      secretAccessKey: string;
      apiKey?: never;
    };

export interface LiveTestConfig {
  auth: LiveAuthConfig;
  application: string;
  searchSceneId: string;
  recommendSceneId: string;
  datasetId: string;
  itemId: string;
  query: string;
  region: string;
  baseUrl?: string;
  timeoutMs: number;
  pageSize: number;
  listMaxResults: number;
  expectedMinResults: number;
}

export function loadLiveTestConfig(): LiveTestConfig {
  loadLiveEnv();

  const auth = readLiveAuthConfig();
  const required = [
    "SEARCH_NODE_LIVE_APPLICATION",
    "SEARCH_NODE_LIVE_SEARCH_SCENE_ID",
    "SEARCH_NODE_LIVE_RECOMMEND_SCENE_ID",
    "SEARCH_NODE_LIVE_DATASET_ID",
    "SEARCH_NODE_LIVE_ITEM_ID",
    "SEARCH_NODE_LIVE_QUERY"
  ] as const;
  const missing: string[] = required.filter((name) => !readOptionalString(name));

  if (missing.length > 0) {
    throw new Error(
      [
        "Missing required live API test environment variables:",
        missing.join(", "),
        "Set them in the shell or test/live/.env.",
        "Use SEARCH_NODE_SKIP_LIVE_TESTS=1 to skip live API tests explicitly."
      ].join(" ")
    );
  }

  return {
    auth,
    application: readRequiredString("SEARCH_NODE_LIVE_APPLICATION"),
    searchSceneId: readRequiredString("SEARCH_NODE_LIVE_SEARCH_SCENE_ID"),
    recommendSceneId: readRequiredString("SEARCH_NODE_LIVE_RECOMMEND_SCENE_ID"),
    datasetId: readRequiredString("SEARCH_NODE_LIVE_DATASET_ID"),
    itemId: readRequiredString("SEARCH_NODE_LIVE_ITEM_ID"),
    query: readRequiredString("SEARCH_NODE_LIVE_QUERY"),
    region: readOptionalString("SEARCH_NODE_LIVE_REGION") ?? "cn-beijing",
    baseUrl: readOptionalString("SEARCH_NODE_LIVE_BASE_URL"),
    timeoutMs: readPositiveInteger("SEARCH_NODE_LIVE_TIMEOUT_MS", 30_000),
    pageSize: readPositiveInteger("SEARCH_NODE_LIVE_PAGE_SIZE", 1),
    listMaxResults: readPositiveInteger("SEARCH_NODE_LIVE_LIST_MAX_RESULTS", 1),
    expectedMinResults: readPositiveInteger("SEARCH_NODE_LIVE_EXPECTED_MIN_RESULTS", 1)
  };
}

function readLiveAuthConfig(): LiveAuthConfig {
  const apiKey = readOptionalString("SEARCH_NODE_LIVE_API_KEY");
  const accessKeyId = readOptionalString("SEARCH_NODE_LIVE_ACCESS_KEY_ID");
  const secretAccessKey = readOptionalString("SEARCH_NODE_LIVE_SECRET_ACCESS_KEY");

  if (apiKey && (accessKeyId || secretAccessKey)) {
    throw new Error(
      "Use either SEARCH_NODE_LIVE_API_KEY or SEARCH_NODE_LIVE_ACCESS_KEY_ID + SEARCH_NODE_LIVE_SECRET_ACCESS_KEY, not both."
    );
  }

  if (apiKey) {
    return { apiKey };
  }

  if (accessKeyId && secretAccessKey) {
    return { accessKeyId, secretAccessKey };
  }

  const missing: string[] = [];
  if (!accessKeyId) {
    missing.push("SEARCH_NODE_LIVE_ACCESS_KEY_ID");
  }
  if (!secretAccessKey) {
    missing.push("SEARCH_NODE_LIVE_SECRET_ACCESS_KEY");
  }

  throw new Error(
    [
      "Missing required live API test authentication environment variables:",
      "set SEARCH_NODE_LIVE_API_KEY or set both",
      missing.join(", "),
      "in the shell or test/live/.env.",
      "Use SEARCH_NODE_SKIP_LIVE_TESTS=1 to skip live API tests explicitly."
    ].join(" ")
  );
}

function loadLiveEnv(): void {
  if (!existsSync(liveEnvPath)) {
    return;
  }

  const result = loadDotenv({
    path: liveEnvPath,
    override: false,
    quiet: true
  });

  if (result.error) {
    throw new Error(`Failed to load test/live/.env: ${result.error.message}`);
  }
}

function readRequiredString(name: string): string {
  const value = readOptionalString(name);

  if (!value) {
    throw new Error(`Missing required live API test environment variable: ${name}`);
  }

  return value;
}

function readOptionalString(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function readPositiveInteger(name: string, fallback: number): number {
  const value = readOptionalString(name);

  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}
