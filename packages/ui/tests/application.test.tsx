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
