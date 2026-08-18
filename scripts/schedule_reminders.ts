import { infrai } from "../src/infrai_client.js";
import { dailyReminderDecision, reminderScheduleSchema } from "../src/reminder_policy.js";

const input = reminderScheduleSchema.parse({
  clinic_id: "demo-clinic",
  reminder_hour_utc: 14,
  task_url: process.env.REMINDER_TASK_URL ?? "https://example.com/operations/appointment-reminders",
});
const decision = dailyReminderDecision(input);
const result = await infrai.cron.create(
  { cron_expr: decision.cron_expr, task: decision.task },
  decision.stableInput,
);

console.log(JSON.stringify({
  job_id: result.job_id,
  clinic_id: input.clinic_id,
  cron_expr: decision.cron_expr,
  workflow: "daily-appointment-reminder-scan",
}, null, 2));
