import type { AiSearchRecDataApiBatchImportBatchImportResponse } from "./generated/src/models/AiSearchRecDataApiBatchImportBatchImportResponse";
import type { AiSearchRecDataApiBatchImportCompleteBatchImportTaskResponse } from "./generated/src/models/AiSearchRecDataApiBatchImportCompleteBatchImportTaskResponse";
import type { AiSearchRecDataApiBatchImportCreateBatchImportResponse } from "./generated/src/models/AiSearchRecDataApiBatchImportCreateBatchImportResponse";
import type { AiSearchRecDataApiBatchImportGetBatchImportStatusResponse } from "./generated/src/models/AiSearchRecDataApiBatchImportGetBatchImportStatusResponse";
import type { AiSearchRecDataApiDatasetGetItemResponse } from "./generated/src/models/AiSearchRecDataApiDatasetGetItemResponse";
import type { AiSearchRecDataApiDatasetListItemsResponse } from "./generated/src/models/AiSearchRecDataApiDatasetListItemsResponse";
import type { AiSearchRecRecApiRecRecResponse } from "./generated/src/models/AiSearchRecRecApiRecRecResponse";
import type { AiSearchRecRecApiRecRerankResponse } from "./generated/src/models/AiSearchRecRecApiRecRerankResponse";
import type { AiSearchRecSearchApiChatSearchChatSearchResponseV1 } from "./generated/src/models/AiSearchRecSearchApiChatSearchChatSearchResponseV1";
import type { AiSearchRecSearchApiQueryCompletionQueryCompletionResponse } from "./generated/src/models/AiSearchRecSearchApiQueryCompletionQueryCompletionResponse";
import type { AiSearchRecSearchApiQueryRecommendationQueryRecommendationResponse } from "./generated/src/models/AiSearchRecSearchApiQueryRecommendationQueryRecommendationResponse";
import type { AiSearchRecSearchApiSearchSearchResponse } from "./generated/src/models/AiSearchRecSearchApiSearchSearchResponse";
import type { BatchImportRequest as GeneratedBatchImportRequest } from "./generated/src/models/BatchImportRequest";
import type { ChatSearchRequest as GeneratedChatSearchRequest } from "./generated/src/models/ChatSearchRequest";
import type { CompleteBatchImportTaskRequest as GeneratedCompleteBatchImportTaskRequest } from "./generated/src/models/CompleteBatchImportTaskRequest";
import type { CreateBatchImportRequest as GeneratedCreateBatchImportRequest } from "./generated/src/models/CreateBatchImportRequest";
import type { DeduplicateRequest as GeneratedDeduplicateRequest } from "./generated/src/models/DeduplicateRequest";
import type { DeleteDataRequest as GeneratedDeleteDataRequest } from "./generated/src/models/DeleteDataRequest";
import type { GetItemRequest as GeneratedGetItemRequest } from "./generated/src/models/GetItemRequest";
import type { ListItemsRequest as GeneratedListItemsRequest } from "./generated/src/models/ListItemsRequest";
import type { QueryCompletionRequest as GeneratedQueryCompletionRequest } from "./generated/src/models/QueryCompletionRequest";
import type { QueryRecommendationRequest as GeneratedQueryRecommendationRequest } from "./generated/src/models/QueryRecommendationRequest";
import type { RecommendRequest as GeneratedRecommendRequest } from "./generated/src/models/RecommendRequest";
import type { RerankRequest as GeneratedRerankRequest } from "./generated/src/models/RerankRequest";
import type { SearchRequest as GeneratedSearchRequest } from "./generated/src/models/SearchRequest";
import type { WriteDataRequest as GeneratedWriteDataRequest } from "./generated/src/models/WriteDataRequest";

export type SearchFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface SearchClientSharedOptions {
  region?: string;
  baseUrl?: string;
  timeout?: number;
  fetch?: SearchFetch;
}

export interface SearchClientApiKeyAuthOptions {
  apiKey: string;
  accessKeyId?: never;
  secretAccessKey?: never;
  secretKey?: never;
}

export interface SearchClientAccessKeyAuthOptions {
  accessKeyId: string;
  secretAccessKey: string;
  apiKey?: never;
  secretKey?: never;
}

export type CreateSearchClientOptions = SearchClientSharedOptions &
  (SearchClientApiKeyAuthOptions | SearchClientAccessKeyAuthOptions);

export interface SearchRequestOptions {
  timeout?: number;
}

export interface ApplicationPathParams {
  application: string;
}

export interface ScenePathParams extends ApplicationPathParams {
  scene_id: string;
}

export interface VersionedPathParams extends ApplicationPathParams {
  version?: string;
}

export interface VersionedScenePathParams extends ScenePathParams {
  version?: string;
}

export interface DatasetPathParams {
  dataset_id: string;
}

export interface VersionedDatasetPathParams extends DatasetPathParams {
  version?: string;
}

export type SearchRequest = ScenePathParams & GeneratedSearchRequest;
export type SearchResponse = AiSearchRecSearchApiSearchSearchResponse;

export type RecommendRequest = VersionedScenePathParams & GeneratedRecommendRequest;
export type RecommendResponse = AiSearchRecRecApiRecRecResponse;

export type ChatSearchRequest = ApplicationPathParams & GeneratedChatSearchRequest;
export type ChatSearchChunk = AiSearchRecSearchApiChatSearchChatSearchResponseV1;

export type QueryCompletionRequest = ScenePathParams & GeneratedQueryCompletionRequest;
export type QueryCompletionResponse = AiSearchRecSearchApiQueryCompletionQueryCompletionResponse;

export type QueryRecommendationRequest = ScenePathParams & GeneratedQueryRecommendationRequest;
export type QueryRecommendationResponse = AiSearchRecSearchApiQueryRecommendationQueryRecommendationResponse;

export type RerankRequest = VersionedScenePathParams & GeneratedRerankRequest;
export type RerankResponse = AiSearchRecRecApiRecRerankResponse;

export type DeduplicateRequest = VersionedPathParams & GeneratedDeduplicateRequest;
export type DeduplicateResponse = Record<string, unknown>;

export type WriteDataRequest = VersionedDatasetPathParams & GeneratedWriteDataRequest;
export type WriteDataResponse = Record<string, unknown>;

export type DeleteDataRequest = VersionedDatasetPathParams & GeneratedDeleteDataRequest;
export type DeleteDataResponse = Record<string, unknown>;

export type GetItemRequest = VersionedDatasetPathParams & GeneratedGetItemRequest;
export type GetItemResponse = AiSearchRecDataApiDatasetGetItemResponse;

export type ListItemsRequest = VersionedDatasetPathParams & GeneratedListItemsRequest;
export type ListItemsResponse = AiSearchRecDataApiDatasetListItemsResponse;

export type CreateBatchImportRequest = VersionedDatasetPathParams & GeneratedCreateBatchImportRequest;
export type CreateBatchImportResponse = AiSearchRecDataApiBatchImportCreateBatchImportResponse;

export type BatchImportRequest = VersionedDatasetPathParams & GeneratedBatchImportRequest;
export type BatchImportResponse = AiSearchRecDataApiBatchImportBatchImportResponse;

export type CompleteBatchImportTaskRequest =
  VersionedDatasetPathParams & GeneratedCompleteBatchImportTaskRequest;
export type CompleteBatchImportTaskResponse =
  AiSearchRecDataApiBatchImportCompleteBatchImportTaskResponse;

export type GetBatchImportStatusRequest =
  VersionedDatasetPathParams & GeneratedCompleteBatchImportTaskRequest;
export type GetBatchImportStatusResponse =
  AiSearchRecDataApiBatchImportGetBatchImportStatusResponse;

export interface SearchClient {
  search(request: SearchRequest, options?: SearchRequestOptions): Promise<SearchResponse>;
  recommend(request: RecommendRequest, options?: SearchRequestOptions): Promise<RecommendResponse>;
  chatSearch(request: ChatSearchRequest, options?: SearchRequestOptions): AsyncIterable<ChatSearchChunk>;
  queryCompletion(
    request: QueryCompletionRequest,
    options?: SearchRequestOptions
  ): Promise<QueryCompletionResponse>;
  queryRecommendation(
    request: QueryRecommendationRequest,
    options?: SearchRequestOptions
  ): Promise<QueryRecommendationResponse>;
  rerank(request: RerankRequest, options?: SearchRequestOptions): Promise<RerankResponse>;
  deduplicate(request: DeduplicateRequest, options?: SearchRequestOptions): Promise<DeduplicateResponse>;
  writeData(request: WriteDataRequest, options?: SearchRequestOptions): Promise<WriteDataResponse>;
  deleteData(request: DeleteDataRequest, options?: SearchRequestOptions): Promise<DeleteDataResponse>;
  getItem(request: GetItemRequest, options?: SearchRequestOptions): Promise<GetItemResponse>;
  listItems(request: ListItemsRequest, options?: SearchRequestOptions): Promise<ListItemsResponse>;
  createBatchImport(
    request: CreateBatchImportRequest,
    options?: SearchRequestOptions
  ): Promise<CreateBatchImportResponse>;
  batchImport(request: BatchImportRequest, options?: SearchRequestOptions): Promise<BatchImportResponse>;
  completeBatchImportTask(
    request: CompleteBatchImportTaskRequest,
    options?: SearchRequestOptions
  ): Promise<CompleteBatchImportTaskResponse>;
  getBatchImportStatus(
    request: GetBatchImportStatusRequest,
    options?: SearchRequestOptions
  ): Promise<GetBatchImportStatusResponse>;
}
