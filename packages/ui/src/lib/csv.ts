/** Escape formula-like strings for spreadsheet consumers. Numeric values retain their sign. */
export function toCSV(
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[],
  { escapeFormulas = true } = {},
) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          let text = String(value ?? "");
          if (escapeFormulas && typeof value === "string" && /^(?:\s*[=+@-]|[\t\r\n])/.test(text))
            text = "'" + text;
          return '"' + text.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
export function parseCSV(input: string, { maxRows = 100000, maxColumns = 1000 } = {}) {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  function push() {
    if (row.length >= maxColumns) throw RangeError("Too many columns");
    row.push(cell);
    cell = "";
    closed = false;
  }
  function finish() {
    push();
    if (rows.length >= maxRows) throw RangeError("Too many rows");
    rows.push(row);
    row = [];
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += c;
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (c === ",") push();
    else if (c === "\r" || c === "\n") {
      finish();
      if (c === "\r" && text[i + 1] === "\n") i++;
    } else if (closed) throw SyntaxError("Unexpected text after quote");
    else if (c === '"') {
      if (cell) throw SyntaxError("Unexpected quote");
      quoted = true;
    } else cell += c;
  }
  if (quoted) throw SyntaxError("Unclosed quote");
  if (row.length || cell || closed) finish();
  return rows;
}
