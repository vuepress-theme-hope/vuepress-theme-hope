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

  it("runs pnpm ci without enabling corepack in the pnpm install step", () => {
    const workflow = getWorkflowContent("pnpm", process.cwd(), "src", en);
    const installStep = getStepBlock(workflow, en.workflow.install);

    expect(installStep).toContain("pnpm ci");
    expect(installStep).not.toContain("corepack");
  });

  it("keeps corepack for npm and yarn install steps", () => {
    const npmWorkflow = getWorkflowContent("npm", process.cwd(), "src", en);
    const yarnWorkflow = getWorkflowContent("yarn", process.cwd(), "src", en);
    const npmInstallStep = getStepBlock(npmWorkflow, en.workflow.install);
    const yarnInstallStep = getStepBlock(yarnWorkflow, en.workflow.install);

    expect(npmWorkflow).not.toContain("pnpm/setup");
    expect(yarnWorkflow).not.toContain("pnpm/setup");
    expect(npmInstallStep).toContain("corepack enable");
    expect(npmInstallStep).toContain("npm ci");
    expect(yarnInstallStep).toContain("corepack enable");
    expect(yarnInstallStep).toContain("yarn install --frozen-lockfile");
  });
});
