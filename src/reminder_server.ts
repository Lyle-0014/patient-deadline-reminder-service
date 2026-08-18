import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { ZodError } from "zod";
import { infrai, InfraiError } from "./infrai_client.js";
import { dailyReminderDecision, reminderScheduleSchema } from "./reminder_policy.js";

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > 16_384) throw new Error("Request body is too large");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function json(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

async function route(request: IncomingMessage, response: ServerResponse) {
  if (request.method !== "POST" || request.url !== "/reminder-schedules") {
    json(response, 404, { error: "Route not found" });
    return;
  }

  try {
    const input = reminderScheduleSchema.parse(await readJson(request));
    const decision = dailyReminderDecision(input);
    // infrai.cron.create keeps the scheduling call visible at the workflow boundary.
    const result = await infrai.cron.create(
      { cron_expr: decision.cron_expr, task: decision.task },
      decision.stableInput,
    );
    json(response, 201, {
      clinic_id: input.clinic_id,
      job_id: result.job_id,
      cron_expr: decision.cron_expr,
      workflow: "daily-appointment-reminder-scan",
    });
  } catch (error) {
    if (error instanceof ZodError) {
      json(response, 400, { error: "Invalid reminder schedule", issues: error.issues });
      return;
    }
    if (error instanceof InfraiError) {
      const status = error.status >= 400 && error.status < 500 ? error.status : 502;
      json(response, status, { error: error.message, code: error.code });
      return;
    }
    json(response, 500, { error: error instanceof Error ? error.message : "Unexpected error" });
  }
}

const port = Number(process.env.PORT ?? 3000);
createServer(route).listen(port, () => {
  console.log(`Reminder scheduler listening on http://localhost:${port}`);
});
