import { describe, expect, it, vi } from "vitest";

import { getInstallArgs, getRegistry, isValidRegistry } from "../../src/utils/registry.js";
import { runPackageManagerSync } from "../../src/utils/runPackageManagerSync.js";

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

describe(getInstallArgs, () => {
  it("omits the registry argument when no registry is provided", () => {
    expect(getInstallArgs("")).toStrictEqual(["install"]);
  });

  it("passes the registry as a separate argument", () => {
    expect(getInstallArgs("https://registry.npmjs.org/")).toStrictEqual([
      "install",
      "--registry",
      "https://registry.npmjs.org/",
    ]);
  });

  it("rejects the command injection payload from the review report", () => {
    expect(() => getInstallArgs("https://example.com/$(echo PWNED)")).toThrow(
      "Invalid registry URL",
    );
  });
});

describe(getRegistry, () => {
  it("reads the registry with an argument array instead of a shell command", async () => {
    resetMocks();
    mocks.spawnSync.mockReturnValue(createResult("https://registry.npmjs.org/\n"));

    await expect(getRegistry("npm", "en")).resolves.toBe("https://registry.npmjs.org/");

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
    mocks.spawnSync
      .mockReturnValueOnce(createResult("1.22.19\n"))
      .mockReturnValueOnce(createResult("https://registry.yarnpkg.com/\n"));

    await expect(getRegistry("yarn", "en")).resolves.toBe("https://registry.yarnpkg.com/");

    expect(JSON.stringify(mocks.spawnSync.mock.calls[1])).toContain('"registry"');
  });

  it("preserves the Yarn Modern registry key", async () => {
    resetMocks();
    mocks.spawnSync
      .mockReturnValueOnce(createResult("4.0.0\n"))
      .mockReturnValueOnce(createResult("https://registry.yarnpkg.com/\n"));

    await expect(getRegistry("yarn", "en")).resolves.toBe("https://registry.yarnpkg.com/");

    expect(JSON.stringify(mocks.spawnSync.mock.calls[1])).toContain("npmRegistryServer");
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
