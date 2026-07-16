import { describe, expect, it } from "vitest";

import { parseArgs, resolveTargetVersion } from "../scripts/npm-publish.mjs";

function targetVersion(currentVersion: string, args: string[]) {
  return resolveTargetVersion(currentVersion, parseArgs(args));
}

describe("npm publish version bumps", () => {
  it.each([
    ["patch", "1.2.4"],
    ["minor", "1.3.0"],
    ["major", "2.0.0"]
  ])("creates a stable %s version without --preid", (bump, expected) => {
    expect(targetVersion("1.2.3", ["--bump", bump])).toBe(expected);
  });

  it.each([
    ["patch", "1.2.4-beta.0"],
    ["minor", "1.3.0-beta.0"],
    ["major", "2.0.0-beta.0"]
  ])("creates a beta %s version when --preid is provided", (bump, expected) => {
    expect(targetVersion("1.2.3", ["--bump", bump, "--preid", "beta"])).toBe(expected);
  });

  it("increments an existing beta with a prerelease bump", () => {
    expect(targetVersion("1.3.0-beta.0", ["--bump", "prerelease"])).toBe("1.3.0-beta.1");
  });
});
