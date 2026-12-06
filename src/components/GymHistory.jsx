import WorkoutHistory from "./WorkoutHistory.jsx";

// History tab: past workouts, newest first. (Strength goals live on the Workout tab.)
export default function GymHistory({ gym, gymActions }) {
  return <WorkoutHistory gym={gym} gymActions={gymActions} />;
}
