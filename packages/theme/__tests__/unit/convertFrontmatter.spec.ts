// oxlint-disable typescript/no-deprecated
import { describe, expect, it } from "vitest";

import { convertFrontmatter } from "../../src/node/compact/convertFrontmatter.js";

const convert = (frontmatter: Record<string, unknown>): Record<string, unknown> =>
  convertFrontmatter(frontmatter, "");

describe("should convert deprecated toc depth options", () => {
  it.each<[number, number[] | false]>([
    [0, false],
    [1, [2, 2]],
    [2, [2, 3]],
    [3, [2, 4]],
  ])("should convert headerDepth %i", (depth, levels) => {
    expect(convert({ headerDepth: depth }).toc).toStrictEqual({ levels });
  });

  it.each<[number, number[] | false]>([
    [0, false],
    [1, [2, 2]],
    [2, [2, 3]],
    [3, [2, 4]],
  ])("should convert sidebarDepth %i", (depth, levels) => {
    expect(convert({ sidebarDepth: depth }).toc).toStrictEqual({ levels });
  });
});
