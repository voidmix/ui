"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../../lib/use-isomorphic-layout-effect";
import type { PetriNetProps, PetriPlace, PetriTransition } from "../petri-net";

export type PetriPhase = "in" | "work" | "out";
type Marking = Record<string, number>;

function initialMarking(places: PetriPlace[]): Marking {
  return Object.fromEntries(
    places.map(({ id, tokens }) => [
      id,
      Math.max(0, Math.floor(typeof tokens === "number" && Number.isFinite(tokens) ? tokens : 0)),
    ]),
  );
}

function reserveInputs(steps: PetriTransition[], current: Marking, active: Set<string>) {
  const next = { ...current };
  const ids = new Set(active);
  for (const step of steps) {
    if (ids.has(step.id) || step.inputs.length === 0) return null;
    ids.add(step.id);
    for (const input of step.inputs) {
      if (!(next[input] > 0)) return null;
      next[input]--;
    }
  }
  return next;
}

export function usePetriRun({
  places,
  transitions,
  run,
  loop,
  onFire,
  ms,
}: Pick<PetriNetProps, "places" | "transitions" | "run" | "loop" | "onFire"> & { ms: number }) {
  const [marking, setMarking] = useState(() => initialMarking(places));
  const markRef = useRef(marking);
  const active = useRef(new Set<string>());
  const [phase, setPhase] = useState<Record<string, PetriPhase>>({});
  const [fired, setFired] = useState<Record<string, number>>({});
  const [rang, setRang] = useState<Record<string, number>>({});
  const [last, setLast] = useState("");
  const [waiting, setWaiting] = useState<string | null>(null);
  const [playing, setPlaying] = useState(!!run?.length);
  const timers = useRef(new Set<number>());
  const stepIndex = useRef(0);
  const clear = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current.clear();
  }, []);
  useEffect(() => clear, [clear]);

  const reset = useCallback(() => {
    clear();
    active.current.clear();
    stepIndex.current = 0;
    const initial = initialMarking(places);
    markRef.current = initial;
    setMarking(initial);
    setPhase({});
    setFired({});
    setRang({});
    setLast("");
    setWaiting(null);
  }, [clear, places]);

  const graphKey = JSON.stringify([
    places.map(({ id, tokens }) => [id, tokens]),
    transitions.map(({ id, inputs, outputs }) => [id, inputs, outputs]),
  ]);
  const graph = useRef(graphKey);
  useLayoutEffect(() => {
    if (graph.current === graphKey) return;
    graph.current = graphKey;
    reset();
  }, [graphKey, reset]);

  const fireGroup = useCallback(
    (steps: PetriTransition[]) => {
      const next = reserveInputs(steps, markRef.current, active.current);
      if (!next) return false;

      for (const step of steps) active.current.add(step.id);
      markRef.current = next;
      setMarking(next);
      const fast = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const later = (delay: number, callback: () => void) => {
        const timer = window.setTimeout(
          () => {
            timers.current.delete(timer);
            callback();
          },
          fast ? 0 : delay,
        );
        timers.current.add(timer);
      };

      for (const step of steps) {
        const { id, outputs } = step;
        setPhase((current) => ({ ...current, [id]: "in" }));
        later(ms, () => setPhase((current) => ({ ...current, [id]: "work" })));
        later(ms * 3, () => setPhase((current) => ({ ...current, [id]: "out" })));
        later(ms * 4, () => {
          active.current.delete(id);
          const marked = { ...markRef.current };
          for (const output of outputs) marked[output] = (marked[output] ?? 0) + 1;
          markRef.current = marked;
          setMarking(marked);
          setRang((current) => ({
            ...current,
            ...Object.fromEntries(outputs.map((output) => [output, (current[output] ?? 0) + 1])),
          }));
          setPhase(({ [id]: _, ...rest }) => rest);
          setFired((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
          const labels = outputs.map(
            (output) => places.find((place) => place.id === output)?.label,
          );
          setLast(`${step.label} fired${labels.length ? ` – ${labels.join(", ")}` : ""}`);
          onFire?.(id);
        });
      }
      return true;
    },
    [ms, onFire, places],
  );

  const busy = Object.keys(phase).length > 0;
  useEffect(() => {
    if (!playing || !run?.length) {
      setWaiting(null);
      return;
    }

    let group: PetriTransition[] = [];
    while (stepIndex.current < run.length && group.length === 0) {
      const item = run[stepIndex.current];
      const ids = Array.isArray(item) ? item : [item];
      group = ids.flatMap((id) => transitions.find((transition) => transition.id === id) ?? []);
      if (!group.length) stepIndex.current++;
    }
    if (!group.length) {
      if (busy) return;
      const timer = window.setTimeout(() => {
        if (loop) reset();
        else setPlaying(false);
      }, 2600);
      return () => window.clearTimeout(timer);
    }
    if (!reserveInputs(group, markRef.current, active.current)) {
      setWaiting(null);
      return;
    }
    const person = group.find((item) => item.person)?.id;
    setWaiting(person ?? null);
    const timer = window.setTimeout(
      () => {
        setWaiting(null);
        if (fireGroup(group)) stepIndex.current++;
      },
      person ? ms * 3.2 : ms * 0.9,
    );
    return () => window.clearTimeout(timer);
  }, [playing, run, marking, transitions, ms, busy, loop, reset, fireGroup]);

  function fire(id: string) {
    const target = transitions.find((transition) => transition.id === id);
    if (!target) return false;
    const item = run?.[stepIndex.current];
    const ids = Array.isArray(item) ? item : item ? [item] : [];
    if (!ids.includes(id)) return fireGroup([target]);

    const group = ids.flatMap(
      (key) => transitions.find((transition) => transition.id === key) ?? [],
    );
    if (!fireGroup(group)) return false;
    setWaiting(null);
    stepIndex.current++;
    return true;
  }

  return {
    marking,
    phase,
    fired,
    rang,
    last,
    playing,
    setPlaying,
    waiting,
    busy,
    fire,
    reset,
    enabled: (transition: PetriTransition, current: Marking) =>
      !phase[transition.id] &&
      transition.inputs.length > 0 &&
      transition.inputs.every((input) => (current[input] ?? 0) > 0),
  };
}
