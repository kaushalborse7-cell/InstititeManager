# Module 11 — Communication Management

- **Responsible Team:** Team B (Kaushal & Viraj)
- **Status:** **Backend Implemented** (53 endpoints under `/api/v1/communication`, migration `022_communication_manual_dispatch.sql`); frontend landing shell still pending.
- **Entry Page:** `pages/CommunicationPage.tsx` (registered at `/admin/communication` plus Teacher/Student notices and PTM routes).
- **Communication Mode:** **Manual WhatsApp Click-to-Chat ONLY** (`https://wa.me/<digits>?text=<encoded>`). No WhatsApp Business API, Meta Cloud API, Twilio, or automated sending is active. Staff click **Open WhatsApp**, manually press Send inside WhatsApp, and then call `POST /api/v1/communication/messages/:messageId/confirm-sent`.

## Backend API Contract (`/api/v1/communication`)

| Area | Endpoints | Notes |
| --- | --- | --- |
| Overview & Queue | `GET /summary`, `GET /queue`, `GET /queue/summary` | Shows `mode: manual_whatsapp_click_to_chat`, `automatedOutboundEnabled: false`, and separated queue/provider counts. |
| Manual WhatsApp | `POST /messages`, `GET /messages/:messageId`, `POST /messages/:messageId/{preview,whatsapp-link,confirm-sent,skip,fail,retry,cancel}` | `preview` and `whatsapp-link` set `Cache-Control: no-store`. Enforces `is_primary = 1`, `phone`, `whatsapp_opt_in = 1`, and `verified_at` (returns `422` if ineligible; `409` if source changed). |
| Source Views & Fees | `GET /attendance-alerts`, `GET /result-notifications`, `GET/POST /fee-reminders` | Read-only over Modules 07/09/Fees. Fees are **ADMIN only** (`403` for Teacher/Student). |
| Notices & Broadcast Queue | `GET/POST /notices`, `GET/PUT /notices/:noticeId`, `POST /notices/:noticeId/{publish,archive}`, `GET /notices/:noticeId/{recipients,progress,next-recipient}` | Sibling deduplication supported on publish (`deduplicateSiblings: true`). Creates `in_app_notifications` for active students. |
| Templates | `GET/POST /templates`, `GET/PUT /templates/:templateId`, `POST /templates/:templateId/preview` | Safe literal `{{var}}` substitution; rejects unknown/missing placeholders. `preview` uses `Cache-Control: no-store`. |
| PTM | `GET/POST /ptm`, `GET/PUT /ptm/:ptmId`, `POST /ptm/:ptmId/cancel`, `GET/POST /ptm/:ptmId/slots`, `POST /ptm/:ptmId/generate-slots`, `GET /ptm/:ptmId/bookings`, `POST /ptm/bookings`, `PATCH /ptm/bookings/:bookingId/reschedule`, `POST /ptm/bookings/:bookingId/{cancel,complete}` | Checks teacher lecture & PTM slot overlaps (`409 SCHEDULE_CONFLICT`). Reschedule/cancel automatically cancels stale reminders. |
| Reminders | `GET/POST /reminders`, `PATCH /reminders/:reminderId`, `POST /reminders/:reminderId/cancel` | Manual due-queue reminders only; no background automatic sending. |
| History | `GET /history`, `GET /history/:notificationId` | Unified view keeping `manualStatus` and `providerDeliveryStatus` strictly separate (`deliveryStatus: null` for manual sends). |
| In-App Inbox | `GET /inbox`, `GET /inbox/unread-count`, `PATCH /inbox/:notificationId/read`, `PATCH /inbox/read-all` | Available to all authenticated roles (scoped to own `user_id`). |

## Important Frontend Handover Notes

1. **Open WhatsApp Flow:** Call `POST /messages/:messageId/whatsapp-link` on button click → open the returned `whatsappUrl` in a new tab/window → prompt staff to click **Mark as Manually Sent** (`POST /messages/:messageId/confirm-sent`) only after pressing Send in WhatsApp.
2. **Never display `delivered` or `read` for manual sends:** `MANUALLY_SENT` means staff confirmed sending manually; `deliveryStatus` is always `null`.
3. **Seeded Guardian Data:** All 200 demo guardians currently have `phone IS NULL` and `whatsapp_opt_in = 0` — UI must gracefully show `missing_phone` / `missing_consent` eligibility badges rather than throwing uncaught errors.
4. **No raw phone numbers or `wa.me` URLs persisted:** List endpoints return `recipientMasked` only (e.g. `********3210`).
