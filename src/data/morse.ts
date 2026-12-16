import React from "react";

export const MORSE_TEMPLATE = "• — • — • — • — • —";

export const PERSIAN_SCRIPT_REGEX =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u200C\u200F]/g;

export const containsPersianScript = (value: string): boolean => {
  PERSIAN_SCRIPT_REGEX.lastIndex = 0;
  return PERSIAN_SCRIPT_REGEX.test(value);
};

export const stripPersianScript = (value: string): string => {
  return value.replace(PERSIAN_SCRIPT_REGEX, "");
};

export const MORSE_MAP: Record<string, string> = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "0": "-----",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  "@": ".--.-.",
  ".": ".-.-.-",
  "-": "-....-",
  "_": "..--.-",
  "+": ".-.-.",
  "/": "-..-.",
  " ": "/",
};

export const charToMorseSequence = (
  char: string,
  options?: { scramble?: boolean; salt?: number }
): ("dot" | "dash")[] => {
  const upper = char.toUpperCase();
  const code = MORSE_MAP[upper];

  const baseSeq: ("dot" | "dash")[] = code
    ? code === "/"
      ? ["dot"]
      : code.split("").map((symbol) => (symbol === "-" ? "dash" : "dot"))
    : char.charCodeAt(0) % 2 === 0
    ? ["dot", "dash"]
    : ["dash", "dot"];

  if (!options?.scramble) {
    return baseSeq;
  }

  const salt = options.salt ?? 0;
  const shifted = baseSeq.map((pulse, idx) => {
    const flip = (char.charCodeAt(0) + idx + salt) % 2 === 0;
    return flip ? (pulse === "dash" ? "dot" : "dash") : pulse;
  });

  if (shifted.length > 1 && shifted.every((p) => p === shifted[0])) {
    shifted[shifted.length - 1] = shifted[0] === "dash" ? "dot" : "dash";
  }

  return shifted;
};

export const formatTextAsMorseTape = (
  text: string,
  options?: { scramble?: boolean }
): string => {
  const tokens = text.split("").map((ch, idx) => {
    const seq = charToMorseSequence(ch, {
      scramble: options?.scramble,
      salt: idx,
    });
    return seq.map((pulse) => (pulse === "dash" ? "—" : "•")).join("");
  });

  const joined = tokens.join("  ");
  return joined.length > 30 ? `… ${joined.slice(-28)}` : joined;
};

export const isActualCharacterTyped = (
  e: React.ChangeEvent<HTMLInputElement>,
  previousValue: string,
  sanitizedNextValue: string
): boolean => {
  const nativeEvent = e.nativeEvent as InputEvent;
  const inputType = nativeEvent?.inputType;

  if (inputType) {
    return (
      (inputType === "insertText" || inputType === "insertCompositionText") &&
      sanitizedNextValue.length > previousValue.length
    );
  }

  return sanitizedNextValue.length > previousValue.length;
};
