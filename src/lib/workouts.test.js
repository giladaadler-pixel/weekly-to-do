import { describe, it, expect } from "vitest";
import { groupWorkouts, loadView, saveView, VIEW_KEY } from "./workouts.js";

const set = (id, date, lift, weight, reps, extra = {}) => ({ id, date, lift, weight, reps, ...extra });
const plans = [
  { id: "push", name: "Push", exercises: ["Bench press", "Overhead press"] },
  { id: "pull", name: "Pull", exercises: ["Pull-up", "Barbell rows"] },
];

describe("groupWorkouts", () => {
  it("groups sets by day and plan, newest first", () => {
    const logs = [
      set("a", "2026-12-01", "Bench press", 135, 5, { planId: "push", planName: "Push" }),
      set("b", "2026-12-01", "Bench press", 145, 5, { planId: "push", planName: "Push" }),
      set("c", "2026-12-01", "Overhead press", 95, 8, { planId: "push", planName: "Push" }),
      set("d", "2026-12-02", "Pull-up", 20, 8, { planId: "pull", planName: "Pull" }),
      set("e", "2026-12-02", "Bench press", 100, 10, { planId: "push", planName: "Push" }),
    ];
    const w = groupWorkouts(logs, plans);
    expect(w.map((x) => [x.date, x.name])).toEqual([
      ["2026-12-02", "Push"],
      ["2026-12-02", "Pull"],
      ["2026-12-01", "Push"],
    ]);
    const push = w[2];
    expect(push.exercises.map((e) => [e.lift, e.sets.map((s) => s.id)])).toEqual([
      ["Bench press", ["a", "b"]],
      ["Overhead press", ["c"]],
    ]);
    expect(push.setCount).toBe(3);
    expect(push.volume).toBe(135 * 5 + 145 * 5 + 95 * 8);
  });

  it("uses the name saved on the sets, even after the plan is renamed or deleted", () => {
    const logs = [
      set("a", "2026-12-01", "Bench press", 135, 5, { planId: "push", planName: "Old push" }),
      set("b", "2026-12-02", "Squat", 185, 5, { planId: "gone", planName: "Legs" }),
    ];
    expect(groupWorkouts(logs, plans).map((w) => w.name)).toEqual(["Legs", "Old push"]);
  });

  it("groups old sets by day as Workout, or the one plan that fits them all", () => {
    const logs = [
      set("a", "2026-11-20", "Bench press", 135, 5),
      set("b", "2026-11-20", "Overhead press", 95, 5),
      set("c", "2026-11-21", "Bench press", 135, 5),
      set("d", "2026-11-21", "Squat", 185, 5),
    ];
    const w = groupWorkouts(logs, plans);
    expect(w.map((x) => [x.date, x.name, x.setCount])).toEqual([
      ["2026-11-21", "Workout", 2],
      ["2026-11-20", "Push", 2],
    ]);
  });

  it("does not change the logs", () => {
    const logs = [set("a", "2026-11-20", "Bench press", 135, 5)];
    const copy = structuredClone(logs);
    groupWorkouts(logs, plans);
    expect(logs).toEqual(copy);
  });
});

describe("history view", () => {
  it("saves and clears the open workout", () => {
    saveView("2026-12-01|push", localStorage);
    expect(localStorage.getItem(VIEW_KEY)).toBe("2026-12-01|push");
    expect(loadView(localStorage)).toBe("2026-12-01|push");
    saveView("", localStorage);
    expect(loadView(localStorage)).toBe("");
  });
});
