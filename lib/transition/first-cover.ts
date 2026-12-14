/**
 * The first-load cover's two strokes, for wide and for tall screens. They are drawn for a fixed
 * box and sliced to the viewport (preserveAspectRatio "xMidYMid slice": scaled to cover it, never
 * squashed), so they work in plain CSS, before any script. Server only: FirstCover.tsx puts them
 * in the HTML.
 */
import { COVER_BOXES, coverFor } from "@/lib/transition/paths";

export const FIRST_COVERS = {
  wide: coverFor(...COVER_BOXES.wide),
  tall: coverFor(...COVER_BOXES.tall),
};
