/**
 * Convert the legacy header/sidebar depth to the current `toc.levels` value
 *
 * 将旧版标题深度转换为当前的 `toc.levels` 值
 *
 * @param depth - Legacy header/sidebar depth / 旧版标题深度
 * @returns Header levels / 标题级别
 */
export const getTocLevels = (depth: number): [number, number] | false =>
  depth === 0 ? false : [2, depth + 1];
