import { describe, it, expect, vi, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import PlanSheet from "./PlanSheet.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const gym = { logs: [], lifts: [], customLifts: [], plans: [] };
let container;
let root;

function render(plan, props = {}) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const all = {
    plan,
    gym,
    onSave: vi.fn(() => true),
    onDelete: vi.fn(),
    onAddExercise: vi.fn(),
    onForgetExercise: vi.fn(),
    onAddGoal: vi.fn(),
    onClose: vi.fn(),
    ...props,
  };
  act(() => root.render(<PlanSheet {...all} />));
  return all;
}

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const sheet = () => document.querySelector(".plan-sheet");
const toggle = () => sheet().querySelector(".plan-goal-toggle");
const submit = () => act(() => sheet().dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));

function typeInto(input, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("PlanSheet optional goal", () => {
  it("appears on a new plan once it has lifts, folded until tapped", () => {
    render({ name: "", exercises: [] });
    expect(sheet().querySelector(".plan-goal")).toBe(null);
    act(() => root.unmount());
    container.remove();
    render({ name: "Legs", exercises: ["Squat"] });
    expect(toggle().textContent).toBe("+ Add a goal for this plan");
    expect(sheet().querySelector(".plan-goal .log-reveal").className).not.toContain("is-open");
  });

  it("isn't offered when editing a plan", () => {
    render({ id: "p1", name: "Legs", exercises: ["Squat"] });
    expect(sheet().querySelector(".plan-goal")).toBe(null);
  });

  it("skipped: saves the plan with no goal", () => {
    const props = render({ name: "Legs", exercises: ["Squat", "Deadlift"] });
    submit();
    expect(props.onSave).toHaveBeenCalledWith({ id: undefined, name: "Legs", exercises: ["Squat", "Deadlift"] });
    expect(props.onAddGoal).not.toHaveBeenCalled();
  });

  it("filled in: saves the plan and the goal, with the lift picked from the plan's lifts", () => {
    const props = render({ name: "Legs", exercises: ["Squat", "Deadlift"] });
    act(() => toggle().click());
    const select = sheet().querySelector(".plan-goal select");
    expect([...select.options].map((o) => o.value)).toEqual(["Squat", "Deadlift"]);
    act(() => {
      select.value = "Deadlift";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    typeInto(sheet().querySelector("#plan-goal-target"), "405");
    submit();
    expect(props.onSave).toHaveBeenCalled();
    expect(props.onAddGoal).toHaveBeenCalledWith({ lift: "Deadlift", target: "405", due: "" });
  });

  it("open with no target: asks for one instead of saving", () => {
    const props = render({ name: "Legs", exercises: ["Squat"] });
    act(() => toggle().click());
    submit();
    expect(props.onSave).not.toHaveBeenCalled();
    expect(sheet().querySelector(".field-error").textContent).toContain("Enter a target above 0");
    act(() => toggle().click());
    submit();
    expect(props.onSave).toHaveBeenCalled();
    expect(props.onAddGoal).not.toHaveBeenCalled();
  });
});
