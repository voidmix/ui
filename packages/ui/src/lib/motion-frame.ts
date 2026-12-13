import { cancelFrame, frame } from "motion";

const scheduled = new Map<number, Parameters<typeof frame.update>[0]>();
let nextId = 0;

export function scheduleMotionFrame(callback: FrameRequestCallback) {
  const id = ++nextId;
  const update: Parameters<typeof frame.update>[0] = ({ timestamp }) => {
    if (!scheduled.delete(id)) return;
    try {
      callback(timestamp);
    } catch (error) {
      // Report outside Motion's batch so the remaining frame callbacks can run.
      queueMicrotask(() => {
        throw error;
      });
    }
  };
  scheduled.set(id, update);
  frame.update(update);
  return id;
}

export function cancelMotionFrame(id: number) {
  const update = scheduled.get(id);
  if (!update) return;
  scheduled.delete(id);
  cancelFrame(update);
}

// Allow one paint between resetting an animation and playing it again.
export function afterMotionPaint(callback: () => void) {
  let id = scheduleMotionFrame(() => {
    id = scheduleMotionFrame(callback);
  });
  return () => cancelMotionFrame(id);
}
