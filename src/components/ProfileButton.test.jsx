import { describe, it, expect, vi, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import ProfileButton from "./ProfileButton.jsx";
import { hold, tap } from "../test/hold.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const PHOTO = "data:image/jpeg;base64,AAAA";
let container;
let root;

function render(props) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const all = { photo: null, onPick: vi.fn(), onRemove: vi.fn(), ...props };
  act(() => root.render(<ProfileButton {...all} />));
  return all;
}

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const small = () => container.querySelector(".profile-button");
const overlay = () => document.querySelector(".profile-overlay");
const action = (name) => [...document.querySelectorAll(".profile-action")].find((b) => b.textContent.includes(name));
const open = () => act(() => small().click());
const flush = () => act(() => Promise.resolve());

describe("ProfileButton", () => {
  it("shows the G circle when there's no photo, and the photo when there is one", () => {
    render();
    expect(small().querySelector(".avatar--empty").textContent).toBe("G");
    expect(small().querySelector("img")).toBe(null);
    act(() => root.render(<ProfileButton photo={PHOTO} onPick={vi.fn()} onRemove={vi.fn()} />));
    expect(small().querySelector("img").getAttribute("src")).toBe(PHOTO);
  });

  it("opens a full-screen view with Change photo, and Remove photo only when there's a photo", () => {
    render();
    open();
    expect(overlay().getAttribute("role")).toBe("dialog");
    expect(action("Change photo")).toBeTruthy();
    expect(action("Remove photo")).toBeUndefined();
    act(() => root.render(<ProfileButton photo={PHOTO} onPick={vi.fn()} onRemove={vi.fn()} />));
    expect(action("Remove photo")).toBeTruthy();
    expect(overlay().querySelector(".profile-big img").getAttribute("src")).toBe(PHOTO);
  });

  it("closes with Escape and with a tap outside the circle, not a tap on it", async () => {
    render({ photo: PHOTO });
    open();
    act(() => overlay().querySelector(".profile-big").click());
    expect(overlay()).toBeTruthy();
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    await flush();
    expect(overlay()).toBe(null);
    open();
    act(() => overlay().querySelector(".profile-stage").click());
    await flush();
    expect(overlay()).toBe(null);
  });

  it("the pencil and Change photo open the image picker", () => {
    render();
    open();
    const input = container.querySelector('input[type="file"]');
    expect(input.getAttribute("accept")).toBe("image/*");
    const click = vi.spyOn(input, "click");
    act(() => overlay().querySelector(".profile-edit").click());
    act(() => action("Change photo").click());
    expect(click).toHaveBeenCalledTimes(2);
  });

  it("removes the photo only when Remove photo is pressed and held", () => {
    const { onRemove } = render({ photo: PHOTO });
    open();
    tap(action("Remove photo"));
    expect(action("Remove photo").querySelector(".hold-hint").className).toContain("is-shown");
    expect(action("Remove photo").querySelector(".hold-hint").textContent).toBe("Hold to delete");
    hold(action("Remove photo"), 400);
    expect(onRemove).not.toHaveBeenCalled();
    expect(overlay()).toBeTruthy();
    hold(action("Remove photo"), 800);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
