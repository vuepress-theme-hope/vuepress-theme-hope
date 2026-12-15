import { describe, expect, it, vi } from "vitest";

import {
  getInstallOptions,
  getRegistry,
  getYarnVersion,
  isYarnModern,
  isValidRegistry,
} from "../../src/utils/registry.js";
import { runPackageManagerSync } from "../../src/utils/runPackageManagerSync.js";

const REGISTRY = "https://registry.example.com/";
const BASE_ENV = { PATH: "/usr/bin" };

interface MockResult {
  error: Error | undefined;
  output: never[];
  pid: number;
  signal: null;
  status: number | null;
  stderr: string;
  stdout: string;
}

const mocks = vi.hoisted(() => ({
  execSync: vi.fn<(...args: unknown[]) => unknown>(),
  spawnSync: vi.fn<(...args: unknown[]) => MockResult>(),
}));

vi.mock(import("node:child_process"), (): Record<string, unknown> => ({
  execSync: mocks.execSync,
  spawnSync: mocks.spawnSync,
}));

const createResult = (stdout = "", status = 0): MockResult => ({
  error: undefined,
  output: [],
  pid: 1,
  signal: null,
  status,
  stderr: "",
  stdout,
});

const resetMocks = (): void => {
  mocks.execSync.mockReset();
  mocks.spawnSync.mockReset();
};

const useWindowsPlatform = (): (() => void) => {
  const platformDescriptor = Object.getOwnPropertyDescriptor(process, "platform")!;

  Object.defineProperty(process, "platform", { ...platformDescriptor, value: "win32" });

  return (): void => {
    Object.defineProperty(process, "platform", platformDescriptor);
  };
};

describe(isValidRegistry, () => {
  it.each([
    "https://registry.npmjs.org/",
    "http://localhost:4873/",
    "https://user:pass@example.com/npm",
  ])("accepts %s", (registry) => {
    expect(isValidRegistry(registry)).toBe(true);
  });

  it.each([
    "",
    "not-a-url",
    "file:///tmp/registry",
    "ftp://example.com/",
    "data:text/plain,registry",
    "https://",
    "https://exa mple.com/",
    "https://example.com/$(echo PWNED)",
  ])("rejects %s", (registry) => {
    expect(isValidRegistry(registry)).toBe(false);
  });
});

describe(isYarnModern, () => {
  it.each(["1.0.0", "1.22.19", "v1.22.19"])("treats Yarn %s as Classic", (version) => {
    expect(isYarnModern("yarn", () => `${version}\n`)).toBe(false);
  });

  it.each(["2.4.3", "3.6.4", "4.9.1", "v4.9.1"])("treats Yarn %s as Modern", (version) => {
    expect(isYarnModern("yarn", () => `${version}\n`)).toBe(true);
  });

  it.each(["", " \n", "error Command failed", "yarn: command not found", "not-a-version"])(
    "falls back to Yarn Classic for %j",
    (version) => {
      expect(isYarnModern("yarn", () => version)).toBe(false);
    },
  );

  it("falls back to Yarn Classic when version detection throws", () => {
    expect(
      isYarnModern("yarn", () => {
        throw new Error("spawn yarn ENOENT");
      }),
    ).toBe(false);
  });

  it("returns false for non-Yarn package managers without invoking the version reader", () => {
    const getVersion = vi.fn<() => string>(() => "4.9.1");

    expect(isYarnModern("npm", getVersion)).toBe(false);
    expect(isYarnModern("pnpm", getVersion)).toBe(false);
    expect(getVersion).not.toHaveBeenCalled();
  });
});

describe(getYarnVersion, () => {
  it("reads and trims the Yarn version", () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("4.9.1\n"));

    expect(getYarnVersion()).toBe("4.9.1");
    expect(mocks.spawnSync).toHaveBeenCalledTimes(1);
  });

  it("returns an empty string when yarn --version fails", () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("", 1));

    expect(getYarnVersion()).toBe("");
  });
});

describe(getInstallOptions, () => {
  it("passes --registry for Yarn 1", () => {
    expect(getInstallOptions("yarn", REGISTRY, false, BASE_ENV)).toStrictEqual({
      args: ["install", "--registry", REGISTRY],
      env: BASE_ENV,
    });
  });

  it("omits the registry argument for Yarn 1 without registry", () => {
    expect(getInstallOptions("yarn", "", false, BASE_ENV)).toStrictEqual({
      args: ["install"],
      env: BASE_ENV,
    });
  });

  it.each(["2.4.3", "3.6.4", "4.9.1"])(
    "uses YARN_NPM_REGISTRY_SERVER without --registry for Yarn Modern %s",
    (version) => {
      const yarnModern = isYarnModern("yarn", () => version);

      expect(getInstallOptions("yarn", REGISTRY, yarnModern, BASE_ENV)).toStrictEqual({
        args: ["install"],
        env: { ...BASE_ENV, YARN_NPM_REGISTRY_SERVER: REGISTRY },
      });
    },
  );

  it.each(["2.4.3", "3.6.4", "4.9.1"])(
    "does not set YARN_NPM_REGISTRY_SERVER for Yarn Modern %s without registry",
    (version) => {
      const yarnModern = isYarnModern("yarn", () => version);

      expect(getInstallOptions("yarn", "", yarnModern, BASE_ENV)).toStrictEqual({
        args: ["install"],
        env: BASE_ENV,
      });
    },
  );

  it("inherits unrelated environment variables without mutating the base environment", () => {
    const baseEnv = {
      PATH: "/usr/bin",
      HTTP_PROXY: "http://127.0.0.1:8080",
    };
    const { env } = getInstallOptions("yarn", REGISTRY, true, baseEnv);

    expect(env).toStrictEqual({ ...baseEnv, YARN_NPM_REGISTRY_SERVER: REGISTRY });
    expect(baseEnv).toStrictEqual({
      PATH: "/usr/bin",
      HTTP_PROXY: "http://127.0.0.1:8080",
    });
  });

  it("passes --registry for npm", () => {
    expect(getInstallOptions("npm", REGISTRY, false, BASE_ENV)).toStrictEqual({
      args: ["install", "--registry", REGISTRY],
      env: BASE_ENV,
    });
  });

  it("omits the registry argument for npm without registry", () => {
    expect(getInstallOptions("npm", "", false, BASE_ENV)).toStrictEqual({
      args: ["install"],
      env: BASE_ENV,
    });
  });

  it("does not pass a registry for pnpm even when one is provided", () => {
    expect(getInstallOptions("pnpm", REGISTRY, false, BASE_ENV)).toStrictEqual({
      args: ["install"],
      env: BASE_ENV,
    });
  });

  it("rejects the command injection payload from the review report", () => {
    expect(() =>
      getInstallOptions("npm", "https://example.com/$(echo PWNED)", false, BASE_ENV),
    ).toThrow("Invalid registry URL");
  });
});

describe(getRegistry, () => {
  it("reads the registry with an argument array instead of a shell command", async () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("https://registry.npmjs.org/\n"));

    await expect(getRegistry("npm", "en")).resolves.toStrictEqual({
      registry: "https://registry.npmjs.org/",
      yarnModern: false,
    });

    const [command, args, options] = mocks.spawnSync.mock.calls[0] as [
      string,
      string[],
      { shell?: boolean },
    ];

    expect(command).toBeTruthy();
    expect(Array.isArray(args)).toBe(true);
    expect(options.shell).toBe(false);
    expect(mocks.execSync).not.toHaveBeenCalled();
  });

  it("rejects a malicious registry read from the package manager config", async () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("https://example.com/$(echo PWNED)\n"));

    await expect(getRegistry("npm", "en")).rejects.toThrow("Invalid registry URL");
    expect(mocks.execSync).not.toHaveBeenCalled();
  });

  it("throws when the package manager command fails", async () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("", 1));

    await expect(getRegistry("npm", "en")).rejects.toThrow("Failed to execute");
  });

  it("preserves the Yarn Classic registry key", async () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("https://registry.yarnpkg.com/\n"));

    await expect(getRegistry("yarn", "en", () => "1.22.19\n")).resolves.toStrictEqual({
      registry: "https://registry.yarnpkg.com/",
      yarnModern: false,
    });

    expect(mocks.spawnSync).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mocks.spawnSync.mock.calls[0])).toContain('"registry"');
  });

  it("preserves the Yarn Modern registry key", async () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("https://registry.yarnpkg.com/\n"));

    await expect(getRegistry("yarn", "en", () => "4.0.0\n")).resolves.toStrictEqual({
      registry: "https://registry.yarnpkg.com/",
      yarnModern: true,
    });

    expect(mocks.spawnSync).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mocks.spawnSync.mock.calls[0])).toContain("npmRegistryServer");
  });

  it("detects Yarn Modern once and returns the result for install options", async () => {
    resetMocks();
    mocks.spawnSync
      .mockReturnValueOnce(createResult("4.9.1\n"))
      .mockReturnValueOnce(createResult("https://registry.yarnpkg.com/\n"));

    await expect(getRegistry("yarn", "en")).resolves.toStrictEqual({
      registry: "https://registry.yarnpkg.com/",
      yarnModern: true,
    });

    expect(mocks.spawnSync).toHaveBeenCalledTimes(2);
  });
});

describe(runPackageManagerSync, () => {
  it("throws when the package manager exits with a non-zero status", () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("", 1));

    expect(() => runPackageManagerSync("npm", ["install"])).toThrow(
      "Failed to execute `npm install`",
    );
  });

  it("rethrows spawn errors", () => {
    resetMocks();
    const error = new Error("spawn npm ENOENT");

    mocks.spawnSync.mockReturnValue({ ...createResult(), error });

    expect(() => runPackageManagerSync("npm", ["install"])).toThrow(error);
  });

  it("uses cmd.exe with quoted arguments for Windows package manager shims", () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult());

    const restorePlatform = useWindowsPlatform();

    try {
      runPackageManagerSync("npm", ["install", "--registry", "https://registry.npmjs.org/"]);

      const [command, args, options] = mocks.spawnSync.mock.calls[0] as [
        string,
        string[],
        { shell?: boolean; windowsVerbatimArguments?: boolean },
      ];

      expect(command.toLowerCase()).toMatch(/cmd(?:\.exe)?$/u);
      expect(args).toStrictEqual([
        "/d",
        "/v:off",
        "/s",
        "/c",
        'npm "install" "--registry" "https://registry.npmjs.org/"',
      ]);
      expect(options).toMatchObject({
        shell: false,
        windowsVerbatimArguments: true,
      });
    } finally {
      restorePlatform();
    }
  });

  it("rejects Windows arguments that cmd.exe would expand", () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult());

    const restorePlatform = useWindowsPlatform();

    try {
      expect(() =>
        runPackageManagerSync("npm", ["install", "--registry", "https://example.com/%PATH%"]),
      ).toThrow("cannot be passed safely to cmd.exe");
      expect(mocks.spawnSync).not.toHaveBeenCalled();
    } finally {
      restorePlatform();
    }
  });
});
