import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  getDefaultBase,
  getDefaultBaseFromRepoName,
  getRepoNameFromRemoteUrl,
  normalizeBase,
  updateConfigBase,
} from "../../src/utils/base.js";

describe(normalizeBase, () => {
  it.each([
    ["/", "/"],
    ["my-repo", "/my-repo/"],
    ["/my-repo", "/my-repo/"],
    ["/my-repo/", "/my-repo/"],
    ["docs/my-repo", "/docs/my-repo/"],
    ["/my-repo/v2/", "/my-repo/v2/"],
  ])("should normalize %j to %j", (input, expected) => {
    expect(normalizeBase(input)).toBe(expected);
  });

  it.each([
    "",
    " ",
    " my-repo ",
    "/my repo/",
    "/my-repo?foo=1",
    "/my-repo#section",
    "https://example.com/",
    "//example.com/",
    "my-repo:8080",
    "/my-repo/../other/",
    "/my-repo/./other/",
    "/my//repo/",
    "\\my-repo\\",
    "/my-repo\n/",
  ])("should reject unsafe input %j", (input) => {
    expect(normalizeBase(input)).toBeNull();
  });
});

describe(getRepoNameFromRemoteUrl, () => {
  it.each([
    ["https://github.com/user/my-repo.git", "my-repo"],
    ["https://github.com/user/my-repo/", "my-repo"],
    ["http://github.com/user/my-repo", "my-repo"],
    ["git@github.com:user/my-repo.git", "my-repo"],
    ["ssh://git@github.com/user/my-repo.git", "my-repo"],
    ["git://github.com/user/my-repo.git", "my-repo"],
    ["/local/path/my-repo.git", "my-repo"],
    ["file:///local/path/my-repo.git", "my-repo"],
  ])("should extract the repository name from %j", (remoteUrl, expected) => {
    expect(getRepoNameFromRemoteUrl(remoteUrl)).toBe(expected);
  });

  it.each(["", "   ", ".git", "https://github.com/"])(
    "should return null for invalid remote %j",
    (remoteUrl) => {
      expect(getRepoNameFromRemoteUrl(remoteUrl)).toBeNull();
    },
  );
});

describe(getDefaultBaseFromRepoName, () => {
  it("should use the repository name path for a project page", () => {
    expect(getDefaultBaseFromRepoName("my-repo")).toBe("/my-repo/");
  });

  it("should use root for a GitHub user page", () => {
    expect(getDefaultBaseFromRepoName("user.github.io")).toBe("/");
    expect(getDefaultBaseFromRepoName("USER.GITHUB.IO")).toBe("/");
  });

  it("should fall back to root when the repository name cannot be used as a path", () => {
    expect(getDefaultBaseFromRepoName("my repo")).toBe("/");
  });
});

describe(getDefaultBase, () => {
  const createGitRepo = (
    dirName?: string,
    origin?: string,
  ): { dir: string; cleanup: () => void } => {
    const rootDir = mkdtempSync(path.join(tmpdir(), "create-base-test-"));
    const dir = dirName ? path.join(rootDir, dirName) : rootDir;

    if (dirName) mkdirSync(dir);

    execFileSync("git", ["init", "-q"], { cwd: dir });

    if (origin) execFileSync("git", ["remote", "add", "origin", origin], { cwd: dir });

    return {
      dir,
      cleanup: () => rmSync(rootDir, { recursive: true, force: true }),
    };
  };

  it("should use the origin remote repository name", () => {
    const { dir, cleanup } = createGitRepo(undefined, "git@github.com:user/my-repo.git");

    try {
      expect(getDefaultBase(dir)).toBe("/my-repo/");
    } finally {
      cleanup();
    }
  });

  it("should use root when the origin remote is a user page", () => {
    const { dir, cleanup } = createGitRepo(undefined, "https://github.com/user/user.github.io.git");

    try {
      expect(getDefaultBase(dir)).toBe("/");
    } finally {
      cleanup();
    }
  });

  it("should fall back to the directory basename without an origin remote", () => {
    const { dir, cleanup } = createGitRepo("my-repo");

    try {
      expect(getDefaultBase(dir)).toBe("/my-repo/");
    } finally {
      cleanup();
    }
  });
});

describe(updateConfigBase, () => {
  const createConfig = (content: string): { configPath: string; cleanup: () => void } => {
    const tempDir = mkdtempSync(path.join(tmpdir(), "create-base-test-"));
    const configPath = path.join(tempDir, "config.ts");

    writeFileSync(configPath, content, "utf-8");

    return {
      configPath,
      cleanup: () => rmSync(tempDir, { recursive: true, force: true }),
    };
  };

  it("should only replace the base line", () => {
    const { configPath, cleanup } = createConfig(
      [
        'import { defineUserConfig } from "vuepress";',
        "",
        "export default defineUserConfig({",
        '  base: "/",',
        "",
        '  lang: "en-US",',
        '  title: "Docs Demo",',
        "});",
        "",
      ].join("\n"),
    );

    try {
      updateConfigBase(configPath, "/my-repo/");

      expect(readFileSync(configPath, "utf-8")).toBe(
        [
          'import { defineUserConfig } from "vuepress";',
          "",
          "export default defineUserConfig({",
          '  base: "/my-repo/",',
          "",
          '  lang: "en-US",',
          '  title: "Docs Demo",',
          "});",
          "",
        ].join("\n"),
      );
    } finally {
      cleanup();
    }
  });

  it("should normalize the base before writing", () => {
    const { configPath, cleanup } = createConfig(
      'export default defineUserConfig({\n  base: "/",\n});\n',
    );

    try {
      updateConfigBase(configPath, "my-repo");

      expect(readFileSync(configPath, "utf-8")).toContain('  base: "/my-repo/",');
    } finally {
      cleanup();
    }
  });

  it("should reject an invalid base", () => {
    const { configPath, cleanup } = createConfig(
      'export default defineUserConfig({\n  base: "/",\n});\n',
    );

    try {
      expect(() => updateConfigBase(configPath, "/my repo/")).toThrow("Invalid base path");
    } finally {
      cleanup();
    }
  });

  it("should throw when the base line is missing", () => {
    const { configPath, cleanup } = createConfig(
      'export default defineUserConfig({\n  lang: "en-US",\n});\n',
    );

    try {
      expect(() => updateConfigBase(configPath, "/my-repo/")).toThrow('Can not find a `base: "/"`');
    } finally {
      cleanup();
    }
  });
});
