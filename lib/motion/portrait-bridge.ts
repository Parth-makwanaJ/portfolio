/**
 * How far the glasses have lifted off the face (0 on the face, 1 gone), set by the scroll
 * runtime and read by the 3D scene: the scene fades its glasses out and turns the bust back to
 * the front as the pre-rendered picture of the same glasses takes over. Both modules load lazily;
 * this tiny one is shared between them.
 */

type Listener = (k: number) => void;

let listener: Listener | null = null;
let current = 0;

export function onLift(fn: Listener | null) {
  listener = fn;
  fn?.(current);
}

export function setLift(k: number) {
  if (k === current) return;
  current = k;
  listener?.(k);
}
