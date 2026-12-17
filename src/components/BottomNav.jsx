import { useRef } from "react";
import Icon from "./Icons.jsx";
import Glider from "./Glider.jsx";
import { HoldHint, HoldRing, useHold } from "./HoldButton.jsx";

const END_HOLD_MS = 1000;

// The pages in the bottom bar, left to right; the session button sits in the middle.
export const LEFT_PAGES = [
  { id: "week", label: "Week" },
  // The page is still called Accomplishments; the bar says Wins to fit its slot.
  { id: "accomplishments", label: "Wins" },
];
export const RIGHT_PAGES = [
  { id: "gym", label: "Gym" },
  { id: "notes", label: "Notes" },
];

// A page's tab is lit while you're on it. The Day page opens from Week, so Week stays lit.
function isCurrent(id, page) {
  return id === page || (id === "week" && page === "day");
}

// Fixed bottom navigation on every screen size: Week · Accomplishments · [session] · Gym · Notes.
// The middle button starts a gym session (onStart: opens Choose your workout) or, during one,
// ends it when pressed and held for a second (a ring fills around it; a tap says "Hold to
// end"), calling onEnd. onPage(id) switches page. One lit capsule glides to the current
// page's icon (the middle button isn't part of it).
export default function BottomNav({ page, onPage, sessionActive, onStart, onEnd }) {
  const inner = useRef(null);
  const hold = useHold({ duration: END_HOLD_MS, onConfirm: onEnd });
  function tab(p) {
    const current = isCurrent(p.id, page);
    return (
      <button
        key={p.id}
        type="button"
        className="bottom-nav-item"
        aria-current={current ? "page" : undefined}
        aria-label={p.label}
        onClick={() => onPage(p.id)}
      >
        <span className="bottom-nav-icon">
          <Icon name={p.id} size={22} />
        </span>
        <span className="bottom-nav-label" aria-hidden="true">
          {p.label}
        </span>
      </button>
    );
  }

  return (
    <nav className="bottom-nav" aria-label="Pages">
      <div ref={inner} className="bottom-nav-inner has-glider">
        <Glider
          box={inner}
          selector='.bottom-nav-item[aria-current="page"]:not(.bottom-nav-session) .bottom-nav-icon'
          deps={[page]}
          className="bottom-nav-glider"
        />
        {LEFT_PAGES.map(tab)}
        <button
          type="button"
          className={`bottom-nav-item bottom-nav-session${sessionActive ? " is-active hold-target" : ""}`}
          aria-label={sessionActive ? "End gym session" : "Start gym session"}
          {...(sessionActive ? hold.props : { onClick: onStart })}
        >
          <span className="bottom-nav-session-face">
            {sessionActive && <HoldRing />}
            <Icon name={sessionActive ? "stop" : "plus"} size={22} />
          </span>
          {sessionActive && <HoldHint shown={hold.hint}>Hold to end</HoldHint>}
          <span className="bottom-nav-label" aria-hidden="true">
            {sessionActive ? "End" : "Start"}
          </span>
        </button>
        {RIGHT_PAGES.map(tab)}
      </div>
    </nav>
  );
}
