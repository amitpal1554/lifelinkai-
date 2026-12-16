import React, { useEffect, useRef, useState } from "react";
import { FiArrowLeft, FiPlus } from "react-icons/fi";
import { Link } from "react-router-dom";
import HealthHistory, { Readings } from "../components/health/HealthHistory.jsx";
import { EntryForm, GoalForm } from "../components/health/HealthForms.jsx";
import HealthTrend from "../components/health/HealthTrend.jsx";
import { displayDate, displayReadingTime, localDateTime, readingItems, useHealthResource } from "../components/health/health.js";
import "../Health.css";

function GoalProgress({ goals, checkIn }) {
  return (
    <div className="health-goals">
      {!goals.steps && !goals.sleep && <p className="health-empty">Set a step or sleep target to track your progress.</p>}
      {Object.entries({ steps: ["Steps", "steps"], sleep: ["Sleep", "h"] }).map(([key, [label, unit]]) => {
        const target = goals[key];
        if (!target) return null;
        const logged = checkIn?.values[key];
        return (
          <div key={key} className="health-goal">
            <p><strong>{label}</strong><span>{logged ?? "—"} / {target} {unit}</span></p>
            <progress aria-label={`${label} goal`} value={Math.min(logged ?? 0, target)} max={target} />
            {logged === undefined && <small>No value logged today</small>}
          </div>
        );
      })}
    </div>
  );
}

export default function HealthMonitoringPage() {
  const today = localDateTime().slice(0, 10);
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState(null);
  const [message, setMessage] = useState("");
  const [filters, setFilters] = useState({ from: "", to: "", page: 1 });
  const editorRegion = useRef(null);
  const overview = useHealthResource(`/overview?date=${today}`, revision);
  const refresh = () => setRevision((value) => value + 1);

  useEffect(() => {
    if (editor) editorRegion.current?.focus();
  }, [editor]);

  function openEditor(kind, entry) {
    setMessage("");
    setEditor({ kind, entry });
  }

  function saved(text) {
    setEditor(null);
    setMessage(text);
    refresh();
  }

  function showToday() {
    setFilters({ from: today, to: today, page: 1 });
    document.getElementById("health-history")?.focus();
  }

  const data = overview.data;
  return (
    <main className="health-shell">
      <div className="health-hero">
        <Link className="health-back" to="/dashboard"><FiArrowLeft aria-hidden="true" /> Dashboard</Link>
        <h1 className="ll-display">Health Monitoring</h1>
        <p>{displayDate(today)}</p>
        <div className="health-actions">
          <button className="ll-btn-primary" onClick={() => openEditor("check-in", data?.checkIn)}
            disabled={!data}>
            <FiPlus aria-hidden="true" /> {data?.checkIn ? "Edit today’s check-in" : "Daily check-in"}
          </button>
          <button className="health-secondary" onClick={() => openEditor("vitals")}><FiPlus aria-hidden="true" /> Log vitals</button>
        </div>
      </div>
      <div className="health-notice" role="status">{message}</div>
      {editor && (
        <div ref={editorRegion} tabIndex="-1" className="health-editor">
          {editor.kind === "goals" ? (
            <GoalForm goals={data?.goals} onSaved={saved} onCancel={() => setEditor(null)} />
          ) : (
            <EntryForm key={editor.entry?._id ?? editor.kind} {...editor} today={today}
              onSaved={saved} onCancel={() => setEditor(null)} />
          )}
        </div>
      )}
      {overview.loading && <p role="status">Loading health overview…</p>}
      {overview.error && (
        <div className="health-error" role="alert">
          {overview.error} <button className="health-secondary" onClick={refresh}>Retry</button>
        </div>
      )}
      {data && (
        <div className="health-overview-grid">
          <section className="health-panel" aria-labelledby="health-today">
            <div className="health-panel-heading">
              <h2 id="health-today">Today</h2>
              <button className="health-secondary" onClick={showToday}>View today’s entries</button>
            </div>
            {data.checkIn ? <Readings entry={data.checkIn} /> : <p className="health-empty">No check-in yet today.</p>}
            <p className="health-muted">
              {data.vitalsCount} {data.vitalsCount === 1 ? "vitals entry" : "vitals entries"} today
            </p>
          </section>
          <section className="health-panel" aria-labelledby="health-goals">
            <div className="health-panel-heading">
              <h2 id="health-goals">Routine goals</h2>
              <button className="health-secondary" onClick={() => openEditor("goals")}>Set targets</button>
            </div>
            <GoalProgress goals={data.goals} checkIn={data.checkIn} />
          </section>
          <section className="health-panel health-latest" aria-labelledby="health-latest">
            <h2 id="health-latest">Latest vitals</h2>
            {data.latest.length ? (
              <dl className="health-vitals-grid">
                {data.latest.flatMap((entry) => readingItems(entry).map(([label, value]) => (
                  <div key={label} className="health-vital">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                    <dd className="health-muted">{displayReadingTime(entry)}</dd>
                  </div>
                )))}
              </dl>
            ) : <p className="health-empty">No vitals logged yet.</p>}
          </section>
        </div>
      )}
      <HealthTrend today={today} revision={revision} onRetry={refresh} />
      <HealthHistory filters={filters} setFilters={setFilters} revision={revision}
        today={today} onRetry={refresh} onDeleted={() => saved("Entry deleted.")}
        onEdit={(entry) => openEditor(entry.kind, entry)} />
    </main>
  );
}
