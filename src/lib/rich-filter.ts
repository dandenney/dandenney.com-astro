import { parseSearchTokens, type RichInputToken } from "rich-input";

export function normalizeFilterText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export interface CompiledRichFilter<T> {
  active: boolean;
  matches: (item: T) => boolean;
}

type Predicate<T> = (item: T) => boolean;

interface CompileOptions {
  operators?: string;
  combinators?: string;
  delimiters?: string;
}

export function compileRichFilter<T>(
  query: string,
  matchField: (item: T, field: string, value: string) => boolean,
  matchText: (item: T, text: string) => boolean,
  options: CompileOptions = {},
): CompiledRichFilter<T> {
  const tokens = parseSearchTokens(
    query,
    options.operators ?? "-",
    options.combinators ?? "AND OR",
    options.delimiters ?? "()",
  ).filter((t) => t.type !== "whitespace");

  const meaningful = tokens.filter((t) => {
    if (t.type === "keyword") return t.innerValue.trim().length > 0;
    if (t.type === "text") {
      const bare = t.operator ? t.raw.slice(t.operator.length) : t.raw;
      return bare.trim().length > 0;
    }
    return true;
  });

  const hasTerm = meaningful.some(
    (t) => t.type === "keyword" || t.type === "text",
  );
  if (!hasTerm) {
    return { active: false, matches: () => true };
  }

  let index = 0;

  const peek = (): RichInputToken | undefined => meaningful[index];
  const next = (): RichInputToken | undefined => meaningful[index++];

  const parsePrimary = (): Predicate<T> | null => {
    const token = peek();
    if (!token) return null;

    if (token.type === "delimiter" && token.role === "open") {
      next();
      const inner = parseOr();
      const closing = peek();
      if (closing?.type === "delimiter" && closing.role === "close") {
        next();
      }
      return inner;
    }

    if (token.type === "delimiter" && token.role === "close") {
      next();
      return null;
    }

    if (token.type === "combinator") {
      next();
      return null;
    }

    if (token.type === "keyword") {
      next();
      const field = token.keywordLower;
      const value = normalizeFilterText(token.innerValue.trim());
      const negated = token.operator === "-";
      return (item) => {
        const hit = matchField(item, field, value);
        return negated ? !hit : hit;
      };
    }

    if (token.type === "text") {
      next();
      const negated = token.operator === "-";
      const rawText = token.operator
        ? token.raw.slice(token.operator.length)
        : token.raw;
      const value = normalizeFilterText(rawText.trim());
      if (!value) return null;
      return (item) => {
        const hit = matchText(item, value);
        return negated ? !hit : hit;
      };
    }

    next();
    return null;
  };

  const parseAnd = (): Predicate<T> | null => {
    const parts: Predicate<T>[] = [];

    while (index < meaningful.length) {
      const token = peek();
      if (!token) break;
      if (token.type === "delimiter" && token.role === "close") break;
      if (
        token.type === "combinator" &&
        token.combinator.toUpperCase() === "OR"
      ) {
        break;
      }
      if (
        token.type === "combinator" &&
        token.combinator.toUpperCase() === "AND"
      ) {
        next();
        continue;
      }

      const part = parsePrimary();
      if (part) parts.push(part);
    }

    if (parts.length === 0) return null;
    if (parts.length === 1) return parts[0];
    return (item) => parts.every((fn) => fn(item));
  };

  const parseOr = (): Predicate<T> | null => {
    const branches: Predicate<T>[] = [];
    const first = parseAnd();
    if (first) branches.push(first);

    while (index < meaningful.length) {
      const token = peek();
      if (
        token?.type === "combinator" &&
        token.combinator.toUpperCase() === "OR"
      ) {
        next();
        const right = parseAnd();
        if (right) branches.push(right);
      } else {
        break;
      }
    }

    if (branches.length === 0) return null;
    if (branches.length === 1) return branches[0];
    return (item) => branches.some((fn) => fn(item));
  };

  const root = parseOr();
  if (!root) {
    return { active: false, matches: () => true };
  }

  return { active: true, matches: root };
}
