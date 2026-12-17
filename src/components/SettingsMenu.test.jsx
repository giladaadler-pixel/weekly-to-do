import { describe, it, expect, vi, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import SettingsMenu from "./SettingsMenu.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

function render(props) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const all = {
    onExport: vi.fn(),
    onImport: vi.fn(),
    onReminder: vi.fn(),
    onEnableBadge: vi.fn(),
    badgePermission: "unsupported",
    reminderTime: "08:00",
    ...props,
  };
  act(() => root.render(<SettingsMenu {...all} />));
  act(() => container.querySelector(".settings-button").click());
  return all;
}

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const card = () => container.querySelector(".settings-card");
const row = (name) => [...container.querySelectorAll(".settings-row")].find((b) => b.textContent.includes(name));
// A label's usual text (Export backup's "✓ Saved" state isn't counted).
const labels = () =>
  [...container.querySelectorAll(".settings-row-label")].map(
    (l) => (l.querySelector(".success-normal") ?? l).textContent,
  );

describe("SettingsMenu", () => {
  it("lists the settings in two groups, with the widget only when offered", () => {
    render({ badgePermission: "default", onWidget: vi.fn() });
    expect(labels()).toEqual(["Daily reminder", "Home-screen widget", "App badge", "Export backup", "Import backup"]);
    expect(container.querySelectorAll(".settings-group").length).toBe(2);
    act(() => root.unmount());
    container.remove();
    render({ badgePermission: "default" });
    expect(labels()).not.toContain("Home-screen widget");
  });

  it("hides App badge when notifications aren't supported", () => {
    render({ badgePermission: "unsupported" });
    expect(labels()).toEqual(["Daily reminder", "Export backup", "Import backup"]);
  });

  it("App badge is on when granted, and clicking does nothing", () => {
    const props = render({ badgePermission: "granted" });
    expect(row("App badge").getAttribute("aria-pressed")).toBe("true");
    expect(row("App badge").querySelector(".switch").classList.contains("on")).toBe(true);
    act(() => row("App badge").click());
    expect(props.onEnableBadge).not.toHaveBeenCalled();
    expect(card()).not.toBeNull();
  });

  it("App badge is off before asking; clicking asks, and the box stays open", () => {
    const props = render({ badgePermission: "default" });
    expect(row("App badge").getAttribute("aria-pressed")).toBe("false");
    act(() => row("App badge").click());
    expect(props.onEnableBadge).toHaveBeenCalledOnce();
    expect(card()).not.toBeNull();
  });

  it("when notifications are blocked, App badge explains how to turn them on", () => {
    const props = render({ badgePermission: "denied" });
    expect(container.querySelector(".settings-note")).toBeNull();
    act(() => row("App badge").click());
    expect(container.querySelector(".settings-note").textContent).toContain("Notifications are blocked");
    expect(props.onEnableBadge).not.toHaveBeenCalled();
  });

  it("Export calls onExport, shows ✓ Saved for a moment, then closes the box", () => {
    const props = render();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      act(() => row("Export backup").click());
      expect(props.onExport).toHaveBeenCalledOnce();
      expect(row("Export backup").querySelector(".success-swap").className).toContain("is-success");
      expect(card()).not.toBeNull();
      act(() => vi.advanceTimersByTime(900));
      expect(card()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("Import opens the file picker; a file picked after the box closed still arrives", () => {
    const props = render();
    const input = container.querySelector("input[type='file']");
    const click = vi.spyOn(input, "click").mockImplementation(() => {});
    act(() => row("Import backup").click());
    expect(click).toHaveBeenCalledOnce();
    expect(card()).toBeNull();
    const file = { name: "backup.json" };
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    act(() => input.dispatchEvent(new Event("change", { bubbles: true })));
    expect(props.onImport).toHaveBeenCalledWith(file);
  });

  it("Daily reminder shows its time as a pill and calls onReminder", () => {
    const props = render({ reminderTime: "07:30" });
    expect(row("Daily reminder").querySelector(".settings-time").textContent).toBe("07:30");
    act(() => row("Daily reminder").click());
    expect(props.onReminder).toHaveBeenCalledOnce();
  });
});
