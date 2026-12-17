// @vitest-environment happy-dom

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import MdDemo from "../../src/client/components/MdDemo.js";

const mountMdDemo = (title: string): ReturnType<typeof mount> =>
  mount(MdDemo, {
    props: { id: "md-demo-0", title: encodeURIComponent(title) },
    slots: { default: "content", code: "code" },
  });

describe("md-demo component", () => {
  it("should decode a title containing %", () => {
    const wrapper = mountMdDemo("100% normal title");

    expect(wrapper.find(".vp-container-title").text()).toBe("100% normal title");

    wrapper.unmount();
  });

  it("should render a title without %", () => {
    const wrapper = mountMdDemo("normal title");

    expect(wrapper.find(".vp-container-title").text()).toBe("normal title");

    wrapper.unmount();
  });
});
