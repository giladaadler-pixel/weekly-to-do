import { weekDays } from "../lib/dates.js";
import { openGoals } from "../lib/goals.js";
import { overdueTasks } from "../lib/tasks.js";
import DayColumn from "./DayColumn.jsx";
import GoalsBand from "./GoalsBand.jsx";
import PageHeader from "./PageHeader.jsx";

export default function WeekView({
  weekStartIso,
  todayIso,
  tasks,
  repeats,
  goals,
  notes,
  taskActions,
  repeatActions,
  goalActions,
  onOpenDay,
  banner = null,
  controls = null,
}) {
  return (
    <main className="week-page">
      <PageHeader kicker="Planner" title="Week">
        {controls}
      </PageHeader>
      <GoalsBand goals={openGoals(goals)} notes={notes} todayIso={todayIso} goalActions={goalActions} />
      {banner}
      <div className="week">
        {weekDays(weekStartIso).map((date) => (
          <DayColumn
            key={date}
            date={date}
            isToday={date === todayIso}
            isPast={date < todayIso}
            tasks={tasks.filter((t) => t.date === date)}
            repeats={repeats}
            overdue={overdueTasks(tasks, todayIso)}
            taskActions={taskActions}
            repeatActions={repeatActions}
            onOpenDay={onOpenDay}
          />
        ))}
      </div>
    </main>
  );
}
