const SHELL_SPECIAL_CHAR = /[\s"'`$&|;<>()*?!^%[\]{}#~\\=,]/u;
const YAML_PLAIN_SAFE = /^[\p{L}\p{N}_./+-]+$/u;

export const quoteShellArg = (value: string): string => {
  if (!SHELL_SPECIAL_CHAR.test(value)) return value;

  return `"${value.replaceAll(/["$`\\]/gu, (char) => `\\${char}`)}"`;
};

export const quoteYamlScalar = (value: string): string =>
  YAML_PLAIN_SAFE.test(value) ? value : JSON.stringify(value);
