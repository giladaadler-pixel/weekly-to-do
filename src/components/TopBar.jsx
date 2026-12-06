import { formatWeekRange } from "../lib/dates.js";

// stats: { done, total } for the viewed week.
// onToday jumps back to the week holding today; its button only shows when viewing another week.
// ☰ lives in the sidebar, lined up with the left end of this bar.
export default function TopBar({
  page,
  viewWeek,
  onPrev,
  onNext,
  onToday,
  isCurrentWeek,
  stats,
}) {
  return (
    <header className="top-bar">
      {page === "gym" && <span className="page-name">Gym</span>}
      {page === "week" && (
        <nav className="week-nav">
          <button onClick={onPrev} aria-label="Previous week">
            ‹
          </button>
          <span className="week-range">{formatWeekRange(viewWeek)}</span>
          <button onClick={onNext} aria-label="Next week">
            ›
          </button>
          {!isCurrentWeek && (
            <button className="today-button" onClick={onToday} aria-label="Go to current week">
              This week
            </button>
          )}
        </nav>
      )}
      {page === "week" && stats.total > 0 && (
        <span className="stats">
          <span className="stats-text">
            {stats.done} / {stats.total} done
          </span>
          <span className="stats-meter" aria-hidden="true">
            <span style={{ width: `${Math.round((stats.done / stats.total) * 100)}%` }} />
          </span>
        </span>
      )}
    </header>
  );
}
