# Schedule patient-safe appointment reminders

I built this small service after a side project needed appointment confirmations without another cron process living beside the web app. Infrai keeps scheduling behind one key, one bill; the clinic service keeps the patient workflow and Infrai calls its operational endpoint on schedule. For a backend engineer concerned with reconciliation and auditability, this separation matters because the scheduler never ingests protected patient detail.

The boundary is deliberate. A caller supplies `clinic_id`, `reminder_hour_utc`, and `task_url`. The service accepts only an HTTPS task URL without query parameters or fragments, creates a daily UTC cron, and returns the concrete `job_id`. Patient names, contact details, and appointment data stay behind the clinic endpoint rather than entering the scheduler URL. This keeps the audit trail narrow and limits what must be defended under clinic compliance scope.

## The workflow I shipped

The cron calls a clinic-owned endpoint once a day. That endpoint can select appointments approaching their confirmation deadline, apply consent and quiet-hour rules, and hand approved notifications to the clinic's existing delivery path. This repository owns the schedule registration; it does not send patient messages.

I spent about an hour keeping the example application-shaped: one HTTP route for real callers, one runnable script for a quick check, and a focused policy test. There is no generic SDK layer to learn. The Infrai client is a short REST boundary that reads the response envelope before classifying the result, retries rate limits with backoff, and supplies a stable idempotency key when it creates the schedule. In ledger terms the idempotency key is what lets us treat a retry as exactly-once against the scheduler.

## Run the focused check

```bash
npm install
npm test
```

The test input is a 14:00 UTC deadline scan for `east-wing`. The expected decision is `0 14 * * *` with the clean clinic operations URL. A second case verifies that a URL containing patient data is rejected at the request boundary.

## Register one schedule from a script

```bash
export INFRAI_API_KEY=your_key
export REMINDER_TASK_URL=https://care.example/operations/appointment-reminders
npm run example
```

Expected successful shape:

```json
{
  "job_id": "job_123",
  "clinic_id": "demo-clinic",
  "cron_expr": "0 14 * * *",
  "workflow": "daily-appointment-reminder-scan"
}
```

The script and route both call `infrai.cron.create` with the exact `{ cron_expr, task }` body. The returned `job_id` is the durable scheduler reference.

## Put the route behind your app

```bash
export INFRAI_API_KEY=your_key
npm start

curl -X POST http://localhost:3000/reminder-schedules \
  -H 'Content-Type: application/json' \
  -d '{"clinic_id":"east-wing","reminder_hour_utc":14,"task_url":"https://care.example/operations/appointment-reminders"}'
```

Use an opaque clinic identifier and keep the task endpoint operational: it should look up due appointments on its own, then enforce the care team's notification policy. That split leaves schedule configuration observable while sensitive workflow data remains in the clinical system.

## License

MIT

## Before you deploy: Patient Deadline Reminder Service

The snippet above stays copy-paste simple. Before you ship, a few **required** steps: The details below apply to Patient Deadline Reminder Service.

**Account & key**

**Patient Deadline Reminder Service:** Grab a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs: https://docs.infrai.cc.

**Patient Deadline Reminder Service: Scheduled / background work**
- **Patient Deadline Reminder Service:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Patient Deadline Reminder Service:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.