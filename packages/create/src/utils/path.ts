import path from "node:path";

export const toPosixPath = (filePath: string): string => filePath.replaceAll("\\", "/");

export const normalizePosixPath = (filePath: string): string => {
  if (filePath === "") return "";

  return path.posix.normalize(toPosixPath(filePath)).replace(/\/+$/u, "");
};
