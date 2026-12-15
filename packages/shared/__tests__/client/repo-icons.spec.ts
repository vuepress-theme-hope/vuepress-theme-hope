import { renderVuePress } from "@vuepress/test-utils/client";
import { describe, expect, it } from "vitest";
import type { VNode } from "vue";
import { defineComponent, h } from "vue";

import { RepoIcon } from "../../src/client/components/repoIcons.js";

const renderRepoIcon = (props: { link?: string; type?: string }): Promise<string> =>
  renderVuePress({
    content: defineComponent({
      render: (): VNode => h(RepoIcon, props),
    }),
  });

describe("repo icons", () => {
  it.each([
    ["GitHub", "github-icon"],
    ["GitLab", "gitlab-icon"],
    ["Gitee", "gitee-icon"],
    ["Bitbucket", "bitbucket-icon"],
    ["Source", "source-icon"],
  ])("should render the %s icon component", async (type, className) => {
    const html = await renderRepoIcon({ type });

    expect(html).toContain(`class="icon ${className}"`);
    expect(html).toContain("<svg");
  });

  it("should resolve the icon from the repository link", async () => {
    const html = await renderRepoIcon({
      link: "https://gitlab.com/vuepress-theme-hope/vuepress-theme-hope",
    });

    expect(html).toContain('class="icon gitlab-icon"');
    expect(html).not.toContain("<gitlab");
  });

  it("should fall back to the source icon for an unknown type", async () => {
    const html = await renderRepoIcon({ type: "unknown" });

    expect(html).toContain('class="icon source-icon"');
  });

  it("should render nothing for an empty type", async () => {
    const html = await renderRepoIcon({ type: "" });

    expect(html).not.toContain("<svg");
  });
});
