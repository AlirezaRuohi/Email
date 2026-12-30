import { describe, expect, it } from "vitest";
import { isSafeUrl, sanitizeHtml } from "./sanitizeHtml";

describe("sanitizeHtml", () => {
  it("strips scripts, event handlers, svg, and unsafe URLs", () => {
    const dirty =
      '<p onclick="alert(1)">سلام</p><script>alert(2)</script><svg><circle /></svg><a href="javascript:alert(3)">کلیک</a>';
    const clean = sanitizeHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("<svg");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("سلام");
  });

  it("keeps safe formatting, tables, and safe links with noopener noreferrer", () => {
    const html =
      '<p><strong>مهم</strong></p><table><tr><td>۱</td></tr></table><a href="https://ustmb.ac.ir">سایت</a>';
    const clean = sanitizeHtml(html);
    expect(clean).toContain("<strong>مهم</strong>");
    expect(clean).toContain("<table>");
    expect(clean).toContain('href="https://ustmb.ac.ir"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  it("blocks external remote images when allowRemoteImages is false", () => {
    const html = '<img src="https://tracker.example/pixel.png" alt="عکس" />';
    const clean = sanitizeHtml(html, { allowRemoteImages: false });
    expect(clean).not.toContain("https://tracker.example");
    expect(clean).toContain('alt="عکس"');
  });

  it("validates URL protocols strictly", () => {
    expect(isSafeUrl("https://ustmb.ac.ir")).toBe(true);
    expect(isSafeUrl("mailto:test@ustmb.ac.ir")).toBe(true);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("data:text/html,<script>x</script>")).toBe(false);
  });
});
