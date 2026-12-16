import { Router } from "express";
import mongoose from "mongoose";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { HealthEntry, HealthGoal } from "../models/health.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { healthDate, parseEntry, parseTargets } from "../utils/healthInput.js";

const router = Router();
const latestFirst = { date: -1, recordedAt: -1, _id: -1 };
const historySize = 10;
const vitalFields = {
  weight: "values.weight",
  systolic: "values.systolic values.diastolic",
  pulse: "values.pulse",
  glucose: "values.glucose values.glucoseContext",
};
const trendMetrics = new Set(["sleep", "water", "steps", "exercise", ...Object.keys(vitalFields), "diastolic"]);

router.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
router.use(verifyJWT);

const reply = (res, data, status = 200) => res.status(status).json(new ApiResponse(status, data));
const ownedEntry = (req) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new ApiError(404, "Entry not found.");
  return { _id: req.params.id, user: req.user._id };
};

async function latestVital(user, metric) {
  return HealthEntry.findOne({ user, kind: "vitals", [`values.${metric}`]: { $exists: true } })
    .sort({ recordedAt: -1, _id: -1 })
    .select(`recordedAt offsetMinutes units ${vitalFields[metric]}`)
    .lean();
}

router.get("/overview", asyncHandler(async (req, res) => {
  const user = req.user._id;
  const date = healthDate(req.query.date);
  const [checkIn, vitalsCount, goal, latest] = await Promise.all([
    HealthEntry.findOne({ user, date, kind: "check-in" }).lean(),
    HealthEntry.countDocuments({ user, date, kind: "vitals" }),
    HealthGoal.findOne({ user }).lean(),
    Promise.all(Object.keys(vitalFields).map((metric) => latestVital(user, metric))),
  ]);
  reply(res, { checkIn, vitalsCount, goals: goal?.targets ?? {}, latest: latest.filter(Boolean) });
}));

router.get("/trends", asyncHandler(async (req, res) => {
  const date = healthDate(req.query.date);
  const { metric, days } = req.query;
  if (!trendMetrics.has(metric) || !["7", "30"].includes(days)) {
    throw new ApiError(400, "Choose an available metric and a 7- or 30-day period.");
  }
  const first = new Date(date + "T00:00:00Z");
  first.setUTCDate(first.getUTCDate() - Number(days) + 1);
  const from = first.toISOString().slice(0, 10);
  const field = `values.${metric}`;
  const points = await HealthEntry.aggregate([
    { $match: { user: req.user._id, date: { $gte: from, $lte: date }, [field]: { $exists: true } } },
    { $sort: { date: 1, recordedAt: 1, _id: 1 } },
    { $group: { _id: "$date", value: { $last: `$${field}` } } },
    { $project: { _id: 0, date: "$_id", value: 1 } },
    { $sort: { date: 1 } },
  ]);
  reply(res, { from, to: date, points });
}));

router.put("/goals", asyncHandler(async (req, res) => {
  const targets = parseTargets(req.body);
  const filter = { user: req.user._id };
  await HealthGoal.init();
  try {
    await HealthGoal.updateOne(filter, { $set: { targets } }, { upsert: true, runValidators: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    await HealthGoal.updateOne(filter, { $set: { targets } }, { runValidators: true });
  }
  reply(res, targets);
}));

router.get("/entries", asyncHandler(async (req, res) => {
  const from = req.query.from === undefined ? null : healthDate(req.query.from);
  const to = req.query.to === undefined ? null : healthDate(req.query.to);
  if (from && to && from > to) throw new ApiError(400, "The start date must come before the end date.");
  const rawPage = req.query.page ?? "1";
  const page = typeof rawPage === "string" && /^\d+$/.test(rawPage) ? Number(rawPage) : NaN;
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) {
    throw new ApiError(400, "The page number is invalid.");
  }
  const filter = { user: req.user._id };
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }
  const entries = await HealthEntry.find(filter).sort(latestFirst)
    .skip((page - 1) * historySize).limit(historySize + 1).lean();
  reply(res, { entries: entries.slice(0, historySize), hasNext: entries.length > historySize });
}));

router.get("/entries/:id", asyncHandler(async (req, res) => {
  const entry = await HealthEntry.findOne(ownedEntry(req)).lean();
  if (!entry) throw new ApiError(404, "Entry not found.");
  reply(res, entry);
}));

router.post("/entries", asyncHandler(async (req, res) => {
  const input = parseEntry(req.body);
  await HealthEntry.init();
  const entry = await HealthEntry.create({ recordedAt: new Date(), ...input, user: req.user._id });
  const { user: _user, ...data } = entry.toObject({ flattenMaps: true });
  reply(res, data, 201);
}));

router.put("/entries/:id", asyncHandler(async (req, res) => {
  const filter = ownedEntry(req);
  const { kind, ...update } = parseEntry(req.body);
  const entry = await HealthEntry.findOneAndUpdate(
    { ...filter, kind }, { $set: update }, { new: true, runValidators: true },
  ).lean();
  if (!entry) throw new ApiError(404, "Entry not found.");
  reply(res, entry);
}));

router.delete("/entries/:id", asyncHandler(async (req, res) => {
  const result = await HealthEntry.deleteOne(ownedEntry(req));
  if (!result.deletedCount) throw new ApiError(404, "Entry not found.");
  res.status(204).end();
}));

router.use((error, _req, res, _next) => {
  if (error.code === 11000) {
    return res.status(409).json({ message: "A check-in already exists for this date. Edit it from History." });
  }
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  console.error("Health Monitoring request failed:", error.name);
  return res.status(500).json({ message: "Health data could not be processed. Try again." });
});

export default router;
