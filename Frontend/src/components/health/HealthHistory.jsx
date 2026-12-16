import React, { useState } from "react";
import { displayDate, displayReadingTime, healthRequest, readingItems, useHealthResource } from "./health.js";

export function Readings({ entry }) {
  return (
    <>
      <dl className="health-readings">
        {readingItems(entry).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {entry.values.notes && <p className="health-entry-notes">{entry.values.notes}</p>}
    </>
  );
}

export default function HealthHistory({ filters, setFilters, revision, onRetry, onEdit, onDeleted, today }) {
  const [filterError, setFilterError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState("");
  const params = new URLSearchParams({ page: String(filters.page) });
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  const result = useHealthResource("/entries?" + params.toString(), revision);

  function applyFilters(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from = form.get("from");
    const to = form.get("to");
    if (from && to && from > to) {
      setFilterError("Start date must be on or before end date.");
      return;
    }
    setFilterError("");
    setFilters({ from, to, page: 1 });
  }

  async function remove(entry) {
    if (!window.confirm("Delete this entry?")) return;
    setDeleting(entry._id);
    setDeleteError("");
    try {
      await healthRequest(`/entries/${entry._id}`, { method: "DELETE" });
      if (result.data.entries.length === 1 && filters.page > 1) {
        setFilters({ ...filters, page: filters.page - 1 });
      }
      onDeleted();
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleting("");
    }
  }

  function showDates(event, from, to) {
    event.currentTarget.form.reset();
    setFilterError("");
    setFilters({ from, to, page: 1 });
  }

  return (
    <section id="health-history" className="health-panel" aria-labelledby="health-history-title" tabIndex="-1">
      <h2 id="health-history-title">History</h2>
      <form key={`${filters.from}/${filters.to}`} className="health-history-filters" onSubmit={applyFilters}>
        <label className="health-field">
          <span>Start date</span>
          <input name="from" type="date" min="1900-01-01" defaultValue={filters.from} />
        </label>
        <label className="health-field">
          <span>End date</span>
          <input name="to" type="date" min="1900-01-01" defaultValue={filters.to} />
        </label>
        <button className="health-secondary" type="submit">Filter</button>
        <button className="health-secondary" type="button" onClick={(event) => showDates(event, today, today)}>Today</button>
        <button className="health-secondary" type="button" onClick={(event) => showDates(event, "", "")}>All dates</button>
      </form>
      {filterError && <p className="health-error" role="alert">{filterError}</p>}
      {deleteError && <p className="health-error" role="alert">{deleteError}</p>}
      {result.loading && <p role="status">Loading history…</p>}
      {result.error && (
        <div className="health-error" role="alert">
          {result.error} <button className="health-secondary" onClick={onRetry}>Retry</button>
        </div>
      )}
      {result.data && (
        <>
          {!result.data.entries.length && <p className="health-empty">No entries found for these dates.</p>}
          <ul className="health-history-list">
            {result.data.entries.map((entry) => {
              const checkIn = entry.kind === "check-in";
              return (
                <li key={entry._id}>
                  <div className="health-panel-heading">
                    <div>
                      <h3>{checkIn ? "Daily check-in" : "Vitals log"}</h3>
                      <p className="health-muted">{checkIn ? displayDate(entry.date) : displayReadingTime(entry)}</p>
                    </div>
                    <div className="health-actions">
                      <button className="health-secondary" onClick={() => onEdit(entry)} disabled={!!deleting}>Edit</button>
                      <button className="health-secondary health-danger" onClick={() => remove(entry)} disabled={!!deleting}>
                        {deleting === entry._id ? "Deleting…" : "Delete"}
                      </button>
                    </div>
                  </div>
                  <Readings entry={entry} />
                </li>
              );
            })}
          </ul>
          {(filters.page > 1 || result.data.hasNext) && (
            <div className="health-actions health-pages">
              <button className="health-secondary" disabled={filters.page === 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</button>
              <span>Page {filters.page}</span>
              <button className="health-secondary" disabled={!result.data.hasNext} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
