import { ApiError } from "./ApiError.js";

const checkInFields = { sleep: [0, 24], water: [0, 20000], steps: [0, 200000, true], exercise: [0, 1440, true] };
const vitalFields = { weight: [1, 1000], systolic: [1, 350, true], diastolic: [1, 350, true], pulse: [1, 300, true], glucose: [1, 2000] };
const readingUnits = {
  sleep: "h", water: "mL", steps: "steps", exercise: "min",
  weight: "kg", systolic: "mmHg", diastolic: "mmHg", pulse: "bpm", glucose: "mg/dL",
};
const unitsFor = (values) => Object.fromEntries(
  Object.keys(values).filter((field) => Object.hasOwn(readingUnits, field))
    .map((field) => [field, readingUnits[field]]),
);
const targetFields = { steps: [1, 200000, true], sleep: [0.1, 24] };

function requireObject(input, keys) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Provide a JSON object.");
  }
  if (Object.keys(input).some((key) => !keys.includes(key))) {
    throw new ApiError(400, "The request contains an unsupported field.");
  }
}

function numbers(input, fields) {
  const values = {};
  for (const [field, [min, max, integer]] of Object.entries(fields)) {
    if (!Object.hasOwn(input, field)) continue;
    const value = input[field];
    if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      throw new ApiError(400, `${field} must be ${integer ? "a whole number" : "a number"} from ${min} to ${max}.`);
    }
    values[field] = value;
  }
  return values;
}

export function healthDate(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(value + "T00:00:00Z");
    if (Number.isFinite(+date) && date.toISOString().slice(0, 10) === value && value >= "1900-01-01") {
      return value;
    }
  }
  throw new ApiError(400, "Use a valid date in YYYY-MM-DD format.");
}

function readingTime(value) {
  const match = typeof value === "string" &&
    /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d([+-])(\d{2}):([0-5]\d)$/.exec(value);
  if (!match) throw new ApiError(400, "Provide a reading time with its timezone offset.");
  const [, date, sign, hours, minutes] = match;
  healthDate(date);
  const offset = Number(hours) * 60 + Number(minutes);
  if (offset > 840) throw new ApiError(400, "The reading timezone offset is invalid.");
  const recordedAt = new Date(value);
  if (!Number.isFinite(+recordedAt) || +recordedAt > Date.now() + 60_000) {
    throw new ApiError(400, "The reading time must be valid and cannot be in the future.");
  }
  return { date, recordedAt, offsetMinutes: sign === "-" ? -offset : offset };
}

export function parseEntry(body) {
  requireObject(body, ["kind", "date", "recordedAt", "values"]);
  if (body.kind === "check-in") {
    requireObject(body.values, [...Object.keys(checkInFields), "notes"]);
    if (Object.hasOwn(body, "recordedAt")) throw new ApiError(400, "A check-in uses a date.");
    const date = healthDate(body.date);
    const furthestLocalDate = new Date(Date.now() + 14 * 3600000).toISOString().slice(0, 10);
    if (date > furthestLocalDate) throw new ApiError(400, "A check-in date cannot be in the future.");
    const values = numbers(body.values, checkInFields);
    if (Object.hasOwn(body.values, "notes")) {
      if (typeof body.values.notes !== "string" || body.values.notes.trim().length > 500) {
        throw new ApiError(400, "Symptoms or notes must be text up to 500 characters.");
      }
      if (body.values.notes.trim()) values.notes = body.values.notes.trim();
    }
    if (!Object.keys(values).length) throw new ApiError(400, "Enter at least one check-in field.");
    return { kind: body.kind, date, values, units: unitsFor(values) };
  }

  if (body.kind !== "vitals") throw new ApiError(400, "Choose check-in or vitals.");
  if (Object.hasOwn(body, "date")) throw new ApiError(400, "A vital entry uses its reading time.");
  requireObject(body.values, [...Object.keys(vitalFields), "glucoseContext"]);
  const values = numbers(body.values, vitalFields);
  if (!Object.keys(values).length) throw new ApiError(400, "Enter at least one vital reading.");
  if (Object.hasOwn(values, "systolic") !== Object.hasOwn(values, "diastolic")) {
    throw new ApiError(400, "Enter both blood pressure numbers.");
  }
  if (values.systolic <= values.diastolic) {
    throw new ApiError(400, "Systolic blood pressure must exceed diastolic pressure.");
  }
  if (Object.hasOwn(body.values, "glucoseContext")) {
    if (values.glucose === undefined || !["fasting", "after-meal"].includes(body.values.glucoseContext)) {
      throw new ApiError(400, "Choose fasting or after-meal for a glucose reading.");
    }
    values.glucoseContext = body.values.glucoseContext;
  }
  return { kind: body.kind, ...readingTime(body.recordedAt), values, units: unitsFor(values) };
}

export function parseTargets(body) {
  requireObject(body, Object.keys(targetFields));
  return numbers(body, targetFields);
}
