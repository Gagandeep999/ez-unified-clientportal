/** Suggests a 3-character client code from a name, avoiding codes in use. */
export function suggestWorkspaceCode(name: string, taken: ReadonlySet<string>) {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  let base: string;
  if (words.length === 0) {
    return "";
  } else if (words.length === 1) {
    base = words[0].slice(0, 3);
  } else if (words.length === 2) {
    base = words[0].slice(0, 2) + words[1][0];
  } else {
    base = words.slice(0, 3).map((word) => word[0]).join("");
  }
  base = base.padEnd(3, "X");

  if (!taken.has(base)) {
    return base;
  }
  for (const digit of "123456789") {
    const candidate = base.slice(0, 2) + digit;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }
  return base;
}
