import type { PerchSlotId } from "../../types/telegraph";

export const PERCH_SLOTS: Record<
  PerchSlotId,
  { side: "left" | "right"; x: number; y: number }
> = {
  "left-a": { side: "left", x: 325, y: 286 },
  "left-b": { side: "left", x: 392, y: 281 },
  "right-a": { side: "right", x: 1052, y: 281 },
  "right-b": { side: "right", x: 1118, y: 286 },
};

export const ALL_PERCH_SLOTS: PerchSlotId[] = [
  "left-a",
  "left-b",
  "right-a",
  "right-b",
];
