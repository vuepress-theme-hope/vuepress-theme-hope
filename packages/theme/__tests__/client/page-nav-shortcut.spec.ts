// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";

import { resolvePageNavKey } from "@theme-hope/utils/resolvePageNavKey";

const createKeydownEvent = (init: KeyboardEventInit = {}): KeyboardEvent =>
  new KeyboardEvent("keydown", { cancelable: true, ...init });

const dispatchKeydown = (target: EventTarget, init: KeyboardEventInit): KeyboardEvent => {
  const event = createKeydownEvent(init);

  target.dispatchEvent(event);

  return event;
};

const createRetargetedKeydownEvent = (
  host: EventTarget,
  path: EventTarget[],
  init: KeyboardEventInit,
): KeyboardEvent => {
  const event = createKeydownEvent(init);

  Object.defineProperty(event, "composedPath", { value: () => path });
  host.dispatchEvent(event);

  return event;
};

describe("page nav keyboard shortcut", () => {
  it("resolves alt + arrow keys to navigation directions", () => {
    expect(
      resolvePageNavKey(createKeydownEvent({ altKey: true, key: "ArrowLeft" }), document.body),
    ).toBe("prev");
    expect(
      resolvePageNavKey(createKeydownEvent({ altKey: true, key: "ArrowRight" }), document.body),
    ).toBe("next");
  });

  it("ignores events without alt or with extra modifiers", () => {
    expect(resolvePageNavKey(createKeydownEvent({ key: "ArrowLeft" }), document.body)).toBeNull();
    expect(
      resolvePageNavKey(createKeydownEvent({ altKey: true, key: "ArrowUp" }), document.body),
    ).toBeNull();

    for (const modifier of ["ctrlKey", "metaKey", "shiftKey"] as const) {
      expect(
        resolvePageNavKey(
          createKeydownEvent({ altKey: true, [modifier]: true, key: "ArrowRight" }),
          document.body,
        ),
      ).toBeNull();
    }
  });

  it("ignores events whose default behavior is already prevented", () => {
    const event = createKeydownEvent({ altKey: true, key: "ArrowRight" });

    event.preventDefault();

    expect(resolvePageNavKey(event, document.body)).toBeNull();
  });

  it("ignores editable event targets", () => {
    for (const tagName of ["input", "textarea", "select"]) {
      const element = document.createElement(tagName);

      document.body.append(element);

      const event = dispatchKeydown(element, { altKey: true, key: "ArrowLeft" });

      expect(resolvePageNavKey(event, document.body)).toBeNull();

      element.remove();
    }

    const editable = document.createElement("div");
    const child = document.createElement("span");

    editable.setAttribute("contenteditable", "true");
    editable.append(child);
    document.body.append(editable);

    const event = dispatchKeydown(child, { altKey: true, key: "ArrowRight" });

    expect(resolvePageNavKey(event, document.body)).toBeNull();

    editable.remove();
  });

  it("ignores editable active elements", () => {
    const input = document.createElement("input");

    document.body.append(input);

    const event = dispatchKeydown(document.body, { altKey: true, key: "ArrowRight" });

    expect(resolvePageNavKey(event, input)).toBeNull();

    input.remove();
  });

  it("ignores editable elements inside open shadow roots when the event is retargeted", () => {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const input = document.createElement("input");

    root.append(input);
    document.body.append(host);

    const event = createRetargetedKeydownEvent(host, [input, root, host, document.body], {
      altKey: true,
      key: "ArrowRight",
    });

    expect(event.target).toBe(host);
    expect(resolvePageNavKey(event, host)).toBeNull();

    host.remove();
  });

  it("unwraps focused editable elements inside open shadow roots", () => {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const input = document.createElement("input");

    root.append(input);
    document.body.append(host);
    input.focus();

    const event = createRetargetedKeydownEvent(host, [host, document.body], {
      altKey: true,
      key: "ArrowRight",
    });

    expect(document.activeElement).toBe(host);
    expect(root.activeElement).toBe(input);
    expect(resolvePageNavKey(event, document.activeElement)).toBeNull();

    host.remove();
  });

  it("does not treat non-editable shadow hosts as editable", () => {
    const host = document.createElement("button");
    const root = host.attachShadow({ mode: "open" });
    const span = document.createElement("span");

    root.append(span);
    document.body.append(host);

    const event = createRetargetedKeydownEvent(host, [span, root, host, document.body], {
      altKey: true,
      key: "ArrowRight",
    });

    expect(resolvePageNavKey(event, host)).toBe("next");

    host.remove();
  });

  it("keeps navigation when focus is on non-editable elements", () => {
    const anchor = document.createElement("a");
    const button = document.createElement("button");

    document.body.append(anchor, button);

    expect(resolvePageNavKey(createKeydownEvent({ altKey: true, key: "ArrowLeft" }), anchor)).toBe(
      "prev",
    );
    expect(resolvePageNavKey(createKeydownEvent({ altKey: true, key: "ArrowRight" }), button)).toBe(
      "next",
    );

    anchor.remove();
    button.remove();
  });
});
