import { describe, it, expect, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import GoalsTicker from "./GoalsTicker.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
function render(goals) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<GoalsTicker goals={goals} />));
}
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const GOALS = [
  { id: "1", lift: "Bench press", target: 225, due: "" },
  { id: "2", lift: "Squat", target: 315, due: "2027-01-01" },
];

describe("GoalsTicker", () => {
  it("shows nothing with no goals", () => {
    render([]);
    expect(container.innerHTML).toBe("");
  });

  it("shows only the goals, in two identical halves for a seamless loop", () => {
    render(GOALS);
    const halves = container.querySelectorAll(".ticker-half");
    expect(halves.length).toBe(2);
    expect(halves[0].textContent).toBe(halves[1].textContent);
    expect([...halves[0].querySelectorAll(".ticker-item")].map((i) => i.textContent)).toEqual([
      "Bench press → 225 lbs·",
      "Squat → 315 lbs·",
    ]);
    expect(container.querySelector(".ticker-track").style.getPropertyValue("--ticker-duration")).toMatch(/s$/);
  });

  it("is read once by screen readers and has nothing to tap", () => {
    render(GOALS);
    expect(container.querySelector(".ticker-window").getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".visually-hidden").textContent).toBe(
      "Strength goals: Bench press → 225 lbs · Squat → 315 lbs",
    );
    expect(container.querySelector("button, a, input")).toBe(null);
  });
});
