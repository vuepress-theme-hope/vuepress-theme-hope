import MarkdownIt from "markdown-it";
import { describe, expect, it } from "vitest";

import { mdDemo } from "../../src/node/compact/codeDemo.js";

describe("md-demo", () => {
  // oxlint-disable-next-line typescript/no-deprecated
  const markdownIt = new MarkdownIt().use(mdDemo);

  it("should encode the title", () => {
    const html = markdownIt.render("::: md-demo 100% normal title\n\ncontent\n\n:::");

    expect(html).toContain('title="100%25%20normal%20title"');
    expect(decodeURIComponent("100%25%20normal%20title")).toBe("100% normal title");
  });

  it("should keep empty titles", () => {
    const tokens = markdownIt.parse("::: md-demo\n\ncontent\n\n:::", {});
    const index = tokens.findIndex((token) => token.type === "md-demo_demo_open");
    const renderOpen = markdownIt.renderer.rules["md-demo_demo_open"];

    tokens[index].info = "";

    expect(renderOpen(tokens, index, markdownIt.options, {}, markdownIt.renderer)).toContain(
      'title=""',
    );
  });
});
