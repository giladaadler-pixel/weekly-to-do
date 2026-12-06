import Icon from "./Icons.jsx";

// The pages in the bottom bar, left to right; the session button sits in the middle.
export const LEFT_PAGES = [
  { id: "week", label: "Week" },
  { id: "accomplishments", label: "Accomplishments", short: "Achieved" },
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
// asks to end it (onEnd). onPage(id) switches page.
export default function BottomNav({ page, onPage, sessionActive, onStart, onEnd }) {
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
        <Icon name={p.id} size={22} />
        <span className="bottom-nav-label" aria-hidden="true">
          {p.short ? (
            <>
              <span className="label-full">{p.label}</span>
              <span className="label-short">{p.short}</span>
            </>
          ) : (
            p.label
          )}
        </span>
      </button>
    );
  }

  return (
    <nav className="bottom-nav" aria-label="Pages">
      <div className="bottom-nav-inner">
        {LEFT_PAGES.map(tab)}
        <button
          type="button"
          className={`bottom-nav-item bottom-nav-session${sessionActive ? " is-active" : ""}`}
          aria-label={sessionActive ? "End gym session" : "Start gym session"}
          onClick={sessionActive ? onEnd : onStart}
        >
          <span className="bottom-nav-session-face">
            <Icon name={sessionActive ? "stop" : "plus"} size={22} />
          </span>
          <span className="bottom-nav-label" aria-hidden="true">
            {sessionActive ? "End" : "Start"}
          </span>
        </button>
        {RIGHT_PAGES.map(tab)}
      </div>
    </nav>
  );
}
