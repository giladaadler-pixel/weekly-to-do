import { formatWeekRange } from "../lib/dates.js";

// The Week page's controls, under its title: ‹ week range ›, "This week" (only when viewing
// another week) and the week's done count. Shows nothing on other pages.
// stats: { done, total } for the viewed week.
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
    <div className="week-bar">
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
    </div>
  );
}
