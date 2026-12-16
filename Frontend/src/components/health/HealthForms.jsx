import React, { useState } from "react";
import {
  checkInFields, entryDateTime, goalFields, healthRequest, localDateTime,
  numericValues, offsetLabel, vitalFields,
} from "./health.js";

export function NumberFields({ fields, values = {} }) {
  return fields.map(({ name, label, unit, min, max, step }) => (
    <label className="health-field" key={name}>
      <span>{label} ({unit})</span>
      <input name={name} type="number" min={min} max={max} step={step ?? "any"} defaultValue={values[name] ?? ""} />
    </label>
  ));
}

export function EntryForm({ kind, entry, today, onSaved, onCancel }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const checkIn = kind === "check-in";
  const title = checkIn ? "Daily check-in" : "Vitals log";
  const fields = checkIn ? checkInFields : vitalFields;
  const originalTime = entry && !checkIn ? entryDateTime(entry) : null;

  async function save(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const values = numericValues(form, fields);
    const payload = { kind, values };
    if (checkIn) {
      payload.date = form.get("date");
      const notes = form.get("notes").trim();
      if (notes) values.notes = notes;
    } else {
      if ((values.systolic === undefined) !== (values.diastolic === undefined)) {
        setError("Enter both blood pressure numbers.");
        return;
      }
      if (values.systolic <= values.diastolic) {
        setError("Systolic blood pressure must exceed diastolic pressure.");
        return;
      }
      const context = form.get("glucoseContext");
      if (context && values.glucose === undefined) {
        setError("Enter blood glucose to use a meal tag.");
        return;
      }
      if (context) values.glucoseContext = context;
      const time = form.get("time");
      const localTime = new Date(time);
      if (time !== originalTime && (!Number.isFinite(+localTime) || localDateTime(localTime) !== time)) {
        setError("Choose a valid local date and time.");
        return;
      }
      const offset = time === originalTime ? entry.offsetMinutes : -localTime.getTimezoneOffset();
      payload.recordedAt = time + offsetLabel(offset);
      if (Date.parse(payload.recordedAt) > Date.now() + 60000) {
        setError("The reading time cannot be in the future.");
        return;
      }
    }
    if (!Object.keys(values).length) {
      setError("Enter at least one field before saving.");
      return;
    }

    setPending(true);
    try {
      await healthRequest(entry ? `/entries/${entry._id}` : "/entries", {
        method: entry ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      onSaved(entry ? "Entry updated." : checkIn ? "Check-in saved." : "Vitals saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="health-panel health-form" onSubmit={save}>
      <h2>{entry ? `Edit ${title.toLowerCase()}` : title}</h2>
      <fieldset disabled={pending}>
        <div className="health-fields">
          {checkIn ? (
            <label className="health-field">
              <span>Check-in date</span>
              <input name="date" type="date" min="1900-01-01" max={today} defaultValue={entry?.date ?? today} required />
            </label>
          ) : (
            <label className="health-field">
              <span>Reading date and time</span>
              <input name="time" type="datetime-local" min="1900-01-01T00:00"
                defaultValue={originalTime ?? localDateTime()} required />
            </label>
          )}
          <NumberFields fields={fields} values={entry?.values} />
          {!checkIn && (
            <div className="health-field">
              <label htmlFor="health-glucose-timing">Glucose timing</label>
              <select id="health-glucose-timing" name="glucoseContext" defaultValue={entry?.values.glucoseContext ?? ""}>
                <option value="">Unspecified</option>
                <option value="fasting">Fasting</option>
                <option value="after-meal">After meal</option>
              </select>
            </div>
          )}
        </div>
        {checkIn && (
          <label className="health-field health-notes">
            <span>Symptoms or notes</span>
            <textarea name="notes" rows="3" maxLength="500" defaultValue={entry?.values.notes ?? ""} />
          </label>
        )}
        {error && <p className="health-error" role="alert">{error}</p>}
        <div className="health-actions">
          <button className="ll-btn-primary" type="submit">{pending ? "Saving…" : "Save entry"}</button>
          <button className="health-secondary" type="button" onClick={onCancel}>Cancel</button>
        </div>
      </fieldset>
    </form>
  );
}

export function GoalForm({ goals, onSaved, onCancel }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    const targets = numericValues(new FormData(event.currentTarget), goalFields);
    setError("");
    setPending(true);
    try {
      await healthRequest("/goals", { method: "PUT", body: JSON.stringify(targets) });
      onSaved("Routine goals saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="health-panel health-form" onSubmit={save}>
      <h2>Routine goals</h2>
      <p className="health-muted">Leave a target blank to clear it.</p>
      <fieldset disabled={pending}>
        <div className="health-fields">
          <NumberFields fields={goalFields} values={goals} />
        </div>
        {error && <p className="health-error" role="alert">{error}</p>}
        <div className="health-actions">
          <button className="ll-btn-primary" type="submit">{pending ? "Saving…" : "Save goals"}</button>
          <button className="health-secondary" type="button" onClick={onCancel}>Cancel</button>
        </div>
      </fieldset>
    </form>
  );
}
