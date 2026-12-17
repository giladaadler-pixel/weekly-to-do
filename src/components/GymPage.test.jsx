import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act, useState } from "react";
import GymPage from "./GymPage.jsx";
import RestTimer from "./RestTimer.jsx";
import { IDLE_SESSION, startSession, startTimer } from "../lib/restTimer.js";
import { TAB_KEY } from "./GymTabs.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  vi.useRealTimers();
  act(() => root.unmount());
  container.remove();
});

const gym = { logs: [], lifts: [{ id: "g1", lift: "Bench press", target: 225, due: "" }], customLifts: [], plans: [] };
const gymActions = {
  addLog: vi.fn(() => true),
  removeLog: vi.fn(),
  addLift: vi.fn(),
  removeLift: vi.fn(),
  addExercise: vi.fn(),
  forgetLift: vi.fn(),
  savePlan: vi.fn(() => true),
  deletePlan: vi.fn(),
};
const timerActions = () => ({
  startSession: vi.fn(),
  endSession: vi.fn(),
  start: vi.fn(),
  afterSet: vi.fn(),
  pause: vi.fn(),
  reset: vi.fn(),
  setDuration: vi.fn(),
});

// Holds Choose your workout like the App does, opened (as by the bottom bar's Start).
function ChoosingGym(props) {
  const [choosing, setChoosing] = useState(true);
  return <GymPage {...props} choosing={choosing} onChoosing={setChoosing} />;
}

// extra: more props, like choosing / onChoosing (the App holds Choose your workout), or
// startChoosing: true to open Choose your workout as the bottom bar's Start does.
function renderGym(session = IDLE_SESSION, actions = timerActions(), g = gym, onToast = vi.fn(), onAddEvent = vi.fn(), extra = {}) {
  const { startChoosing, ...rest } = extra;
  const Page = startChoosing ? ChoosingGym : GymPage;
  act(() =>
    root.render(
      <Page
        gym={g}
        todayIso="2026-10-28"
        gymActions={gymActions}
        gymSession={{ session, left: 90, actions }}
        onToast={onToast}
        onAddEvent={onAddEvent}
        {...rest}
      />,
    ),
  );
  return actions;
}

const tab = (label) => [...container.querySelectorAll('[role="tab"]')].find((t) => t.textContent === label);
const headings = () => [...container.querySelectorAll("h2")].map((h) => h.textContent.trim());

function typeInto(input, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const button = (text) => [...container.querySelectorAll("button")].find((b) => b.textContent.trim() === text);

describe("GymPage", () => {
  it("has three tabs and opens on Workout: log, rest timer, this week (no strength goals)", () => {
    renderGym();
    expect([...container.querySelectorAll('[role="tab"]')].map((t) => t.textContent)).toEqual(["Workout", "History", "Plans"]);
    expect(tab("Workout").getAttribute("aria-selected")).toBe("true");
    expect(headings()).toEqual(["Log a set", "Rest timer", "This week · 0 sessions"]);
    // No hero, bar chart or start pill any more.
    const workout = container.querySelector("#gym-panel-workout .gym-workout");
    expect([...workout.children].map((c) => c.className)).toEqual(["gym-focus", "gym-week-card"]);
    expect(container.querySelector(".strength-goals, .plan-goals")).toBe(null);
    expect(container.querySelector(".gym-hero, .gym-bars, .gym-pill")).toBe(null);
    expect(container.querySelector(".stat-row")).toBe(null);
    expect(container.querySelector(".gym-plans")).toBe(null);
    expect(container.querySelector(".gym-strip")).toBe(null);
  });

  it("switches tabs by click and arrow keys, and remembers the last one", () => {
    renderGym();
    act(() => tab("History").click());
    expect(headings()).toEqual(["Workout history"]);
    expect(container.querySelector('[role="tabpanel"]').getAttribute("aria-labelledby")).toBe("gym-tab-history");
    expect(localStorage.getItem(TAB_KEY)).toBe("history");
    act(() => tab("History").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
    expect(tab("Plans").getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tab("Plans"));
    act(() => tab("Plans").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
    expect(tab("Workout").getAttribute("aria-selected")).toBe("true");
    act(() => root.unmount());
    localStorage.setItem(TAB_KEY, "history");
    root = createRoot(container);
    renderGym();
    expect(tab("History").getAttribute("aria-selected")).toBe("true");
  });

  it("opens Workout when the remembered tab was the old Exercises tab", () => {
    for (const old of ["exercises", "nope"]) {
      localStorage.setItem(TAB_KEY, old);
      renderGym();
      expect(tab("Workout").getAttribute("aria-selected")).toBe("true");
      act(() => root.unmount());
      root = createRoot(container);
    }
  });

  it("shows a 90 second rest timer that starts by hand", () => {
    const actions = renderGym();
    expect(container.querySelector(".rest-clock").textContent).toBe("1:30");
    act(() => button("Start rest").click());
    expect(actions.start).toHaveBeenCalled();
  });

  const liftSelect = () => container.querySelector(".lift-field select");
  const reveal = () => container.querySelector(".log-reveal");
  // The inner Reveal: Log set and the note.
  const buttonReveal = () => container.querySelectorAll(".log-reveal")[1];
  function chooseLift(value) {
    act(() => {
      liftSelect().value = value;
      liftSelect().dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  it("a new best gets a PR chip in the note; a failed log shakes and marks the fields", () => {
    gymActions.addLog.mockClear();
    const logs = [{ id: "a", date: "2026-10-27", lift: "Squat", weight: 185, reps: 5 }];
    renderGym(IDLE_SESSION, timerActions(), { ...gym, logs });
    chooseLift("Squat");
    const inputs = () => container.querySelectorAll(".gym-log input[type=number]");
    typeInto(inputs()[0], "205");
    typeInto(inputs()[1], "3");
    act(() => container.querySelector(".log-form").dispatchEvent(new Event("submit", { bubbles: true })));
    const note = container.querySelector(".gym-log [role=status]");
    expect(note.querySelector(".pr-chip").textContent).toBe("PR");
    expect(note.textContent).toContain("New PR — Squat 205 lbs");
    // Not a PR: no chip.
    typeInto(inputs()[0], "100");
    typeInto(inputs()[1], "3");
    act(() => container.querySelector(".log-form").dispatchEvent(new Event("submit", { bubbles: true })));
    expect(note.querySelector(".pr-chip")).toBe(null);
    // The save is refused: both boxes shake and turn red until changed.
    gymActions.addLog.mockReturnValueOnce(false);
    typeInto(inputs()[0], "100");
    typeInto(inputs()[1], "3");
    act(() => container.querySelector(".log-form").dispatchEvent(new Event("submit", { bubbles: true })));
    expect(gymActions.addLog).toHaveBeenCalledTimes(3);
    expect(inputs()[1].classList.contains("fx-shake")).toBe(true);
    expect(note.textContent).toContain("Enter a weight and reps first.");
  });

  it("logging a set starts the rest timer, even with no session", () => {
    const actions = renderGym();
    chooseLift("Squat");
    typeInto(container.querySelectorAll(".gym-log input[type=number]")[0], "185");
    typeInto(container.querySelectorAll(".gym-log input[type=number]")[1], "5");
    act(() => container.querySelector(".log-form").dispatchEvent(new Event("submit", { bubbles: true })));
    expect(actions.afterSet).toHaveBeenCalled();
  });

  it("Log a set starts on Choose a lift, folded; choosing a lift opens it, and it stays open", () => {
    gymActions.addLog.mockClear();
    renderGym();
    expect(liftSelect().value).toBe("");
    expect(liftSelect().options[0].textContent).toBe("Choose a lift");
    expect([...liftSelect().options].slice(1, 6).map((o) => o.value)).toEqual([
      "Bench press",
      "Squat",
      "Deadlift",
      "Overhead press",
      "Pull-up",
    ]);
    expect(reveal().className).not.toContain("is-open");
    expect(reveal().hasAttribute("inert")).toBe(true);
    // Submitting with no lift saves nothing.
    act(() => container.querySelector(".log-form").dispatchEvent(new Event("submit", { bubbles: true })));
    expect(gymActions.addLog).not.toHaveBeenCalled();

    chooseLift("Squat");
    expect(reveal().className).toContain("is-open");
    expect(reveal().hasAttribute("inert")).toBe(false);
    typeInto(container.querySelectorAll(".gym-log input[type=number]")[0], "185");
    typeInto(container.querySelectorAll(".gym-log input[type=number]")[1], "5");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    act(() => container.querySelector(".log-form").dispatchEvent(new Event("submit", { bubbles: true })));
    expect(gymActions.addLog).toHaveBeenCalledWith({ lift: "Squat", weight: "185", reps: "5" });
    // Still open, same lift; weight and reps cleared as before. Log set shows "✓ Logged"
    // for a moment, then hides again.
    expect(liftSelect().value).toBe("Squat");
    expect(reveal().className).toContain("is-open");
    expect(container.querySelectorAll(".gym-log input[type=number]")[0].value).toBe("");
    expect(buttonReveal().querySelector(".success-swap").className).toContain("is-success");
    expect(buttonReveal().className).toContain("is-open");
    act(() => vi.advanceTimersByTime(900));
    vi.useRealTimers();
    expect(buttonReveal().className).not.toContain("is-open");
    chooseLift("Deadlift");
    expect(reveal().className).toContain("is-open");
    // Back to Choose a lift folds it again.
    chooseLift("");
    expect(reveal().className).not.toContain("is-open");
    expect(reveal().hasAttribute("inert")).toBe(true);
  });

  it("starts a gym session from Choose your workout; the page has no start or end button", () => {
    const actions = renderGym();
    expect(container.querySelector(".page-header button")).toBe(null);
    expect(button("Start gym session")).toBeUndefined();
    act(() => root.unmount());
    root = createRoot(container);
    renderGym(IDLE_SESSION, actions, gym, vi.fn(), vi.fn(), { startChoosing: true });
    act(() => button("Start without a plan").click());
    expect(actions.startSession).toHaveBeenCalledWith(null);
    // Ending a session is the bottom bar's job (see App tests): no End button here.
    renderGym(startSession(IDLE_SESSION, 0), actions);
    expect(button("End session")).toBeUndefined();
    expect(container.querySelector(".page-header button")).toBe(null);
  });

  it("lets you pick a rest length", () => {
    const actions = renderGym();
    act(() => button("2:00").click());
    expect(actions.setDuration).toHaveBeenCalledWith(120);
    act(() => container.querySelector('[aria-label="15 seconds longer"]').click());
    expect(actions.setDuration).toHaveBeenCalledWith(105);
  });
});

describe("Workout tab: this week", () => {
  // 2026-10-28 (the test's today) is a Wednesday: this week is Oct 25 – 31, last week Oct 18 – 24.
  const push = { id: "p1", name: "Push day", exercises: ["Bench press"] };
  const legs = { id: "p2", name: "Leg day", exercises: ["Squat"] };
  const logs = [
    { id: "a", date: "2026-10-10", lift: "Bench press", weight: 185, reps: 3 },
    { id: "b", date: "2026-10-20", lift: "Squat", weight: 200, reps: 5 },
    { id: "c", date: "2026-10-26", lift: "Bench press", weight: 150, reps: 5, planId: "p1", planName: "Push day" },
    { id: "d", date: "2026-10-26", lift: "Bench press", weight: 155, reps: 5, planId: "p1", planName: "Push day" },
    { id: "e", date: "2026-10-28", lift: "Bench press", weight: 160, reps: 3 },
  ];
  const data = { ...gym, logs, plans: [push, legs] };
  const tiles = () =>
    [...container.querySelectorAll(".gym-tile")].map((t) => [
      t.querySelector(".gym-tile-value").textContent,
      t.querySelector(".gym-tile-label").textContent,
      t.querySelector(".chip")?.textContent ?? null,
    ]);

  const title = () => container.querySelector(".gym-week-title").textContent;
  const dots = () => [...container.querySelectorAll(".gym-dot-col")];

  it("titles the card with sessions this week and shows a dot per day with the plan's letter", () => {
    renderGym(IDLE_SESSION, timerActions(), data);
    expect(title()).toBe("This week · 2 sessions");
    expect(dots().map((c) => c.querySelector(".gym-dot-day").textContent).join("")).toBe("SMTWTFS");
    // Monday was Push day (P); Wednesday's bench fits only Push day too; the rest are empty.
    expect(dots().map((c) => c.querySelector(".gym-dot").textContent)).toEqual(["", "P", "", "P", "", "", ""]);
    expect(dots().map((c) => c.classList.contains("is-trained"))).toEqual([false, true, false, true, false, false, false]);
    expect(dots()[3].classList.contains("is-today")).toBe(true);
    expect(dots()[3].textContent).toContain("Wednesday (today): 1 set");
    expect(dots()[0].textContent).toContain("Sunday: rest");
  });

  it("says 1 session, singular; a day without a plan shows W", () => {
    renderGym(IDLE_SESSION, timerActions(), { ...data, plans: [], logs: logs.slice(4) });
    expect(title()).toBe("This week · 1 session");
    expect(dots()[3].querySelector(".gym-dot").textContent).toBe("W");
  });

  it("fills three tiles from this week's sets, compared with last week (no Rest timer tile)", () => {
    renderGym(IDLE_SESSION, timerActions(), data);
    expect(tiles()).toEqual([
      ["3", "Sets logged", "Up"],
      ["185lbs", "Best bench", "All-time"],
      ["2,005lbs", "Total volume", "Up"],
    ]);
  });

  it("with nothing this week but sets last week, says what last week was instead of Down", () => {
    renderGym(IDLE_SESSION, timerActions(), { ...data, logs: logs.slice(0, 2) });
    expect(tiles()).toEqual([
      ["0", "Sets logged", "vs 1 last week"],
      ["185lbs", "Best bench", "All-time"],
      ["0lbs", "Total volume", "vs 1,000 lbs last week"],
    ]);
    expect(container.querySelector(".gym-tile .chip--low")).not.toBe(null);
  });

  it("shows a PR chip when the best bench was set this week", () => {
    renderGym(IDLE_SESSION, timerActions(), {
      ...data,
      logs: [...logs, { id: "f", date: "2026-10-28", lift: "Bench press", weight: 190, reps: 1 }],
    });
    expect(tiles()[1]).toEqual(["190lbs", "Best bench", "PR"]);
  });

  it("with no sets or plans shows zeros, no chips and no plan rows", () => {
    renderGym();
    expect(title()).toBe("This week · 0 sessions");
    expect(container.querySelector(".gym-dot-col.is-trained")).toBe(null);
    expect(tiles()).toEqual([
      ["0", "Sets logged", null],
      ["—", "Best bench", null],
      ["0lbs", "Total volume", null],
    ]);
    expect(container.querySelector(".gym-plan-row")).toBe(null);
    expect(container.textContent).toContain("No workout plans yet.");
  });

  it("lists each plan as done or not yet this week; tapping one opens it", () => {
    renderGym(IDLE_SESSION, timerActions(), data);
    const rows = [...container.querySelectorAll(".gym-plan-row")];
    expect(rows.map((r) => [r.querySelector(".gym-plan-row-name").textContent, r.querySelector(".chip").textContent])).toEqual([
      ["Push day", "Done"],
      ["Leg day", "Not yet"],
    ]);
    act(() => rows[1].click());
    expect(document.querySelector('[role="dialog"]').getAttribute("aria-label")).toBe("Edit Leg day");
  });

  it("when the App holds Choose your workout, it shows in place of the tabs", () => {
    const onChoosing = vi.fn();
    renderGym(IDLE_SESSION, timerActions(), gym, vi.fn(), vi.fn(), { choosing: true, onChoosing });
    expect(container.querySelector(".choose-workout")).not.toBe(null);
    expect(container.querySelector('[role="tablist"]')).toBe(null);
    act(() => button("Back").click());
    expect(onChoosing).toHaveBeenCalledWith(false);
  });
});

describe("Strength goals on the Plans tab", () => {
  const goalsSection = () => container.querySelector(".plan-goals");
  const sheet = () => document.querySelector(".goal-sheet");
  const save = () => [...sheet().querySelectorAll("button")].find((b) => b.textContent === "Save");

  beforeEach(() => {
    gymActions.addLift.mockClear();
    gymActions.removeLift.mockClear();
    localStorage.setItem(TAB_KEY, "plans");
  });

  afterEach(() => {
    document.querySelectorAll(".modal-backdrop").forEach((b) => b.remove());
  });

  it("comes after Your workout plans, one row per goal", () => {
    renderGym(IDLE_SESSION, timerActions(), { ...gym, lifts: [{ id: "g1", lift: "Bench press", target: 225, due: "2026-12-26" }] });
    expect(headings()).toEqual(["Your workout plans", "Strength goals"]);
    const row = goalsSection().querySelector(".goal-row");
    expect(row.querySelector(".goal-row-text").textContent).toBe("Bench press → 225 lbs");
    expect(row.querySelector(".goal-row-due").textContent).toBe("Due Dec 26");
    expect(button("+ Add goal")).toBeTruthy();
  });

  it("says No goals yet. when there are none", () => {
    renderGym(IDLE_SESSION, timerActions(), { ...gym, lifts: [] });
    expect(goalsSection().querySelector(".empty-text").textContent).toBe("No goals yet.");
    expect(goalsSection().querySelector(".goal-row")).toBe(null);
    expect(button("+ Add goal")).toBeTruthy();
  });

  it("asks before deleting a goal", () => {
    gymActions.removeLift.mockClear();
    renderGym();
    const dialog = () => document.querySelector(".confirm-dialog");
    act(() => container.querySelector('[aria-label="Delete goal Bench press 225 lbs"]').click());
    expect(dialog().getAttribute("aria-label")).toBe("Delete this goal?");
    act(() => [...dialog().querySelectorAll("button")].find((b) => b.textContent === "Cancel").click());
    expect(dialog()).toBe(null);
    expect(gymActions.removeLift).not.toHaveBeenCalled();
    act(() => container.querySelector('[aria-label="Delete goal Bench press 225 lbs"]').click());
    const del = [...dialog().querySelectorAll("button")].find((b) => b.textContent === "Delete");
    expect(del.className).toBe("danger-button");
    act(() => del.click());
    expect(gymActions.removeLift).toHaveBeenCalledWith("g1");
    expect(dialog()).toBe(null);
  });

  it("+ Add goal opens a popup that saves only with a lift and a target above 0", () => {
    renderGym(IDLE_SESSION, timerActions(), { ...gym, customLifts: ["Hip thrust"] });
    act(() => button("+ Add goal").click());
    const select = sheet().querySelector("select");
    expect([...select.options].map((o) => o.textContent)).toContain("Hip thrust");
    expect(save().disabled).toBe(false);
    // Saving now shakes what's missing, marks it and focuses the first, without saving.
    act(() => sheet().dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(gymActions.addLift).not.toHaveBeenCalled();
    expect(select.getAttribute("aria-invalid")).toBe("true");
    expect(select.classList.contains("fx-shake")).toBe(true);
    expect(document.activeElement).toBe(select);
    expect(sheet().querySelector('input[type="number"]').getAttribute("aria-invalid")).toBe("true");
    expect(sheet().noValidate).toBe(true);
    act(() => {
      select.value = "Hip thrust";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(select.hasAttribute("aria-invalid")).toBe(false);
    typeInto(sheet().querySelector('input[type="number"]'), "0");
    // 0 isn't a valid target: still red; the browser's own min check doesn't step in.
    act(() => sheet().dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(gymActions.addLift).not.toHaveBeenCalled();
    expect(sheet().querySelector('input[type="number"]').getAttribute("aria-invalid")).toBe("true");
    typeInto(sheet().querySelector('input[type="number"]'), "185");
    typeInto(sheet().querySelector('input[type="date"]'), "2027-01-31");
    expect(sheet().querySelector('input[type="number"]').hasAttribute("aria-invalid")).toBe(false);
    act(() => sheet().dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(gymActions.addLift).toHaveBeenCalledWith({ lift: "Hip thrust", target: "185", due: "2027-01-31" });
    expect(sheet()).toBe(null);
  });
});

describe("Log set appears once weight and reps are filled", () => {
  const liftSelect = () => container.querySelector(".lift-field select");
  const reveals = () => container.querySelectorAll(".log-reveal");
  const numberInputs = () => container.querySelectorAll(".gym-log input[type=number]");
  const submit = () =>
    act(() => container.querySelector(".log-form").dispatchEvent(new Event("submit", { bubbles: true })));

  beforeEach(() => gymActions.addLog.mockClear());

  it("hides Log set until both have a number (0 counts), and Enter does nothing until then", () => {
    renderGym();
    act(() => {
      liftSelect().value = "Squat";
      liftSelect().dispatchEvent(new Event("change", { bubbles: true }));
    });
    const [fields, button] = reveals();
    expect(fields.className).toContain("is-open");
    expect(button.className).not.toContain("is-open");
    expect(button.hasAttribute("inert")).toBe(true);
    typeInto(numberInputs()[0], "185");
    expect(button.className).not.toContain("is-open");
    submit();
    expect(gymActions.addLog).not.toHaveBeenCalled();
    typeInto(numberInputs()[1], "5");
    expect(button.className).toContain("is-open");
    expect(button.hasAttribute("inert")).toBe(false);
    typeInto(numberInputs()[1], "");
    expect(button.className).not.toContain("is-open");
    typeInto(numberInputs()[1], "5");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    submit();
    expect(gymActions.addLog).toHaveBeenCalledWith({ lift: "Squat", weight: "185", reps: "5" });
    // "✓ Logged" for a moment, then it hides (reps cleared).
    expect(button.textContent).toContain("Logged");
    act(() => vi.advanceTimersByTime(900));
    expect(button.className).not.toContain("is-open");
  });

  it("shows Log set for 0 weight or 0 reps, and logs them", () => {
    renderGym();
    act(() => {
      liftSelect().value = "Pull-up";
      liftSelect().dispatchEvent(new Event("change", { bubbles: true }));
    });
    const button = reveals()[1];
    typeInto(numberInputs()[0], "0");
    typeInto(numberInputs()[1], "8");
    expect(button.className).toContain("is-open");
    submit();
    expect(gymActions.addLog).toHaveBeenCalledWith({ lift: "Pull-up", weight: "0", reps: "8" });
    typeInto(numberInputs()[0], "100");
    typeInto(numberInputs()[1], "0");
    expect(button.className).toContain("is-open");
    submit();
    expect(gymActions.addLog).toHaveBeenLastCalledWith({ lift: "Pull-up", weight: "100", reps: "0" });
  });

  it("with a plan the weight stays after logging, so Log set waits only for reps", () => {
    const push = { id: "p1", name: "Push day", exercises: ["Bench press"] };
    const logs = [{ id: "a", date: "2026-10-27", lift: "Bench press", weight: 150, reps: 5 }];
    renderGym(startSession(IDLE_SESSION, 0, "p1"), timerActions(), { ...gym, logs, plans: [push] });
    const [fields, button] = reveals();
    expect(fields.className).toContain("is-open");
    expect(button.className).not.toContain("is-open");
    typeInto(numberInputs()[1], "5");
    expect(button.className).toContain("is-open");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    submit();
    expect(numberInputs()[0].value).toBe("150");
    act(() => vi.advanceTimersByTime(900));
    expect(button.className).not.toContain("is-open");
  });
});

describe("RestTimer compact (Week page)", () => {
  it("shows pause while running and links back to the gym", () => {
    const onOpenGym = vi.fn();
    const actions = timerActions();
    act(() =>
      root.render(
        <RestTimer compact session={startTimer(IDLE_SESSION, 0)} left={42} actions={actions} onOpenGym={onOpenGym} />,
      ),
    );
    expect(container.querySelector(".rest-clock").textContent).toBe("0:42");
    const pill = container.querySelector(".rest-pill");
    expect(pill.getAttribute("aria-label")).toBe("Pause rest, 0:42 left");
    expect(pill.textContent).toBe("Pause0:42");
    expect(container.querySelector(".rest-meter")).toBe(null);
    act(() => pill.click());
    expect(actions.pause).toHaveBeenCalled();
    act(() => button("Open gym").click());
    expect(onOpenGym).toHaveBeenCalled();
  });
});

describe("Choose your workout: plans", () => {
  const push = { id: "p1", name: "Push day", exercises: ["Bench press", "Overhead press", "Cable fly"] };
  const sheet = () => document.querySelector(".plan-sheet");
  const sheetButton = (text) => [...sheet().querySelectorAll("button")].find((b) => b.textContent.trim() === text);
  const saveSheet = () => act(() => sheet().dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  const plansSection = () => container.querySelector(".gym-plans");
  const chooser = () => document.querySelector(".plan-chooser");
  const chooserButton = (text) => [...chooser().querySelectorAll("button")].find((b) => b.textContent.trim() === text);
  // Opens Choose your workout, as the bottom bar's Start does.
  function openPlans(g = gym, actions = timerActions()) {
    renderGym(IDLE_SESSION, actions, g, vi.fn(), vi.fn(), { startChoosing: true });
    return actions;
  }
  // + Add/Edit workout plan, then a choice in the "Add or edit a plan" list.
  function addEdit(choice) {
    act(() => addButton().click());
    act(() => chooserButton(choice).click());
  }

  beforeEach(() => {
    gymActions.savePlan.mockClear();
    gymActions.deletePlan.mockClear();
    gymActions.addExercise.mockClear();
    gymActions.forgetLift.mockClear();
  });

  const plan = (n, exercises = []) => ({ id: `p${n}`, name: `Plan ${n}`, exercises });
  const addButton = () => button("+ Add/Edit workout plan");
  const titles = () => [...plansSection().querySelectorAll("h2")].map((h) => h.textContent);

  it("Choose your workout opens without starting a session", () => {
    const actions = openPlans();
    expect(actions.startSession).not.toHaveBeenCalled();
    expect(container.querySelector('[role="tablist"]')).toBe(null);
    expect(titles()).toEqual(["Your workout plans"]);
  });

  it("with no plans, says so; Add/Edit goes straight to a new plan", () => {
    openPlans();
    expect(plansSection().textContent).toContain("No plans yet");
    expect(plansSection().querySelector(".pick-list")).toBe(null);
    expect(plansSection().querySelector(".plan-new-card")).toBe(null);
    expect(addButton().className).toContain("accent-button");
    act(() => addButton().click());
    expect(chooser()).toBe(null);
    expect(sheet().getAttribute("aria-label")).toBe("New plan");
  });

  it("shows each plan as one compact tappable card: name, lift count, first lifts +N, no Calendar", () => {
    const seven = { id: "p7", name: "Upper", exercises: ["Bench press", "Lateral raises", "Row", "Curl", "Dip", "Fly", "Shrug"] };
    const actions = openPlans({ ...gym, plans: [push, plan(2, ["Squat"]), seven] });
    expect(titles()).toEqual(["Your workout plans"]);
    expect(plansSection().textContent).not.toContain("No plans yet");
    const cards = [...plansSection().querySelectorAll(".pick-card")];
    expect(cards.map((c) => c.tagName)).toEqual(["BUTTON", "BUTTON", "BUTTON"]);
    expect(cards.map((c) => c.querySelector(".pick-card-name").textContent)).toEqual(["Push day", "Plan 2", "Upper"]);
    expect(cards.map((c) => c.querySelector(".pick-card-count").textContent)).toEqual(["3 lifts", "1 lift", "7 lifts"]);
    expect(cards.map((c) => c.querySelector(".pick-card-lifts").textContent)).toEqual([
      "Bench press, Overhead press, Cable fly",
      "Squat",
      "Bench press, Lateral raises +5",
    ]);
    expect(cards[0].getAttribute("aria-label")).toBe("Start Push day");
    expect(plansSection().querySelector('[aria-label="Add Push day to calendar"]')).toBe(null);
    act(() => cards[2].querySelector(".pick-card-lifts").click());
    expect(actions.startSession).toHaveBeenCalledWith("p7");
  });

  it("Back cancels without starting a session", () => {
    const actions = openPlans({ ...gym, plans: [push] });
    act(() => button("Back").click());
    expect(actions.startSession).not.toHaveBeenCalled();
    expect(plansSection()).toBe(null);
    expect(tab("Workout").getAttribute("aria-selected")).toBe("true");
  });

  it("Start without a plan starts a session with no plan", () => {
    const actions = openPlans({ ...gym, plans: [push] });
    act(() => button("Start without a plan").click());
    expect(actions.startSession).toHaveBeenCalledWith(null);
    expect(plansSection()).toBe(null);
  });

  it("with plans, Add/Edit asks: a new plan, or which one to edit", () => {
    openPlans({ ...gym, plans: [push] });
    act(() => addButton().click());
    expect([...chooser().querySelectorAll(".plan-chooser-list button")].map((b) => b.textContent)).toEqual([
      "+ New plan",
      "Edit Push day",
    ]);
    act(() => chooserButton("+ New plan").click());
    expect(chooser()).toBe(null);
    expect(sheet().getAttribute("aria-label")).toBe("New plan");
  });

  it("at 7 plans Add/Edit only edits", () => {
    openPlans({ ...gym, plans: [1, 2, 3, 4, 5, 6, 7].map((n) => plan(n)) });
    act(() => addButton().click());
    expect(chooser().textContent).toContain("You have 7 plans, the most you can add.");
    expect(chooserButton("+ New plan")).toBeUndefined();
    act(() => chooserButton("Edit Plan 3").click());
    expect(sheet().getAttribute("aria-label")).toBe("Edit Plan 3");
  });

  it("still shows every plan when someone already has more than 7", () => {
    openPlans({ ...gym, plans: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => plan(n)) });
    expect(plansSection().querySelectorAll(".pick-card")).toHaveLength(8);
  });

  it("Add/Edit opens an empty plan; a suggestion fills in the name", () => {
    openPlans();
    act(() => addButton().click());
    expect(sheet().getAttribute("aria-label")).toBe("New plan");
    expect(sheet().querySelector("#plan-name").value).toBe("");
    expect([...sheet().querySelectorAll('[aria-label="Name suggestions"] button')].map((b) => b.textContent)).toEqual([
      "Push",
      "Pull",
      "Leg",
      "Upper",
      "Lower",
      "Full body",
    ]);
    act(() => sheetButton("Push").click());
    expect(sheet().querySelector("#plan-name").value).toBe("Push day");
    // Suggestions show, but the plan starts empty.
    const suggested = () => [...sheet().querySelectorAll('[aria-labelledby="plan-suggested"] button')];
    expect(suggested().map((b) => b.textContent)).toEqual([
      "Bench press",
      "Incline dumbbell press",
      "Chest fly",
      "Overhead press",
      "Lateral raises",
      "Front raises",
      "Triceps pushdowns",
      "Overhead triceps extensions",
    ]);
    expect(suggested().every((b) => b.getAttribute("aria-pressed") === "false")).toBe(true);
    expect(sheet().textContent).toContain("No exercises yet");
    // The full list stays closed until Other….
    expect(sheet().querySelector("#plan-all-exercises")).toBe(null);
    act(() => sheetButton("Bench press").click());
    act(() => sheetButton("Chest fly").click());
    act(() => sheetButton("Lateral raises").click());
    act(() => sheetButton("Lateral raises").click()); // tap again to take it out
    act(() => sheetButton("Overhead press").click());
    expect(sheetButton("Bench press").getAttribute("aria-pressed")).toBe("true");
    expect(sheetButton("Lateral raises").getAttribute("aria-pressed")).toBe("false");
    saveSheet();
    expect(gymActions.savePlan).toHaveBeenCalledWith({
      id: undefined,
      name: "Push day",
      exercises: ["Bench press", "Chest fly", "Overhead press"],
    });
    expect(sheet()).toBe(null);
  });

  it("other names show no suggestions, just Other…, which opens every exercise", () => {
    openPlans({ ...gym, customLifts: ["Pec fly"] });
    act(() => addButton().click());
    typeInto(sheet().querySelector("#plan-name"), "Arms and abs");
    expect(sheet().querySelector('[aria-labelledby="plan-suggested"]')).toBe(null);
    const other = sheetButton("Other…");
    expect(other.getAttribute("aria-expanded")).toBe("false");
    act(() => other.click());
    expect(other.getAttribute("aria-expanded")).toBe("true");
    const all = [...sheet().querySelectorAll("#plan-all-exercises .plan-chip")].map((b) => b.textContent);
    expect(all).toEqual(["Bench press", "Squat", "Deadlift", "Overhead press", "Pull-up", "Pec fly"]);
    expect(sheet().querySelector('[aria-label="New exercise"]')).not.toBe(null);
  });

  it("a suggestion uses the spelling you already have", () => {
    openPlans({ ...gym, customLifts: ["chest FLY"] });
    act(() => addButton().click());
    act(() => sheetButton("Push").click());
    expect(sheetButton("chest FLY")).toBeTruthy();
    expect(sheetButton("Chest fly")).toBeUndefined();
  });

  it("Upper day suggests the push and pull lists together", () => {
    openPlans();
    act(() => addButton().click());
    act(() => sheetButton("Upper").click());
    expect(sheet().querySelectorAll('[aria-labelledby="plan-suggested"] button')).toHaveLength(16);
  });

  it("refuses a blank name, and a name you already have", () => {
    openPlans({ ...gym, plans: [push] });
    addEdit("+ New plan");
    saveSheet();
    expect(sheet().querySelector("#plan-name-error").textContent).toBe("Enter a plan name");
    act(() => sheetButton("Push").click());
    saveSheet();
    expect(sheet().querySelector("#plan-name-error").textContent).toBe(
      "You already have Push day. Pick another name, or edit that one.",
    );
    expect(gymActions.savePlan).not.toHaveBeenCalled();
  });

  it("edits a plan: reorder, new exercise, and keeps one removed from your list", () => {
    openPlans({ ...gym, plans: [push] });
    addEdit("Edit Push day");
    // No name suggestions when editing.
    expect(sheet().querySelector('[aria-label="Name suggestions"]')).toBe(null);
    // Cable fly isn't built in or in customLifts: it stays, marked.
    expect(sheet().textContent).toContain("Cable fly · removed from your list");
    act(() => sheet().querySelector('[aria-label="Move Overhead press up"]').click());
    act(() => sheetButton("Other…").click());
    typeInto(sheet().querySelector('[aria-label="New exercise"]'), "  dips ");
    act(() => sheetButton("Add").click());
    expect(gymActions.addExercise).toHaveBeenCalledWith("dips");
    saveSheet();
    expect(gymActions.savePlan).toHaveBeenCalledWith({
      id: "p1",
      name: "Push day",
      exercises: ["Overhead press", "Bench press", "Cable fly", "dips"],
    });
  });

  it("refuses a blank new exercise", () => {
    openPlans();
    act(() => addButton().click());
    act(() => sheetButton("Other…").click());
    act(() => sheetButton("Add").click());
    expect(sheet().textContent).toContain("Enter an exercise name");
    expect(gymActions.addExercise).not.toHaveBeenCalled();
  });

  it("✕ removes one of your own exercises from your list, never a built-in", () => {
    openPlans({ ...gym, customLifts: ["Pec fly"], plans: [push] });
    addEdit("Edit Push day");
    act(() => sheetButton("Other…").click());
    const removes = sheet().querySelectorAll(".plan-chip-remove");
    expect(removes).toHaveLength(1);
    expect(removes[0].getAttribute("aria-label")).toBe("Remove Pec fly from your list. Its sets and plans stay.");
    act(() => removes[0].click());
    expect(gymActions.forgetLift).toHaveBeenCalledWith("Pec fly");
    // Removing doesn't change the plan being edited.
    saveSheet();
    expect(gymActions.savePlan.mock.calls[0][0].exercises).toEqual(push.exercises);
  });

  it("deletes a plan only after confirming", () => {
    gymActions.deletePlan.mockClear();
    openPlans({ ...gym, plans: [push] });
    addEdit("Edit Push day");
    const dialog = () => document.querySelector(".confirm-dialog");
    const dialogButton = (t) => [...dialog().querySelectorAll("button")].find((b) => b.textContent === t);
    act(() => sheetButton("Delete plan").click());
    expect(dialog().getAttribute("aria-label")).toBe("Delete this plan?");
    expect(dialog().textContent).toContain("Past workouts stay in History.");
    // Escape closes only the question, not the plan sheet under it.
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(dialog()).toBe(null);
    expect(sheet()).not.toBe(null);
    act(() => sheetButton("Delete plan").click());
    act(() => dialogButton("Cancel").click());
    expect(gymActions.deletePlan).not.toHaveBeenCalled();
    expect(sheet()).not.toBe(null);
    act(() => sheetButton("Delete plan").click());
    act(() => dialogButton("Delete").click());
    expect(gymActions.deletePlan).toHaveBeenCalledWith("p1");
    expect(sheet()).toBe(null);
  });

  it("closes the sheet on Escape without saving", () => {
    openPlans({ ...gym, plans: [push] });
    addEdit("Edit Push day");
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(sheet()).toBe(null);
    expect(gymActions.savePlan).not.toHaveBeenCalled();
  });
});

describe("Plans tab", () => {
  const push = { id: "p1", name: "Push day", exercises: ["Bench press"] };
  const sheet = () => document.querySelector(".plan-sheet");
  const sheetButton = (text) => [...sheet().querySelectorAll("button")].find((b) => b.textContent.trim() === text);

  beforeEach(() => gymActions.deletePlan.mockClear());

  it("the header's Add/Edit button opens the Plans tab, and it's remembered", () => {
    const actions = renderGym(IDLE_SESSION, timerActions(), { ...gym, plans: [push] });
    expect(container.querySelector(".page-header").textContent).not.toContain("Add/Edit");
    const addEdit = container.querySelector(".gym-tabs-row .gym-tabs-add");
    expect(addEdit.querySelector(".label-full").textContent).toBe("+ Add/Edit workout plan");
    expect([...addEdit.querySelectorAll(".label-full > span")].map((s) => s.textContent)).toEqual([
      "+ Add/Edit",
      "workout plan",
    ]);
    expect(addEdit.querySelector(".label-short")).toBe(null);
    expect(addEdit.getAttribute("aria-label")).toBe("+ Add/Edit workout plan");
    act(() => addEdit.click());
    expect(tab("Plans").getAttribute("aria-selected")).toBe("true");
    expect(localStorage.getItem(TAB_KEY)).toBe("plans");
    expect(container.querySelector("#gym-panel-plans h2").textContent).toBe("Your workout plans");
    expect(button("Back")).toBeUndefined();
    expect(button("Start without a plan")).toBeUndefined();
    expect(actions.startSession).not.toHaveBeenCalled();
    act(() => root.unmount());
    root = createRoot(container);
    renderGym(IDLE_SESSION, timerActions(), { ...gym, plans: [push] });
    expect(tab("Plans").getAttribute("aria-selected")).toBe("true");
  });

  it("on Plans the tab-row button reads + Add workout plan and opens a new plan; no button below the cards", () => {
    gymActions.savePlan.mockClear();
    localStorage.setItem(TAB_KEY, "plans");
    const actions = renderGym(IDLE_SESSION, timerActions(), { ...gym, plans: [push] });
    const top = () => container.querySelector(".gym-tabs-add");
    expect(top().querySelector(".label-full").textContent).toBe("+ Add workout plan");
    expect(top().querySelector(".label-short").textContent).toBe("+ Add");
    expect(top().getAttribute("aria-label")).toBe("+ Add workout plan");
    expect(container.querySelector("#gym-panel-plans .gym-plans-add")).toBe(null);
    expect(container.querySelector("#gym-panel-plans .choose-workout-actions")).toBe(null);
    act(() => top().click());
    expect(sheet().getAttribute("aria-label")).toBe("New plan");
    // An empty name can't be saved.
    act(() => sheet().dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(sheet().querySelector("#plan-name-error").textContent).toBe("Enter a plan name");
    expect(gymActions.savePlan).not.toHaveBeenCalled();
    act(() => sheetButton("Cancel").click());
    expect(sheet()).toBe(null);
    // Again, and save.
    act(() => top().click());
    typeInto(sheet().querySelector("#plan-name"), "Legs");
    act(() => sheet().dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(gymActions.savePlan).toHaveBeenCalledWith({ id: undefined, name: "Legs", exercises: [] });
    expect(sheet()).toBe(null);
    expect(actions.startSession).not.toHaveBeenCalled();
    // Elsewhere it's + Add/Edit workout plan again.
    act(() => tab("Workout").click());
    expect(top().getAttribute("aria-label")).toBe("+ Add/Edit workout plan");
    expect(top().querySelector(".label-full").textContent).toBe("+ Add/Edit workout plan");
  });

  it("at 7 plans + Add workout plan is off, with a Max 7 plans note", () => {
    localStorage.setItem(TAB_KEY, "plans");
    const plans = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `p${n}`, name: `Plan ${n}`, exercises: [] }));
    renderGym(IDLE_SESSION, timerActions(), { ...gym, plans });
    expect(container.querySelector(".gym-tabs-add").disabled).toBe(true);
    expect(container.querySelector("#max-plans-note").textContent).toBe("Max 7 plans");
    expect(container.querySelector("#gym-panel-plans h2").textContent).toBe("Your workout plans");
    // One deleted: it works again and the note goes.
    renderGym(IDLE_SESSION, timerActions(), { ...gym, plans: plans.slice(0, 6) });
    expect(container.querySelector(".gym-tabs-add").disabled).toBe(false);
    expect(container.querySelector("#max-plans-note")).toBe(null);
    renderGym(IDLE_SESSION, timerActions(), { ...gym, plans });
    act(() => tab("Workout").click());
    expect(container.querySelector(".gym-tabs-add").disabled).toBe(false);
  });

  it("each card has Edit and Calendar side by side; Edit opens the plan, never starts a session, and delete asks first", () => {
    localStorage.setItem(TAB_KEY, "plans");
    const actions = renderGym(IDLE_SESSION, timerActions(), { ...gym, plans: [push] });
    const card = container.querySelector(".plan-card");
    expect(card.querySelector(".kicker").textContent).toBe("1 lift");
    expect([...card.querySelectorAll(".plan-tag")].map((t) => t.textContent)).toEqual(push.exercises);
    expect([...card.querySelectorAll(".plan-card-buttons button")].map((b) => b.textContent.trim())).toEqual([
      "Edit",
      "Calendar",
    ]);
    act(() => card.querySelector(".plan-card-edit").click());
    expect(actions.startSession).not.toHaveBeenCalled();
    expect(sheet().getAttribute("aria-label")).toBe("Edit Push day");
    act(() => sheetButton("Delete plan").click());
    expect(gymActions.deletePlan).not.toHaveBeenCalled();
    act(() => [...document.querySelectorAll(".confirm-dialog button")].find((b) => b.textContent === "Delete").click());
    expect(gymActions.deletePlan).toHaveBeenCalledWith("p1");
  });

  it("keeps the Add/Edit button by the tabs during a session; the header has no buttons", () => {
    renderGym(startSession(IDLE_SESSION, 0, "p1"), timerActions(), { ...gym, plans: [push] });
    expect(container.querySelectorAll(".gym-header button").length).toBe(0);
    expect(container.querySelector(".gym-tabs-add").getAttribute("aria-label")).toBe("+ Add/Edit workout plan");
  });
});

describe("Doing a workout", () => {
  const push = { id: "p1", name: "Push day", exercises: ["Bench press", "Overhead press"] };
  const logs = [
    { id: "a", date: "2026-10-27", lift: "Bench press", weight: 150, reps: 5 },
    { id: "b", date: "2026-10-28", lift: "Bench press", weight: 155, reps: 5 },
    { id: "c", date: "2026-10-28", lift: "Bench press", weight: 160, reps: 3 },
  ];
  const withPlan = { ...gym, logs, plans: [push] };
  const exerciseButton = (start) =>
    [...container.querySelectorAll(".plan-exercise")].find((b) => b.textContent.startsWith(start));
  const weightInput = () => container.querySelectorAll(".gym-log input[type=number]")[0];

  beforeEach(() => gymActions.addLog.mockClear());

  it("Choose your workout shows your plans; tapping one starts it on the Workout tab", () => {
    localStorage.setItem(TAB_KEY, "history");
    const onChoosing = vi.fn();
    // The bottom bar's Start, from the History tab.
    const actions = renderGym(IDLE_SESSION, timerActions(), withPlan, vi.fn(), vi.fn(), { choosing: true, onChoosing });
    act(() => container.querySelector(".pick-card").click());
    expect(actions.startSession).toHaveBeenCalledWith("p1");
    expect(onChoosing).toHaveBeenCalledWith(false);
    renderGym(IDLE_SESSION, actions, withPlan, vi.fn(), vi.fn(), { choosing: false, onChoosing });
    expect(container.querySelector(".gym-plans")).toBe(null);
    expect(tab("Workout").getAttribute("aria-selected")).toBe("true");
  });

  it("logs from the plan's exercise buttons with the last weight filled in", () => {
    const actions = renderGym(startSession(IDLE_SESSION, 0, "p1"), timerActions(), withPlan);
    expect(container.textContent).toContain("Push day · session on");
    expect(exerciseButton("Bench press").textContent).toBe("Bench press · 2 sets");
    expect(exerciseButton("Bench press").getAttribute("aria-pressed")).toBe("true");
    expect(weightInput().value).toBe("160");
    expect(container.querySelector(".gym-log .lift-field")).toBe(null);
    act(() => exerciseButton("Overhead press").click());
    expect(weightInput().value).toBe("");
    act(() => exerciseButton("Bench press").click());
    typeInto(container.querySelectorAll(".gym-log input[type=number]")[1], "5");
    act(() => container.querySelector(".log-form").dispatchEvent(new Event("submit", { bubbles: true })));
    expect(gymActions.addLog).toHaveBeenCalledWith({
      lift: "Bench press",
      weight: "160",
      reps: "5",
      planId: "p1",
      planName: "Push day",
    });
    expect(actions.afterSet).toHaveBeenCalled();
    act(() => exerciseButton("Other exercise").click());
    expect(container.querySelector(".gym-log .lift-field")).not.toBe(null);
  });

  it("a session whose plan was deleted carries on as No plan", () => {
    renderGym(startSession(IDLE_SESSION, 0, "gone"), timerActions(), withPlan);
    expect(container.querySelector(".plan-exercise")).toBe(null);
    expect(container.querySelector(".gym-log .lift-field")).not.toBe(null);
  });
});

describe("Week strip", () => {
  it("shows the plan name", () => {
    act(() =>
      root.render(
        <RestTimer compact title="Push day" session={startTimer(IDLE_SESSION, 0)} left={72} actions={timerActions()} />,
      ),
    );
    expect(container.querySelector(".rest-timer--compact").textContent).toContain("Push day ·1:12");
  });
});

describe("Workout history", () => {
  const logs = [
    { id: "a", date: "2026-10-27", lift: "Bench press", weight: 135, reps: 5, planId: "p1", planName: "Push day" },
    { id: "b", date: "2026-10-27", lift: "Bench press", weight: 145, reps: 5, planId: "p1", planName: "Push day" },
    { id: "c", date: "2026-10-28", lift: "Squat", weight: 185, reps: 5 },
  ];
  const g = { ...gym, logs, plans: [{ id: "p1", name: "Push day", exercises: ["Bench press"] }] };
  const cards = () => [...container.querySelectorAll(".workout-card")];

  it("lists workouts newest first and opens one to its sets, remembering the open one", () => {
    localStorage.setItem(TAB_KEY, "history");
    renderGym(IDLE_SESSION, timerActions(), g);
    expect(cards().map((c) => c.querySelector(".workout-card-name").textContent)).toEqual(["Workout", "Push day"]);
    expect(cards()[1].textContent).toContain("1 exercise · 2 sets · 1,400 lbs");
    act(() => cards()[1].click());
    expect(headings()).toEqual(["Push day"]);
    expect(container.querySelector("h3").textContent).toBe("Bench press");
    expect([...container.querySelectorAll(".set-row .set-lift")].map((s) => s.textContent)).toEqual([
      "135 × 5",
      "145 × 5",
    ]);
    act(() => root.unmount());
    root = createRoot(container);
    renderGym(IDLE_SESSION, timerActions(), g);
    expect(headings()).toEqual(["Push day"]);
    act(() => [...container.querySelectorAll("button")].find((b) => b.textContent.includes("Back")).click());
    expect(cards()).toHaveLength(2);
  });
});

describe("Workout history: deleting a set", () => {
  it("asks Delete this set? first; Cancel keeps it, Delete removes it", () => {
    gymActions.removeLog.mockClear();
    const logs = [{ id: "a", date: "2026-10-27", lift: "Squat", weight: 185, reps: 5 }];
    localStorage.setItem(TAB_KEY, "history");
    renderGym(IDLE_SESSION, timerActions(), { ...gym, logs });
    act(() => container.querySelector(".workout-card").click());
    const dialog = () => document.querySelector(".confirm-dialog");
    const x = () => container.querySelector('[aria-label="Remove Squat 185 × 5"]');
    act(() => x().click());
    expect(dialog().getAttribute("aria-label")).toBe("Delete this set?");
    act(() => [...dialog().querySelectorAll("button")].find((b) => b.textContent === "Cancel").click());
    expect(gymActions.removeLog).not.toHaveBeenCalled();
    act(() => x().click());
    act(() => [...dialog().querySelectorAll("button")].find((b) => b.textContent === "Delete").click());
    expect(gymActions.removeLog).toHaveBeenCalledWith("a");
    expect(dialog()).toBe(null);
  });
});

describe("Add to calendar", () => {
  const push = { id: "p1", name: "Push day", exercises: [] };
  // From the Plans tab (the start picker has no Calendar).
  function openSheet(onToast, onAddEvent) {
    localStorage.setItem(TAB_KEY, "plans");
    renderGym(IDLE_SESSION, timerActions(), { ...gym, plans: [push] }, onToast, onAddEvent);
    act(() => container.querySelector('[aria-label="Add Push day to calendar"]').click());
    return document.querySelector(".calendar-sheet");
  }
  const sheetButton = (sheet, text) => [...sheet.querySelectorAll("button")].find((b) => b.textContent.trim() === text);

  it("adds a one-off block to the Day calendar, defaulting to today at 6 PM for an hour", () => {
    const onToast = vi.fn();
    const onAddEvent = vi.fn();
    const sheet = openSheet(onToast, onAddEvent);
    act(() => sheetButton(sheet, "Add to Day calendar").click());
    expect(onAddEvent).toHaveBeenCalledWith({
      date: "2026-10-28",
      start: 1080,
      length: 60,
      title: "Push day",
      repeat: undefined,
      reminder: 15,
    });
    expect(onToast).toHaveBeenCalledWith("Push day added to Wed, Oct 28");
    expect(document.querySelector(".calendar-sheet")).not.toBe(null);
  });

  it("adds a weekly block when Repeat every week is ticked", () => {
    const onToast = vi.fn();
    const onAddEvent = vi.fn();
    const sheet = openSheet(onToast, onAddEvent);
    act(() => sheet.querySelector('input[type="checkbox"]').click());
    act(() => sheetButton(sheet, "Add to Day calendar").click());
    expect(onAddEvent.mock.calls[0][0].repeat).toBe("weekly");
    expect(onToast).toHaveBeenCalledWith("Push day added to Wed, Oct 28, every week");
    act(() => sheetButton(sheet, "Close").click());
    expect(document.querySelector(".calendar-sheet")).toBe(null);
  });
});

