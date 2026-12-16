import mongoose, { Schema } from "mongoose";

const owner = {
  type: Schema.Types.ObjectId,
  ref: "User",
  required: true,
  immutable: true,
  select: false,
};

const entrySchema = new Schema({
  user: owner,
  kind: { type: String, enum: ["check-in", "vitals"], required: true },
  date: { type: String, required: true },
  recordedAt: { type: Date, required: true },
  offsetMinutes: Number,
  units: { type: Map, of: String },
  values: {
    sleep: Number,
    water: Number,
    steps: Number,
    exercise: Number,
    notes: String,
    weight: Number,
    systolic: Number,
    diastolic: Number,
    pulse: Number,
    glucose: Number,
    glucoseContext: { type: String, enum: ["fasting", "after-meal"] },
  },
}, { timestamps: true });

entrySchema.index({ user: 1, date: -1, recordedAt: -1, _id: -1 });
entrySchema.index(
  { user: 1, date: 1 },
  { unique: true, partialFilterExpression: { kind: "check-in" } },
);

const goalSchema = new Schema({
  user: { ...owner, unique: true },
  targets: { steps: Number, sleep: Number },
}, { timestamps: true });

export const HealthEntry = mongoose.model("HealthEntry", entrySchema);
export const HealthGoal = mongoose.model("HealthGoal", goalSchema);
