import { describe, expect, it } from "vitest";
import {
  getIranSolarHoliday,
  isLeapJalaliYear,
  isoToJalaliLabel,
  jalaliMonthLength,
  jalaliToDate,
  jalaliToISO,
  toGregorian,
  toJalali,
} from "./jalali";

describe("jalali calendar conversion", () => {
  it("converts Nowruz accurately between Gregorian and Jalali", () => {
    expect(toJalali(2024, 3, 20)).toEqual({ jy: 1403, jm: 1, jd: 1 });
    expect(toGregorian(1403, 1, 1)).toEqual({ gy: 2024, gm: 3, gd: 20 });
    expect(toJalali(2025, 3, 21)).toEqual({ jy: 1404, jm: 1, jd: 1 });
    expect(toGregorian(1404, 1, 1)).toEqual({ gy: 2025, gm: 3, gd: 21 });
  });

  it("handles Esfand leap year length correctly", () => {
    expect(isLeapJalaliYear(1403)).toBe(true);
    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(isLeapJalaliYear(1404)).toBe(false);
    expect(jalaliMonthLength(1404, 12)).toBe(29);
    expect(jalaliMonthLength(1404, 1)).toBe(31);
    expect(jalaliMonthLength(1404, 7)).toBe(30);
  });

  it("round-trips ISO dates and formats Persian labels", () => {
    const iso = jalaliToISO(1405, 1, 1);
    expect(iso).toBe("2026-03-21");
    expect(isoToJalaliLabel(iso)).toContain("فروردین");
    const first = jalaliToDate(1405, 1, 1);
    expect(first.getDay()).toBe(6); // Saturday
  });

  it("identifies Iranian fixed solar holidays", () => {
    expect(getIranSolarHoliday(1, 1)).toBe("عید نوروز");
    expect(getIranSolarHoliday(1, 13)).toBe("روز طبیعت");
    expect(getIranSolarHoliday(11, 22)).toBe("پیروزی انقلاب اسلامی");
    expect(getIranSolarHoliday(5, 10)).toBeNull();
  });
});
