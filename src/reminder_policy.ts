import { z } from "zod";

export const reminderScheduleSchema = z.object({
  clinic_id: z.string().trim().min(1).max(80).regex(/^[A-Za-z0-9_-]+$/),
  reminder_hour_utc: z.number().int().min(0).max(23),
  task_url: z.string().url(),
}).strict().superRefine(({ task_url }, context) => {
  const url = new URL(task_url);
  if (url.protocol !== "https:" || url.search || url.hash) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["task_url"],
      message: "Use an HTTPS operational endpoint without query parameters or fragments",
    });
  }
});

export type ReminderSchedule = z.infer<typeof reminderScheduleSchema>;

export function dailyReminderDecision(input: ReminderSchedule) {
  return {
    cron_expr: `0 ${input.reminder_hour_utc} * * *`,
    task: input.task_url,
    stableInput: `${input.clinic_id}:${input.reminder_hour_utc}:${input.task_url}`,
  };
}
