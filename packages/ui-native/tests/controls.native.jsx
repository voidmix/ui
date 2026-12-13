import React from "react";
import { Animated } from "react-native";

import { act, create } from "react-test-renderer";
import { VoidmixNativeProvider } from "../src/theme";
import { Checkbox } from "../src/components/checkbox";
import { ApprovalCard } from "../src/components/approval-card";
import { Button } from "../src/components/button";

jest.mock("uniwind", () => ({ Uniwind: { setTheme: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// Load the resolved badge's lazy React Native module before timing approval interactions.
void Animated.View;

test("native checkbox, disabled actions and haptic feedback", async () => {
  const change = jest.fn();
  const haptic = jest.fn();
  let tree;
  await act(async () => {
    tree = create(
      <VoidmixNativeProvider defaultMode="dark" defaultPalette="iris" onHaptic={haptic}>
        <Checkbox label="Review" onCheckedChange={change} />
        <Button loading>Submit</Button>
      </VoidmixNativeProvider>,
    );
  });
  const box = tree.root.findByProps({ accessibilityRole: "checkbox" });
  const button = tree.root.findByProps({ accessibilityRole: "button" });
  expect(box.props.accessibilityState.checked).toBe(false);
  expect(button.props.disabled).toBe(true);
  await act(async () => box.props.onPress());
  expect(box.props.accessibilityState.checked).toBe(true);
  expect(change).toHaveBeenCalledWith(true);
  expect(haptic).toHaveBeenCalledWith("selection");
  await act(async () => tree.unmount());
});
test("one decision at a time and retry after rejection", async () => {
  let tree;
  const approve = jest
    .fn()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce(undefined);
  await act(async () => {
    tree = create(
      <VoidmixNativeProvider>
        <ApprovalCard title="Ship?" onApprove={approve} />
      </VoidmixNativeProvider>,
    );
  });
  const press = () => tree.root.findAllByType(Button).at(-1).props.onPress();
  await act(async () => {
    press();
    press();
  });
  expect(approve).toHaveBeenCalledTimes(1);
  expect(tree.root.findByProps({ accessibilityRole: "alert" })).toBeTruthy();
  await act(async () => press());
  expect(approve).toHaveBeenCalledTimes(2);
  expect(tree.root.findAllByType(Button)).toHaveLength(0);
  await act(async () => tree.unmount());
});
