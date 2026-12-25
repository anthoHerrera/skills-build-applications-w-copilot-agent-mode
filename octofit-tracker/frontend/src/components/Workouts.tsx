import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Workout = { _id?: string; title: string; focus?: string; minutes?: number; difficulty?: string; reason?: string };

async function loadSuggestions() {
  const userEmail = encodeURIComponent('mona@example.com');
  const response = await getJson<{ suggestions: Workout[] }>(`/api/workouts/suggestions/${userEmail}`);
  return response.suggestions;
}

export default function Workouts() {
  return (
    <CapabilityCard
      title="Workout suggestions"
      description="Recommend workouts from activity patterns."
      emptyMessage="No workout suggestions yet."
      loadItems={loadSuggestions}
      renderItems={(suggestions) => (
        <ul className="list-group list-group-flush">
          {suggestions.map((workout, index) => (
            <li className="list-group-item" key={workout._id ?? `${workout.title}-${index}`}>
              <strong>{workout.title}</strong>
              {workout.focus ? ` — ${workout.focus}` : ''}
              {workout.reason ? <p className="mb-0">{workout.reason}</p> : null}
            </li>
          ))}
        </ul>
      )}
    />
  );
}
