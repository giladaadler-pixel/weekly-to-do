import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import App from "./App.jsx";
import { STORAGE_KEY } from "./lib/storage.js";
import { TOAST_MS } from "./components/Toast.jsx";
import { SESSION_KEY, IDLE_SESSION } from "./lib/restTimer.js";

vi.mock("./lib/download.js", () => ({ downloadFile: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

beforeEach(() => {
  window.localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<App />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const settingsButton = () => container.querySelector(".settings-button");
const settingsCard = () => container.querySelector(".settings-card");
// Opens the settings card (if it's closed) and finds a row by its label. Call it outside
// act(): inside one, the card hasn't opened yet.
function tool(name) {
  if (!settingsCard()) act(() => settingsButton().click());
  return [...container.querySelectorAll(".settings-row")].find((b) => b.textContent.includes(name));
}
const navItem = (label) => container.querySelector(`.bottom-nav [aria-label="${label}"]`);
const toast = () => document.body.querySelector(".toast[role='status']");

async function importText(text) {
  const input = container.querySelector("input[type='file']");
  // jsdom's File has no text(), so hand over a file-like object instead.
  const file = { name: "backup.json", text: async () => text };
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
}

describe("backup toasts", () => {
  it("says Backup downloaded after exporting, then closes itself", () => {
    vi.useFakeTimers();
    const exportRow = tool("Export backup");
    act(() => exportRow.click());
    expect(toast().textContent).toBe("Backup downloaded");
    act(() => vi.advanceTimersByTime(TOAST_MS - 1));
    expect(toast()).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(toast()).toBeNull();
  });

  it("says Backup restored after a confirmed import", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await importText(JSON.stringify({ tasks: [{ id: "t1", text: "From backup", date: "2026-10-27", done: false, priority: "low" }] }));
    expect(window.confirm).toHaveBeenCalledOnce();
    expect(toast().textContent).toBe("Backup restored");
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)).tasks[0].text).toBe("From backup");
  });

  it("shows no toast and keeps the data when the import isn't confirmed", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    await importText(JSON.stringify({ tasks: [] }));
    expect(toast()).toBeNull();
  });

  it("says a bad file isn't a backup in the toast, not an alert", async () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const confirm = vi.spyOn(window, "confirm");
    await importText("not json");
    expect(toast().textContent).toBe("That file isn't a Weekly To-Do backup");
    expect(alert).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });
});

describe("starting page", () => {
  const current = () => container.querySelector(".bottom-nav [aria-current='page']");

  it("opens on Gym", () => {
    expect(current().getAttribute("aria-label")).toBe("Gym");
    expect(container.querySelector(".gym-page")).not.toBeNull();
    expect(container.querySelector(".week-page")).toBeNull();
  });

  it("opens on Gym on a phone-sized screen too", () => {
    act(() => root.unmount());
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    root = createRoot(container);
    act(() => root.render(<App />));
    expect(current().getAttribute("aria-label")).toBe("Gym");
    expect(container.querySelector(".gym-page")).not.toBeNull();
  });
});

describe("bottom bar", () => {
  const items = () =>
    [...container.querySelectorAll(".bottom-nav button")].map((b) => b.getAttribute("aria-label"));

  it("has Week, Wins, the session button, Gym and Notes, and no sidebar", () => {
    expect(items()).toEqual(["Week", "Wins", "Start gym session", "Gym", "Notes"]);
    expect(navItem("Wins").textContent).toBe("Wins");
    expect(container.querySelector(".sidebar")).toBeNull();
  });

  it("switches between all four pages and marks the current one", () => {
    const pages = { Week: ".week-page", Wins: ".accomplishments-page", Notes: ".notes-page", Gym: ".gym-page" };
    for (const [label, selector] of Object.entries(pages)) {
      act(() => navItem(label).click());
      expect(container.querySelector(selector)).not.toBeNull();
      expect(navItem(label).getAttribute("aria-current")).toBe("page");
      const others = Object.keys(pages).filter((l) => l !== label);
      for (const other of others) expect(navItem(other).hasAttribute("aria-current")).toBe(false);
    }
  });
});

describe("gym session from the bottom bar", () => {
  function renderWith(state, session) {
    act(() => root.unmount());
    window.localStorage.clear();
    if (state) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    root = createRoot(container);
    act(() => root.render(<App />));
  }
  const push = { id: "p1", name: "Push day", exercises: ["Bench press"] };
  const withPlan = { gym: { logs: [], lifts: [], customLifts: [], plans: [push] } };
  const savedSession = () => JSON.parse(window.localStorage.getItem(SESSION_KEY));
  const dialog = () => document.body.querySelector('[role="alertdialog"]');
  const dialogButton = (text) => [...dialog().querySelectorAll("button")].find((b) => b.textContent === text);

  it("Start on another page opens Choose your workout on Gym; picking a plan starts it", () => {
    renderWith(withPlan);
    act(() => navItem("Week").click());
    act(() => navItem("Start gym session").click());
    expect(container.querySelector(".gym-page .choose-workout")).not.toBeNull();
    expect(navItem("Gym").getAttribute("aria-current")).toBe("page");
    act(() => container.querySelector(".plan-card-pick").click());
    expect(savedSession()).toMatchObject({ active: true, planId: "p1" });
    expect(container.querySelector(".choose-workout")).toBeNull();
    // The middle button now ends the session.
    expect(navItem("End gym session").querySelector(".bottom-nav-label").textContent).toBe("End");
  });

  it("leaving Gym closes Choose your workout without starting", () => {
    renderWith(withPlan);
    act(() => navItem("Start gym session").click());
    act(() => navItem("Notes").click());
    act(() => navItem("Gym").click());
    expect(container.querySelector(".choose-workout")).toBeNull();
    expect(savedSession()?.active ?? false).toBe(false);
  });

  it("End asks first: Cancel keeps the session, End ends it and says how many sets", () => {
    renderWith(withPlan, { ...IDLE_SESSION, active: true, startedAt: 0, planId: "p1", setsLogged: 9 });
    act(() => navItem("Week").click());
    act(() => navItem("End gym session").click());
    expect(dialog().getAttribute("aria-label")).toBe("End session?");
    act(() => dialogButton("Cancel").click());
    expect(dialog()).toBeNull();
    expect(savedSession().active).toBe(true);
    act(() => navItem("End gym session").click());
    act(() => dialogButton("End").click());
    expect(dialog()).toBeNull();
    expect(savedSession().active).toBe(false);
    expect(toast().textContent).toBe("Push day done — 9 sets");
    expect(navItem("Start gym session")).not.toBeNull();
  });

  it("Escape or a tap outside cancels End session?, and ending with no sets shows no message", () => {
    renderWith(null, { ...IDLE_SESSION, active: true, startedAt: 0 });
    act(() => navItem("End gym session").click());
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(dialog()).toBeNull();
    act(() => navItem("End gym session").click());
    act(() => document.body.querySelector(".confirm-backdrop").click());
    expect(dialog()).toBeNull();
    expect(savedSession().active).toBe(true);
    act(() => navItem("End gym session").click());
    act(() => dialogButton("End").click());
    expect(savedSession().active).toBe(false);
    expect(toast()).toBeNull();
  });
});

describe("settings box", () => {
  it("opens from the settings button and closes with ✕, a tap outside, or Escape", () => {
    expect(settingsCard()).toBeNull();
    act(() => settingsButton().click());
    expect(settingsCard()).not.toBeNull();
    expect(settingsButton().getAttribute("aria-expanded")).toBe("true");
    act(() => container.querySelector(".settings-close").click());
    expect(settingsCard()).toBeNull();
    act(() => settingsButton().click());
    act(() => container.querySelector(".settings-backdrop").click());
    expect(settingsCard()).toBeNull();
    act(() => settingsButton().click());
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(settingsCard()).toBeNull();
  });

  it("is on every page", () => {
    for (const label of ["Week", "Wins", "Notes", "Gym"]) {
      act(() => navItem(label).click());
      expect(settingsButton()).not.toBeNull();
    }
  });

  it("Daily reminder shows its time and opens the reminder popup, closing the box", () => {
    expect(tool("Daily reminder").textContent).toContain("08:00");
    const reminderRow = tool("Daily reminder");
    act(() => reminderRow.click());
    expect(settingsCard()).toBeNull();
    expect(document.body.querySelector('.modal[aria-label="Daily reminder"]')).not.toBeNull();
  });

  it("Home-screen widget opens the widget popup", () => {
    const widgetRow = tool("Home-screen widget");
    act(() => widgetRow.click());
    expect(settingsCard()).toBeNull();
    expect(document.body.querySelector('.modal[aria-label="Home-screen widget"]')).not.toBeNull();
  });
});

describe("page headers", () => {
  const header = () => {
    const h = container.querySelector(".page-header");
    return [h.querySelector(".kicker").textContent, h.querySelector("h1").textContent];
  };

  it("every page has a small label over its title, with no emoji and no Gym label by the gear", () => {
    const titles = {};
    for (const label of ["Week", "Wins", "Gym", "Notes"]) {
      act(() => navItem(label).click());
      titles[label] = header();
      expect(container.querySelectorAll(".page-header")).toHaveLength(1);
    }
    expect(titles).toEqual({
      Week: ["Planner", "Week"],
      Wins: ["Finished goals", "Accomplishments"],
      Gym: ["Training", "Gym tracker"],
      Notes: ["Goal notes", "Notes"],
    });
    expect(container.querySelector(".page-name")).toBeNull();
  });

  it("Week keeps its week range and arrows under the title", () => {
    act(() => navItem("Week").click());
    const h = container.querySelector(".page-header");
    expect(h.querySelector(".week-range")).not.toBeNull();
    expect(h.querySelector('[aria-label="Previous week"]')).not.toBeNull();
    expect(h.querySelector('[aria-label="Next week"]')).not.toBeNull();
  });

  it("the add-goal button reads + Create new goal", () => {
    act(() => navItem("Week").click());
    expect(container.querySelector(".create-goal").textContent).toBe("+ Create new goal");
  });
});
