export const passwordHint =
  "Use at least 8 characters, including an uppercase letter, a lowercase letter, a number and a special character (such as @, # or !).";

const rules = [/\p{Lu}/u, /\p{Ll}/u, /[0-9]/, /[\p{P}\p{S}]/u];

export function validPassword(value: unknown): boolean {
  return (
    typeof value === "string" &&
    value.length <= 128 &&
    Array.from(value.trim()).length >= 8 &&
    rules.every((rule) => rule.test(value))
  );
}

// Estimate only. A predictable password can still satisfy all four rules.
export function passwordStrength(value: string) {
  if (!value) return 0;
  if (
    /(?:123|abc|qwe|pass|admin|rider|letmein|password|987|321|(.)\1\1)/i.test(
      value,
    ) ||
    new Set(value.toLowerCase()).size < 5
  )
    return 1;
  if (!validPassword(value))
    return value.length >= 6 &&
      rules.filter((rule) => rule.test(value)).length >= 3
      ? 2
      : 1;
  return new Set(value.toLowerCase()).size >= 7 &&
    !/^[A-Z][a-z]+[0-9\W_]+$/.test(value)
    ? 4
    : 3;
}
