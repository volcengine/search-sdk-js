// Smoke-test the built npm package the same way downstream consumers use it:
// load the public ESM/CJS exports, type-check package-root declarations, and
// verify the dry-run tarball contains only the intended publish artifacts.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
const tscBin = path.join(projectRoot, "node_modules", "typescript", "bin", "tsc");

// The package smoke test runs after build, so fail fast if tsup did not emit
// every runtime and declaration entry referenced by package.json exports.
for (const file of ["dist/index.mjs", "dist/index.cjs", "dist/index.d.mts", "dist/index.d.ts"]) {
  assert.equal(existsSync(path.join(projectRoot, file)), true, `Missing build artifact: ${file}`);
}

const tempRoot = await mkdtemp(path.join(tmpdir(), "search-sdk-js-smoke-"));

try {
  // Create a throwaway consumer project so Node and TypeScript resolve the
  // package through its public package name rather than local relative paths.
  await mkdir(path.join(tempRoot, "node_modules", "@volcengine"), { recursive: true });
  await symlink(projectRoot, path.join(tempRoot, "node_modules", "@volcengine", "search-sdk-js"), "dir");

  // Verify the ESM export map exposes the runtime API used by consumers.
  await writeFile(
    path.join(tempRoot, "runtime.mjs"),
    `
      const runtime = await import("@volcengine/search-sdk-js");
      assertPublicRuntime(runtime);

      function assertPublicRuntime(runtime) {
        if (typeof runtime.createSearchClient !== "function") throw new Error("missing createSearchClient");
        if (typeof runtime.SearchApiError !== "function") throw new Error("missing SearchApiError");
        if (typeof runtime.SearchTimeoutError !== "function") throw new Error("missing SearchTimeoutError");
        if (runtime.SearchCommonErrorCode.ApiKeyNotValid !== "ApiKeyNotValid") {
          throw new Error("missing SearchCommonErrorCode export");
        }
        const client = runtime.createSearchClient({
          apiKey: "test-api-key",
          fetch: async () => new Response("{}")
        });
        const signedClient = runtime.createSearchClient({
          accessKeyId: "test-access-key-id",
          secretAccessKey: "test-secret-access-key",
          fetch: async () => new Response("{}")
        });
        if (typeof client.search !== "function") throw new Error("missing client.search");
        if (typeof signedClient.search !== "function") throw new Error("missing signed client.search");
        const error = new runtime.SearchApiError({ status: 400, message: "bad request" });
        if (!(error instanceof Error) || error.status !== 400) throw new Error("invalid SearchApiError");
        const timeoutError = new runtime.SearchTimeoutError({ timeout: 1000 });
        if (!(timeoutError instanceof Error) || timeoutError.timeout !== 1000) {
          throw new Error("invalid SearchTimeoutError");
        }
      }
    `
  );

  // Verify the CommonJS export map resolves to the CJS bundle.
  await writeFile(
    path.join(tempRoot, "runtime.cjs"),
    `
      const runtime = require("@volcengine/search-sdk-js");
      if (typeof runtime.createSearchClient !== "function") throw new Error("missing createSearchClient");
      if (typeof runtime.SearchApiError !== "function") throw new Error("missing SearchApiError");
      if (typeof runtime.SearchTimeoutError !== "function") throw new Error("missing SearchTimeoutError");
      if (runtime.SearchCommonErrorCode.ApiKeyNotValid !== "ApiKeyNotValid") {
        throw new Error("missing SearchCommonErrorCode export");
      }
    `
  );

  runNode([path.join(tempRoot, "runtime.mjs")], tempRoot);
  runNode([path.join(tempRoot, "runtime.cjs")], tempRoot);

  // Exercise the ESM declaration entry, including the public generated request
  // types that consumers import from the package root.
  await writeFile(
    path.join(tempRoot, "consumer.mts"),
    `
      import { SearchApiError, SearchTimeoutError, createSearchClient } from "@volcengine/search-sdk-js";
      import type {
        CreateSearchClientOptions,
        SearchClient,
        SearchRequest,
        SearchRequestOptions
      } from "@volcengine/search-sdk-js";

      const apiKeyOptions: CreateSearchClientOptions = {
        apiKey: "test-api-key",
        timeout: 1000,
        fetch: async () => new Response("{}")
      };
      const accessKeyOptions: CreateSearchClientOptions = {
        accessKeyId: "test-access-key-id",
        secretAccessKey: "test-secret-access-key",
        timeout: 1000,
        fetch: async () => new Response("{}")
      };
      // @ts-expect-error apiKey cannot be mixed with AK/SK auth.
      const mixedAuthOptions: CreateSearchClientOptions = { apiKey: "test-api-key", accessKeyId: "test-access-key-id", secretAccessKey: "test-secret-access-key" };
      // @ts-expect-error secretKey is not a public createSearchClient option.
      const obsoleteSecretKeyOptions: CreateSearchClientOptions = { accessKeyId: "test-access-key-id", secretKey: "test-secret-key" };
      const client: SearchClient = createSearchClient(apiKeyOptions);
      const signedClient: SearchClient = createSearchClient(accessKeyOptions);
      const request: SearchRequest = {
        application: "app-1",
        scene_id: "scene-1",
        query: { text: "query" },
        dataset_id: "dataset-1",
        page_number: 1,
        page_size: 10
      };
      const requestOptions: SearchRequestOptions = { timeout: 500 };
      const error = new SearchApiError({ status: 400, message: "bad request" });
      const timeoutError = new SearchTimeoutError({ timeout: 500 });

      void client;
      void request;
      void requestOptions;
      void client.search(request, requestOptions);
      void signedClient.search(request, requestOptions);
      void mixedAuthOptions;
      void obsoleteSecretKeyOptions;
      void error;
      void timeoutError;
    `
  );

  // Exercise the CJS declaration entry separately, since package.json points
  // require consumers at dist/index.d.ts instead of dist/index.d.mts.
  await writeFile(
    path.join(tempRoot, "consumer.cts"),
    `
      import { SearchApiError, SearchTimeoutError, createSearchClient } from "@volcengine/search-sdk-js";

      const client = createSearchClient({
        apiKey: "test-api-key",
        timeout: 1000,
        fetch: async () => new Response("{}")
      });
      const signedClient = createSearchClient({
        accessKeyId: "test-access-key-id",
        secretAccessKey: "test-secret-access-key",
        timeout: 1000,
        fetch: async () => new Response("{}")
      });
      const error = new SearchApiError({ status: 400, message: "bad request" });
      const timeoutError = new SearchTimeoutError({ timeout: 500 });

      void client;
      void signedClient;
      void error;
      void timeoutError;
    `
  );

  await writeFile(
    path.join(tempRoot, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2020",
          module: "Node16",
          moduleResolution: "Node16",
          lib: ["ES2020", "DOM", "DOM.Iterable"],
          strict: true,
          skipLibCheck: true,
          noEmit: true
        },
        include: ["consumer.mts", "consumer.cts"]
      },
      null,
      2
    )
  );

  execFileSync(process.execPath, [tscBin, "-p", tempRoot], { stdio: "inherit" });
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}

const packOutput = execFileSync(npmBin, ["pack", "--dry-run", "--json"], {
  cwd: projectRoot,
  encoding: "utf8"
});

// The published package should contain only the intended public artifacts.
const packStart = packOutput.indexOf("[");
assert.notEqual(packStart, -1, "npm pack --dry-run --json did not return JSON");
const [pack] = JSON.parse(packOutput.slice(packStart));
const files = pack.files.map((file) => file.path).sort();
assert.deepEqual(files, [
  "LICENSE",
  "README.md",
  "dist/index.cjs",
  "dist/index.cjs.map",
  "dist/index.d.mts",
  "dist/index.d.ts",
  "dist/index.mjs",
  "dist/index.mjs.map",
  "package.json"
]);

function runNode(args, cwd) {
  execFileSync(process.execPath, args, {
    cwd,
    stdio: "inherit"
  });
}
