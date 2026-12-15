export interface MorsePulse {
  id: number;
  type: "dot" | "dash";
  authStatus?: "verified" | "denied";
  requestId?: number;
  isAuthRequest?: boolean;
  decodedChar?: string;
  field?: "email" | "password";
}

export interface QueuedMorseItem {
  type: "dot" | "dash";
  authStatus?: "verified" | "denied";
  requestId?: number;
  isAuthRequest?: boolean;
  decodedChar?: string;
  field?: "email" | "password";
}

export interface ReturnPulse {
  id: number;
  status: "verified" | "denied";
  requestId: number;
}

export type PerchSlotId = "left-a" | "left-b" | "right-a" | "right-b";

export interface BirdInstance {
  id: number;
  startSide: "left" | "right";
  endSide: "left" | "right";
  perchSlot: PerchSlotId | null;
  perchTime: number;
  speedMultiplier: number;
  laneYOffset: number;
}

export interface StampState {
  id: number;
  status: "verified" | "denied";
}

export interface ReceivedCharFlash {
  id: number;
  char: string;
  field: "email" | "password";
}

export interface PageSweepState {
  id: number;
  x: number;
  y: number;
  status: "verified" | "denied";
}

export type FieldAlertKind = "persian" | "required";