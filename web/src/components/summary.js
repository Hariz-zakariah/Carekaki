import { fmtDay } from "../api.js";

// Short plain-language points from the confirmed records (fixed rules, not AI).
// Used by the Health page and read aloud by Ask Carekaki.
export function buildPoints(health, nextAppointment) {
  const points = [];
  if (health.allergies.length) points.push(`Allergies: ${health.allergies.map((a) => a.text).join(", ")}.`);
  points.push(
    `Takes ${health.current_medicines.length} medicines: ${health.current_medicines.map((m) => m.name).join(", ")}.`
  );
  if (health.stopped_medicines.length)
    points.push(`Stopped by the doctor: ${health.stopped_medicines.map((m) => m.name).join(", ")}. Reminders for these are off.`);
  if (health.conditions.length) points.push(`Long-term conditions: ${health.conditions.map((c) => c.text).join(", ")}.`);
  if (nextAppointment) points.push(`Next visit: ${nextAppointment.title}, ${fmtDay(nextAppointment.starts_at)}.`);
  return points;
}
