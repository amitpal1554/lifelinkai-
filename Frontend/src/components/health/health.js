import { useEffect, useState } from "react";

export const checkInFields = [
  { name: "sleep", label: "Sleep", unit: "h", min: 0, max: 24 },
  { name: "water", label: "Water intake", unit: "mL", min: 0, max: 20000 },
  { name: "steps", label: "Steps", unit: "steps", min: 0, max: 200000, step: 1 },
  { name: "exercise", label: "Exercise", unit: "min", min: 0, max: 1440, step: 1 },
];

export const vitalFields = [
  { name: "weight", label: "Weight", unit: "kg", min: 1, max: 1000 },
  { name: "systolic", label: "Systolic BP", unit: "mmHg", min: 1, max: 350, step: 1 },
  { name: "diastolic", label: "Diastolic BP", unit: "mmHg", min: 1, max: 350, step: 1 },
  { name: "pulse", label: "Resting pulse", unit: "bpm", min: 1, max: 300, step: 1 },
  { name: "glucose", label: "Blood glucose", unit: "mg/dL", min: 1, max: 2000 },
];

export const goalFields = [
  { ...checkInFields[2], label: "Daily steps target", min: 1 },
  { ...checkInFields[0], label: "Daily sleep target", min: 0.1 },
];

export function localDateTime(date = new Date()) {
  return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function entryDateTime(entry) {
  return new Date(Date.parse(entry.recordedAt) + entry.offsetMinutes * 60000).toISOString().slice(0, 16);
}

export function offsetLabel(offset) {
  const digits = (value) => String(value).padStart(2, "0");
  const minutes = Math.abs(offset);
  return `${offset < 0 ? "-" : "+"}${digits(Math.floor(minutes / 60))}:${digits(minutes % 60)}`;
}

export function displayDate(date) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(date + "T00:00:00Z"));
}

export function displayReadingTime(entry) {
  const dateTime = entryDateTime(entry);
  return `${displayDate(dateTime.slice(0, 10))} · ${dateTime.slice(11)} UTC${offsetLabel(entry.offsetMinutes)}`;
}

export async function healthRequest(path, options = {}) {
  const response = await fetch("/api/v1/health" + path, {
    credentials: "include",
    ...options,
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (response.status === 204) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.message || "Health data could not be loaded. Try again.");
  }
  if (!result || !Object.hasOwn(result, "data")) throw new Error("The server returned an unexpected response.");
  return result.data;
}

export function useHealthResource(path, revision) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    healthRequest(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ path, revision, data });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ path, revision, error: error.message });
      },
    );
    return () => controller.abort();
  }, [path, revision]);

  return result?.path === path && result.revision === revision ? result : { loading: true };
}

export function numericValues(form, fields) {
  return Object.fromEntries(fields.flatMap(({ name }) => {
    const value = form.get(name);
    return value === "" ? [] : [[name, Number(value)]];
  }));
}

export function readingItems(entry) {
  const { values, units = {} } = entry;
  if (entry.kind === "check-in") {
    return checkInFields.filter(({ name }) => values[name] !== undefined)
      .map(({ name, label, unit }) => [label, `${values[name]} ${units[name] ?? unit}`]);
  }
  const context = { fasting: "fasting", "after-meal": "after meal" }[values.glucoseContext];
  return [
    values.weight !== undefined && ["Weight", `${values.weight} ${units.weight ?? "kg"}`],
    values.systolic !== undefined && ["Blood pressure", `${values.systolic}/${values.diastolic} ${units.systolic ?? "mmHg"}`],
    values.pulse !== undefined && ["Resting pulse", `${values.pulse} ${units.pulse ?? "bpm"}`],
    values.glucose !== undefined && ["Blood glucose", `${values.glucose} ${units.glucose ?? "mg/dL"}${context ? ` · ${context}` : ""}`],
  ].filter(Boolean);
}
