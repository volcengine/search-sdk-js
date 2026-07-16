#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import readline from "node:readline/promises";

const EXPECTED_REGISTRY = "https://registry.npmjs.org/";
const DEFAULT_PRERELEASE_ID = "beta";

const scriptPath = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(scriptPath), "..");
const packageJsonPath = path.join(projectRoot, "package.json");
const packageLockPath = path.join(projectRoot, "package-lock.json");
const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`\nRelease failed: ${message}`);
    process.exitCode = 1;
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  if (!existsSync(packageLockPath)) {
    throw new Error("package-lock.json is required so release versions stay locked.");
  }

  const packageJson = readPackageJson();
  const targetVersion = resolveTargetVersion(packageJson.version, options);
  const npmTag = options.tag ?? (isPrerelease(targetVersion) ? DEFAULT_PRERELEASE_ID : "latest");
  const gitTag = `v${targetVersion}`;
  const upstream = resolveGitUpstream();

  logSummary({
    packageName: packageJson.name,
    currentVersion: packageJson.version,
    targetVersion,
    npmTag,
    upstream,
    dryRun: options.dryRun
  });

  ensureCleanTrackedWorktree();
  ensureRegistry();
  ensureNpmLogin();
  ensureGitTagAvailable(gitTag);
  ensureNpmVersionAvailable(packageJson.name, targetVersion);

  if (options.dryRun) {
    log(`Dry run: would run npm version ${targetVersion} --no-git-tag-version`);
    log(`Dry run: would sync gen:openapi npmVersion to ${targetVersion}`);
    run("npm", ["run", "gen:openapi"]);
    run("npm", ["run", "verify"]);
    ensureCleanTrackedWorktree("Dry run changed tracked files");
    log(`Dry run: would commit package.json, package-lock.json, and src/generated as "chore: release ${gitTag}"`);
    log(`Dry run: would create git tag ${gitTag}`);
    log(`Dry run: would publish ${packageJson.name}@${targetVersion} with dist-tag ${npmTag}`);
    log(`Dry run: would push HEAD to ${upstream.remote}/${upstream.branch}`);
    log(`Dry run: would push git tag ${gitTag} to ${upstream.remote}`);
    log("Dry run complete. No tracked files were changed and no package was published.");
    return;
  }

  await confirmRelease({
    packageName: packageJson.name,
    targetVersion,
    npmTag,
    yes: options.yes
  });

  run("npm", ["version", targetVersion, "--no-git-tag-version"]);
  syncOpenApiGeneratorVersion(targetVersion);
  run("npm", ["run", "gen:openapi"]);
  run("npm", ["run", "verify"]);
  run("git", ["add", "package.json", "package-lock.json", "src/generated"]);
  run("git", ["commit", "-m", `chore: release ${gitTag}`]);
  run("git", ["tag", gitTag]);
  run("npm", ["publish", "--tag", npmTag]);
  verifyPublishedPackage(packageJson.name, targetVersion);
  smokeTestPublishedPackage(packageJson.name, targetVersion);
  pushReleaseRefs(upstream, gitTag);

  log(`Published ${packageJson.name}@${targetVersion} with dist-tag ${npmTag}.`);
}

function parseArgs(args) {
  const options = {
    bump: undefined,
    version: undefined,
    preid: DEFAULT_PRERELEASE_ID,
    preidProvided: false,
    tag: undefined,
    yes: false,
    dryRun: false,
    help: false
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    switch (arg) {
      case "--bump":
        options.bump = readOptionValue(args, ++index, "--bump");
        break;
      case "--version":
        options.version = readOptionValue(args, ++index, "--version");
        break;
      case "--preid":
        options.preid = readOptionValue(args, ++index, "--preid");
        options.preidProvided = true;
        break;
      case "--tag":
        options.tag = readOptionValue(args, ++index, "--tag");
        break;
      case "--yes":
        options.yes = true;
        break;
      case "--dry-run":
        options.dryRun = true;
        break;
      case "--help":
      case "-h":
        options.help = true;
        break;
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (options.help) return options;
  if (options.bump && options.version) {
    throw new Error("Use either --bump or --version, not both.");
  }
  if (!options.bump && !options.version) {
    throw new Error("Provide --bump patch|minor|major|prerelease or --version X.Y.Z.");
  }
  if (options.bump && !["patch", "minor", "major", "prerelease"].includes(options.bump)) {
    throw new Error("--bump must be one of patch, minor, major, or prerelease.");
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(options.preid)) {
    throw new Error("--preid must contain only npm prerelease identifier characters.");
  }

  return options;
}

function readOptionValue(args, index, optionName) {
  const value = args[index];
  if (!value || value.startsWith("--")) {
    throw new Error(`${optionName} requires a value.`);
  }
  return value;
}

function printHelp() {
  console.log(`Publish @volcengine/search-sdk-js to the internal npm registry.

Successful releases push the release commit and git tag to the configured upstream.

Usage:
  npm run release:npm -- --bump patch [--preid beta] [--tag beta] [--yes]
  npm run release:npm -- --bump minor [--preid beta] [--tag beta] [--yes]
  npm run release:npm -- --bump major [--preid beta] [--tag beta] [--yes]
  npm run release:npm -- --bump prerelease [--preid beta] [--tag beta] [--yes]
  npm run release:npm -- --version X.Y.Z [--tag latest] [--yes]
  npm run release:npm:dry-run -- --bump patch

Options:
  --bump patch|minor|major|prerelease  Compute the next version from package.json.
  --version X.Y.Z[-pre.N]              Publish an explicit version.
  --preid <id>                         Publish a prerelease for the selected bump. Defaults to beta for prerelease bumps.
  --tag <tag>                          npm dist-tag. Defaults to latest, or beta for prereleases.
  --yes                                Skip the interactive publish confirmation.
  --dry-run                            Run checks and local verification without mutating tracked files or pushing.
  --help                               Show this help.
`);
}

function readPackageJson() {
  return JSON.parse(readFileSync(packageJsonPath, "utf8"));
}

function resolveTargetVersion(currentVersion, options) {
  if (!parseVersion(currentVersion)) {
    throw new Error(`package.json version is not supported: ${currentVersion}`);
  }

  if (options.version) {
    if (!parseVersion(options.version)) {
      throw new Error(`--version must be a valid semver version: ${options.version}`);
    }
    return options.version;
  }

  return incrementVersion(currentVersion, options.bump, options.preid, options.preidProvided);
}

function incrementVersion(version, bump, preid, preidProvided = false) {
  const parsed = parseVersion(version);
  if (!parsed) {
    throw new Error(`Invalid current version: ${version}`);
  }

  const next = {
    major: parsed.major,
    minor: parsed.minor,
    patch: parsed.patch,
    prerelease: []
  };

  if (bump === "major") {
    next.major += 1;
    next.minor = 0;
    next.patch = 0;
  } else if (bump === "minor") {
    next.minor += 1;
    next.patch = 0;
  } else if (bump === "patch") {
    next.patch += 1;
  } else if (bump === "prerelease") {
    if (parsed.prerelease.length === 0) {
      next.patch += 1;
      next.prerelease = [preid, "0"];
    } else if (parsed.prerelease[0] === preid) {
      next.prerelease = incrementPrerelease(parsed.prerelease);
    } else {
      next.prerelease = [preid, "0"];
    }
  } else {
    throw new Error(`Unsupported bump: ${bump}`);
  }

  if (preidProvided && bump !== "prerelease") {
    next.prerelease = [preid, "0"];
  }

  return formatVersion(next);
}

function parseVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(version);
  if (!match) return null;

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : []
  };
}

function formatVersion(version) {
  const base = `${version.major}.${version.minor}.${version.patch}`;
  return version.prerelease.length > 0 ? `${base}-${version.prerelease.join(".")}` : base;
}

function incrementPrerelease(parts) {
  const next = [...parts];
  const last = next[next.length - 1];
  if (/^\d+$/.test(last)) {
    next[next.length - 1] = String(Number(last) + 1);
  } else {
    next.push("0");
  }
  return next;
}

function isPrerelease(version) {
  const parsed = parseVersion(version);
  return parsed ? parsed.prerelease.length > 0 : false;
}

function logSummary({ packageName, currentVersion, targetVersion, npmTag, upstream, dryRun }) {
  log(`Package: ${packageName}`);
  log(`Current version: ${currentVersion}`);
  log(`Target version: ${targetVersion}`);
  log(`npm dist-tag: ${npmTag}`);
  log(`Git upstream: ${upstream.remote}/${upstream.branch}`);
  log(`Mode: ${dryRun ? "dry-run" : "publish"}`);
}

function ensureCleanTrackedWorktree(message = "Tracked worktree must be clean before release") {
  const result = runCapture("git", ["status", "--porcelain", "--untracked-files=no"]);
  if (result.stdout.trim() !== "") {
    throw new Error(`${message}:\n${result.stdout.trim()}`);
  }
}

function ensureRegistry() {
  const registry = runCapture("npm", ["config", "get", "registry"]).stdout.trim();
  if (normalizeRegistry(registry) !== EXPECTED_REGISTRY) {
    throw new Error(`npm registry must be ${EXPECTED_REGISTRY}, got ${registry || "<empty>"}`);
  }
}

function normalizeRegistry(registry) {
  return registry.endsWith("/") ? registry : `${registry}/`;
}

function ensureNpmLogin() {
  const user = runCapture("npm", ["whoami"]).stdout.trim();
  log(`npm user: ${user}`);
}

function resolveGitUpstream() {
  runCapture("git", ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);

  const branch = runCapture("git", ["branch", "--show-current"]).stdout.trim();
  if (!branch) {
    throw new Error("Current git checkout is detached; release requires a branch with an upstream.");
  }

  const remote = runCapture("git", ["config", `branch.${branch}.remote`]).stdout.trim();
  const mergeRef = runCapture("git", ["config", `branch.${branch}.merge`]).stdout.trim();
  const upstreamBranch = mergeRef.replace(/^refs\/heads\//, "");
  if (!remote || !upstreamBranch || upstreamBranch === mergeRef) {
    throw new Error(`Could not resolve upstream for branch ${branch}.`);
  }

  return {
    branch: upstreamBranch,
    localBranch: branch,
    remote
  };
}

function ensureGitTagAvailable(gitTag) {
  const result = runCapture("git", ["tag", "--list", gitTag]);
  if (result.stdout.trim() === gitTag) {
    throw new Error(`git tag already exists: ${gitTag}`);
  }
}

function ensureNpmVersionAvailable(packageName, version) {
  const spec = `${packageName}@${version}`;
  const result = runCapture("npm", ["view", spec, "version"], { allowFailure: true });
  if (result.status === 0) {
    throw new Error(`npm version already exists: ${spec}`);
  }

  const output = `${result.stdout}\n${result.stderr}`;
  if (!/(E404|404|not found|No match found)/i.test(output)) {
    throw new Error(`Could not confirm ${spec} is unpublished:\n${output.trim()}`);
  }

  log(`npm version is available: ${spec}`);
}

async function confirmRelease({ packageName, targetVersion, npmTag, yes }) {
  if (yes) return;
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Refusing to publish non-interactively without --yes.");
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  try {
    const answer = await rl.question(
      `Publish ${packageName}@${targetVersion} with dist-tag ${npmTag}?\nType y to continue: `
    );
    if (!["y", "yes"].includes(answer.trim().toLowerCase())) {
      throw new Error("Publish confirmation was not accepted.");
    }
  } finally {
    rl.close();
  }
}

function syncOpenApiGeneratorVersion(version) {
  const packageJson = readPackageJson();
  const script = packageJson.scripts?.["gen:openapi"];
  if (typeof script !== "string") {
    throw new Error("package.json is missing scripts.gen:openapi.");
  }
  if (!/npmVersion=[^,\s]+/.test(script)) {
    throw new Error("scripts.gen:openapi does not contain npmVersion=...");
  }

  packageJson.scripts["gen:openapi"] = script.replace(/npmVersion=[^,\s]+/, `npmVersion=${version}`);
  writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`);
}

function verifyPublishedPackage(packageName, version) {
  const publishedVersion = runCapture("npm", ["view", `${packageName}@${version}`, "version"]).stdout.trim();
  if (publishedVersion !== version) {
    throw new Error(`Published version check returned ${publishedVersion || "<empty>"}, expected ${version}`);
  }
  run("npm", ["view", packageName, "dist-tags"]);
}

function smokeTestPublishedPackage(packageName, version) {
  const tempRoot = mkdtempSync(path.join(tmpdir(), "search-sdk-js-release-smoke-"));
  try {
    run("npm", ["init", "-y"], { cwd: tempRoot });
    run("npm", ["install", `${packageName}@${version}`], { cwd: tempRoot });
    run(process.execPath, [
      "-e",
      `const runtime = require(${JSON.stringify(packageName)});
if (typeof runtime.createSearchClient !== "function") throw new Error("missing createSearchClient");
console.log("CJS smoke test passed");`
    ], { cwd: tempRoot });
    run(process.execPath, [
      "--input-type=module",
      "-e",
      `const runtime = await import(${JSON.stringify(packageName)});
if (typeof runtime.createSearchClient !== "function") throw new Error("missing createSearchClient");
console.log("ESM smoke test passed");`
    ], { cwd: tempRoot });
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

function pushReleaseRefs(upstream, gitTag) {
  run("git", ["push", upstream.remote, `HEAD:${upstream.branch}`]);
  run("git", ["push", upstream.remote, gitTag]);
}

function run(command, args, options = {}) {
  const display = commandLine(command, args);
  log(`$ ${display}`);
  const result = spawnSync(resolveCommand(command), args, {
    cwd: options.cwd ?? projectRoot,
    env: process.env,
    stdio: "inherit",
    encoding: "utf8"
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${display}`);
  }
}

function runCapture(command, args, options = {}) {
  const result = spawnSync(resolveCommand(command), args, {
    cwd: options.cwd ?? projectRoot,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8"
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(`Command failed (${result.status}): ${commandLine(command, args)}\n${result.stderr.trim()}`);
  }

  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? ""
  };
}

function resolveCommand(command) {
  if (command === "npm") return npmBin;
  return command;
}

function commandLine(command, args) {
  return [resolveCommand(command), ...args.map(formatArg)].join(" ");
}

function formatArg(arg) {
  return /\s/.test(arg) ? JSON.stringify(arg) : arg;
}

function log(message) {
  console.log(`[npm-publish] ${message}`);
}

export { incrementVersion, parseArgs, resolveTargetVersion };
