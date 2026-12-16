import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { en } from "../../src/i18n/en.js";
import { createPackageJson } from "../../src/packageJson.js";

const mocks = vi.hoisted(() => ({
  pnpmVersion: "10.30.0",
}));

vi.mock(import("node:child_process"), (): Record<string, unknown> => ({
  execSync: (command: string): string =>
    command.startsWith("pnpm ") ? `${mocks.pnpmVersion}\n` : "4.9.1\n",
}));

vi.mock(import("@inquirer/prompts"), (): Record<string, unknown> => ({
  input: ({ default: defaultValue }: { default?: string }): Promise<string> =>
    Promise.resolve(defaultValue ?? ""),
  select: vi.fn<() => Promise<never>>(),
}));

const withProject = async (
  packageManager: "npm" | "pnpm" | "yarn",
  run: (packageJson: Record<string, unknown>) => void,
  packageJson: Record<string, unknown> | null = null,
  source = "src",
): Promise<void> => {
  const cwd = mkdtempSync(path.join(tmpdir(), "create-package-json-"));

  try {
    if (packageJson) {
      writeFileSync(path.join(cwd, "package.json"), `${JSON.stringify(packageJson)}\n`, {
        encoding: "utf-8",
      });
    }

    await createPackageJson({
      cwd,
      source,
      packageManager,
      locale: en,
      bundler: "vite",
    });

    const content = JSON.parse(
      readFileSync(path.join(cwd, "package.json"), { encoding: "utf-8" }),
    ) as Record<string, unknown>;

    run(content);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
};

describe(createPackageJson, () => {
  it("writes the local package manager version for a new Yarn project", async () => {
    await withProject("yarn", (packageJson) => {
      expect(packageJson).toMatchObject({ packageManager: "yarn@4.9.1" });
    });
  });

  it("writes the local package manager version for a new pnpm project", async () => {
    await withProject("pnpm", (packageJson) => {
      expect(packageJson).toMatchObject({ packageManager: "pnpm@10.30.0" });
    });
  });

  it("preserves pnpm prerelease and build metadata for a new project", async () => {
    mocks.pnpmVersion = "12.0.0-rc.1+sha512.abcdef";

    try {
      await withProject("pnpm", (packageJson) => {
        expect(packageJson).toMatchObject({
          packageManager: "pnpm@12.0.0-rc.1+sha512.abcdef",
        });
      });
    } finally {
      mocks.pnpmVersion = "10.30.0";
    }
  });

  it("adds packageManager to an existing Yarn project without one", async () => {
    await withProject(
      "yarn",
      (packageJson) => {
        expect(packageJson).toMatchObject({ packageManager: "yarn@4.9.1" });
      },
      { name: "test-project", version: "1.0.0" },
    );
  });

  it("keeps an existing packageManager field", async () => {
    await withProject(
      "yarn",
      (packageJson) => {
        expect(packageJson).toMatchObject({ packageManager: "yarn@4.0.0" });
      },
      { name: "test-project", version: "1.0.0", packageManager: "yarn@4.0.0" },
    );
  });

  it("does not write packageManager for npm", async () => {
    await withProject("npm", (packageJson) => {
      expect(packageJson).not.toHaveProperty("packageManager");
    });
  });

  it("keeps default scripts unquoted", async () => {
    await withProject("pnpm", (packageJson) => {
      expect(packageJson.scripts).toStrictEqual({
        "docs:build": "vuepress-vite build src",
        "docs:clean-dev": "vuepress-vite dev src --clean-cache",
        "docs:dev": "vuepress-vite dev src",
        "docs:update-package": "pnpm dlx vp-update",
      });
    });
  });

  it("quotes target directories containing spaces in scripts", async () => {
    await withProject(
      "pnpm",
      (packageJson) => {
        expect(packageJson.scripts).toStrictEqual({
          "docs:build": 'vuepress-vite build "my docs"',
          "docs:clean-dev": 'vuepress-vite dev "my docs" --clean-cache',
          "docs:dev": 'vuepress-vite dev "my docs"',
          "docs:update-package": "pnpm dlx vp-update",
        });
      },
      null,
      "my docs",
    );
  });

  it("keeps nested target directories as POSIX paths in scripts", async () => {
    await withProject(
      "pnpm",
      (packageJson) => {
        expect(packageJson.scripts).toStrictEqual({
          "docs:build": 'vuepress-vite build "my docs/site"',
          "docs:clean-dev": 'vuepress-vite dev "my docs/site" --clean-cache',
          "docs:dev": 'vuepress-vite dev "my docs/site"',
          "docs:update-package": "pnpm dlx vp-update",
        });
      },
      null,
      String.raw`my docs\site`,
    );
  });
});
