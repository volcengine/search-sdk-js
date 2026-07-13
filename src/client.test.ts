import { describe, expect, it, vi } from "vitest";
import { createSearchClient, SearchApiError, SearchTimeoutError } from "./index";
import {
  collect,
  createJsonFetch,
  createMockFetch,
  expectJsonPost,
  expectSignedJsonPost,
  jsonResponse,
  streamResponse,
  textResponse
} from "../test/helpers";

describe("createSearchClient", () => {
  it("requires credentials", () => {
    expect(() => createSearchClient({} as never)).toThrow(TypeError);
    expect(() => createSearchClient({ apiKey: "" })).toThrow(TypeError);
  });

  it("rejects invalid authentication combinations", () => {
    expect(() =>
      createSearchClient({
        accessKeyId: "test-access-key-id"
      } as never)
    ).toThrow(TypeError);
    expect(() =>
      createSearchClient({
        secretAccessKey: "test-secret-access-key"
      } as never)
    ).toThrow(TypeError);
    expect(() =>
      createSearchClient({
        accessKeyId: "",
        secretAccessKey: "test-secret-access-key"
      })
    ).toThrow(TypeError);
    expect(() =>
      createSearchClient({
        apiKey: "test-api-key",
        accessKeyId: "test-access-key-id",
        secretAccessKey: "test-secret-access-key"
      } as never)
    ).toThrow(TypeError);
    expect(() =>
      createSearchClient({
        accessKeyId: "test-access-key-id",
        secretKey: "test-secret-key"
      } as never)
    ).toThrow(TypeError);
  });

  it("signs JSON requests with accessKeyId and secretAccessKey", async () => {
    const fetchMock = createJsonFetch({ ok: true });
    const client = createSearchClient({
      accessKeyId: "test-access-key-id",
      secretAccessKey: "test-secret-access-key",
      baseUrl: "https://example.test/",
      fetch: fetchMock
    });

    await client.deduplicate({
      application: "89731541840",
      items: []
    });

    expectSignedJsonPost(fetchMock, 0, {
      url: "https://example.test/api/v1/application/89731541840/deduplicate",
      body: { items: [] },
      accessKeyId: "test-access-key-id"
    });
  });

  it("signs chatSearch requests with accessKeyId and secretAccessKey", async () => {
    const fetchMock = createMockFetch(async () => streamResponse(['{"content":"ok"}\n']));
    const client = createSearchClient({
      accessKeyId: "test-access-key-id",
      secretAccessKey: "test-secret-access-key",
      baseUrl: "https://example.test/",
      fetch: fetchMock
    });

    await expect(
      collect(
        client.chatSearch({
          application: "89731541840",
          session_id: "session-89731541840",
          input_message: { content: [{ type: "text", text: "hi" }] }
        })
      )
    ).resolves.toEqual([{ content: "ok" }]);

    expectSignedJsonPost(fetchMock, 0, {
      url: "https://example.test/api/v1/application/89731541840/chat_search",
      body: {
        session_id: "session-89731541840",
        input_message: { content: [{ type: "text", text: "hi" }] }
      },
      accessKeyId: "test-access-key-id"
    });
  });

  it("rejects invalid timeout values", async () => {
    expect(() =>
      createSearchClient({
        apiKey: "test-api-key",
        timeout: 0,
        fetch: createJsonFetch({})
      })
    ).toThrow(TypeError);

    const client = createSearchClient({
      apiKey: "test-api-key",
      fetch: createJsonFetch({})
    });

    await expect(
      client.deduplicate(
        {
          application: "89731541840",
          items: []
        },
        { timeout: Number.POSITIVE_INFINITY }
      )
    ).rejects.toThrow(TypeError);
  });

  it("does not attach an abort signal when timeout is not configured", async () => {
    const fetchMock = createJsonFetch({ ok: true });
    const client = createSearchClient({
      apiKey: "test-api-key",
      fetch: fetchMock
    });

    await client.deduplicate({
      application: "89731541840",
      items: []
    });

    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeUndefined();
  });

  it("aborts pending fetch requests when the global timeout expires", async () => {
    vi.useFakeTimers();

    try {
      let signal: AbortSignal | undefined;
      const fetchMock = createMockFetch(async (_input, init) => {
        signal = init?.signal;
        return new Promise<Response>(() => {});
      });
      const client = createSearchClient({
        apiKey: "test-api-key",
        timeout: 10,
        fetch: fetchMock
      });

      const errorPromise = client
        .deduplicate({
          application: "89731541840",
          items: []
        })
        .catch((error: unknown) => error);

      await vi.advanceTimersByTimeAsync(10);

      const error = await errorPromise;
      expect(error).toBeInstanceOf(SearchTimeoutError);
      expect(error).toMatchObject({
        name: "SearchTimeoutError",
        timeout: 10,
        message: "Request timed out after 10 ms."
      });
      expect(signal?.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses per-request timeout before the global timeout", async () => {
    vi.useFakeTimers();

    try {
      const fetchMock = createMockFetch(async () => new Promise<Response>(() => {}));
      const client = createSearchClient({
        apiKey: "test-api-key",
        timeout: 50,
        fetch: fetchMock
      });

      const errorPromise = client
        .deduplicate(
          {
            application: "89731541840",
            items: []
          },
          { timeout: 5 }
        )
        .catch((error: unknown) => error);

      await vi.advanceTimersByTimeAsync(5);

      expect(await errorPromise).toMatchObject({
        name: "SearchTimeoutError",
        timeout: 5
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("times out while reading non-streaming response bodies", async () => {
    vi.useFakeTimers();

    try {
      const fetchMock = createMockFetch(async () =>
        new Response(neverClosingTextStream("{"), { status: 200 })
      );
      const client = createSearchClient({
        apiKey: "test-api-key",
        fetch: fetchMock
      });

      const errorPromise = client
        .deduplicate(
          {
            application: "89731541840",
            items: []
          },
          { timeout: 10 }
        )
        .catch((error: unknown) => error);

      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(10);

      expect(await errorPromise).toMatchObject({
        name: "SearchTimeoutError",
        timeout: 10
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("times out chatSearch before response headers arrive", async () => {
    vi.useFakeTimers();

    try {
      const fetchMock = createMockFetch(async () => new Promise<Response>(() => {}));
      const client = createSearchClient({
        apiKey: "test-api-key",
        fetch: fetchMock
      });

      const errorPromise = collect(
        client.chatSearch(
          {
            application: "89731541840",
            session_id: "session-89731541840",
            input_message: { content: [{ type: "text", text: "hi" }] }
          },
          { timeout: 10 }
        )
      ).catch((error: unknown) => error);

      await vi.advanceTimersByTimeAsync(10);

      expect(await errorPromise).toMatchObject({
        name: "SearchTimeoutError",
        timeout: 10
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not apply chatSearch timeout after response headers arrive", async () => {
    vi.useFakeTimers();

    try {
      const fetchMock = createMockFetch(async () =>
        delayedStreamResponse([{ delay: 20, chunk: '{"content":"late"}\n' }], { status: 200 })
      );
      const client = createSearchClient({
        apiKey: "test-api-key",
        fetch: fetchMock
      });

      const expectation = expect(
        collect(
          client.chatSearch(
            {
              application: "89731541840",
              session_id: "session-89731541840",
              input_message: { content: [{ type: "text", text: "hi" }] }
            },
            { timeout: 5 }
          )
        )
      ).resolves.toEqual([{ content: "late" }]);

      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(5);
      await vi.advanceTimersByTimeAsync(16);

      await expectation;
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends all API methods with explicit path parameters and bearer auth", async () => {
    const fetchMock = createJsonFetch({ ok: true });
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      baseUrl: "https://example.test/",
      fetch: fetchMock
    });

    await client.search({
      application: "89731541840",
      scene_id: "Fvbue3Jn",
      query: { text: "wireless headphones" },
      dataset_id: "146607133",
      page_number: 1,
      page_size: 20
    });
    expectJsonPost(fetchMock, 0, {
      url: "https://example.test/api/v1/application/89731541840/search/Fvbue3Jn",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        query: { text: "wireless headphones" },
        dataset_id: "146607133",
        page_number: 1,
        page_size: 20
      }
    });

    await client.recommend({
      application: "89731541840",
      scene_id: "Fvbue3Jn",
      dataset_id: "146607133",
      page_size: 10
    });
    expectJsonPost(fetchMock, 1, {
      url: "https://example.test/api/v1/application/89731541840/Fvbue3Jn",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        dataset_id: "146607133",
        page_size: 10
      }
    });

    await client.queryCompletion({
      application: "89731541840",
      scene_id: "Fvbue3Jn",
      query: "wireless",
      dataset_id: "146607133"
    });
    expectJsonPost(fetchMock, 2, {
      url: "https://example.test/api/v1/application/89731541840/search/Fvbue3Jn/query_completion",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        query: "wireless",
        dataset_id: "146607133"
      }
    });

    await client.queryRecommendation({
      application: "89731541840",
      scene_id: "Fvbue3Jn",
      page_size: 5,
      related_item: "doc-146607133-000"
    });
    expectJsonPost(fetchMock, 3, {
      url: "https://example.test/api/v1/application/89731541840/search/Fvbue3Jn/query_recommendation",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        page_size: 5,
        related_item: "doc-146607133-000"
      }
    });

    await client.rerank({
      application: "89731541840",
      scene_id: "Fvbue3Jn",
      version: "v2",
      page_size: 3,
      items: { items: [{ _id: "doc-146607133-001" }] }
    });
    expectJsonPost(fetchMock, 4, {
      url: "https://example.test/api/v2/application/89731541840/Fvbue3Jn/rerank",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        page_size: 3,
        items: { items: [{ _id: "doc-146607133-001" }] }
      }
    });

    await client.deduplicate({
      application: "89731541840",
      event_scene: "home",
      items: [{ _id: "doc-146607133-001" }]
    });
    expectJsonPost(fetchMock, 5, {
      url: "https://example.test/api/v1/application/89731541840/deduplicate",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        event_scene: "home",
        items: [{ _id: "doc-146607133-001" }]
      }
    });

    await client.writeData({
      dataset_id: "146607133",
      fields: [{ _id: "doc-146607133-002", title: "wireless mouse" }]
    });
    expectJsonPost(fetchMock, 6, {
      url: "https://example.test/api/v1/dataset/146607133/write",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        fields: [{ _id: "doc-146607133-002", title: "wireless mouse" }]
      }
    });

    await client.deleteData({
      dataset_id: "146607133",
      version: "v2",
      _ids: ["doc-146607133-002", { sku: "SKU-002" }, ["compound", "key"], 2, true]
    });
    expectJsonPost(fetchMock, 7, {
      url: "https://example.test/api/v2/dataset/146607133/delete",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        _ids: ["doc-146607133-002", { sku: "SKU-002" }, ["compound", "key"], 2, true]
      }
    });

    await client.getItem({
      dataset_id: "146607133",
      _id: "doc-146607133-001",
      output_fields: ["title", "price"]
    });
    expectJsonPost(fetchMock, 8, {
      url: "https://example.test/api/v1/dataset/146607133/get_item",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        _id: "doc-146607133-001",
        output_fields: ["title", "price"]
      }
    });

    await client.listItems({
      dataset_id: "146607133",
      max_results: 10,
      next_token: "page-token",
      filter: { process_status: ["processed"], upload_source: ["api"] },
      sort_by: "create_time",
      sort_order: 1,
      output_fields: ["title"]
    });
    expectJsonPost(fetchMock, 9, {
      url: "https://example.test/api/v1/dataset/146607133/list_items",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        max_results: 10,
        next_token: "page-token",
        filter: { process_status: ["processed"], upload_source: ["api"] },
        sort_by: "create_time",
        sort_order: 1,
        output_fields: ["title"]
      }
    });

    await client.createBatchImport({
      dataset_id: "146607133",
      estimated_count: 2
    });
    expectJsonPost(fetchMock, 10, {
      url: "https://example.test/api/v1/dataset/146607133/create_batch_import",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        estimated_count: 2
      }
    });

    await client.batchImport({
      dataset_id: "146607133",
      batch_id: "batch-146607133",
      fields: [{ _id: "doc-146607133-003", title: "keyboard" }]
    });
    expectJsonPost(fetchMock, 11, {
      url: "https://example.test/api/v1/dataset/146607133/batch_import",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        batch_id: "batch-146607133",
        fields: [{ _id: "doc-146607133-003", title: "keyboard" }]
      }
    });

    await client.completeBatchImportTask({
      dataset_id: "146607133",
      batch_id: "batch-146607133"
    });
    expectJsonPost(fetchMock, 12, {
      url: "https://example.test/api/v1/dataset/146607133/complete_batch_import_task",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        batch_id: "batch-146607133"
      }
    });

    await client.getBatchImportStatus({
      dataset_id: "146607133",
      batch_id: "batch-146607133"
    });
    expectJsonPost(fetchMock, 13, {
      url: "https://example.test/api/v1/dataset/146607133/get_batch_import_status",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        batch_id: "batch-146607133"
      }
    });

    await collect(
      client.chatSearch({
        application: "89731541840",
        session_id: "session-89731541840",
        input_message: { content: [{ type: "text", text: "hello" }] }
      })
    );
    expectJsonPost(fetchMock, 14, {
      url: "https://example.test/api/v1/application/89731541840/chat_search",
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      body: {
        session_id: "session-89731541840",
        input_message: { content: [{ type: "text", text: "hello" }] }
      }
    });
  });

  it("uses the cn-beijing base URL by default", async () => {
    const fetchMock = createJsonFetch({ ok: true });
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await client.deduplicate({
      application: "89731541840",
      items: []
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://aisearch.cn-beijing.volces.com/api/v1/application/89731541840/deduplicate"
    );
  });

  it("uses region to build the default base URL", async () => {
    const fetchMock = createJsonFetch({ ok: true });
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      region: "ap-southeast-1",
      fetch: fetchMock
    });

    await client.deduplicate({
      application: "89731541840",
      items: []
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://aisearch.ap-southeast-1.volces.com/api/v1/application/89731541840/deduplicate"
    );
  });

  it("returns parsed JSON responses", async () => {
    const payload = { search_results: [{ _id: "doc-146607133-001" }] };
    const fetchMock = createJsonFetch(payload);
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.search({
        application: "89731541840",
        scene_id: "Fvbue3Jn",
        query: { text: "wireless headphones" },
        dataset_id: "146607133",
        page_number: 1,
        page_size: 20
      })
    ).resolves.toEqual(payload);
  });

  it("unwraps successful response envelopes for non-streaming methods", async () => {
    const responseBodies: unknown[] = [
      {
        request_id: "request-search",
        result: { search_results: [{ _id: "search-1" }], total_items: 1 }
      },
      {
        request_id: "request-recommend",
        result: { rec_results: [{ _id: "recommend-1" }] }
      },
      {
        request_id: "request-query-completion",
        result: { suggestions: [{ suggestion: "wireless" }] }
      },
      {
        request_id: "request-query-recommendation",
        result: { recommendation_queries: [{ query: "headphones" }] }
      },
      {
        request_id: "request-rerank",
        result: { rec_results: [{ _id: "rerank-1", score: 0.9 }] }
      },
      {
        request_id: "request-deduplicate",
        result: null
      },
      {
        request_id: "request-write",
        result: {}
      },
      {
        request_id: "request-delete",
        result: { deleted_count: 1 }
      },
      {
        request_id: "request-get-item",
        result: { item: { _id: "item-1", raw_data: "{}" } }
      },
      {
        request_id: "request-list-items",
        result: { items: [{ _id: "item-2" }], next_token: "next-page" }
      },
      {
        request_id: "request-create-batch-import",
        result: { batch_id: "batch-1", status: "created" }
      },
      {
        request_id: "request-batch-import",
        result: {
          batch_id: "batch-1",
          accepted_count: 1,
          total_received: 1,
          status: "importing"
        }
      },
      {
        request_id: "request-complete-batch-import-task",
        result: { batch_id: "batch-1", status: "completed" }
      },
      {
        request_id: "request-get-batch-import-status",
        result: { batch_id: "batch-1", status: "completed", total_received: 1 }
      }
    ];
    const fetchMock = createMockFetch(async () => jsonResponse(responseBodies.shift() ?? {}));
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.search({
        application: "89731541840",
        scene_id: "Fvbue3Jn",
        query: { text: "wireless headphones" },
        dataset_id: "146607133"
      })
    ).resolves.toEqual({ search_results: [{ _id: "search-1" }], total_items: 1 });

    await expect(
      client.recommend({
        application: "89731541840",
        scene_id: "Fvbue3Jn",
        dataset_id: "146607133"
      })
    ).resolves.toEqual({ rec_results: [{ _id: "recommend-1" }] });

    await expect(
      client.queryCompletion({
        application: "89731541840",
        scene_id: "Fvbue3Jn",
        query: "wireless",
        dataset_id: "146607133"
      })
    ).resolves.toEqual({ suggestions: [{ suggestion: "wireless" }] });

    await expect(
      client.queryRecommendation({
        application: "89731541840",
        scene_id: "Fvbue3Jn",
        dataset_id: "146607133"
      })
    ).resolves.toEqual({ recommendation_queries: [{ query: "headphones" }] });

    await expect(
      client.rerank({
        application: "89731541840",
        scene_id: "Fvbue3Jn",
        page_size: 1,
        items: { items: [{ _id: "rerank-1" }] }
      })
    ).resolves.toEqual({ rec_results: [{ _id: "rerank-1", score: 0.9 }] });

    await expect(
      client.deduplicate({
        application: "89731541840",
        items: [{ _id: "deduplicate-1" }]
      })
    ).resolves.toEqual({});

    await expect(
      client.writeData({
        dataset_id: "146607133",
        fields: [{ _id: "write-1" }]
      })
    ).resolves.toEqual({});

    await expect(
      client.deleteData({
        dataset_id: "146607133",
        _ids: ["delete-1"]
      })
    ).resolves.toEqual({ deleted_count: 1 });

    await expect(
      client.getItem({
        dataset_id: "146607133",
        _id: "item-1"
      })
    ).resolves.toEqual({ item: { _id: "item-1", raw_data: "{}" } });

    await expect(
      client.listItems({
        dataset_id: "146607133",
        max_results: 1
      })
    ).resolves.toEqual({ items: [{ _id: "item-2" }], next_token: "next-page" });

    await expect(
      client.createBatchImport({
        dataset_id: "146607133",
        estimated_count: 1
      })
    ).resolves.toEqual({ batch_id: "batch-1", status: "created" });

    await expect(
      client.batchImport({
        dataset_id: "146607133",
        batch_id: "batch-1",
        fields: [{ _id: "batch-1" }]
      })
    ).resolves.toEqual({
      batch_id: "batch-1",
      accepted_count: 1,
      total_received: 1,
      status: "importing"
    });

    await expect(
      client.completeBatchImportTask({
        dataset_id: "146607133",
        batch_id: "batch-1"
      })
    ).resolves.toEqual({ batch_id: "batch-1", status: "completed" });

    await expect(
      client.getBatchImportStatus({
        dataset_id: "146607133",
        batch_id: "batch-1"
      })
    ).resolves.toEqual({ batch_id: "batch-1", status: "completed", total_received: 1 });

    expect(responseBodies).toHaveLength(0);
  });

  it("returns an empty object for empty response bodies", async () => {
    const fetchMock = createMockFetch(async () => new Response(null, { status: 204 }));
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.deduplicate({
        application: "89731541840",
        items: []
      })
    ).resolves.toEqual({});
  });

  it("throws SearchApiError for malformed JSON responses", async () => {
    const fetchMock = createMockFetch(async () => textResponse("{not-json", { status: 200 }));
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.deduplicate({
        application: "89731541840",
        items: []
      })
    ).rejects.toMatchObject({
      name: "SearchApiError",
      status: 200,
      message: "Failed to parse JSON response.",
      responseText: "{not-json"
    });
  });

  it("maps top-level JSON error responses to SearchApiError", async () => {
    const fetchMock = createMockFetch(async () =>
      jsonResponse(
        {
          code: "ApiKeyNotValid",
          message: "bad key",
          request_id: "body-request-id"
        },
        {
          status: 401,
          headers: { "x-request-id": "header-request-id" }
        }
      )
    );
    const client = createSearchClient({
      apiKey: "8254b405-0000-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.deduplicate({
        application: "89731541840",
        items: []
      })
    ).rejects.toMatchObject({
      name: "SearchApiError",
      status: 401,
      code: "ApiKeyNotValid",
      message: "bad key",
      requestId: "header-request-id"
    });
  });

  it("maps nested JSON error responses to SearchApiError", async () => {
    const fetchMock = createMockFetch(async () =>
      jsonResponse(
        {
          error: {
            Code: "AccessDenied",
            Message: "permission denied"
          },
          RequestId: "body-request-id"
        },
        { status: 403 }
      )
    );
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.deduplicate({
        application: "89731541840",
        items: []
      })
    ).rejects.toMatchObject({
      name: "SearchApiError",
      status: 403,
      code: "AccessDenied",
      message: "permission denied",
      requestId: "body-request-id"
    });
  });

  it("maps ResponseMetadata errors to SearchApiError", async () => {
    const fetchMock = createMockFetch(async () =>
      jsonResponse(
        {
          ResponseMetadata: {
            RequestId: "metadata-request-id",
            Error: {
              Code: "InvalidParameter",
              Message: "invalid page size"
            }
          }
        },
        { status: 400 }
      )
    );
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.deduplicate({
        application: "89731541840",
        items: []
      })
    ).rejects.toMatchObject({
      name: "SearchApiError",
      status: 400,
      code: "InvalidParameter",
      message: "invalid page size",
      requestId: "metadata-request-id"
    });
  });

  it("uses x-tt-logid before body request ids", async () => {
    const fetchMock = createMockFetch(async () =>
      jsonResponse(
        {
          code: "InternalServiceError",
          message: "upstream failed",
          request_id: "body-request-id"
        },
        {
          status: 500,
          headers: { "x-tt-logid": "tt-log-id" }
        }
      )
    );
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.deduplicate({
        application: "89731541840",
        items: []
      })
    ).rejects.toMatchObject({
      name: "SearchApiError",
      status: 500,
      code: "InternalServiceError",
      message: "upstream failed",
      requestId: "tt-log-id"
    });
  });

  it("maps text error responses to SearchApiError", async () => {
    const fetchMock = createMockFetch(async () => textResponse("upstream failed", { status: 500 }));
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      client.deduplicate({
        application: "89731541840",
        items: []
      })
    ).rejects.toMatchObject({
      name: "SearchApiError",
      status: 500,
      message: "HTTP 500",
      responseText: "upstream failed"
    });
  });

  it("parses chatSearch JSON lines and SSE data lines across chunks", async () => {
    const fetchMock = createMockFetch(async () =>
      streamResponse(
        [
          'data: {"content":"he',
          'l"}\r\n',
          "\n",
          '{"content":"lo","stop_reason":"stop"}\n',
          "data: [DONE]\n"
        ],
        { status: 200 }
      )
    );
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    const chunks = await collect(
      client.chatSearch({
        application: "89731541840",
        session_id: "session-89731541840",
        input_message: { content: [{ type: "text", text: "hi" }] }
      })
    );

    expect(chunks).toEqual([
      { content: "hel" },
      { content: "lo", stop_reason: "stop" }
    ]);
  });

  it("parses a final chatSearch stream line without a trailing newline", async () => {
    const fetchMock = createMockFetch(async () => streamResponse(['{"content":"tail"}'], { status: 200 }));
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      collect(
        client.chatSearch({
          application: "89731541840",
          session_id: "session-89731541840",
          input_message: { content: [{ type: "text", text: "hi" }] }
        })
      )
    ).resolves.toEqual([{ content: "tail" }]);
  });

  it("unwraps chatSearch stream response envelopes", async () => {
    const fetchMock = createMockFetch(async () =>
      streamResponse(
        [
          'data: {"request_id":"request-chat-1","result":{"content":"hello"}}\n',
          '{"request_id":"request-chat-2","result":{"content":" done","stop_reason":"stop"}}\n'
        ],
        { status: 200 }
      )
    );
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      collect(
        client.chatSearch({
          application: "89731541840",
          session_id: "session-89731541840",
          input_message: { content: [{ type: "text", text: "hi" }] }
        })
      )
    ).resolves.toEqual([
      { content: "hello" },
      { content: " done", stop_reason: "stop" }
    ]);
  });

  it("throws SearchApiError for malformed chatSearch stream lines", async () => {
    const fetchMock = createMockFetch(async () => streamResponse(["not-json\n"], { status: 200 }));
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      collect(
        client.chatSearch({
          application: "89731541840",
          session_id: "session-89731541840",
          input_message: { content: [{ type: "text", text: "hi" }] }
        })
      )
    ).rejects.toMatchObject({
      name: "SearchApiError",
      status: 200,
      message: "Failed to parse chatSearch stream line.",
      responseText: "not-json"
    });
  });

  it("throws SearchApiError for chatSearch responses without a body", async () => {
    const fetchMock = createMockFetch(async () => new Response(null, { status: 200 }));
    const client = createSearchClient({
      apiKey: "8254b405-1234-4a12-9f06-719ce73d4854",
      fetch: fetchMock
    });

    await expect(
      collect(
        client.chatSearch({
          application: "89731541840",
          session_id: "session-89731541840",
          input_message: { content: [{ type: "text", text: "hi" }] }
        })
      )
    ).rejects.toMatchObject({
      name: "SearchApiError",
      status: 200,
      message: "chatSearch response body is empty."
    });
  });
});

function neverClosingTextStream(text: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(text));
    }
  });
}

function delayedStreamResponse(
  chunks: Array<{ delay: number; chunk: string }>,
  init: ResponseInit = {}
): Response {
  const encoder = new TextEncoder();

  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        let closeDelay = 0;

        for (const { delay, chunk } of chunks) {
          closeDelay = Math.max(closeDelay, delay);
          setTimeout(() => {
            controller.enqueue(encoder.encode(chunk));
          }, delay);
        }

        setTimeout(() => {
          controller.close();
        }, closeDelay + 1);
      }
    }),
    init
  );
}
