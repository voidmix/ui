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

import { AgentComposer, MessageList, ApprovalPreview } from "../src/agent/workspace";
import { validCron, SecretField, KeyValueEditor } from "../src/settings-fields";
import { ApprovalCard } from "../src/components/approval-card";
import { StreamingMarkdown } from "../src/integrations/markdown";

test("workspace handles stale models, uploads and disabled links", () => {
  const html = renderToStaticMarkup(
    <VoidmixProvider locale="zh-CN">
      <MessageList>
        <StreamingMarkdown links="text">
          {
            "[site](https://example.org) ![alt](https://example.org/a.png) <script>alert(1)</script>"
          }
        </StreamingMarkdown>
      </MessageList>
      <AgentComposer
        defaultValue="hello"
        model="removed"
        models={[]}
        attachments={[{ id: "p", name: "a.png", progress: 25 }]}
        onSend={() => {}}
      />
      <ApprovalPreview kind="diff" text={"+<script>\n-remove"} />
    </VoidmixProvider>,
  );
  expect(html).toContain('role="log"');
  expect(html).toContain("模型已失效");
  expect(html).toContain("<progress");
  expect(html).not.toMatch(/<a |<img|<script/);
  expect(html).toContain("alt");
  expect(html).toContain("&lt;script&gt;");
});
test("server deadlines fail closed", () => {
  for (const expiresAt of [0, Number.NaN]) {
    const html = renderToStaticMarkup(
      <ApprovalCard title="Request" expiresAt={expiresAt} onRefresh={() => {}} />,
    );
    expect(html).toContain("Expired");
    expect(html).toContain("Refresh");
  }
});
test("settings validate schedule ranges and duplicate keys", () => {
  for (const s of ["*/15 9-17 * * 1-5", "0 0 1,15 * 0,7"]) expect(validCron(s)).toBe(true);
  for (const s of [
    "* *",
    "60 * * * *",
    "0 24 * * *",
    "*/0 * * * *",
    "0 * 0 * *",
    "0 * * 13 *",
    "0 * * * 7-1",
  ])
    expect(validCron(s)).toBe(false);
  const html = renderToStaticMarkup(
    <>
      <SecretField label="Token" />
      <KeyValueEditor
        label="Headers"
        onChange={() => {}}
        value={[
          { id: "1", key: "x", value: "a" },
          { id: "2", key: " x ", value: "b" },
        ]}
      />
    </>,
  );
  expect(html).toContain('type="password"');
  expect(html).toContain("Duplicate key");
});
