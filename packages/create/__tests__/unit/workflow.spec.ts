import { execSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { getWorkflowContent } from "../../src/config/workflow.js";
import { en } from "../../src/i18n/en.js";

vi.mock(import("node:child_process"), (): Record<string, unknown> => ({
  execSync: vi.fn<() => string>(() => "main\n"),
  spawnSync: () => ({ status: 1 }),
}));

const getStepBlock = (workflow: string, name: string): string => {
  const lines = workflow.split("\n");
  const start = lines.findIndex((line) => line.trim() === `- name: ${name}`);

  expect(start).toBeGreaterThanOrEqual(0);

  const stepIndent = lines[start].search(/\S/u);
  let end = lines.length;

  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index];

    if (line.trim() === "") continue;

    if (line.search(/\S/u) <= stepIndent) {
      end = index;
      break;
    }
  }

  return lines.slice(start, end).join("\n");
};

const getStepInputs = (step: string): Record<string, string> => {
  const lines = step.split("\n");
  const withIndex = lines.findIndex((line) => line.trim() === "with:");

  expect(withIndex).toBeGreaterThanOrEqual(0);

  const withIndent = lines[withIndex].search(/\S/u);
  const inputs: Record<string, string> = {};

  for (const line of lines.slice(withIndex + 1)) {
    if (line.trim() === "") continue;

    if (line.search(/\S/u) <= withIndent) break;

    const match = /^\s*(?<key>[^:\s]+):\s*(?<value>.+?)\s*$/u.exec(line);

    if (match?.groups) {
      const { key, value } = match.groups;

      inputs[key] = value.replace(/^(?<quote>['"])(?<value>.*)\k<quote>$/u, "$<value>");
    }
  }

  return inputs;
};

const VERSION_PATTERN =
  /^(?:[~^]|>=)?(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)(?:-[0-9A-Za-z.-]+)?$/u;

const parseVersion = (version: string | undefined): [number, number, number] => {
  if (!version) throw new Error("pnpm/setup@v3 is missing a version input");

  const match = VERSION_PATTERN.exec(version);

  if (!match?.groups) throw new Error(`Invalid semver version or range: ${version}`);

  const { major, minor, patch } = match.groups;

  return [Number(major), Number(minor), Number(patch)];
};

const createProject = (packageManager: string): string => {
  const cwd = mkdtempSync(path.join(tmpdir(), "create-workflow-"));

  writeFileSync(path.join(cwd, "package.json"), `${JSON.stringify({ packageManager })}\n`, {
    encoding: "utf-8",
  });

  return cwd;
};

describe(getWorkflowContent, () => {
  it("sets up pnpm with pnpm/setup and a supported explicit version", () => {
    const workflow = getWorkflowContent("pnpm", process.cwd(), "src", en);
    const setupStep = getStepBlock(workflow, en.workflow.setupPnpm);
    const inputs = getStepInputs(setupStep);

    expect(setupStep).toContain("uses: pnpm/setup@v3");
    expect(setupStep).not.toContain("pnpm/action-setup");
    expect(inputs.install).toBe("false");

    const [major] = parseVersion(inputs.version);

    expect(major).toBeGreaterThanOrEqual(11);
  });

  it("never uses corepack", () => {
    for (const packageManager of ["npm", "yarn", "pnpm"] as const) {
      const workflow = getWorkflowContent(packageManager, process.cwd(), "src", en);

      expect(workflow).not.toContain("corepack");
    }
  });

  it("uses pnpm install --frozen-lockfile", () => {
    const workflow = getWorkflowContent("pnpm", process.cwd(), "src", en);
    const installStep = getStepBlock(workflow, en.workflow.install);

    expect(installStep).toContain("pnpm install --frozen-lockfile");
    expect(installStep).not.toContain("pnpm ci");
  });

  it("uses pnpm/action-setup for pnpm versions below 11", () => {
    const cwd = createProject("pnpm@10.30.0");

    try {
      const workflow = getWorkflowContent("pnpm", cwd, "src", en);
      const setupStep = getStepBlock(workflow, en.workflow.setupPnpm);
      const inputs = getStepInputs(setupStep);
      const installStep = getStepBlock(workflow, en.workflow.install);

      expect(setupStep).toContain("uses: pnpm/action-setup@v6");
      expect(setupStep).not.toContain("pnpm/setup");
      expect(inputs.version).toBe("10.30.0");
      expect(inputs.run_install).toBe("false");
      expect(inputs).not.toHaveProperty("install");
      expect(installStep).toContain("pnpm install --frozen-lockfile");
      expect(installStep).not.toContain("pnpm ci");
      expect(workflow).not.toContain("corepack");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it.each<[string]>([["11.0.0"], ["12.28.0"]])(
    "uses pnpm/setup with the exact version for pnpm %s",
    (version) => {
      const cwd = createProject(`pnpm@${version}`);

      try {
        const workflow = getWorkflowContent("pnpm", cwd, "src", en);
        const setupStep = getStepBlock(workflow, en.workflow.setupPnpm);
        const inputs = getStepInputs(setupStep);

        expect(setupStep).toContain("uses: pnpm/setup@v3");
        expect(setupStep).not.toContain("pnpm/action-setup");
        expect(inputs.version).toBe(version);
        expect(inputs.install).toBe("false");
      } finally {
        rmSync(cwd, { recursive: true, force: true });
      }
    },
  );

  it("strips pnpm build metadata from the packageManager version", () => {
    const cwd = createProject("pnpm@10.30.0+sha512.abcdef");

    try {
      const workflow = getWorkflowContent("pnpm", cwd, "src", en);
      const setupStep = getStepBlock(workflow, en.workflow.setupPnpm);
      const inputs = getStepInputs(setupStep);

      expect(setupStep).toContain("uses: pnpm/action-setup@v6");
      expect(inputs.version).toBe("10.30.0");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("keeps pnpm prerelease versions from the packageManager field", () => {
    const cwd = createProject("pnpm@12.0.0-rc.1");

    try {
      const workflow = getWorkflowContent("pnpm", cwd, "src", en);
      const setupStep = getStepBlock(workflow, en.workflow.setupPnpm);
      const inputs = getStepInputs(setupStep);

      expect(setupStep).toContain("uses: pnpm/setup@v3");
      expect(inputs.version).toBe("12.0.0-rc.1");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("uses npm ci without setting up another package manager", () => {
    const workflow = getWorkflowContent("npm", process.cwd(), "src", en);
    const installStep = getStepBlock(workflow, en.workflow.install);

    expect(workflow).not.toContain("pnpm/setup");
    expect(workflow).not.toContain(en.workflow.setupYarn);
    expect(installStep).toContain("npm ci");
  });

  it("installs Yarn 1 and uses its frozen lockfile", () => {
    const cwd = createProject("yarn@1.22.22");

    try {
      const workflow = getWorkflowContent("yarn", cwd, "src", en);
      const installStep = getStepBlock(workflow, en.workflow.install);

      expect(workflow).toContain("npm install -g yarn@1.22.22");
      expect(workflow.indexOf(en.workflow.setupYarn)).toBeLessThan(
        workflow.indexOf(en.workflow.setupNode),
      );
      expect(installStep).toContain("yarn install --frozen-lockfile");
      expect(installStep).not.toContain("--immutable");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("installs Yarn Modern and uses its immutable lockfile", () => {
    const cwd = createProject("yarn@4.9.1");

    try {
      const workflow = getWorkflowContent("yarn", cwd, "src", en);
      const installStep = getStepBlock(workflow, en.workflow.install);

      expect(workflow).toContain("@yarnpkg/cli-dist@4.9.1");
      expect(workflow).toContain("yarn install --immutable");
      expect(installStep).not.toContain("--frozen-lockfile");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it.each<[string]>([["2.4.1"], ["2.4.2"]])(
    "installs Yarn %s from @yarnpkg/cli-dist",
    (version) => {
      const cwd = createProject(`yarn@${version}`);

      try {
        const workflow = getWorkflowContent("yarn", cwd, "src", en);
        const installStep = getStepBlock(workflow, en.workflow.install);

        expect(workflow).toContain(`npm install -g @yarnpkg/cli-dist@${version}`);
        expect(installStep).toContain("yarn install --immutable");
        expect(installStep).not.toContain("--frozen-lockfile");
      } finally {
        rmSync(cwd, { recursive: true, force: true });
      }
    },
  );

  it("installs Yarn 2 from the yarn package and uses its immutable lockfile", () => {
    const cwd = createProject("yarn@2.4.3");

    try {
      const workflow = getWorkflowContent("yarn", cwd, "src", en);
      const installStep = getStepBlock(workflow, en.workflow.install);

      expect(workflow).toContain("npm install -g yarn@2.4.3");
      expect(workflow).not.toContain("@yarnpkg/cli-dist@2.4.3");
      expect(installStep).toContain("yarn install --immutable");
      expect(installStep).not.toContain("--frozen-lockfile");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("writes POSIX paths when path.join returns Windows separators", () => {
    const joinSpy = vi
      .spyOn(path, "join")
      .mockImplementation((...segments: string[]) => path.win32.join(...segments));

    try {
      const workflow = getWorkflowContent("pnpm", process.cwd(), String.raw`docs\site`, en);
      const buildStep = getStepBlock(workflow, en.workflow.build);
      const deployStep = getStepBlock(workflow, en.workflow.deploy);
      const inputs = getStepInputs(deployStep);

      expect(buildStep).toContain("> docs/site/.vuepress/dist/.nojekyll");
      expect(inputs.folder).toBe("docs/site/.vuepress/dist");
      expect(workflow).not.toContain("\\");
    } finally {
      joinSpy.mockRestore();
    }
  });

  it("quotes spaced directories in the nojekyll redirect and deploy folder", () => {
    const workflow = getWorkflowContent("pnpm", process.cwd(), "my docs", en);
    const buildStep = getStepBlock(workflow, en.workflow.build);
    const deployStep = getStepBlock(workflow, en.workflow.deploy);
    const inputs = getStepInputs(deployStep);

    expect(buildStep).toContain('> "my docs/.vuepress/dist/.nojekyll"');
    expect(deployStep).toContain('folder: "my docs/.vuepress/dist"');
    expect(inputs.folder).toBe("my docs/.vuepress/dist");
  });

  it("normalizes nested spaced directories to POSIX paths", () => {
    const workflow = getWorkflowContent("pnpm", process.cwd(), String.raw`my docs\site`, en);
    const buildStep = getStepBlock(workflow, en.workflow.build);
    const deployStep = getStepBlock(workflow, en.workflow.deploy);
    const inputs = getStepInputs(deployStep);

    expect(buildStep).toContain('> "my docs/site/.vuepress/dist/.nojekyll"');
    expect(inputs.folder).toBe("my docs/site/.vuepress/dist");
    expect(workflow).not.toContain("\\");
  });

  it.each(["feature/foo", "true", "123", "feature+foo", "feature@foo", "café", "bad branch"])(
    "quotes the current branch %s as a YAML string",
    (branch) => {
      vi.mocked(execSync).mockReturnValueOnce(`${branch}\n`);

      const workflow = getWorkflowContent("npm", process.cwd(), "src", en);

      expect(workflow).toContain(`branches:\n      - ${JSON.stringify(branch)}`);
      expect(workflow).not.toMatch(/^\s+-\s*$/mu);
    },
  );

  it.each([
    ["", "empty output"],
    ["\n  \n", "whitespace-only output"],
  ])("falls back to main for %s", (output) => {
    vi.mocked(execSync).mockReturnValueOnce(output);

    const workflow = getWorkflowContent("npm", process.cwd(), "src", en);

    expect(workflow).toContain('branches:\n      - "main"');
  });
});
