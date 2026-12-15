import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { checkVuePressVersion } from "../../src/node/check/checkVuePressVersion.js";

const originalArgv = process.argv;

const createProject = (root: string, dependencies: Record<string, string> = {}): void => {
  mkdirSync(root, { recursive: true });
  writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ name: "test-project", dependencies }),
  );
};

const installMockPackage = (root: string, name: string, version = "2.0.0"): void => {
  const packageFolder = path.join(root, "node_modules", ...name.split("/"));

  mkdirSync(packageFolder, { recursive: true });
  writeFileSync(path.join(packageFolder, "package.json"), JSON.stringify({ name, version }));
};

const createValidProject = (root: string): void => {
  createProject(root, {
    vuepress: "2.0.0",
    "@vuepress/bundler-vite": "2.0.0",
  });
  installMockPackage(root, "vuepress");
  installMockPackage(root, "@vuepress/bundler-vite");
};

const runWithArgv = (argv: string[]): boolean => {
  process.argv = argv;

  return checkVuePressVersion();
};

const createFixture = (): { cleanup: () => void; root: string } => {
  const root = mkdtempSync(path.join(tmpdir(), "hope-check-vuepress-"));

  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});

  return {
    root,
    cleanup: (): void => {
      process.argv = originalArgv;
      vi.restoreAllMocks();
      rmSync(root, { recursive: true, force: true });
    },
  };
};

describe(checkVuePressVersion, () => {
  it("should work when sourceDir is omitted", () => {
    const { cleanup, root } = createFixture();

    try {
      createValidProject(root);
      vi.spyOn(process, "cwd").mockReturnValue(root);

      expect(runWithArgv(["node", "vuepress", "dev"])).toBe(true);
    } finally {
      cleanup();
    }
  });

  it("should report missing vuepress instead of crashing when sourceDir is omitted", () => {
    const { cleanup, root } = createFixture();

    try {
      createProject(root);
      vi.spyOn(process, "cwd").mockReturnValue(root);

      expect(runWithArgv(["node", "vuepress", "build"])).toBe(false);
    } finally {
      cleanup();
    }
  });

  it.each([
    ["sourceDir", ["docs"]],
    ["options before sourceDir", ["--debug", "docs"]],
    ["option with value before sourceDir", ["-c", "config.ts", "docs"]],
    ["inline option before sourceDir", ["--config=config.ts", "docs"]],
    ["options after sourceDir", ["docs", "--port", "8080"]],
  ])("should resolve the source folder with %s", (_, args) => {
    const { cleanup, root } = createFixture();

    try {
      const docs = path.join(root, "docs");

      createProject(root);
      createValidProject(docs);
      vi.spyOn(process, "cwd").mockReturnValue(root);

      expect(runWithArgv(["node", "vuepress", "dev", ...args])).toBe(true);
    } finally {
      cleanup();
    }
  });

  it("should fall back to cwd for programmatic usage", () => {
    const { cleanup, root } = createFixture();

    try {
      createValidProject(root);
      vi.spyOn(process, "cwd").mockReturnValue(root);

      expect(runWithArgv(["node", "vitest", "run"])).toBe(true);
    } finally {
      cleanup();
    }
  });
});
