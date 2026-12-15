import { describe, expect, it } from "vitest";

import { normalizePageNumber } from "@theme-hope/utils/blog/normalizePageNumber";

describe("normalize page number", () => {
  it.each([
    ["2", 5, 2],
    [2, 5, 2],
    ["2.9", 5, 2],
    ["99", 5, 5],
    ["0", 5, 1],
    ["-1", 5, 1],
    ["abc", 5, 1],
    ["", 5, 1],
    [Number.NaN, 5, 1],
    [Number.POSITIVE_INFINITY, 5, 1],
    [undefined, 5, 1],
    [null, 5, 1],
    [["2"], 5, 1],
    ["2", 0, 1],
    ["2", Number.NaN, 1],
  ])("normalizes %j with a page count of %j to %i", (page, pageCount, expected) => {
    expect(normalizePageNumber(page, pageCount)).toBe(expected);
  });
});
