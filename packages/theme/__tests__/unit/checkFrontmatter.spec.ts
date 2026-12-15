import { describe, expect, it, vi } from "vitest";
import type { Page } from "vuepress/core";

import { checkFrontmatter } from "../../src/node/check/checkFrontmatter.js";
import { logger } from "../../src/node/utils.js";

const createPage = (frontmatter: Record<string, unknown>): Page =>
  ({ filePathRelative: "test.md", frontmatter }) as unknown as Page;

describe(checkFrontmatter, () => {
  it("should keep an ISO date string as a Date", () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const page = createPage({ date: "2020-01-01" });

    try {
      checkFrontmatter(page);

      expect(page.frontmatter.date).toStrictEqual(new Date("2020-01-01T00:00:00.000Z"));
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("should keep a YYYY/MM/DD date string as a Date", () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const page = createPage({ date: "2020/01/01" });

    try {
      checkFrontmatter(page);

      expect(page.frontmatter.date).toStrictEqual(new Date("2020/01/01"));
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("should warn and remove an invalid date string", () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const page = createPage({ date: "not a date" });

    try {
      checkFrontmatter(page);

      expect(page.frontmatter).not.toHaveProperty("date");
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it("should keep a Date object", () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const date = new Date("2020-01-01T00:00:00.000Z");
    const page = createPage({ date });

    try {
      checkFrontmatter(page);

      expect(page.frontmatter.date).toBe(date);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("should warn and remove an invalid Date object", () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const page = createPage({ date: new Date("not a date") });

    try {
      checkFrontmatter(page);

      expect(page.frontmatter).not.toHaveProperty("date");
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it.each<[string, unknown]>([
    ["number", 2020],
    ["epoch number", 45296],
    ["boolean", true],
    ["empty string", ""],
    ["whitespace string", "   "],
    ["null", null],
    ["undefined", undefined],
    ["object", {}],
  ])("should warn and remove a %s date", (_type, value) => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const page = createPage({ date: value });

    try {
      checkFrontmatter(page);

      expect(page.frontmatter).not.toHaveProperty("date");
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it("should leave absent date untouched", () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const page = createPage({ title: "test" });

    try {
      checkFrontmatter(page);

      expect(page.frontmatter).not.toHaveProperty("date");
      expect(page.frontmatter.title).toBe("test");
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});
