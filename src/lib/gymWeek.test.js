import { describe, it, expect } from "vitest";
import { shortNumber, trend, weekSummary } from "./gymWeek.js";

// 2026-10-28 is a Wednesday: this week is Oct 25 (Sun) – Oct 31, last week Oct 18 – 24.
const today = "2026-10-28";
const log = (id, date, lift, weight, reps, extra = {}) => ({ id, date, lift, weight, reps, ...extra });

describe("trend", () => {
  it("is null with nothing either week, up from 0, and steady within 10%", () => {
    expect(trend(0, 0)).toBe(null);
    expect(trend(3, 0)).toBe("up");
    expect(trend(10, 11)).toBe("steady");
    expect(trend(12, 10)).toBe("up");
    expect(trend(8, 10)).toBe("down");
    expect(trend(0, 5)).toBe("down");
  });
});

describe("weekSummary", () => {
  it("handles no sets and no plans", () => {
    const s = weekSummary([], [], today);
    expect(s.days.map((d) => d.sets)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(s.days[0].date).toBe("2026-10-25");
    expect(s).toMatchObject({ sessions: 0, sets: 0, lastSets: 0, volume: 0, lastVolume: 0, bestBench: 0, benchPR: false });
    expect(s.donePlanIds.size).toBe(0);
  });

  it("counts this week's sets per day, sessions and volume, and last week's for comparison", () => {
    const logs = [
      log("a", "2026-10-20", "Squat", 200, 5),
      log("b", "2026-10-26", "Squat", 200, 5),
      log("c", "2026-10-26", "Squat", 210, 3),
      log("d", "2026-10-28", "Deadlift", 300, 2),
      log("e", "2026-11-01", "Squat", 100, 1),
    ];
    const s = weekSummary(logs, [], today);
    expect(s.days.map((d) => d.sets)).toEqual([0, 2, 0, 1, 0, 0, 0]);
    expect(s.sessions).toBe(2);
    expect(s.sets).toBe(3);
    expect(s.lastSets).toBe(1);
    expect(s.volume).toBe(1000 + 630 + 600);
    expect(s.lastVolume).toBe(1000);
  });

  it("best bench is all-time, and a PR only when beaten this week", () => {
    const old = [log("a", "2026-10-10", "Bench press", 185, 3)];
    expect(weekSummary([...old, log("b", "2026-10-27", "Bench press", 175, 5)], [], today)).toMatchObject({
      bestBench: 185,
      benchPR: false,
    });
    expect(weekSummary([...old, log("b", "2026-10-27", "Bench press", 190, 1)], [], today)).toMatchObject({
      bestBench: 190,
      benchPR: true,
    });
    // Matching the old best isn't a PR.
    expect(weekSummary([...old, log("b", "2026-10-27", "Bench press", 185, 1)], [], today).benchPR).toBe(false);
  });

  it("marks a plan done when a workout this week used it", () => {
    const plans = [
      { id: "p1", name: "Push day", exercises: ["Bench press"] },
      { id: "p2", name: "Leg day", exercises: ["Squat"] },
    ];
    const logs = [
      log("a", "2026-10-27", "Bench press", 150, 5, { planId: "p1", planName: "Push day" }),
      log("b", "2026-10-21", "Squat", 200, 5, { planId: "p2", planName: "Leg day" }),
    ];
    expect([...weekSummary(logs, plans, today).donePlanIds]).toEqual(["p1"]);
  });
});

describe("shortNumber", () => {
  it("keeps big totals short", () => {
    expect(shortNumber(0)).toBe("0");
    expect(shortNumber(9850)).toBe("9,850");
    expect(shortNumber(12_450)).toBe("12.5k");
    expect(shortNumber(20_000)).toBe("20k");
    expect(shortNumber(1_240_000)).toBe("1.2M");
  });
});
