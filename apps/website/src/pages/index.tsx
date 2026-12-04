import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import de75 from '@site/src/data/de75.json';
import {ROUND_LABELS} from '@site/src/lib/questions';
import {indexById, questionIndex} from '@site/src/lib/questionIndex';
import {ROUND_ORDER} from '@site/src/lib/plan';
import {recentStore} from '@site/src/lib/store';

import styles from './index.module.css';

// Counted from the generated question index at build time, so they are never stale.
const roundCounts = ROUND_ORDER.map((r) => ({
  round: r,
  count: questionIndex.filter((q) => q.round === r).length,
})).filter((r) => r.count > 0);
const de75Live = (de75 as {planned?: boolean}[]).filter((i) => !i.planned).length;

function ContinueStrip(): ReactNode {
  const recent = recentStore
    .use()
    .map((id) => indexById.get(id))
    .filter((q) => q !== undefined)
    .slice(0, 5);
  if (recent.length === 0) return null;
  return (
    <section className={styles.section} aria-labelledby="continue">
      <Heading as="h2" id="continue">
        Continue where you left off
      </Heading>
      <ul className={styles.continue}>
        {recent.map((q) => (
          <li key={q.id}>
            <Link to={`/questions#${q.id}`}>{q.title}</Link>{' '}
            <span className={styles.muted}>{ROUND_LABELS[q.round]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout title="Home" description={siteConfig.tagline}>
      <header className={styles.hero}>
        <div className="container">
          <Heading as="h1" className={styles.title}>
            {siteConfig.title}
          </Heading>
          <p className={styles.tagline}>{siteConfig.tagline}</p>
          <Link className="button button--primary button--lg" to="/docs/start-here">
            Start here
          </Link>
        </div>
      </header>
      <main className="container">
        <ContinueStrip />

        <section className={styles.section} aria-labelledby="rounds">
          <Heading as="h2" id="rounds">
            Practice by round
          </Heading>
          <div className={styles.rounds}>
            {roundCounts.map(({round, count}) => (
              <Link key={round} className={styles.round} to={`/questions?round=${round}`}>
                <strong>{ROUND_LABELS[round]}</strong>
                <span className={styles.muted}>{count} questions</span>
              </Link>
            ))}
          </div>
          <p>
            <strong>
              DE 75: {de75Live} / {de75.length} live.
            </strong>{' '}
            <Link to="/planner">Build a study plan from it</Link>.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="privacy">
          <Heading as="h2" id="privacy">
            Everything runs in your browser
          </Heading>
          <ul>
            <li>
              The SQL playground (DuckDB-WASM) and the Python playground (Pyodide) run on your
              machine. Engines and datasets are served from this site; your code never leaves the
              page.
            </li>
            <li>
              Progress, starred questions, planner settings, flashcards, skill ratings and your
              canvas are saved only in this browser. Mock interview results aren&apos;t saved at
              all.
            </li>
            <li>No account, no uploads, no analytics or tracking scripts.</li>
          </ul>
          <p className={styles.muted}>
            Clearing this site&apos;s browser data resets your progress. The site is hosted on
            GitHub Pages, which keeps standard server logs.
          </p>
        </section>
      </main>
    </Layout>
  );
}
