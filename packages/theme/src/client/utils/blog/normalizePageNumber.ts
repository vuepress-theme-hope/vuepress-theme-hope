/**
 * Normalize a page query value to a valid page number
 *
 * 将页码查询值规范化为有效的页码
 *
 * @param page - Page query value or page number / 页码查询值或页码
 * @param pageCount - Total page count / 总页数
 * @returns Normalized page number in 1..pageCount / 位于 1..pageCount 内的规范化页码
 */
export const normalizePageNumber = (page: unknown, pageCount: number): number => {
  const maxPage = Number.isFinite(pageCount) ? Math.max(1, Math.trunc(pageCount)) : 1;

  if (typeof page !== "string" && typeof page !== "number") return 1;

  const pageNumber = Math.trunc(Number(page));

  if (!Number.isFinite(pageNumber)) return 1;

  return Math.min(Math.max(pageNumber, 1), maxPage);
};
