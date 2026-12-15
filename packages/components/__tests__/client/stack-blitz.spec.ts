// @vitest-environment happy-dom

import type { EmbedOptions, OpenOptions, Project, VM } from "@stackblitz/sdk";
import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";

import StackBlitz from "../../src/client/components/StackBlitz.js";

const { embedProjectIdMock, openProjectIdMock } = vi.hoisted(() => ({
  embedProjectIdMock:
    vi.fn<
      (elementOrId: string | HTMLElement, projectId: string, options?: EmbedOptions) => Promise<VM>
    >(),
  openProjectIdMock: vi.fn<(projectId: string, options?: OpenOptions) => void>(),
}));

vi.mock(import("@stackblitz/sdk"), () => ({
  default: {
    connect: vi.fn<(frameEl: HTMLIFrameElement) => Promise<VM>>(),
    embedGithubProject:
      vi.fn<
        (elementOrId: string | HTMLElement, repoSlug: string, options?: EmbedOptions) => Promise<VM>
      >(),
    embedProject:
      vi.fn<
        (elementOrId: string | HTMLElement, project: Project, options?: EmbedOptions) => Promise<VM>
      >(),
    embedProjectId: embedProjectIdMock,
    openGithubProject: vi.fn<(repoSlug: string, options?: OpenOptions) => void>(),
    openProject: vi.fn<(project: Project, options?: OpenOptions) => void>(),
    openProjectId: openProjectIdMock,
  },
}));

describe("stackblitz", () => {
  it("forwards terminal and dev tools heights to the embedded project", async () => {
    vi.clearAllMocks();

    const wrapper = mount(StackBlitz, {
      props: {
        id: "vuepress-theme-hope",
        embed: true,
        load: true,
        terminalHeight: "25",
        devToolsHeight: 60,
      },
    });

    await vi.waitFor(() => {
      expect(embedProjectIdMock).toHaveBeenCalledTimes(1);
    });

    expect(embedProjectIdMock).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      "vuepress-theme-hope",
      expect.objectContaining({
        terminalHeight: 25,
        devToolsHeight: 60,
      }),
    );

    wrapper.unmount();
  });

  it("forwards terminal and dev tools heights when opening a project", async () => {
    vi.clearAllMocks();

    const wrapper = mount(StackBlitz, {
      props: {
        id: "vuepress-theme-hope",
        terminalHeight: 25,
        devToolsHeight: "60",
      },
    });

    await wrapper.find("button").trigger("click");

    expect(openProjectIdMock).toHaveBeenCalledWith(
      "vuepress-theme-hope",
      expect.objectContaining({
        terminalHeight: 25,
        devToolsHeight: 60,
      }),
    );

    wrapper.unmount();
  });

  it("does not forward invalid heights as NaN", async () => {
    vi.clearAllMocks();

    const wrapper = mount(StackBlitz, {
      props: {
        id: "vuepress-theme-hope",
        terminalHeight: "invalid",
        devToolsHeight: Number.NaN,
      },
    });

    await wrapper.find("button").trigger("click");

    const options = openProjectIdMock.mock.calls[0]?.[1];

    expect(options).not.toHaveProperty("terminalHeight");
    expect(options).not.toHaveProperty("devToolsHeight");

    wrapper.unmount();
  });
});
