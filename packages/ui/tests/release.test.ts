import { expect, test } from "bun:test";
import { checkRelease, notes } from "../../../scripts/check-ui-release.mjs";
test("release accepts matching canary history and a complete changelog section", () => {
  const tag = "@voidmix/ui@0.4.0";
  const input = { ref: "refs/tags/" + tag, sha: "a", tag, run: () => "" };
  expect(() => checkRelease(input)).not.toThrow();
  for (const ref of ["refs/heads/other", "refs/tags/@voidmix/ui@0.3.0"])
    expect(() => checkRelease({ ...input, ref })).toThrow();
  expect(() =>
    checkRelease({
      ...input,
      run: () => {
        throw Error("off branch");
      },
    }),
  ).toThrow();
  expect(() => checkRelease({ ...input, run: () => "b" })).toThrow();
  expect(notes("## 0.4.0\n\n### Updates\n\n- one\n- two\n\n## 0.3.0\nold", "0.4.0")).toBe(
    "### Updates\n\n- one\n- two",
  );
});
