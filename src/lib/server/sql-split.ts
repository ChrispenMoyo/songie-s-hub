/**
 * Splits a SQL script into individual statements, respecting string
 * literals, quoted identifiers, line comments and dollar-quoted function
 * bodies (whose semicolons must not split). Used by the migration runner
 * and the test bootstrap so every statement can be sent on its own.
 */
export function splitSqlStatements(content: string): string[] {
  const statements: string[] = [];
  let current = "";
  let i = 0;
  let quote: string | null = null; // "'" or '"'

  const flush = (): void => {
    const trimmed = current.trim();
    if (trimmed.length > 0 && !trimmed.split("\n").every((line) => line.trim().startsWith("--"))) {
      statements.push(trimmed);
    }
    current = "";
  };

  while (i < content.length) {
    const char = content[i]!;
    if (quote === null) {
      if (char === "'" || char === '"') {
        quote = char;
        current += char;
        i += 1;
      } else if (char === "$") {
        // Capture the whole $tag$ … $tag$ body as literal text.
        const match = /^\$[A-Za-z_]*\$/.exec(content.slice(i));
        if (match) {
          const tag = match[0];
          const end = content.indexOf(tag, i + tag.length);
          if (end === -1) {
            current += content.slice(i);
            i = content.length;
          } else {
            current += content.slice(i, end + tag.length);
            i = end + tag.length;
          }
        } else {
          current += char;
          i += 1;
        }
      } else if (char === "-" && content[i + 1] === "-") {
        // Line comment — keep but terminate at newline.
        const end = content.indexOf("\n", i);
        const stop = end === -1 ? content.length : end;
        current += content.slice(i, stop);
        i = stop;
      } else if (char === ";") {
        flush();
        i += 1;
      } else {
        current += char;
        i += 1;
      }
    } else {
      current += char;
      if (char === quote) {
        // Doubled quote ('' / "") stays inside the literal.
        if (content[i + 1] === quote) {
          current += quote;
          i += 2;
        } else {
          quote = null;
          i += 1;
        }
      } else {
        i += 1;
      }
    }
  }
  flush();
  return statements;
}
