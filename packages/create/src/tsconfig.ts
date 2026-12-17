import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { applyEdits, modify, parse, printParseErrorCode } from "jsonc-parser";
import type { FormattingOptions, ParseError } from "jsonc-parser";

import type { CreateLocale } from "./i18n/index.js";
import type { FileChange } from "./utils/index.js";
import { writeFileChanges } from "./utils/index.js";

interface CreateTsConfigOptions {
  source: string;
  cwd?: string;
  locale: CreateLocale;
}

const compilerOptions = {
  module: "NodeNext",
  moduleResolution: "NodeNext",
} as const;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const getIncludeEntries = (source: string): string[] => [
  `${source}/.vuepress/**/*.ts`,
  `${source}/.vuepress/**/*.vue`,
];

const getLineColumn = (text: string, offset: number): { line: number; column: number } => {
  const lines = text.slice(0, offset).split(/\r\n|\r|\n/u);

  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
};

const getFormattingOptions = (text: string): FormattingOptions => {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const indentMatch =
    /^(?<indent>[ \t]+)(?:"|\{|\[)/mu.exec(text) ?? /^(?<indent>[ \t]+)\S/mu.exec(text);
  const indent = indentMatch?.groups?.indent;

  if (!indent) return { eol, insertSpaces: true, tabSize: 2 };

  return {
    eol,
    insertSpaces: !indent.startsWith("\t"),
    tabSize: indent.startsWith("\t") ? 1 : indent.length,
  };
};

const parseTsConfig = (content: string, tsconfigPath: string): Record<string, unknown> => {
  const errors: ParseError[] = [];
  const parsed: unknown = parse(content, errors, { allowTrailingComma: true });
  const [firstError] = errors;

  if (firstError) {
    const { line, column } = getLineColumn(content, firstError.offset);

    throw new Error(
      `Failed to parse "${tsconfigPath}": ${printParseErrorCode(firstError.error)} at line ${line}, column ${column}.`,
    );
  }

  if (!isPlainObject(parsed))
    throw new Error(`Failed to parse "${tsconfigPath}": the root value must be a JSON object.`);

  return parsed;
};

const mergeTsConfig = (
  content: string,
  parsed: Record<string, unknown>,
  tsconfigPath: string,
  source: string,
): string => {
  const { compilerOptions: existingCompilerOptions, include } = parsed;

  if (
    Object.hasOwn(parsed, "include") &&
    (!Array.isArray(include) || include.some((entry) => typeof entry !== "string"))
  ) {
    throw new Error(
      `Failed to update "${tsconfigPath}": the "include" property must be an array of strings.`,
    );
  }

  if (Object.hasOwn(parsed, "compilerOptions") && !isPlainObject(existingCompilerOptions)) {
    throw new Error(
      `Failed to update "${tsconfigPath}": the "compilerOptions" property must be an object.`,
    );
  }

  const formattingOptions = getFormattingOptions(content);
  let updatedContent = content;

  for (const [option, value] of Object.entries(compilerOptions)) {
    updatedContent = applyEdits(
      updatedContent,
      modify(updatedContent, ["compilerOptions", option], value, { formattingOptions }),
    );
  }

  for (const entry of getIncludeEntries(source)) {
    updatedContent = applyEdits(
      updatedContent,
      modify(updatedContent, ["include", -1], entry, { formattingOptions }),
    );
  }

  return updatedContent;
};

export const prepareTsConfig = ({
  source,
  locale,
  cwd = process.cwd(),
}: CreateTsConfigOptions): FileChange => {
  const tsconfigPath = path.resolve(cwd, "tsconfig.json");
  let tsconfigContent: string;

  if (existsSync(tsconfigPath)) {
    console.log(locale.flow.updateTsConfig);

    const currentContent = readFileSync(tsconfigPath, { encoding: "utf-8" });
    const parsed = parseTsConfig(currentContent, tsconfigPath);

    tsconfigContent = mergeTsConfig(currentContent, parsed, tsconfigPath, source);
  } else {
    console.log(locale.flow.createTsConfig);

    tsconfigContent = `${JSON.stringify(
      {
        compilerOptions: {
          ...compilerOptions,
          target: "ES2022",
        },
        include: getIncludeEntries(source),
        exclude: ["node_modules"],
      },
      null,
      2,
    )}\n`;
  }

  return { path: tsconfigPath, content: tsconfigContent };
};

export const createTsConfig = (options: CreateTsConfigOptions): void => {
  writeFileChanges([prepareTsConfig(options)]);
};
