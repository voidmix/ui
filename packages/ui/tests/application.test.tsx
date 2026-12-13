import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Calendar, monthDays } from "../src/calendar";
import { moveItem } from "../src/layout";
import { Tabs, PasswordInput, Accordion, RadioGroup } from "../src/controls";
import { VoidmixProvider } from "../src/ui/voidmix-provider";
test("calendar handles leap years, week offsets and one tab stop", () => {
  const date = new Date(2024, 1, 29),
    days = monthDays(date);
  expect(days[0].getDay()).toBe(1);
  expect(days.at(-1)?.getDay()).toBe(0);
  expect(days.filter((d) => d.getMonth() === 1)).toHaveLength(29);
  const html = renderToStaticMarkup(<Calendar today={date} value={date} />);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  expect(html).toContain('aria-current="date"');
});
test("move retains order and never drops data on invalid drops", () => {
  const input = Object.freeze(["a", "b", "c"]);
  expect(moveItem(input, 0, 2)).toEqual(["b", "c", "a"]);
  expect(moveItem(input, 1, -1)).toEqual(input);
});
test("controls support localized SSR, stable radio names and disabled tabs", () => {
  const items = [
    { id: "a", label: "A", disabled: true, content: "Disabled" },
    { id: "b", label: "B", content: "Ready" },
  ];
  const html = renderToStaticMarkup(
    <VoidmixProvider locale="zh-CN">
      <PasswordInput label="密码" />
      <Tabs items={items} label="test" />
      <Accordion items={items} />
      <RadioGroup name="choice" label="Choice" options={[{ label: "First", value: "1" }]} />
    </VoidmixProvider>,
  );
  expect(html).toContain("显示密码");
  expect(html).toContain("Ready");
  expect(html).toContain('name="choice"');
});
import { parseCSV, toCSV } from "../src/lib/csv";
import { draftValues } from "../src/integrations/tanstack-form/schema";
test("CSV handles quotes, newlines, BOM and rejects malformed or excessive input", () => {
  const data = [
    ["one", "two"],
    ["line\nnext", 'a,"b'],
    ["", ""],
  ];
  expect(parseCSV("\uFEFF" + toCSV(data) + "\r\n")).toEqual(data);
  expect(parseCSV(toCSV([["=1+1", " +cmd", -5]]))).toEqual([["'=1+1", "' +cmd", "-5"]]);
  for (const bad of ['"bad', '"a"b', 'a"']) expect(() => parseCSV(bad)).toThrow();
  expect(() => parseCSV("a,b", { maxColumns: 1 })).toThrow();
});
test("draft allowlist excludes passwords and readonly fields", () => {
  const data = { name: "Anne", password: "no", id: "test", email: "none" };
  expect(
    draftValues(
      data,
      [
        { name: "name", label: "N" },
        { name: "email", label: "E" },
        { name: "password", label: "P", component: "password" },
        { name: "id", label: "ID", readOnly: true },
      ],
      ["name", "password", "id"],
    ),
  ).toEqual({ name: "Anne" });
});
import { pasteRange } from "../src/integrations/sheet";
test("spreadsheet pastes validate the entire range and protect read-only cells", () => {
  const rows = ["a", "b"],
    col = { id: "name", label: "Name", read: (s: string) => s },
    columns = [col, { ...col, id: "id", readOnly: true }];
  expect(pasteRange(rows, columns, col.read, 0, 0, "A\r\nB\r\n")).toEqual([
    { row: "a", column: "name", value: "A" },
    { row: "b", column: "name", value: "B" },
  ]);
  expect(() => pasteRange(rows, columns, col.read, 0, 0, "A\tB")).toThrow();
  expect(() => pasteRange(rows, columns, col.read, 1, 0, "X\nY")).toThrow();
});
