import assert from "node:assert/strict";
import test from "node:test";
import { dailyReminderDecision, reminderScheduleSchema } from "../src/reminder_policy.js";

test("turns a safe clinic deadline into a daily UTC scan", () => {
  const input = reminderScheduleSchema.parse({
    clinic_id: "east-wing",
    reminder_hour_utc: 14,
    task_url: "https://care.example/operations/appointment-reminders",
  });

  assert.deepEqual(dailyReminderDecision(input), {
    cron_expr: "0 14 * * *",
    task: "https://care.example/operations/appointment-reminders",
    stableInput: "east-wing:14:https://care.example/operations/appointment-reminders",
  });
});

test("rejects patient details embedded in the operational URL", () => {
  const result = reminderScheduleSchema.safeParse({
    clinic_id: "east-wing",
    reminder_hour_utc: 14,
    task_url: "https://care.example/reminders?patient=Pat-Smith",
  });

  assert.equal(result.success, false);
});
