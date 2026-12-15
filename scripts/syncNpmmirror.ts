import { readdir } from "node:fs/promises";
import { request } from "node:https";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../");

const syncNpmMirror = (pkg: string): Promise<void> =>
  new Promise<void>((resolve, reject) => {
    let hasResponse = false;

    const req = request(`https://registry-direct.npmmirror.com/-/package/${pkg}/syncs`, {
      method: "PUT",
      headers: {
        "Content-Length": 0,
      },
    });

    req.write("");

    req.on("response", (res) => {
      hasResponse = true;

      const statusCode = res.statusCode ?? 0;

      // Drain the response body so the process can exit and stream errors are surfaced.
      res.resume();

      res.on("error", (error) => {
        reject(new Error(`Failed to sync ${pkg} to npmmirror: ${error.message}`));
      });

      res.on("close", () => {
        if (!res.complete)
          reject(new Error(`Failed to sync ${pkg} to npmmirror: response closed prematurely`));
      });

      if (statusCode < 200 || statusCode >= 300) {
        reject(
          new Error(
            `Failed to sync ${pkg} to npmmirror: unexpected HTTP status ${statusCode}${res.statusMessage ? ` ${res.statusMessage}` : ""}`,
          ),
        );
        return;
      }

      res.on("end", () => {
        resolve();
      });
    });

    req.on("error", (error) => {
      reject(new Error(`Failed to sync ${pkg} to npmmirror: ${error.message}`));
    });

    req.on("close", () => {
      if (!hasResponse)
        reject(new Error(`Failed to sync ${pkg} to npmmirror: request closed without a response`));
    });

    req.end();
  });

const getPackageName = (importPath: string): Promise<string> =>
  import(importPath, { with: { type: "json" } }).then(
    ({ default: { name } }: { default: { name: string } }) => name,
  );

const syncPackage = (importPath: string): Promise<void> =>
  getPackageName(importPath).then(syncNpmMirror);

const syncDir = (dir: string): Promise<void[]> =>
  readdir(path.resolve(root, dir)).then((names) =>
    Promise.all(
      names
        .filter((name) => !name.startsWith("."))
        .map((name) => syncPackage(`${root}/${dir}/${name}/package.json`)),
    ),
  );

await syncDir("packages");
