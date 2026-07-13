import { describe, expect, it } from "vitest";
import { SearchApiError, createSearchClient } from "../../src";
import { loadLiveTestConfig } from "./env";

const live = loadLiveTestConfig();
const client = createSearchClient({
  ...live.auth,
  region: live.region,
  baseUrl: live.baseUrl,
  timeout: live.timeoutMs,
});

describe("live Viking AI Search APIs", () => {
  it("search returns parsed search results", async () => {
    const result = await runLiveRequest("search", () =>
      client.search({
        application: live.application,
        scene_id: live.searchSceneId,
        dataset_id: live.datasetId,
        query: { text: live.query },
        page_number: 1,
        page_size: live.pageSize,
      }),
    );

    expect(Array.isArray(result.search_results)).toBe(true);
    expect(result.search_results?.length ?? 0).toBeGreaterThanOrEqual(
      live.expectedMinResults,
    );
  });

  it("listItems returns at least one dataset item", async () => {
    const result = await runLiveRequest("listItems", () =>
      client.listItems({
        dataset_id: live.datasetId,
        max_results: live.listMaxResults,
      }),
    );

    expect(Array.isArray(result.items)).toBe(true);
    expect(result.items?.length ?? 0).toBeGreaterThan(0);
  });

  it("getItem returns the configured dataset item", async () => {
    const result = await runLiveRequest("getItem", () =>
      client.getItem({
        dataset_id: live.datasetId,
        _id: live.itemId,
      }),
    );

    expect(result.item).toBeDefined();
    if (result.item?._id !== undefined) {
      expect(result.item._id).toBe(live.itemId);
    }
  });

  it("queryCompletion returns a suggestions array", async () => {
    const result = await runLiveRequest("queryCompletion", () =>
      client.queryCompletion({
        application: live.application,
        scene_id: live.searchSceneId,
        dataset_id: live.datasetId,
        query: live.query,
      }),
    );

    expect(Array.isArray(result.suggestions ?? [])).toBe(true);
  });

  it("queryRecommendation returns a recommendation array", async () => {
    const result = await runLiveRequest("queryRecommendation", () =>
      client.queryRecommendation({
        application: live.application,
        scene_id: live.searchSceneId,
        dataset_id: live.datasetId,
        page_size: 1,
        user: {
          _user_id: "test-user",
        },
      }),
    );

    expect(Array.isArray(result.recommendation_queries ?? [])).toBe(true);
  });

  it("recommend returns a recommendation result array", async () => {
    const result = await runLiveRequest("recommend", () =>
      client.recommend({
        application: live.application,
        scene_id: live.recommendSceneId,
        dataset_id: live.datasetId,
        page_size: live.pageSize,
        user: {
          _user_id: "test-user",
        },
      }),
    );

    expect(Array.isArray(result.rec_results ?? [])).toBe(true);
  });

  it("chatSearch parses streamed response chunks", async () => {
    const chunks = await runLiveRequest("chatSearch", async () => {
      const received = [];

      for await (const chunk of client.chatSearch({
        application: live.application,
        session_id: `search-sdk-js-live-${Date.now()}`,
        input_message: {
          content: [{ type: "text", text: live.query }],
        },
        search_param: {
          dataset_ids: [live.datasetId],
          page_size: live.pageSize,
        },
        enable_suggestions: false,
        reply_mode: "fast",
      })) {
        received.push(chunk);
      }

      return received;
    });

    expect(chunks.length).toBeGreaterThan(0);
    expect(
      chunks.some(
        (chunk) =>
          typeof chunk.content === "string" ||
          chunk.payload !== undefined ||
          chunk.step_info !== undefined ||
          chunk.stop_reason !== undefined,
      ),
    ).toBe(true);
  });
});

async function runLiveRequest<T>(
  label: string,
  request: () => Promise<T>,
): Promise<T> {
  try {
    return await request();
  } catch (error) {
    throw formatLiveError(label, error);
  }
}

function formatLiveError(label: string, error: unknown): Error {
  if (error instanceof SearchApiError) {
    const details = [
      `status=${error.status}`,
      error.code ? `code=${error.code}` : undefined,
      error.requestId ? `requestId=${error.requestId}` : undefined,
      `message=${error.message}`,
    ].filter(Boolean);

    return new Error(`${label} failed: ${details.join(" ")}`);
  }

  if (error instanceof Error) {
    return new Error(`${label} failed: ${error.message}`);
  }

  return new Error(`${label} failed: ${String(error)}`);
}
