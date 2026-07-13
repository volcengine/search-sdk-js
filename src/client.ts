import { Signer } from "@volcengine/openapi";
import { AiSearchRecDataApiBatchImportBatchImportResponseFromJSON } from "./generated/src/models/AiSearchRecDataApiBatchImportBatchImportResponse";
import { AiSearchRecDataApiBatchImportCompleteBatchImportTaskResponseFromJSON } from "./generated/src/models/AiSearchRecDataApiBatchImportCompleteBatchImportTaskResponse";
import { AiSearchRecDataApiBatchImportCreateBatchImportResponseFromJSON } from "./generated/src/models/AiSearchRecDataApiBatchImportCreateBatchImportResponse";
import { AiSearchRecDataApiBatchImportGetBatchImportStatusResponseFromJSON } from "./generated/src/models/AiSearchRecDataApiBatchImportGetBatchImportStatusResponse";
import { AiSearchRecDataApiDatasetGetItemResponseFromJSON } from "./generated/src/models/AiSearchRecDataApiDatasetGetItemResponse";
import { AiSearchRecDataApiDatasetListItemsResponseFromJSON } from "./generated/src/models/AiSearchRecDataApiDatasetListItemsResponse";
import { AiSearchRecRecApiRecRecResponseFromJSON } from "./generated/src/models/AiSearchRecRecApiRecRecResponse";
import { AiSearchRecRecApiRecRerankResponseFromJSON } from "./generated/src/models/AiSearchRecRecApiRecRerankResponse";
import { AiSearchRecSearchApiChatSearchChatSearchResponseV1FromJSON } from "./generated/src/models/AiSearchRecSearchApiChatSearchChatSearchResponseV1";
import { AiSearchRecSearchApiQueryCompletionQueryCompletionResponseFromJSON } from "./generated/src/models/AiSearchRecSearchApiQueryCompletionQueryCompletionResponse";
import { AiSearchRecSearchApiQueryRecommendationQueryRecommendationResponseFromJSON } from "./generated/src/models/AiSearchRecSearchApiQueryRecommendationQueryRecommendationResponse";
import { AiSearchRecSearchApiSearchSearchResponseFromJSON } from "./generated/src/models/AiSearchRecSearchApiSearchSearchResponse";
import { SearchApiError, SearchTimeoutError } from "./errors";
import type {
  BatchImportRequest,
  BatchImportResponse,
  ChatSearchChunk,
  ChatSearchRequest,
  CompleteBatchImportTaskRequest,
  CompleteBatchImportTaskResponse,
  CreateSearchClientOptions,
  CreateBatchImportRequest,
  CreateBatchImportResponse,
  DeleteDataRequest,
  DeleteDataResponse,
  DeduplicateRequest,
  DeduplicateResponse,
  GetBatchImportStatusRequest,
  GetBatchImportStatusResponse,
  GetItemRequest,
  GetItemResponse,
  ListItemsRequest,
  ListItemsResponse,
  QueryCompletionRequest,
  QueryCompletionResponse,
  QueryRecommendationRequest,
  QueryRecommendationResponse,
  RecommendRequest,
  RecommendResponse,
  RerankRequest,
  RerankResponse,
  SearchClient,
  SearchFetch,
  SearchRequestOptions,
  SearchRequest,
  SearchResponse,
  WriteDataRequest,
  WriteDataResponse
} from "./types";

const DEFAULT_REGION = "cn-beijing";
const DEFAULT_VERSION = "v1";
const SIGNING_SERVICE = "aisearch";

type JsonDecoder<T> = (json: unknown) => T;
type SearchAuth =
  | {
      type: "apiKey";
      apiKey: string;
    }
  | {
      type: "accessKey";
      accessKeyId: string;
      secretAccessKey: string;
    };

export function createSearchClient(options: CreateSearchClientOptions): SearchClient {
  return new SearchClientImpl(options);
}

class SearchClientImpl implements SearchClient {
  private readonly auth: SearchAuth;
  private readonly baseUrl: string;
  private readonly fetchApi: SearchFetch;
  private readonly region: string;
  private readonly timeout?: number;

  constructor(options: CreateSearchClientOptions) {
    if (options.timeout !== undefined) {
      validateTimeout(options.timeout);
    }

    this.auth = resolveAuth(options);
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = normalizeBaseUrl(
      options.baseUrl ?? `https://aisearch.${this.region}.volces.com`
    );
    this.fetchApi = options.fetch ?? getGlobalFetch();
    this.timeout = options.timeout;
  }

  search(request: SearchRequest, options?: SearchRequestOptions): Promise<SearchResponse> {
    const { application, scene_id, ...body } = request;
    return this.postJson<SearchResponse>(
      `/api/v1/application/${encodePath(application)}/search/${encodePath(scene_id)}`,
      body,
      AiSearchRecSearchApiSearchSearchResponseFromJSON,
      options
    );
  }

  recommend(request: RecommendRequest, options?: SearchRequestOptions): Promise<RecommendResponse> {
    const { application, scene_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<RecommendResponse>(
      `/api/${encodePath(version)}/application/${encodePath(application)}/${encodePath(scene_id)}`,
      body,
      AiSearchRecRecApiRecRecResponseFromJSON,
      options
    );
  }

  async *chatSearch(
    request: ChatSearchRequest,
    options?: SearchRequestOptions
  ): AsyncIterable<ChatSearchChunk> {
    const { application, ...body } = request;
    const timeoutScope = createTimeoutScope(this.resolveTimeout(options));
    let response: Response;

    try {
      response = await this.post(
        `/api/v1/application/${encodePath(application)}/chat_search`,
        body,
        timeoutScope,
        { clearTimeoutOnResponse: true }
      );
    } finally {
      timeoutScope.clear();
    }

    if (!response.body) {
      throw new SearchApiError({
        status: response.status,
        message: "chatSearch response body is empty."
      });
    }

    yield* parseJsonLineStream<ChatSearchChunk>(
      response.body,
      response.status,
      AiSearchRecSearchApiChatSearchChatSearchResponseV1FromJSON
    );
  }

  queryCompletion(
    request: QueryCompletionRequest,
    options?: SearchRequestOptions
  ): Promise<QueryCompletionResponse> {
    const { application, scene_id, ...body } = request;
    return this.postJson<QueryCompletionResponse>(
      `/api/v1/application/${encodePath(application)}/search/${encodePath(scene_id)}/query_completion`,
      body,
      AiSearchRecSearchApiQueryCompletionQueryCompletionResponseFromJSON,
      options
    );
  }

  queryRecommendation(
    request: QueryRecommendationRequest,
    options?: SearchRequestOptions
  ): Promise<QueryRecommendationResponse> {
    const { application, scene_id, ...body } = request;
    return this.postJson<QueryRecommendationResponse>(
      `/api/v1/application/${encodePath(application)}/search/${encodePath(scene_id)}/query_recommendation`,
      body,
      AiSearchRecSearchApiQueryRecommendationQueryRecommendationResponseFromJSON,
      options
    );
  }

  rerank(request: RerankRequest, options?: SearchRequestOptions): Promise<RerankResponse> {
    const { application, scene_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<RerankResponse>(
      `/api/${encodePath(version)}/application/${encodePath(application)}/${encodePath(scene_id)}/rerank`,
      body,
      AiSearchRecRecApiRecRerankResponseFromJSON,
      options
    );
  }

  deduplicate(
    request: DeduplicateRequest,
    options?: SearchRequestOptions
  ): Promise<DeduplicateResponse> {
    const { application, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<DeduplicateResponse>(
      `/api/${encodePath(version)}/application/${encodePath(application)}/deduplicate`,
      body,
      decodeObjectResponse,
      options
    );
  }

  writeData(request: WriteDataRequest, options?: SearchRequestOptions): Promise<WriteDataResponse> {
    const { dataset_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<WriteDataResponse>(
      `/api/${encodePath(version)}/dataset/${encodePath(dataset_id)}/write`,
      body,
      decodeObjectResponse,
      options
    );
  }

  deleteData(
    request: DeleteDataRequest,
    options?: SearchRequestOptions
  ): Promise<DeleteDataResponse> {
    const { dataset_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<DeleteDataResponse>(
      `/api/${encodePath(version)}/dataset/${encodePath(dataset_id)}/delete`,
      body,
      decodeObjectResponse,
      options
    );
  }

  getItem(request: GetItemRequest, options?: SearchRequestOptions): Promise<GetItemResponse> {
    const { dataset_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<GetItemResponse>(
      `/api/${encodePath(version)}/dataset/${encodePath(dataset_id)}/get_item`,
      body,
      AiSearchRecDataApiDatasetGetItemResponseFromJSON,
      options
    );
  }

  listItems(request: ListItemsRequest, options?: SearchRequestOptions): Promise<ListItemsResponse> {
    const { dataset_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<ListItemsResponse>(
      `/api/${encodePath(version)}/dataset/${encodePath(dataset_id)}/list_items`,
      body,
      AiSearchRecDataApiDatasetListItemsResponseFromJSON,
      options
    );
  }

  createBatchImport(
    request: CreateBatchImportRequest,
    options?: SearchRequestOptions
  ): Promise<CreateBatchImportResponse> {
    const { dataset_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<CreateBatchImportResponse>(
      `/api/${encodePath(version)}/dataset/${encodePath(dataset_id)}/create_batch_import`,
      body,
      AiSearchRecDataApiBatchImportCreateBatchImportResponseFromJSON,
      options
    );
  }

  batchImport(
    request: BatchImportRequest,
    options?: SearchRequestOptions
  ): Promise<BatchImportResponse> {
    const { dataset_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<BatchImportResponse>(
      `/api/${encodePath(version)}/dataset/${encodePath(dataset_id)}/batch_import`,
      body,
      AiSearchRecDataApiBatchImportBatchImportResponseFromJSON,
      options
    );
  }

  completeBatchImportTask(
    request: CompleteBatchImportTaskRequest,
    options?: SearchRequestOptions
  ): Promise<CompleteBatchImportTaskResponse> {
    const { dataset_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<CompleteBatchImportTaskResponse>(
      `/api/${encodePath(version)}/dataset/${encodePath(dataset_id)}/complete_batch_import_task`,
      body,
      AiSearchRecDataApiBatchImportCompleteBatchImportTaskResponseFromJSON,
      options
    );
  }

  getBatchImportStatus(
    request: GetBatchImportStatusRequest,
    options?: SearchRequestOptions
  ): Promise<GetBatchImportStatusResponse> {
    const { dataset_id, version = DEFAULT_VERSION, ...body } = request;
    return this.postJson<GetBatchImportStatusResponse>(
      `/api/${encodePath(version)}/dataset/${encodePath(dataset_id)}/get_batch_import_status`,
      body,
      AiSearchRecDataApiBatchImportGetBatchImportStatusResponseFromJSON,
      options
    );
  }

  private async postJson<T>(
    path: string,
    body: unknown,
    decoder: JsonDecoder<T>,
    options?: SearchRequestOptions
  ): Promise<T> {
    const timeoutScope = createTimeoutScope(this.resolveTimeout(options));

    try {
      const response = await this.post(path, body, timeoutScope);
      const text = await timeoutScope.run(response.text());

      if (!text) {
        return decoder({});
      }

      try {
        return decoder(unwrapApiResult(JSON.parse(text)));
      } catch (error) {
        throw new SearchApiError({
          status: response.status,
          message: "Failed to parse JSON response.",
          details: error,
          responseText: text
        });
      }
    } finally {
      timeoutScope.clear();
    }
  }

  private async post(
    path: string,
    body: unknown,
    timeoutScope: RequestTimeoutScope,
    options: { clearTimeoutOnResponse?: boolean } = {}
  ): Promise<Response> {
    const url = buildUrl(this.baseUrl, path);
    const requestBody = JSON.stringify(body ?? {});
    const init: RequestInit = {
      method: "POST",
      headers: this.buildHeaders("POST", new URL(url), requestBody),
      body: requestBody
    };

    if (timeoutScope.signal) {
      init.signal = timeoutScope.signal;
    }

    const response = await timeoutScope.run(this.fetchApi(url, init));

    if (options.clearTimeoutOnResponse) {
      timeoutScope.clear();
    }

    if (!response.ok) {
      throw await toSearchApiError(response, options.clearTimeoutOnResponse ? undefined : timeoutScope);
    }

    return response;
  }

  private resolveTimeout(options?: SearchRequestOptions): number | undefined {
    if (options?.timeout !== undefined) {
      validateTimeout(options.timeout);
      return options.timeout;
    }

    return this.timeout;
  }

  private buildHeaders(method: string, url: URL, body: string): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json"
    };

    if (this.auth.type === "apiKey") {
      headers.Authorization = `Bearer ${this.auth.apiKey}`;
      return headers;
    }

    headers.host = url.host;

    const signer = new Signer(
      {
        region: this.region,
        method,
        pathname: url.pathname,
        params: Object.fromEntries(url.searchParams.entries()),
        headers,
        body
      },
      SIGNING_SERVICE
    );

    signer.addAuthorization({
      accessKeyId: this.auth.accessKeyId,
      secretKey: this.auth.secretAccessKey,
      sessionToken: ""
    });

    return headers;
  }
}

function resolveAuth(options: CreateSearchClientOptions): SearchAuth {
  const credentials = options as Partial<
    Record<"apiKey" | "accessKeyId" | "secretAccessKey" | "secretKey", unknown>
  >;
  const hasApiKey = credentials.apiKey !== undefined;
  const hasAccessKeyId = credentials.accessKeyId !== undefined;
  const hasSecretAccessKey = credentials.secretAccessKey !== undefined;

  if (credentials.secretKey !== undefined) {
    throw new TypeError("createSearchClient uses secretAccessKey, not secretKey.");
  }

  if (hasApiKey && (hasAccessKeyId || hasSecretAccessKey)) {
    throw new TypeError("createSearchClient accepts either apiKey or accessKeyId/secretAccessKey, not both.");
  }

  if (hasApiKey) {
    return {
      type: "apiKey",
      apiKey: readCredential(credentials.apiKey, "apiKey")
    };
  }

  if (hasAccessKeyId || hasSecretAccessKey) {
    return {
      type: "accessKey",
      accessKeyId: readCredential(credentials.accessKeyId, "accessKeyId"),
      secretAccessKey: readCredential(credentials.secretAccessKey, "secretAccessKey")
    };
  }

  throw new TypeError("createSearchClient requires either an apiKey or accessKeyId/secretAccessKey.");
}

function readCredential(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError(`createSearchClient requires a non-empty ${name}.`);
  }

  return value;
}

function decodeObjectResponse(json: unknown): Record<string, unknown> {
  return isRecord(json) ? json : {};
}

function unwrapApiResult(json: unknown): unknown {
  if (isRecord(json) && Object.prototype.hasOwnProperty.call(json, "result")) {
    return json.result ?? {};
  }

  return json;
}

async function toSearchApiError(
  response: Response,
  timeoutScope?: RequestTimeoutScope
): Promise<SearchApiError> {
  const responseText = await readResponseText(response, timeoutScope);
  const parsed = parseJsonSafely(responseText);
  const body = isRecord(parsed) ? parsed : undefined;
  const nestedError = isRecord(body?.error) ? body.error : undefined;
  const responseMetadata = isRecord(body?.ResponseMetadata) ? body.ResponseMetadata : undefined;
  const responseMetadataError = isRecord(responseMetadata?.Error) ? responseMetadata.Error : undefined;

  const code = firstString(
    body?.code,
    body?.Code,
    nestedError?.code,
    nestedError?.Code,
    responseMetadataError?.Code
  );
  const message =
    firstString(
      body?.message,
      body?.Message,
      nestedError?.message,
      nestedError?.Message,
      responseMetadataError?.Message
    ) || response.statusText || `HTTP ${response.status}`;
  const requestId = firstString(
    response.headers.get("x-request-id"),
    response.headers.get("x-tt-logid"),
    body?.request_id,
    body?.RequestId,
    responseMetadata?.RequestId
  );

  return new SearchApiError({
    status: response.status,
    code,
    message,
    requestId,
    details: parsed ?? responseText,
    responseText
  });
}

async function readResponseText(
  response: Response,
  timeoutScope?: RequestTimeoutScope
): Promise<string> {
  return timeoutScope ? timeoutScope.run(response.text()) : response.text();
}

interface RequestTimeoutScope {
  readonly signal?: AbortSignal;
  run<T>(operation: Promise<T>): Promise<T>;
  clear(): void;
}

const NO_TIMEOUT_SCOPE: RequestTimeoutScope = {
  run<T>(operation: Promise<T>): Promise<T> {
    return operation;
  },
  clear() {
    // No timer to clear when timeout is not configured.
  }
};

function createTimeoutScope(timeout: number | undefined): RequestTimeoutScope {
  if (timeout === undefined) {
    return NO_TIMEOUT_SCOPE;
  }

  const controller = new AbortController();
  const startedAt = Date.now();
  let active = true;
  let timedOut = false;

  return {
    signal: controller.signal,
    async run<T>(operation: Promise<T>): Promise<T> {
      if (!active) {
        return operation;
      }

      const remainingMs = timeout - (Date.now() - startedAt);
      if (remainingMs <= 0) {
        timedOut = true;
        const timeoutError = new SearchTimeoutError({ timeout });
        controller.abort(timeoutError);
        throw timeoutError;
      }

      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          const timeoutError = new SearchTimeoutError({ timeout });
          controller.abort(timeoutError);
          reject(timeoutError);
        }, remainingMs);
      });

      try {
        return await Promise.race([operation, timeoutPromise]);
      } catch (error) {
        if (timedOut && !(error instanceof SearchTimeoutError)) {
          throw new SearchTimeoutError({ timeout, details: error });
        }

        throw error;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    },
    clear() {
      active = false;
    }
  };
}

async function* parseJsonLineStream<T>(
  stream: ReadableStream<Uint8Array>,
  status: number,
  jsonDecoder: JsonDecoder<T>
): AsyncIterable<T> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });

    let newlineIndex = buffer.search(/\r?\n/);
    while (newlineIndex >= 0) {
      const line = buffer.slice(0, newlineIndex);
      buffer = buffer.slice(buffer[newlineIndex] === "\r" ? newlineIndex + 2 : newlineIndex + 1);
      const chunk = parseStreamLine<T>(line, status, jsonDecoder);
      if (chunk !== undefined) {
        yield chunk;
      }
      newlineIndex = buffer.search(/\r?\n/);
    }

    if (done) {
      break;
    }
  }

  const tail = buffer.trim();
  if (tail) {
    const chunk = parseStreamLine<T>(tail, status, jsonDecoder);
    if (chunk !== undefined) {
      yield chunk;
    }
  }
}

function parseStreamLine<T>(
  line: string,
  status: number,
  decoder: JsonDecoder<T>
): T | undefined {
  const trimmed = line.trim();
  if (!trimmed) {
    return undefined;
  }

  const payload = trimmed.startsWith("data:") ? trimmed.slice(5).trim() : trimmed;
  if (!payload || payload === "[DONE]") {
    return undefined;
  }

  try {
    return decoder(unwrapApiResult(JSON.parse(payload)));
  } catch (error) {
    throw new SearchApiError({
      status,
      message: "Failed to parse chatSearch stream line.",
      details: error,
      responseText: line
    });
  }
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

function buildUrl(baseUrl: string, path: string): string {
  return `${baseUrl}${path}`;
}

function encodePath(value: string): string {
  return encodeURIComponent(value);
}

function getGlobalFetch(): SearchFetch {
  if (typeof globalThis.fetch !== "function") {
    throw new TypeError("No fetch implementation is available. Pass fetch to createSearchClient().");
  }

  return globalThis.fetch.bind(globalThis) as SearchFetch;
}

function validateTimeout(timeout: unknown): asserts timeout is number {
  if (typeof timeout !== "number" || !Number.isFinite(timeout) || timeout <= 0) {
    throw new TypeError("timeout must be a positive finite number.");
  }
}

function parseJsonSafely(text: string): unknown {
  if (!text) {
    return undefined;
  }

  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value) {
      return value;
    }
  }

  return undefined;
}
