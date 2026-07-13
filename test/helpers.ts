import { expect, vi } from "vitest";
import type { SearchFetch } from "../src/types";

export type MockSearchFetch = ReturnType<typeof vi.fn<SearchFetch>>;

export function createMockFetch(handler: SearchFetch): MockSearchFetch {
  return vi.fn(handler);
}

export function createJsonFetch(body: unknown): MockSearchFetch {
  return createMockFetch(async () => jsonResponse(body));
}

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return new Response(JSON.stringify(body), {
    ...init,
    headers
  });
}

export function textResponse(body: string, init: ResponseInit = {}): Response {
  return new Response(body, init);
}

export function streamResponse(chunks: string[], init: ResponseInit = {}): Response {
  return new Response(streamFromChunks(chunks), init);
}

export function expectJsonPost(
  fetchMock: MockSearchFetch,
  index: number,
  expected: {
    url: string;
    body: unknown;
    apiKey?: string;
  }
): void {
  const call = fetchMock.mock.calls[index];
  expect(call?.[0]).toBe(expected.url);
  expect(call?.[1]?.method).toBe("POST");
  expect(call?.[1]?.headers).toMatchObject({
    Accept: "application/json",
    Authorization: `Bearer ${expected.apiKey ?? "test-api-key"}`,
    "Content-Type": "application/json"
  });
  expect(JSON.parse(String(call?.[1]?.body))).toEqual(expected.body);
}

export function expectSignedJsonPost(
  fetchMock: MockSearchFetch,
  index: number,
  expected: {
    url: string;
    body: unknown;
    accessKeyId?: string;
  }
): void {
  const call = fetchMock.mock.calls[index];
  expect(call?.[0]).toBe(expected.url);
  expect(call?.[1]?.method).toBe("POST");

  const headers = call?.[1]?.headers;
  expect(headers).toMatchObject({
    Accept: "application/json",
    "Content-Type": "application/json",
    host: new URL(expected.url).host
  });
  expect(headers).toMatchObject({
    "X-Date": expect.stringMatching(/^\d{8}T\d{6}Z$/),
    "X-Content-Sha256": expect.stringMatching(/^[a-f0-9]{64}$/),
    Authorization: expect.stringContaining(
      `HMAC-SHA256 Credential=${expected.accessKeyId ?? "test-access-key-id"}/`
    )
  });
  expect(String((headers as Record<string, string> | undefined)?.Authorization)).toContain(
    "SignedHeaders=accept;host;x-content-sha256;x-date"
  );
  expect(JSON.parse(String(call?.[1]?.body))).toEqual(expected.body);
}

export async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of iterable) {
    items.push(item);
  }

  return items;
}

function streamFromChunks(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    }
  });
}
