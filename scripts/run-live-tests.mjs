#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (process.env.SEARCH_NODE_SKIP_LIVE_TESTS === "1") {
  console.log("Skipping live API tests because SEARCH_NODE_SKIP_LIVE_TESTS=1.");
  process.exit(0);
}

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vitestBin = path.join(projectRoot, "node_modules", "vitest", "vitest.mjs");
const result = spawnSync(
  process.execPath,
  [vitestBin, "run", "--config", "vitest.live.config.ts"],
  {
    cwd: projectRoot,
    env: process.env,
    stdio: "inherit"
  }
);

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

if (result.signal) {
  console.error(`Live API tests terminated by signal ${result.signal}.`);
  process.exit(1);
}

process.exit(result.status ?? 1);
