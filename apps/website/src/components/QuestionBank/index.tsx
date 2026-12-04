import {useState, useSyncExternalStore, type ReactNode} from 'react';
import {useLocation} from '@docusaurus/router';
import QuestionCard from '@site/src/components/QuestionCard';
import {DIFFICULTIES, LEVELS, ROUND_LABELS, type Level, type Round} from '@site/src/lib/questions';
import {questions} from '@site/src/lib/questionBank';
import {levelStore, recentStore, starredStore} from '@site/src/lib/store';
import styles from './styles.module.css';

const ALL = '';
const rounds: string[] = [...new Set(questions.map((q) => q.round))];
const noop = () => () => {};

function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}): ReactNode {
  return (
    <label className={styles.filter}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value={ALL}>All</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function QuestionBank(): ReactNode {
  // ?round=sql pre-selects a round (homepage cards) until the reader picks one. The static HTML
  // has no query string, so read it only after hydration, as store.ts does.
  const {search} = useLocation();
  const urlRound = useSyncExternalStore(
    noop,
    () => new URLSearchParams(search).get('round') ?? ALL,
    () => ALL,
  );
  const [roundOverride, setRound] = useState<string | null>(null);
  const round = roundOverride ?? (rounds.includes(urlRound) ? urlRound : ALL);
  // Follows the navbar level until the reader picks a level here.
  const [levelOverride, setLevel] = useState<string | null>(null);
  const savedLevel = levelStore.use();
  const level = levelOverride ?? savedLevel ?? ALL;
  const [topic, setTopic] = useState(ALL);
  const [difficulty, setDifficulty] = useState(ALL);
  const [show, setShow] = useState(ALL);
  const starred = starredStore.use();
  const recent = recentStore.use();

  const topics = [...new Set(questions.flatMap((q) => q.topic))].sort();

  const shown = questions.filter(
    (q) =>
      (!round || q.round === round) &&
      (!level || q.levels.includes(level as Level)) &&
      (!topic || q.topic.includes(topic)) &&
      (!difficulty || q.difficulty === difficulty) &&
      (show !== 'starred' || starred.includes(q.id)) &&
      (show !== 'recent' || recent.includes(q.id)),
  );

  return (
    <>
      <div className={styles.filters}>
        <Filter
          label="Round"
          value={round}
          onChange={setRound}
          options={rounds.map((r) => [r, ROUND_LABELS[r as Round]])}
        />
        <Filter
          label="Level"
          value={level}
          onChange={setLevel}
          options={LEVELS.map((l) => [l, l])}
        />
        <Filter
          label="Topic"
          value={topic}
          onChange={setTopic}
          options={topics.map((t) => [t, t])}
        />
        <Filter
          label="Difficulty"
          value={difficulty}
          onChange={setDifficulty}
          options={DIFFICULTIES.map((d) => [d, d])}
        />
        <Filter
          label="Show"
          value={show}
          onChange={setShow}
          options={[
            ['starred', `Starred (${starred.length})`],
            ['recent', `Recent (${recent.length})`],
          ]}
        />
      </div>
      <p className={styles.count} aria-live="polite">
        Showing {shown.length} of {questions.length} questions
      </p>
      {shown.length === 0 ? (
        <p>
          {show === 'starred' && starred.length === 0
            ? 'No starred questions yet. Use the ☆ Star button on any question.'
            : show === 'recent' && recent.length === 0
              ? 'Nothing practiced yet. Questions you open show up here.'
              : 'No questions match these filters.'}
        </p>
      ) : (
        shown.map((q) => <QuestionCard key={q.id} q={q} />)
      )}
    </>
  );
}
