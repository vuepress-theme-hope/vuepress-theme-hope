import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

export interface FileChange {
  path: string;
  content: string;
}

/**
 * Write all file changes, rolling back already written files when a write fails.
 *
 * @param changes - File changes to write
 */
export const writeFileChanges = (changes: FileChange[]): void => {
  const backups: { path: string; content: Buffer | null }[] = [];

  try {
    for (const change of changes) {
      backups.push({
        path: change.path,
        content: existsSync(change.path) ? readFileSync(change.path) : null,
      });

      writeFileSync(change.path, change.content, { encoding: "utf-8" });
    }
  } catch (err) {
    for (const backup of backups.reverse()) {
      try {
        if (backup.content) writeFileSync(backup.path, backup.content);
        else rmSync(backup.path, { force: true });
      } catch {
        // Best-effort rollback, keep the original write error.
      }
    }

    throw err;
  }
};

export const ensureDirExistSync = (dirPath: string): void => {
  try {
    readdirSync(dirPath);
  } catch {
    try {
      mkdirSync(dirPath, { recursive: true });
    } catch {
      // This is the case where the directory already exists but can not read, e.g.: D:\
    }
  }
};

export const copyFile = (srcFile: string, targetFile: string): void => {
  const targetDir = path.dirname(targetFile);

  ensureDirExistSync(targetDir);

  copyFileSync(srcFile, targetFile);
};

export const copyDir = (srcDir: string, targetDir: string): void => {
  ensureDirExistSync(targetDir);

  const files = readdirSync(srcDir, { withFileTypes: true });

  files.forEach((file) => {
    if (file.isFile()) copyFile(`${srcDir}/${file.name}`, `${targetDir}/${file.name}`);
    else if (file.isDirectory()) copyDir(`${srcDir}/${file.name}`, `${targetDir}/${file.name}`);
  });
};

export const copy = (src: string, target: string): void => {
  if (statSync(src).isDirectory()) copyDir(src, target);
  else if (statSync(src).isFile()) copyFile(src, target);
};
