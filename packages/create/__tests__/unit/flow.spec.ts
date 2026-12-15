import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { parse } from "jsonc-parser";
import type { ParseError } from "jsonc-parser";
import { describe, expect, it, vi } from "vitest";

import type { ProjectOptions } from "../../src/flow.js";
import { addProject, createProject } from "../../src/flow.js";
import { en } from "../../src/i18n/en.js";

const promptInputs = vi.hoisted(() => [] as string[]);

// oxlint-disable-next-line vitest/prefer-import-in-mock
vi.mock("@inquirer/prompts", () => ({
  confirm: vi.fn<() => Promise<void>>(),
  input: vi.fn<() => Promise<string>>(() => Promise.resolve(promptInputs.shift() ?? "")),
  select: vi.fn<() => Promise<void>>(),
}));

const parseJsonc = (content: string): unknown => {
  const errors: ParseError[] = [];
  const parsed: unknown = parse(content, errors, { allowTrailingComma: true });

  expect(errors).toStrictEqual([]);

  return parsed;
};

const setupTempProject = (): { cwd: string; cleanup: () => void } => {
  const cwd = mkdtempSync(path.join(tmpdir(), "create-flow-"));
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  promptInputs.length = 0;

  return {
    cwd,
    cleanup: (): void => {
      log.mockRestore();
      warn.mockRestore();
      rmSync(cwd, { force: true, recursive: true });
    },
  };
};

const getOptions = (cwd: string, targetDir = "docs"): ProjectOptions => ({
  cwd,
  targetDir,
  lang: "en",
  locale: en,
  packageManager: "pnpm",
  bundler: "vite",
  preset: "docs",
});

describe("project flows", () => {
  it("does not write any file when tsconfig parsing fails during add", async () => {
    const { cwd, cleanup } = setupTempProject();

    try {
      const packageJsonPath = path.join(cwd, "package.json");
      const tsconfigPath = path.join(cwd, "tsconfig.json");
      const pnpmWorkspacePath = path.join(cwd, "pnpm-workspace.yaml");
      const packageJson = '{\n  "name": "demo",\n  "version": "1.0.0"\n}\n';
      const tsconfig = '{ "compilerOptions": { "strict": true }';

      writeFileSync(packageJsonPath, packageJson);
      writeFileSync(tsconfigPath, tsconfig);

      const generateTemplate = vi.fn<() => Promise<void>>(() => Promise.resolve());
      const postAction = vi.fn<() => Promise<void>>(() => Promise.resolve());

      await expect(addProject(getOptions(cwd), { generateTemplate, postAction })).rejects.toThrow(
        /Failed to parse .*tsconfig\.json/u,
      );

      expect(readFileSync(packageJsonPath, "utf-8")).toBe(packageJson);
      expect(readFileSync(tsconfigPath, "utf-8")).toBe(tsconfig);
      expect(existsSync(pnpmWorkspacePath)).toBe(false);
      expect(generateTemplate).not.toHaveBeenCalled();
      expect(postAction).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });

  it("does not write any file when package.json parsing fails during add", async () => {
    const { cwd, cleanup } = setupTempProject();

    try {
      const packageJsonPath = path.join(cwd, "package.json");
      const tsconfigPath = path.join(cwd, "tsconfig.json");
      const pnpmWorkspacePath = path.join(cwd, "pnpm-workspace.yaml");
      const packageJson = '{ "name": "demo",';
      const tsconfig = '{\n  // Keep me\n  "compilerOptions": { "strict": true, },\n}\n';

      writeFileSync(packageJsonPath, packageJson);
      writeFileSync(tsconfigPath, tsconfig);

      const generateTemplate = vi.fn<() => Promise<void>>(() => Promise.resolve());
      const postAction = vi.fn<() => Promise<void>>(() => Promise.resolve());

      await expect(addProject(getOptions(cwd), { generateTemplate, postAction })).rejects.toThrow(
        /Failed to parse .*package\.json/u,
      );

      expect(readFileSync(packageJsonPath, "utf-8")).toBe(packageJson);
      expect(readFileSync(tsconfigPath, "utf-8")).toBe(tsconfig);
      expect(existsSync(pnpmWorkspacePath)).toBe(false);
      expect(generateTemplate).not.toHaveBeenCalled();
      expect(postAction).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });

  it.skipIf(process.platform === "win32")(
    "rolls back written files when writing tsconfig fails during add",
    async () => {
      const { cwd, cleanup } = setupTempProject();

      try {
        const packageJsonPath = path.join(cwd, "package.json");
        const tsconfigPath = path.join(cwd, "tsconfig.json");
        const pnpmWorkspacePath = path.join(cwd, "pnpm-workspace.yaml");
        const packageJson = '{\n  "name": "demo",\n  "version": "1.0.0"\n}\n';

        writeFileSync(packageJsonPath, packageJson);
        symlinkSync(path.join(cwd, "missing", "tsconfig.json"), tsconfigPath);

        const generateTemplate = vi.fn<() => Promise<void>>(() => Promise.resolve());
        const postAction = vi.fn<() => Promise<void>>(() => Promise.resolve());

        await expect(addProject(getOptions(cwd), { generateTemplate, postAction })).rejects.toThrow(
          /ENOENT/u,
        );

        expect(readFileSync(packageJsonPath, "utf-8")).toBe(packageJson);
        expect(existsSync(pnpmWorkspacePath)).toBe(false);
        expect(existsSync(tsconfigPath)).toBe(false);
        expect(generateTemplate).not.toHaveBeenCalled();
        expect(postAction).not.toHaveBeenCalled();
      } finally {
        cleanup();
      }
    },
  );

  it("writes all files and preserves JSONC in the add flow", async () => {
    const { cwd, cleanup } = setupTempProject();

    try {
      const packageJsonPath = path.join(cwd, "package.json");
      const tsconfigPath = path.join(cwd, "tsconfig.json");
      const pnpmWorkspacePath = path.join(cwd, "pnpm-workspace.yaml");
      const packageJson = `{
    "name": "demo",
    "version": "1.0.0",
    "dependencies": {
      "vue": "^3.5.0"
    }
  }
  `;
      const tsconfig = `{
    // Keep this comment
    "compilerOptions": {
      "strict": true,
      "module": "ESNext",
    },
    "include": ["existing/**/*.ts",],
  }
  `;

      writeFileSync(packageJsonPath, packageJson);
      writeFileSync(tsconfigPath, tsconfig);

      const calls: string[] = [];
      const generateTemplate = vi.fn<() => Promise<void>>(() => {
        expect(readFileSync(packageJsonPath, "utf-8")).toContain(
          '"docs:dev": "vuepress-vite dev docs"',
        );
        expect(readFileSync(tsconfigPath, "utf-8")).toContain("// Keep this comment");

        calls.push("generateTemplate");

        return Promise.resolve();
      });
      const postAction = vi.fn<() => Promise<void>>(() => {
        calls.push("postAction");

        return Promise.resolve();
      });

      await addProject(getOptions(cwd), { generateTemplate, postAction });

      const updatedPackageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8")) as Record<
        string,
        unknown
      >;
      const updatedTsConfig = parseJsonc(readFileSync(tsconfigPath, "utf-8"));

      expect(updatedPackageJson).toMatchObject({
        name: "demo",
        version: "1.0.0",
        dependencies: { vue: "^3.5.0" },
        scripts: { "docs:dev": "vuepress-vite dev docs" },
      });
      expect(updatedTsConfig).toStrictEqual({
        compilerOptions: {
          strict: true,
          module: "NodeNext",
          moduleResolution: "NodeNext",
        },
        include: ["existing/**/*.ts", "docs/.vuepress/**/*.ts", "docs/.vuepress/**/*.vue"],
      });
      expect(readFileSync(tsconfigPath, "utf-8")).toContain("// Keep this comment");
      expect(readFileSync(pnpmWorkspacePath, "utf-8")).toBe("allowBuilds:\n  esbuild: true\n");
      expect(calls).toStrictEqual(["generateTemplate", "postAction"]);
    } finally {
      cleanup();
    }
  });

  it("creates both package.json and tsconfig.json in the create flow", async () => {
    const { cwd, cleanup } = setupTempProject();

    try {
      const projectDir = path.join(cwd, "my-docs");
      const projectPackageJsonPath = path.join(projectDir, "package.json");
      const projectTsconfigPath = path.join(projectDir, "tsconfig.json");

      mkdirSync(projectDir);
      promptInputs.push("my-docs", "My docs", "1.2.3", "MIT");

      const generateTemplate = vi.fn<() => Promise<void>>(() => Promise.resolve());
      const postAction = vi.fn<() => Promise<void>>(() => Promise.resolve());

      await createProject(getOptions(cwd, "my-docs"), { generateTemplate, postAction });

      const projectPackageJson = JSON.parse(
        readFileSync(projectPackageJsonPath, "utf-8"),
      ) as Record<string, unknown>;

      expect(projectPackageJson).toMatchObject({
        name: "my-docs",
        description: "My docs",
        version: "1.2.3",
        license: "MIT",
        type: "module",
        scripts: { "docs:dev": "vuepress-vite dev src" },
      });
      expect(JSON.parse(readFileSync(projectTsconfigPath, "utf-8"))).toStrictEqual({
        compilerOptions: {
          module: "NodeNext",
          moduleResolution: "NodeNext",
          target: "ES2022",
        },
        include: ["src/.vuepress/**/*.ts", "src/.vuepress/**/*.vue"],
        exclude: ["node_modules"],
      });
      expect(readFileSync(path.join(projectDir, "pnpm-workspace.yaml"), "utf-8")).toBe(
        "allowBuilds:\n  esbuild: true\n",
      );
      expect(generateTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          cwd: projectDir,
          targetDir: "src",
          packageManager: "pnpm",
          preset: "docs",
        }),
      );
      expect(postAction).toHaveBeenCalledWith({
        lang: "en",
        locale: en,
        packageManager: "pnpm",
        cwd: projectDir,
      });
    } finally {
      cleanup();
    }
  });
});
