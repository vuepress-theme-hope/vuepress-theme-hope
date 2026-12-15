import { describe, expect, it, vi } from "vitest";

import { getWorkflowContent } from "../../src/config/workflow.js";
import { en } from "../../src/i18n/en.js";

vi.mock(import("node:child_process"), (): Record<string, unknown> => ({
  execSync: (): string => "main\n",
  spawnSync: () => ({ status: 1 }),
}));

const getSetupStep = (workflow: string, startName: string, endName: string): string => {
  const start = workflow.indexOf(`- name: ${startName}`);
  const end = workflow.indexOf(`- name: ${endName}`);

  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);

  return workflow.slice(start, end);
};

describe(getWorkflowContent, () => {
  it("sets up pnpm with pnpm/setup and an explicit version", () => {
    const workflow = getWorkflowContent("pnpm", process.cwd(), "src", en);
    const setupStep = getSetupStep(workflow, en.workflow.setupPnpm, en.workflow.setupNode);

    expect(setupStep).toContain("uses: pnpm/setup@v3");
    expect(setupStep).not.toContain("pnpm/action-setup");
    expect(setupStep).toMatch(/with:\n\s+version: \^\d+\.\d+\.\d+\n/u);
    expect(setupStep).toMatch(/\n\s+install: false\n/u);
  });

  it("does not set up pnpm when another package manager is selected", () => {
    const npmWorkflow = getWorkflowContent("npm", process.cwd(), "src", en);
    const yarnWorkflow = getWorkflowContent("yarn", process.cwd(), "src", en);

    expect(npmWorkflow).not.toContain("pnpm/setup");
    expect(yarnWorkflow).not.toContain("pnpm/setup");
  });
});
