import { describe, expect, it } from "vitest";
import rulesJson from "../../public/fonts/ghalatyab-rules.json";
import { createGhalatyabFixer, type GhalatyabRules } from "./ghalatyabFix";

const fixPersian = createGhalatyabFixer(rulesJson as unknown as GhalatyabRules);

describe("ghalatyabFix", () => {
  it("fixes common Persian misspellings and half-spaces", () => {
    const res = fixPersian("کتاب را روی میز گزاشتم و می روم تا کتاب ها را بیاورم.");
    expect(res.text).toContain("گذاشتم");
    expect(res.text).toContain("می\u200cروم");
    expect(res.text).toContain("کتاب\u200cها");
    expect(res.fixed).toBeGreaterThanOrEqual(3);
  });

  it("normalizes Arabic yeh/kaf in Persian words", () => {
    const res = fixPersian("اين كتاب خوب است.");
    expect(res.text).toBe("این کتاب خوب است.");
    expect(res.fixed).toBeGreaterThanOrEqual(2);
  });

  it("fixes homophones using near-word context", () => {
    const res = fixPersian("بچه ها حاظر نبودند.");
    expect(res.text).toContain("حاضر");
    expect(res.text).toContain("بچه\u200cها");
  });

  it("reports zero fixes on already clean Persian text", () => {
    const res = fixPersian("دانشگاه علوم و فنون مازندران");
    expect(res.text).toBe("دانشگاه علوم و فنون مازندران");
    expect(res.fixed).toBe(0);
  });
});
