const isEditableElement = (target: EventTarget | null): boolean => {
  if (!(target instanceof Element)) return false;

  if (target instanceof HTMLElement && target.isContentEditable) return true;

  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;

  const editableAncestor = target.closest("[contenteditable]");

  return editableAncestor ? editableAncestor.getAttribute("contenteditable") !== "false" : false;
};

const isEditableEventTarget = (event: KeyboardEvent): boolean => {
  const path = event.composedPath();

  if (path.length > 0) return path.some((node) => isEditableElement(node));

  return isEditableElement(event.target);
};

const isEditableActiveElement = (element: Element | null): boolean => {
  let current = element;

  while (current) {
    if (isEditableElement(current)) return true;

    current = current.shadowRoot?.activeElement ?? null;
  }

  return false;
};

/**
 * Resolve the page navigation direction from a keyboard event.
 *
 * 从键盘事件解析页面导航方向。
 *
 * @param event - Keyboard event / 键盘事件
 * @param activeElement - Element that currently has focus / 当前获得焦点的元素
 * @returns Navigation direction, or `null` when the shortcut should be ignored / 导航方向，忽略时返回 `null`
 */
export const resolvePageNavKey = (
  event: KeyboardEvent,
  activeElement: Element | null = document.activeElement,
): "prev" | "next" | null => {
  if (event.defaultPrevented || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
    return null;

  if (isEditableEventTarget(event) || isEditableActiveElement(activeElement)) return null;

  if (event.key === "ArrowLeft") return "prev";
  if (event.key === "ArrowRight") return "next";

  return null;
};
