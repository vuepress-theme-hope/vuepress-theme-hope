import { describe, expect, it } from "vitest";

import { getSidebarScopes } from "../../src/node/prepare/sidebar/sidebarHelper.js";

describe(getSidebarScopes, () => {
  it("should generate the root scope when the sidebar option is absent", () => {
    expect(getSidebarScopes({})).toStrictEqual(["/"]);
  });

  it("should skip scopes with a disabled sidebar", () => {
    expect(
      getSidebarScopes({
        locales: {
          "/": { sidebar: false },
          "/zh/": { sidebar: false },
        },
      }),
    ).toStrictEqual([]);
  });

  it("should collect nested scopes whose children are generated from the structure", () => {
    expect(
      getSidebarScopes({
        sidebar: [{ prefix: "/guide/", children: "structure" }, "structure"],
      }),
    ).toStrictEqual(["/guide/"]);
  });
});
