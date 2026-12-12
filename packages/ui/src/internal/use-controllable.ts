import { useControllableState } from "../hooks/use-controllable-state";

export function useControllable<T>(value: T | undefined, initial: T, onChange?: (v: T) => void) {
  return useControllableState({ value, defaultValue: initial, onChange });
}
