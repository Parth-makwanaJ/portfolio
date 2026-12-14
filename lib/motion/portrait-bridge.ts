/**
 * The scroll lift-off, shared between the scroll runtime (which drives it) and the 3D scene
 * (which draws it). Both modules load lazily; this tiny one sits between them.
 *   rise  0 on the face, 1 above the top of the viewport: the real glasses lift off
 *   fade  0 to 1: the bust fades out
 */

export type LiftState = { rise: number; fade: number };

type Listener = (s: LiftState) => void;

let listener: Listener | null = null;
let current: LiftState = { rise: 0, fade: 0 };

export function onLift(fn: Listener | null) {
  listener = fn;
  fn?.(current);
}

/** The scroll runtime has set up the page (the hero's pin and its spacer): the scene mounts after
 *  that, so it measures the hero as it will stay. */
let pageSet: () => void = () => {};
export const runtimeSet = new Promise<void>((r) => (pageSet = r));
export function markRuntimeSet() {
  pageSet();
}

export function setLift(s: LiftState) {
  if (s.rise === current.rise && s.fade === current.fade) return;
  current = s;
  listener?.(s);
}
