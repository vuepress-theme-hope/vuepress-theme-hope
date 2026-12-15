import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { getWorkflowContent } from "../../src/config/workflow.js";
import { en } from "../../src/i18n/en.js";

vi.mock(import("node:child_process"), (): Record<string, unknown> => ({
  execSync: (): string => "main\n",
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

const parseVersion = (version: string | undefined): [number, number, number] => {
  if (!version) throw new Error("pnpm/setup@v3 is missing a version input");

  const match = /^(?:[~^]|>=)?(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)$/u.exec(version);

  if (!match?.groups) throw new Error(`Invalid semver version or range: ${version}`);

  const { major, minor, patch } = match.groups;

  return [Number(major), Number(minor), Number(patch)];
};

const createYarnProject = (version: string): string => {
  const cwd = mkdtempSync(path.join(tmpdir(), "create-workflow-"));

  writeFileSync(
    path.join(cwd, "package.json"),
    `${JSON.stringify({ packageManager: `yarn@${version}` })}\n`,
    { encoding: "utf-8" },
  );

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

  it("runs pnpm ci", () => {
    const workflow = getWorkflowContent("pnpm", process.cwd(), "src", en);
    const installStep = getStepBlock(workflow, en.workflow.install);

    expect(installStep).toContain("pnpm ci");
  });

  it("uses npm ci without setting up another package manager", () => {
    const workflow = getWorkflowContent("npm", process.cwd(), "src", en);
    const installStep = getStepBlock(workflow, en.workflow.install);

    expect(workflow).not.toContain("pnpm/setup");
    expect(workflow).not.toContain(en.workflow.setupYarn);
    expect(installStep).toContain("npm ci");
  });

  it("installs Yarn 1 and uses its frozen lockfile", () => {
    const cwd = createYarnProject("1.22.22");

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
    const cwd = createYarnProject("4.9.1");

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
});
