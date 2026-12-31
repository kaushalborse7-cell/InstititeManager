# Module 11 — Communication Management

- **Project Name:** Institute Management System
- **Module Number:** 11
- **Module Name:** Communication Management
- **Backend Developer:** Viraj Yadav
- **Module Directory:** `backend/src/modules/communication/`
- **Technology Stack:** Cloudflare Workers, TypeScript, Cloudflare D1 (SQLite), Zod, custom `Router` (`backend/src/core.ts`)
- **API Base Path:** `/api/v1/communication`
- **Authentication:** Optional local dev mode (`X-Dev-User-Id`, default `1` / `ADMIN` when `AUTH_REQUIRED !== 'true'`); Firebase RS256 Bearer ID Token verification when `AUTH_REQUIRED=true`
- **Communication Mode:** Manual WhatsApp Click-to-Chat ONLY (`https://wa.me/<digits>?text=<encoded>`) — **no automated provider sending**
- **Implementation Status:** Backend Complete (**53/53 endpoints verified live**); Frontend Landing Shell Pending
- **Last Updated:** 2026-12-31

---

## Table of Contents

1. [Short Module Overview](#1-short-module-overview)
2. [Complete Feature List](#2-complete-feature-list)
3. [Folder Structure](#3-folder-structure)
4. [Backend Architecture](#4-backend-architecture)
5. [Master API Endpoint Directory](#5-master-api-endpoint-directory)
6. [Detailed API Documentation](#6-detailed-api-documentation)
7. [Copyable Endpoint List](#7-copyable-endpoint-list)
8. [WhatsApp Click-to-Chat Integration](#8-whatsapp-click-to-chat-integration)
9. [Business Workflows](#9-business-workflows)
10. [Database Documentation](#10-database-documentation)
11. [Notification Status Documentation](#11-notification-status-documentation)
12. [Role and Permission Matrix](#12-role-and-permission-matrix)
13. [Message Template Documentation](#13-message-template-documentation)
14. [Module Dependencies](#14-module-dependencies)
15. [Frontend Developer Handover](#15-frontend-developer-handover)
16. [Local Setup and Testing](#16-local-setup-and-testing)
17. [Error Handling and Troubleshooting](#17-error-handling-and-troubleshooting)
18. [Current Limitations and Future Integration](#18-current-limitations-and-future-integration)
19. [Quick Reference](#19-quick-reference)

---

## 1. Short Module Overview

Module 11 manages all parent, teacher, and student communication for the coaching institute without requiring paid WhatsApp Business APIs. Administrators and teachers use it to publish general or batch-wise notices, manage Parent-Teacher Meeting (PTM) events and conflict-free slots, prepare personalised messages, review attendance/result alerts, queue overdue fee reminders, and track communication history.

Parents do not log in to a portal. Instead, the backend resolves the student's **primary guardian**, checks phone validity and WhatsApp consent (`whatsapp_opt_in = 1` and `verified_at IS NOT NULL`), renders a safe template, and generates an official **WhatsApp Click-to-Chat URL** (`https://wa.me/<digits>?text=<encoded>`). Staff open the link, manually press **Send** inside WhatsApp, and confirm sending in the system (`MANUALLY_SENT`). Students receive published notices through their in-app notification inbox and view their own PTM events and bookings.

---

## 2. Complete Feature List

| ID | Feature Name | Purpose & Short Explanation | Authorised Users | Related APIs | Database Tables | Business Rules | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 11.1 | WhatsApp Click-to-Chat | Normalises primary guardian phone, validates consent, builds single-pass UTF-8 `https://wa.me/` link | `ADMIN`, `TEACHER` (no fees) | `POST /messages/:id/whatsapp-link`, `POST /messages/:id/preview` | `manual_whatsapp_dispatches`, `guardians`, `student_guardians` | No silent fallback to secondary guardians; `Cache-Control: no-store`; never persists raw phone or URL | Implemented |
| 11.2 | Attendance Alerts | Read-only view of `absence` notification events generated for submitted sessions | `ADMIN`, `TEACHER` (assigned batches) | `GET /attendance-alerts` | `notification_events`, `notification_deliveries`, `attendance_records`, `attendance_sessions` | Standalone daily attendance omits subject/time; revalidates leave & record version before link generation | Implemented (Read-only over existing events) |
| 11.3 | Result Notifications | Read-only view of `result` notification events tied to published exam results | `ADMIN`, `TEACHER` (assigned batches) | `GET /result-notifications` | `notification_events`, `result_publications`, `exam_marks`, `exam_subjects` | Respects `result_include_marks` privacy flag; cancels stale version on republish | Implemented (Read-only over existing events) |
| 11.4 | Fee Reminders | Lists overdue/partial/upcoming installments and queues manual fee reminders | `ADMIN` only | `GET /fee-reminders`, `POST /fee-reminders` | `v_installment_balance`, `v_fee_summary`, `student_fee_plans`, `manual_whatsapp_dispatches` | Integer paise → INR; cancels automatically if installment is paid or fee plan inactive | Implemented |
| 11.5 | General Announcements | Institute-wide notices (`audience_type = 'all_active'`) with in-app fan-out | `ADMIN` write; all read published | `GET/POST /notices`, `PUT /notices/:id`, `POST /notices/:id/publish` | `notices`, `in_app_notifications`, `manual_whatsapp_dispatches` | Teachers forbidden from `all_active`; archived notices locked | Implemented |
| 11.6 | Batch-wise Notices | Batch-targeted announcements with manual broadcast queue & sibling deduplication | `ADMIN`, `TEACHER` (assigned batches); `STUDENT` read published | `GET/POST /notices`, `GET /notices/:id/{recipients,progress,next-recipient}`, `POST /notices/:id/archive` | `notices`, `notice_recipients`, `manual_whatsapp_dispatches` | `deduplicateSiblings: true` prevents duplicate queues for the same primary guardian | Implemented |
| 11.7 | Individual Notifications | Single-student manual message creation, preview, link generation, confirmation, skip/fail/retry/cancel | `ADMIN`, `TEACHER` (no fees) | `POST /messages`, `GET /messages/:id`, `POST /messages/:id/{preview,whatsapp-link,confirm-sent,skip,fail,retry,cancel}` | `manual_whatsapp_dispatches`, `audit_logs` | Deduplicated per `(message_type, source_type, source_id, source_version, enrollment_id)` | Implemented |
| 11.8 | Parent-Teacher Meetings | Create, update, list, view, and cancel PTM events per batch | `ADMIN` manage; `TEACHER`/`STUDENT` view scoped | `GET/POST /ptm`, `GET/PUT /ptm/:id`, `POST /ptm/:id/cancel` | `ptm_events`, `ptm_bookings`, `manual_whatsapp_dispatches` | Cancelling a PTM cancels confirmed bookings and open reminders | Implemented |
| 11.9 | PTM Scheduling & Bookings | Create/generate non-overlapping IST slots, book, reschedule, complete, cancel bookings | `ADMIN` manage slots; `ADMIN`/`TEACHER` manage bookings; `STUDENT` view own | `GET/POST /ptm/:id/slots`, `POST /ptm/:id/generate-slots`, `GET /ptm/:id/bookings`, `POST /ptm/bookings`, `PATCH /ptm/bookings/:id/reschedule`, `POST /ptm/bookings/:id/{cancel,complete}` | `ptm_slots`, `ptm_bookings`, `lecture_schedules`, `manual_whatsapp_dispatches` | Detects lecture & PTM slot conflicts (`409`); DB trigger verifies guardian-student-batch match | Implemented |
| 11.10 | Scheduled Reminders | Create, list, edit, and cancel future-dated manual reminders | `ADMIN`, `TEACHER` (no fees) | `GET/POST /reminders`, `PATCH /reminders/:id`, `POST /reminders/:id/cancel` | `manual_whatsapp_dispatches` | Evaluates due-time manually (`dueOnly=true`); no automatic background sending | Implemented |
| 11.11 | Notification History | Unified read-only history across manual dispatches and legacy provider events | `ADMIN`, `TEACHER` (assigned) | `GET /history`, `GET /history/:id` | `manual_whatsapp_dispatches`, `notification_events`, `notification_deliveries` | Strictly separates `manualStatus` and `providerDeliveryStatus` | Implemented |
| 11.12 | Delivery Status Tracking | Tracks manual link generation and staff send confirmation separately from provider receipts | `ADMIN`, `TEACHER` | `POST /messages/:id/confirm-sent`, `GET /summary`, `GET /queue/summary` | `manual_whatsapp_dispatches`, `notification_deliveries` | `deliveryStatus` is always `null` for manual sends; never writes `accepted`/`delivered`/`read` | Implemented (Manual tracking only) |

### Supporting Features

| Feature | Implementation Notes | Status |
| --- | --- | --- |
| Message Templates | CRUD + safe `{{var}}` preview with per-category allowlists (`templates.ts`) | Implemented |
| In-App Notifications | User-scoped inbox, unread count, mark read, mark all read (`in_app_notifications`) | Implemented |
| Guardian Consent Verification | Checks `is_primary = 1`, `phone`, `normalizePhoneNumber`, `whatsapp_opt_in = 1`, `verified_at` | Implemented |
| Manual Communication Queue | Prioritised ordering (`READY` → `LINK_GENERATED` → `SCHEDULED` → others) with search & filters | Implemented |
| Duplicate Prevention | Unique constraints on `manual_whatsapp_dispatches` & sibling deduplication on notice publish | Implemented |
| Source Staleness Revalidation | Re-checks attendance/leave, result version, fee balance, and PTM status before link generation | Implemented |
| Automated Background Scheduler | Not implemented (manual Click-to-Chat only) | Not Implemented (Intentional) |

---

## 3. Folder Structure

```text
backend/src/modules/communication/
├── communication.md    # Complete technical & functional module documentation (this file)
├── repository.ts       # Parameterised Cloudflare D1 SQL queries & batch writes
├── routes.ts           # 53 HTTP route registrations under /api/v1/communication
├── scheduler.ts        # Due checks, source revalidation, state transitions & IST slot windows
├── schemas.ts          # Zod validation schemas for params, query strings & request bodies
├── service.ts          # RBAC, consent enforcement, notices, PTM & manual dispatch workflows
├── templates.ts        # Approved variable allowlists, INR formatter & safe {{var}} rendering
├── types.ts            # TypeScript domain types, enums & DTO interfaces
└── whatsapp.ts         # Pure phone normalisation, masking & wa.me URL builder
```

| Filename | Responsibility | Important Functions / Exports | Dependencies |
| --- | --- | --- | --- |
| `routes.ts` | Registers all 53 HTTP routes, parses Zod schemas, adds `Cache-Control: no-store` on sensitive endpoints | `registerCommunicationRoutes`, `runNoStore`, `jsonNoStore` | `core.ts`, `schemas.ts`, `service.ts` |
| `service.ts` | Enforces RBAC, primary guardian consent, source revalidation, sibling deduplication, PTM conflict guards, audit logging | `CommunicationService` | `core.ts`, `repository.ts`, `scheduler.ts`, `templates.ts`, `whatsapp.ts` |
| `repository.ts` | Executes parameterised D1 SQL against module-owned and read-only source tables | `CommunicationRepository` | `core.ts`, `types.ts`, `templates.ts`, `whatsapp.ts` |
| `schemas.ts` | Validates all IDs, dates, timestamps, enums, pagination, and cross-field rules | `queueQuerySchema`, `createManualMessageSchema`, `createNoticeSchema`, `createPtmBookingSchema`, etc. | `zod` |
| `types.ts` | Defines shared domain types, status unions, and response DTOs | `MessageType`, `ManualDispatchStatus`, `RecipientEligibilityStatus`, `ManualDispatchRecord`, `CommunicationSummary` | None |
| `whatsapp.ts` | Normalises phone numbers, masks digits, builds & validates single-pass `https://wa.me/` URLs | `normalizePhoneNumber`, `maskPhoneNumber`, `buildWhatsAppClickToChatUrl`, `isValidWhatsAppClickToChatUrl` | `types.ts` |
| `templates.ts` | Defines approved template placeholders, default English templates, INR formatting, literal `{{var}}` substitution | `ALLOWED_TEMPLATE_VARIABLES`, `DEFAULT_TEMPLATES`, `formatInrFromPaise`, `renderTemplate`, `formatAbsenceLectureLine`, `formatResultLine` | `types.ts` |
| `scheduler.ts` | Evaluates due-time readiness, source staleness, valid state transitions, and IST → UTC slot windows | `isDueNow`, `kolkataDateTimeToUtcIso`, `evaluateAbsenceSource`, `evaluateResultSource`, `evaluateFeeReminderSource`, `evaluatePtmBookingSource`, `canTransitionManualStatus`, `computeSlotWindows` | `types.ts` |

---

## 4. Backend Architecture

Every HTTP request follows the exact Worker pipeline implemented in `backend/src/index.ts`, `backend/src/core.ts`, and `backend/src/modules/communication/`.

```mermaid
flowchart LR
  FE["Frontend / API Client"] --> W["Worker fetch() (backend/src/index.ts)"]
  W --> R["Custom Router (core.ts)"]
  R --> AUTH["authenticateRequest() (X-Dev-User-Id or Firebase RS256 JWT)"]
  AUTH --> RT["Route Handler (routes.ts)"]
  RT --> Z["Zod Validation (schemas.ts)"]
  Z --> SVC["CommunicationService (service.ts)"]
  SVC --> RBAC["Role & Batch Scope Check"]
  RBAC --> REPO["CommunicationRepository (repository.ts)"]
  REPO --> D1["Cloudflare D1 (SQLite)"]
  D1 --> REPO
  REPO --> SVC
  SVC --> RES["jsonOk / jsonNoStore / jsonError + CORS"]
  RES --> FE
```

### Layer Details
- **Router Registration:** `registerCommunicationRoutes(router)` mounts static routes (e.g., `/queue/summary`, `/ptm/bookings`, `/inbox/unread-count`, `/inbox/read-all`) before dynamic `:id` routes so path segments never collide.
- **Authentication:** When `AUTH_REQUIRED !== 'true'` (default local dev), `X-Dev-User-Id` loads that user from `users`/`roles`/`teachers`/`students` (defaulting to user `1` / `ADMIN`). When `AUTH_REQUIRED === 'true'`, RS256 Firebase ID tokens are verified against Google JWKS.
- **Validation:** Every query string, path ID, and JSON body is parsed with Zod; invalid inputs automatically return `400 VALIDATION_ERROR` with issue paths.
- **Error Handling & Sensitive Cache Control:** `AppError` maps to standard `{ error: { code, message, details? } }`. Routes `/messages/:messageId/preview`, `/messages/:messageId/whatsapp-link`, and `/templates/:templateId/preview` are wrapped in `runNoStore()` so both success and error responses set `Cache-Control: no-store`.
- **Response Envelope:** Success responses return `{ data, meta }`. Paginated lists populate `meta` with `{ page, limit, total, totalPages }`.
- **CORS:** `withCors()` allows `*` origin, methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`, and headers `Content-Type, Authorization, X-Dev-User-Id`.

---

## 5. Master API Endpoint Directory

| No. | Method | Endpoint | Purpose | Allowed Roles |
| ---: | --- | --- | --- | --- |
| 01 | `GET` | `/api/v1/communication/summary` | Module overview, queue & provider counts, mode flags | `ADMIN`, `TEACHER` |
| 02 | `GET` | `/api/v1/communication/queue/summary` | Counts by manual dispatch status and message type | `ADMIN`, `TEACHER` |
| 03 | `GET` | `/api/v1/communication/queue` | Paginated manual WhatsApp dispatch queue | `ADMIN`, `TEACHER` |
| 04 | `POST` | `/api/v1/communication/messages` | Create manual dispatch (deduplicated) | `ADMIN`, `TEACHER` (no fees) |
| 05 | `GET` | `/api/v1/communication/messages/:messageId` | Fetch single manual dispatch details | `ADMIN`, `TEACHER` (no fees) |
| 06 | `POST` | `/api/v1/communication/messages/:messageId/preview` | Preview message, eligibility & source validity (`no-store`) | `ADMIN`, `TEACHER` (no fees) |
| 07 | `POST` | `/api/v1/communication/messages/:messageId/whatsapp-link` | Generate `wa.me` link after consent & source check (`no-store`) | `ADMIN`, `TEACHER` (no fees) |
| 08 | `POST` | `/api/v1/communication/messages/:messageId/confirm-sent` | Mark dispatch as `MANUALLY_SENT` | `ADMIN`, `TEACHER` (no fees) |
| 09 | `POST` | `/api/v1/communication/messages/:messageId/skip` | Mark dispatch as `SKIPPED` with reason | `ADMIN`, `TEACHER` (no fees) |
| 10 | `POST` | `/api/v1/communication/messages/:messageId/fail` | Mark dispatch as `FAILED` with reason | `ADMIN`, `TEACHER` (no fees) |
| 11 | `POST` | `/api/v1/communication/messages/:messageId/retry` | Reset `FAILED`/`SKIPPED` dispatch to `READY` if source valid | `ADMIN`, `TEACHER` (no fees) |
| 12 | `POST` | `/api/v1/communication/messages/:messageId/cancel` | Cancel open/failed/skipped dispatch with reason | `ADMIN`, `TEACHER` (no fees) |
| 13 | `GET` | `/api/v1/communication/attendance-alerts` | Read-only list of absence `notification_events` | `ADMIN`, `TEACHER` |
| 14 | `GET` | `/api/v1/communication/result-notifications` | Read-only list of result `notification_events` | `ADMIN`, `TEACHER` |
| 15 | `GET` | `/api/v1/communication/fee-reminders` | List unpaid fee installments eligible for reminders | `ADMIN` |
| 16 | `POST` | `/api/v1/communication/fee-reminders` | Queue manual `fee_due` reminders from installments | `ADMIN` |
| 17 | `GET` | `/api/v1/communication/notices` | List notices (`STUDENT` sees published only) | `ADMIN`, `TEACHER`, `STUDENT` |
| 18 | `POST` | `/api/v1/communication/notices` | Create draft notice | `ADMIN`, `TEACHER` (batch only) |
| 19 | `GET` | `/api/v1/communication/notices/:noticeId` | Get single notice | `ADMIN`, `TEACHER`, `STUDENT` |
| 20 | `PUT` | `/api/v1/communication/notices/:noticeId` | Update draft/published notice | `ADMIN`, `TEACHER` (own batch) |
| 21 | `POST` | `/api/v1/communication/notices/:noticeId/publish` | Publish notice, fan out in-app & optional manual queue | `ADMIN`, `TEACHER` (batch only) |
| 22 | `POST` | `/api/v1/communication/notices/:noticeId/archive` | Archive notice and cancel open queued dispatches | `ADMIN`, `TEACHER` (own) |
| 23 | `GET` | `/api/v1/communication/notices/:noticeId/recipients` | Paginated manual queue rows for a notice | `ADMIN`, `TEACHER` |
| 24 | `GET` | `/api/v1/communication/notices/:noticeId/progress` | Notice broadcast progress & completion % | `ADMIN`, `TEACHER` |
| 25 | `GET` | `/api/v1/communication/notices/:noticeId/next-recipient` | Fetch next eligible `READY`/`LINK_GENERATED` recipient | `ADMIN`, `TEACHER` |
| 26 | `GET` | `/api/v1/communication/templates` | List notification templates | `ADMIN`, `TEACHER` |
| 27 | `POST` | `/api/v1/communication/templates` | Create message template | `ADMIN` |
| 28 | `GET` | `/api/v1/communication/templates/:templateId` | Get template + allowed variable list | `ADMIN`, `TEACHER` |
| 29 | `PUT` | `/api/v1/communication/templates/:templateId` | Update template title, body, category or status | `ADMIN` |
| 30 | `POST` | `/api/v1/communication/templates/:templateId/preview` | Preview rendered template (`no-store`) | `ADMIN`, `TEACHER` |
| 31 | `GET` | `/api/v1/communication/ptm` | List PTM events | `ADMIN`, `TEACHER`, `STUDENT` |
| 32 | `POST` | `/api/v1/communication/ptm` | Create PTM event | `ADMIN` |
| 33 | `GET` | `/api/v1/communication/ptm/:ptmId` | Get single PTM event with slot counts | `ADMIN`, `TEACHER`, `STUDENT` |
| 34 | `PUT` | `/api/v1/communication/ptm/:ptmId` | Update PTM event | `ADMIN` |
| 35 | `POST` | `/api/v1/communication/ptm/:ptmId/cancel` | Cancel PTM event, bookings & open reminders | `ADMIN` |
| 36 | `GET` | `/api/v1/communication/ptm/:ptmId/slots` | List slots for a PTM event | `ADMIN`, `TEACHER`, `STUDENT` |
| 37 | `POST` | `/api/v1/communication/ptm/:ptmId/slots` | Create single conflict-checked PTM slot | `ADMIN` |
| 38 | `POST` | `/api/v1/communication/ptm/:ptmId/generate-slots` | Generate IST PTM slots skipping conflicts | `ADMIN` |
| 39 | `GET` | `/api/v1/communication/ptm/:ptmId/bookings` | List bookings for a PTM event | `ADMIN`, `TEACHER`, `STUDENT` (own) |
| 40 | `POST` | `/api/v1/communication/ptm/bookings` | Book PTM slot & optionally queue manual invite | `ADMIN`, `TEACHER` |
| 41 | `PATCH` | `/api/v1/communication/ptm/bookings/:bookingId/reschedule` | Move booking to new slot & cancel stale reminders | `ADMIN`, `TEACHER` |
| 42 | `POST` | `/api/v1/communication/ptm/bookings/:bookingId/cancel` | Cancel confirmed booking & open reminders | `ADMIN`, `TEACHER` |
| 43 | `POST` | `/api/v1/communication/ptm/bookings/:bookingId/complete` | Mark confirmed booking as `completed` | `ADMIN`, `TEACHER` |
| 44 | `GET` | `/api/v1/communication/reminders` | List scheduled manual reminders | `ADMIN`, `TEACHER` |
| 45 | `POST` | `/api/v1/communication/reminders` | Create manual scheduled reminder | `ADMIN`, `TEACHER` (no fees) |
| 46 | `PATCH` | `/api/v1/communication/reminders/:reminderId` | Update `scheduledAt` or `messageBody` | `ADMIN`, `TEACHER` (no fees) |
| 47 | `POST` | `/api/v1/communication/reminders/:reminderId/cancel` | Cancel manual reminder | `ADMIN`, `TEACHER` (no fees) |
| 48 | `GET` | `/api/v1/communication/history` | Unified history (manual dispatches + provider events) | `ADMIN`, `TEACHER` |
| 49 | `GET` | `/api/v1/communication/history/:notificationId` | Get single history record by `recordSource` | `ADMIN`, `TEACHER` |
| 50 | `GET` | `/api/v1/communication/inbox` | List authenticated user's in-app notifications | `ADMIN`, `TEACHER`, `STUDENT` |
| 51 | `GET` | `/api/v1/communication/inbox/unread-count` | Count unread in-app notifications for current user | `ADMIN`, `TEACHER`, `STUDENT` |
| 52 | `PATCH` | `/api/v1/communication/inbox/:notificationId/read` | Mark single notification as read | `ADMIN`, `TEACHER`, `STUDENT` |
| 53 | `PATCH` | `/api/v1/communication/inbox/read-all` | Mark all unread notifications for current user read | `ADMIN`, `TEACHER`, `STUDENT` |

### Endpoint Totals
- **Total GET endpoints:** `23`
- **Total POST endpoints:** `23`
- **Total PUT endpoints:** `3`
- **Total PATCH endpoints:** `4`
- **Total DELETE endpoints:** `0`
- **Total implemented endpoints:** **`53`**

---

## 6. Detailed API Documentation

All endpoints require authentication headers (`X-Dev-User-Id` in local dev, or `Authorization: Bearer <Firebase ID Token>` when `AUTH_REQUIRED=true`). JSON mutation requests must send `Content-Type: application/json` (except routes with optional empty bodies such as `/preview`, `/confirm-sent`, `/publish`, `/archive`, `/retry`, `/complete`). All JSON examples below use **sanitised illustrative data**.

---

### 6.1 Overview & Queue

#### 01. Get Communication Summary
**Method:** `GET` | **Endpoint:** `/api/v1/communication/summary` | **Allowed Roles:** `ADMIN`, `TEACHER`

**Purpose:** Returns manual Click-to-Chat mode flags, queue totals, legacy provider event counts, notices, upcoming PTMs, templates, and caller's unread inbox count.

**Path / Query Parameters:** None.

**Success Response (`200` — illustrative):**
```json
{
  "data": {
    "mode": "manual_whatsapp_click_to_chat",
    "automatedOutboundEnabled": false,
    "manualWhatsAppEnabled": true,
    "providerNotice": "Manual WhatsApp Click-to-Chat mode is active. Staff click Open WhatsApp and manually press Send; provider delivery/read receipts are unavailable.",
    "queue": {
      "total": 0,
      "scheduled": 0,
      "ready": 0,
      "linkGenerated": 0,
      "manuallySent": 0,
      "cancelled": 0,
      "failed": 0,
      "suppressed": 0,
      "skipped": 0,
      "byType": {}
    },
    "providerEvents": { "suppressed": 1295, "pending": 0, "processed": 0, "cancelled": 0, "failed": 0 },
    "notices": { "draft": 0, "published": 24, "archived": 0 },
    "ptm": { "upcomingEvents": 0, "confirmedBookings": 0 },
    "templates": { "total": 6, "approved": 0, "draft": 6, "disabled": 0 },
    "unreadInboxCount": 0
  },
  "meta": {}
}
```
**Error Responses:** `401 AUTH_MISSING_TOKEN`, `403 FORBIDDEN` (Student).

#### 02. Get Queue Summary
**Method:** `GET` | **Endpoint:** `/api/v1/communication/queue/summary` | **Allowed Roles:** `ADMIN`, `TEACHER`

**Purpose:** Returns manual dispatch queue breakdown by status and `message_type` scoped to caller's authorized batches.

**Success Response (`200`):** Same structure as `queue` object in `/summary`.

#### 03. List Manual Dispatch Queue
**Method:** `GET` | **Endpoint:** `/api/v1/communication/queue` | **Allowed Roles:** `ADMIN`, `TEACHER`

**Query Parameters:**
| Field | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `page` | integer ≥ 1 | No | `1` | Page number |
| `limit` | integer `1..100` | No | `25` | Page size |
| `status` | enum | No | — | `SCHEDULED`, `READY`, `LINK_GENERATED`, `MANUALLY_SENT`, `CANCELLED`, `FAILED`, `SUPPRESSED`, `SKIPPED` |
| `messageType` | enum | No | — | `absence`, `result`, `fee_due`, `receipt`, `ptm`, `ptm_reminder`, `notice`, `homework`, `exam_reminder`, `individual` |
| `batchId` | integer > 0 | No | — | Filter by batch |
| `enrollmentId` | integer > 0 | No | — | Filter by enrollment |
| `noticeId` | integer > 0 | No | — | Filter by notice |
| `dueOnly` | `'true' \| 'false'` | No | — | Only items with `scheduled_at IS NULL OR scheduled_at <= now` |
| `search` | string (≤120) | No | — | Search student name, batch name, or guardian name |

**Success Response (`200` — illustrative):**
```json
{
  "data": [
    {
      "id": 101,
      "eventId": null,
      "noticeId": null,
      "ptmBookingId": null,
      "enrollmentId": 1,
      "guardianId": 1,
      "templateId": null,
      "messageType": "individual",
      "language": "en",
      "sourceType": "manual",
      "sourceId": 1,
      "sourceVersion": 1,
      "renderedMessage": "Namaste Parent,\n\nPlease bring the signed form tomorrow.",
      "recipientMasked": "********3210",
      "eligibilityStatus": "eligible",
      "dispatchStatus": "READY",
      "deliveryStatus": null,
      "scheduledAt": null,
      "linkGeneratedAt": null,
      "linkGeneratedBy": null,
      "linkGenerationCount": 0,
      "confirmedSentAt": null,
      "confirmedSentBy": null,
      "failureReason": null,
      "cancellationReason": null,
      "skipReason": null,
      "claimedBy": null,
      "claimedAt": null,
      "createdBy": 1,
      "version": 1,
      "createdAt": "2026-12-31T10:00:00Z",
      "updatedAt": "2026-12-31T10:00:00Z",
      "studentId": 1,
      "studentName": "Sample Student",
      "batchId": 1,
      "batchName": "Sample Batch",
      "guardianName": "Sample Guardian"
    }
  ],
  "meta": { "page": 1, "limit": 25, "total": 1, "totalPages": 1 }
}
```
**Error Responses:** `400 VALIDATION_ERROR`, `403 FORBIDDEN` / `403 FORBIDDEN_BATCH`.

---

### 6.2 Manual WhatsApp Click-to-Chat Lifecycle

#### 04. Create Manual Message
**Method:** `POST` | **Endpoint:** `/api/v1/communication/messages` | **Allowed Roles:** `ADMIN`, `TEACHER` (Teachers cannot send `fee_due` or `receipt`)

**Request Body:**
```json
{
  "enrollmentId": 1,
  "messageType": "individual",
  "sourceType": "manual",
  "sourceId": 1001,
  "sourceVersion": 1,
  "templateId": 1,
  "language": "en",
  "messageBody": "Please bring the signed consent form tomorrow.",
  "scheduledAt": "2027-01-05T09:00:00Z"
}
```
*Required:* `enrollmentId` (positive int), `messageBody` (`1..4096` chars for individual/generic). *Optional:* `messageType` (default `'individual'`), `sourceType` (default `'manual'`), `sourceId`, `sourceVersion` (default `1`), `templateId`, `language` (default `'en'`, `2..10` chars), `scheduledAt` (ISO-8601).

**Success Response (`201` created, `200` if deduplicated — illustrative):**
```json
{
  "data": {
    "dispatch": { "id": 101, "dispatchStatus": "READY", "eligibilityStatus": "eligible", "deliveryStatus": null, "recipientMasked": "********3210" },
    "eligibility": { "eligible": true, "status": "eligible", "reason": null, "guardianId": 1, "guardianName": "Sample Guardian", "recipientMasked": "********3210", "normalizedPhone": "910000003210" },
    "deduplicated": false
  },
  "meta": {}
}
```
*Business rule:* When `eligibility.eligible` is `false`, `dispatchStatus` is stored as `SUPPRESSED`. Future `scheduledAt` stores `SCHEDULED`. Notice: `eligibility.normalizedPhone` is returned in memory only and never persisted to D1.

**Error Responses:** `400 MESSAGE_BODY_REQUIRED`, `400 TEMPLATE_RENDER_ERROR`, `403 FORBIDDEN_FINANCE`, `403 FORBIDDEN_BATCH`, `404 ENROLLMENT_NOT_FOUND`, `404 TEMPLATE_NOT_FOUND`, `409 TEMPLATE_DISABLED`.

#### 05. Get Manual Message
**Method:** `GET` | **Endpoint:** `/api/v1/communication/messages/:messageId` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)

**Path Parameters:** `messageId` (positive integer).
**Success Response (`200`):** Single `ManualDispatchRecord` inside `{ data, meta: {} }`.
**Error Responses:** `400 VALIDATION_ERROR`, `403 FORBIDDEN_BATCH`, `403 FORBIDDEN_FINANCE`, `404 DISPATCH_NOT_FOUND`.

#### 06. Preview Manual Message
**Method:** `POST` | **Endpoint:** `/api/v1/communication/messages/:messageId/preview` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees) | **Headers:** Returns `Cache-Control: no-store`

**Request Body (optional):** `{ "messageBody": "Optional override text (1..4096 chars)" }`
**Success Response (`200` — illustrative):**
```json
{
  "data": {
    "messageId": 101,
    "messageType": "individual",
    "dispatchStatus": "READY",
    "deliveryStatus": null,
    "studentName": "Sample Student",
    "batchName": "Sample Batch",
    "guardianName": "Sample Guardian",
    "recipientMasked": "********3210",
    "eligibilityStatus": "eligible",
    "eligible": true,
    "eligibilityReason": null,
    "sourceValid": true,
    "sourceReason": null,
    "messageBody": "Please bring the signed consent form tomorrow.",
    "characterCount": 46
  },
  "meta": {}
}
```
**Error Responses:** `404 DISPATCH_NOT_FOUND`, `403 FORBIDDEN_BATCH`, `403 FORBIDDEN_FINANCE`.

#### 07. Generate WhatsApp Click-to-Chat Link
**Method:** `POST` | **Endpoint:** `/api/v1/communication/messages/:messageId/whatsapp-link` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees) | **Headers:** Returns `Cache-Control: no-store` on both success and errors

**Purpose:** Revalidates recipient consent and underlying source freshness, updates status to `LINK_GENERATED`, increments `link_generation_count`, logs audit entry (without raw phone or URL), and returns the official `https://wa.me/` URL.

**Success Response (`200` — illustrative):**
```json
{
  "data": {
    "messageId": 101,
    "dispatchStatus": "LINK_GENERATED",
    "deliveryStatus": null,
    "deliveryNote": "Link generation only prepares the WhatsApp chat. Staff must press Send inside WhatsApp and then confirm manually.",
    "recipientName": "Sample Guardian",
    "recipientMasked": "********3210",
    "whatsappUrl": "https://wa.me/910000003210?text=Please%20bring%20the%20signed%20consent%20form%20tomorrow.",
    "messageLength": 46,
    "encodedLength": 60,
    "exceedsRecommendedLength": false,
    "generatedAt": "2026-12-31T10:05:00Z"
  },
  "meta": {}
}
```
**Error Responses:**
| Status | Error Code | Meaning |
| --- | --- | --- |
| `403` | `MANUAL_WHATSAPP_DISABLED` | Disabled via `institute_settings.manual_whatsapp_enabled` |
| `409` | `INVALID_DISPATCH_STATUS` | Already `CANCELLED` or `MANUALLY_SENT` |
| `409` | `STALE_SOURCE` | Attendance/result/fee/PTM source changed (auto-cancels dispatch when applicable) |
| `409` | `CONCURRENT_STATE_CHANGE` | Another request changed status simultaneously |
| `422` | `RECIPIENT_NOT_ELIGIBLE` | Missing guardian, phone, invalid phone, missing consent, or unverified phone |

#### 08. Confirm Manual Send
**Method:** `POST` | **Endpoint:** `/api/v1/communication/messages/:messageId/confirm-sent` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)

**Request Body (optional):** `{ "expectedVersion": 2, "note": "Sent via office WhatsApp" }`
**Success Response (`200` — idempotent if already `MANUALLY_SENT`):**
```json
{
  "data": {
    "dispatch": { "id": 101, "dispatchStatus": "MANUALLY_SENT", "deliveryStatus": null, "confirmedSentBy": 1, "version": 3 },
    "idempotent": false,
    "deliveryStatus": null,
    "deliveryNote": "Recorded as manually sent by staff. This is NOT a verified provider delivery receipt."
  },
  "meta": {}
}
```
**Error Responses:** `409 INVALID_STATUS_TRANSITION` (e.g., from `SUPPRESSED`/`SCHEDULED`/`CANCELLED`), `409 CONFLICT` (version mismatch).

#### 09. Skip Manual Message
**Method:** `POST` | **Endpoint:** `/api/v1/communication/messages/:messageId/skip` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)
**Request Body:** `{ "reason": "Parent already informed in person" }` (`1..500` chars).
**Success Response (`200`):** Updated `ManualDispatchRecord` (`dispatchStatus: "SKIPPED"`).
**Error Responses:** `400 VALIDATION_ERROR`, `409 INVALID_STATUS_TRANSITION`.

#### 10. Mark Manual Message Failed
**Method:** `POST` | **Endpoint:** `/api/v1/communication/messages/:messageId/fail` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)
**Request Body:** `{ "reason": "Number is not registered on WhatsApp" }` (`1..500` chars).
**Success Response (`200`):** Updated `ManualDispatchRecord` (`dispatchStatus: "FAILED"`).
**Error Responses:** `400 VALIDATION_ERROR`, `409 INVALID_STATUS_TRANSITION`.

#### 11. Retry Manual Message
**Method:** `POST` | **Endpoint:** `/api/v1/communication/messages/:messageId/retry` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)
**Purpose:** Revalidates source freshness and transitions `FAILED` or `SKIPPED` back to `READY`.
**Success Response (`200`):** Updated `ManualDispatchRecord` (`dispatchStatus: "READY"`).
**Error Responses:** `409 INVALID_STATUS_TRANSITION`, `409 STALE_SOURCE`.

#### 12. Cancel Manual Message
**Method:** `POST` | **Endpoint:** `/api/v1/communication/messages/:messageId/cancel` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)
**Request Body:** `{ "reason": "Message no longer required" }` (`1..500` chars).
**Success Response (`200`):** Updated `ManualDispatchRecord` (`dispatchStatus: "CANCELLED"`).
**Error Responses:** `409 INVALID_STATUS_TRANSITION` (cannot cancel `MANUALLY_SENT`, `SUPPRESSED`, or already `CANCELLED`).

---

### 6.3 Source Alert Views & Fee Reminders

#### 13. List Attendance Alerts
**Method:** `GET` | **Endpoint:** `/api/v1/communication/attendance-alerts` | **Allowed Roles:** `ADMIN`, `TEACHER` (assigned batches)
**Query Parameters:** `page`, `limit`, `batchId`, `enrollmentId`, `eventStatus` (`pending|cancelled|processed|failed|suppressed`), `dateFrom` (`YYYY-MM-DD`), `dateTo` (`YYYY-MM-DD`).
**Success Response (`200` — illustrative):**
```json
{
  "data": [
    {
      "eventId": 1,
      "enrollmentId": 6,
      "studentId": 6,
      "studentName": "Sample Student",
      "batchId": 1,
      "batchName": "Sample Batch",
      "sourceId": 6,
      "sourceVersion": 1,
      "dueAt": "2026-09-01T02:50:00Z",
      "eventStatus": "suppressed",
      "providerDeliveryStatus": "suppressed",
      "manualDispatchId": null,
      "manualDispatchStatus": null,
      "attendanceStatus": "absent",
      "attendanceDate": "2026-09-01",
      "subjectName": "Mathematics",
      "isStandaloneDaily": false,
      "recipientMasked": null,
      "eligibilityStatus": "missing_phone"
    }
  ],
  "meta": { "page": 1, "limit": 25, "total": 342, "totalPages": 14 }
}
```

#### 14. List Result Notifications
**Method:** `GET` | **Endpoint:** `/api/v1/communication/result-notifications` | **Allowed Roles:** `ADMIN`, `TEACHER` (assigned batches)
**Query Parameters:** `page`, `limit`, `batchId`, `examId`, `enrollmentId`, `eventStatus`.
**Success Response (`200`):** Paginated list of `SourceResultNotificationDto` (`examTitle`, `subjectName`, `publicationStatus`, `releaseAt`, `providerDeliveryStatus`, `manualDispatchId`, `eligibilityStatus`).

#### 15. List Fee Reminder Candidates
**Method:** `GET` | **Endpoint:** `/api/v1/communication/fee-reminders` | **Allowed Roles:** `ADMIN` only (`403` for `TEACHER`/`STUDENT`)
**Query Parameters:** `page`, `limit`, `batchId`, `enrollmentId`, `installmentStatus` (`overdue|upcoming|partial`), `dueBefore` (`YYYY-MM-DD`).
**Success Response (`200`):** Paginated `FeeReminderCandidateDto` rows with integer `amountPaise`, `paidPaise`, `outstandingPaise`, `recipientMasked`, `eligibilityStatus`, `latestManualDispatchId`, `latestManualDispatchStatus`.

#### 16. Queue Fee Reminders
**Method:** `POST` | **Endpoint:** `/api/v1/communication/fee-reminders` | **Allowed Roles:** `ADMIN` only
**Request Body (at least one of `installmentIds`, `batchId`, or `dueBefore` required):**
```json
{ "installmentIds": [12, 13], "scheduledAt": "2027-01-10T04:30:00Z", "templateId": 3 }
```
**Success Response (`201`):**
```json
{ "data": { "created": 2, "skippedDuplicates": 0, "suppressedIneligible": 2, "dispatchIds": [41, 42] }, "meta": {} }
```
**Error Responses:** `400 VALIDATION_ERROR` (missing filter), `400 TEMPLATE_RENDER_ERROR`, `403 FORBIDDEN`.

---

### 6.4 Notices & Batch Broadcast Queue

#### 17. List Notices
**Method:** `GET` | **Endpoint:** `/api/v1/communication/notices` | **Allowed Roles:** `ADMIN`, `TEACHER`, `STUDENT` (published only)
**Query Parameters:** `page`, `limit`, `status` (`draft|published|archived`), `batchId`, `search`.
**Success Response (`200`):** Paginated `NoticeSummaryItem` (`id`, `authorId`, `authorName`, `title`, `body`, `status`, `audienceType`, `scheduledAt`, `publishedAt`, `createdAt`, `batchIds`, `batchNames`).

#### 18. Create Notice
**Method:** `POST` | **Endpoint:** `/api/v1/communication/notices` | **Allowed Roles:** `ADMIN`, `TEACHER` (`audienceType: "batch"` only)
**Request Body:**
```json
{ "title": "Unit Test Schedule", "body": "Mathematics test on Monday at 8:00 AM.", "audienceType": "batch", "batchIds": [1], "scheduledAt": "2027-01-05T03:00:00Z" }
```
*Validation:* `title` (`2..200`), `body` (`2..3500`), `batchIds` required when `audienceType === 'batch'`.
**Success Response (`201`):** Created `NoticeSummaryItem` (`status: "draft"`).
**Error Responses:** `403 FORBIDDEN` (Teacher trying `all_active`), `403 FORBIDDEN_BATCH`, `404 BATCH_NOT_FOUND`.

#### 19. Get Notice
**Method:** `GET` | **Endpoint:** `/api/v1/communication/notices/:noticeId` | **Allowed Roles:** `ADMIN`, `TEACHER`, `STUDENT` (published + authorized batch only)
**Success Response (`200`):** Single `NoticeSummaryItem`.
**Error Responses:** `403 FORBIDDEN`, `404 NOTICE_NOT_FOUND`.

#### 20. Update Notice
**Method:** `PUT` | **Endpoint:** `/api/v1/communication/notices/:noticeId` | **Allowed Roles:** `ADMIN`, `TEACHER` (own batch-scoped notice only)
**Request Body (at least 1 field):** `{ "title"?, "body"?, "audienceType"?, "batchIds"?, "scheduledAt"? }`
**Error Responses:** `403 FORBIDDEN`, `404 NOTICE_NOT_FOUND`, `409 NOTICE_ARCHIVED`.

#### 21. Publish Notice
**Method:** `POST` | **Endpoint:** `/api/v1/communication/notices/:noticeId/publish` | **Allowed Roles:** `ADMIN`, `TEACHER` (batch only)
**Request Body (optional):**
```json
{ "createManualQueue": true, "deduplicateSiblings": true, "scheduledAt": "2027-01-05T03:00:00Z", "templateId": 6 }
```
**Success Response (`200`):**
```json
{
  "data": {
    "notice": { "id": 26, "status": "published" },
    "inAppCreated": 25,
    "manualQueue": { "queued": 20, "suppressed": 4, "siblingsDeduplicated": 1 },
    "progress": { "noticeId": 26, "totalRecipients": 24, "eligibleRecipients": 20, "ineligibleRecipients": 4, "completionPercent": 16.7 }
  },
  "meta": {}
}
```
**Error Responses:** `403 FORBIDDEN`, `409 NOTICE_ARCHIVED`.

#### 22. Archive Notice
**Method:** `POST` | **Endpoint:** `/api/v1/communication/notices/:noticeId/archive` | **Allowed Roles:** `ADMIN`, `TEACHER` (own)
**Purpose:** Archives notice and cancels any `SCHEDULED`/`READY`/`LINK_GENERATED` dispatches tied to it.
**Success Response (`200`):** `{ data: { notice, cancelledDispatches: 5 }, meta: {} }`.

#### 23. List Notice Recipients
**Method:** `GET` | **Endpoint:** `/api/v1/communication/notices/:noticeId/recipients` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Query Parameters:** `page`, `limit`, `status` (dispatch status), `eligibility`. *(Note: `eligibility` is accepted by Zod schema validation; current repository filters on `status` and `noticeId`.)*
**Success Response (`200`):** Paginated `ManualDispatchRecord` rows.

#### 24. Get Notice Broadcast Progress
**Method:** `GET` | **Endpoint:** `/api/v1/communication/notices/:noticeId/progress` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Success Response (`200`):** `NoticeProgress` object (`totalRecipients`, `eligibleRecipients`, `ineligibleRecipients`, `ready`, `scheduled`, `linkGenerated`, `manuallySent`, `skipped`, `failed`, `cancelled`, `suppressed`, `pendingCount`, `completionPercent`).

#### 25. Get Next Notice Recipient
**Method:** `GET` | **Endpoint:** `/api/v1/communication/notices/:noticeId/next-recipient` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Success Response (`200`):** `{ data: { nextRecipient: ManualDispatchRecord | null, hasMore: boolean }, meta: {} }`.

---

### 6.5 Notification Templates

#### 26. List Templates
**Method:** `GET` | **Endpoint:** `/api/v1/communication/templates` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Query Parameters:** `page`, `limit`, `category`, `language`, `status` (`draft|approved|disabled`).
**Success Response (`200`):** Paginated `NotificationTemplateDto` list including `allowedVariables`.

#### 27. Create Template
**Method:** `POST` | **Endpoint:** `/api/v1/communication/templates` | **Allowed Roles:** `ADMIN` only
**Request Body:**
```json
{
  "code": "homework_en_v1",
  "category": "homework",
  "title": "Homework Reminder (English)",
  "language": "en",
  "body": "Namaste {{guardian_name}}, homework {{homework_title}} for {{student_name}} is due on {{due_date}}. - {{institute_name}}",
  "status": "draft"
}
```
*Validation:* `code` matches `/^[a-z0-9_]+$/`; unknown `{{placeholders}}` return `400 UNKNOWN_PLACEHOLDER`.
**Success Response (`201`):** Created `NotificationTemplateDto`.
**Error Responses:** `400 UNKNOWN_PLACEHOLDER`, `403 FORBIDDEN`, `409 TEMPLATE_EXISTS`.

#### 28. Get Template
**Method:** `GET` | **Endpoint:** `/api/v1/communication/templates/:templateId` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Success Response (`200`):** Single `NotificationTemplateDto`. **Error:** `404 TEMPLATE_NOT_FOUND`.

#### 29. Update Template
**Method:** `PUT` | **Endpoint:** `/api/v1/communication/templates/:templateId` | **Allowed Roles:** `ADMIN` only
**Request Body (at least 1 field):** `{ "title"?, "body"?, "status"?, "category"? }`.
**Error Responses:** `400 UNKNOWN_PLACEHOLDER`, `403 FORBIDDEN`, `404 TEMPLATE_NOT_FOUND`.

#### 30. Preview Template
**Method:** `POST` | **Endpoint:** `/api/v1/communication/templates/:templateId/preview` | **Allowed Roles:** `ADMIN`, `TEACHER` | **Headers:** Returns `Cache-Control: no-store`
**Request Body:** `{ "variables": { "guardian_name": "Parent", "message_body": "नमस्ते" } }`
**Success Response (`200`):** `{ data: { templateId, code, category, language, renderedMessage, allowedVariables }, meta: {} }`.
**Error Responses:** `400 TEMPLATE_RENDER_ERROR` (lists `missingVariables` and `unknownVariables`).

---

### 6.6 PTM Events, Slots & Bookings

#### 31. List PTM Events
**Method:** `GET` | **Endpoint:** `/api/v1/communication/ptm` | **Allowed Roles:** `ADMIN`, `TEACHER`, `STUDENT` (scoped)
**Query Parameters:** `page`, `limit`, `batchId`, `status` (`scheduled|completed|cancelled`), `dateFrom`, `dateTo`.
**Success Response (`200`):** Paginated `PtmEventDto` (`totalSlots`, `bookedSlots`, `availableSlots`, `slotDurationMinutes`).

#### 32. Create PTM Event
**Method:** `POST` | **Endpoint:** `/api/v1/communication/ptm` | **Allowed Roles:** `ADMIN` only
**Request Body:**
```json
{ "batchId": 1, "title": "Term 1 PTM", "eventDate": "2027-02-15", "location": "Room 101", "instructions": "Please arrive 5 minutes early.", "slotDurationMinutes": 15 }
```
*Validation:* `slotDurationMinutes` `5..120` (default `15`). **Success:** `201`. **Errors:** `403`, `404 BATCH_NOT_FOUND`.

#### 33. Get PTM Event
**Method:** `GET` | **Endpoint:** `/api/v1/communication/ptm/:ptmId` | **Allowed Roles:** `ADMIN`, `TEACHER`, `STUDENT` (scoped)
**Success:** `200` `PtmEventDto`. **Errors:** `403 FORBIDDEN_BATCH`, `404 PTM_NOT_FOUND`.

#### 34. Update PTM Event
**Method:** `PUT` | **Endpoint:** `/api/v1/communication/ptm/:ptmId` | **Allowed Roles:** `ADMIN` only
**Request Body (at least 1 field):** `{ "title"?, "eventDate"?, "location"?, "instructions"?, "status"?, "slotDurationMinutes"? }`.

#### 35. Cancel PTM Event
**Method:** `POST` | **Endpoint:** `/api/v1/communication/ptm/:ptmId/cancel` | **Allowed Roles:** `ADMIN` only
**Request Body:** `{ "reason": "Rescheduled due to exam prep" }`.
**Success Response (`200`):** `{ data: { event, cancelledBookings, cancelledDispatches }, meta: {} }`.

#### 36. List PTM Slots
**Method:** `GET` | **Endpoint:** `/api/v1/communication/ptm/:ptmId/slots` | **Allowed Roles:** `ADMIN`, `TEACHER` (filtered to own teacher ID), `STUDENT` (scoped)
**Query Parameters:** `teacherId` (optional for `ADMIN`/`STUDENT`).
**Success Response (`200`):** Array of `PtmSlotDto` (`isBooked`, `bookingId`, `bookingStatus`).

#### 37. Create Single PTM Slot
**Method:** `POST` | **Endpoint:** `/api/v1/communication/ptm/:ptmId/slots` | **Allowed Roles:** `ADMIN` only
**Request Body:** `{ "teacherId": 1, "startsAt": "2027-02-15T10:00:00Z", "endsAt": "2027-02-15T10:15:00Z" }`.
**Error Responses:** `400` (`endsAt <= startsAt`), `404 TEACHER_NOT_FOUND`, `409 PTM_NOT_SCHEDULED`, `409 SCHEDULE_CONFLICT` (overlapping lecture or PTM slot).

#### 38. Generate PTM Slots (IST Window)
**Method:** `POST` | **Endpoint:** `/api/v1/communication/ptm/:ptmId/generate-slots` | **Allowed Roles:** `ADMIN` only
**Request Body:** `{ "teacherId": 1, "startTime": "17:00", "endTime": "18:00", "slotDurationMinutes": 15, "breakMinutes": 5 }`. *(Times are Asia/Kolkata `HH:MM`, converted to UTC ISO.)*
**Success Response (`201`):** `{ data: { createdCount, createdSlotIds, skippedConflicts }, meta: {} }`.

#### 39. List PTM Bookings
**Method:** `GET` | **Endpoint:** `/api/v1/communication/ptm/:ptmId/bookings` | **Allowed Roles:** `ADMIN`, `TEACHER` (own slots), `STUDENT` (own student record)
**Query Parameters:** `page`, `limit`, `status` (`confirmed|cancelled|completed`), `teacherId`.

#### 40. Create PTM Booking
**Method:** `POST` | **Endpoint:** `/api/v1/communication/ptm/bookings` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Request Body:** `{ "slotId": 51, "enrollmentId": 1, "guardianId": 1, "createManualInvite": true }`.
**Success Response (`201`):** `{ data: { booking, inviteDispatchId }, meta: {} }`.
**Error Responses:** `400 BATCH_MISMATCH`, `400 INVALID_GUARDIAN`, `409 SLOT_OCCUPIED`, `409 PTM_NOT_SCHEDULED`, `422 MISSING_GUARDIAN`.

#### 41. Reschedule PTM Booking
**Method:** `PATCH` | **Endpoint:** `/api/v1/communication/ptm/bookings/:bookingId/reschedule` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Request Body:** `{ "newSlotId": 53, "reason": "Parent requested later slot" }`.
**Success Response (`200`):** `{ data: { booking, cancelledStaleReminders }, meta: {} }`.

#### 42. Cancel PTM Booking
**Method:** `POST` | **Endpoint:** `/api/v1/communication/ptm/bookings/:bookingId/cancel` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Request Body:** `{ "reason": "Parent unavailable" }`.
**Success Response (`200`):** `{ data: { booking, cancelledStaleReminders }, meta: {} }`.
**Error Responses:** `409 INVALID_STATUS` (already cancelled or completed).

#### 43. Complete PTM Booking
**Method:** `POST` | **Endpoint:** `/api/v1/communication/ptm/bookings/:bookingId/complete` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Success Response (`200`):** Updated `PtmBookingDto` (`status: "completed"`).

---

### 6.7 Scheduled Reminders

#### 44. List Scheduled Reminders
**Method:** `GET` | **Endpoint:** `/api/v1/communication/reminders` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Query Parameters:** `page`, `limit`, `messageType` (`fee_due|ptm_reminder|homework|exam_reminder|notice|individual`), `status` (defaults to `SCHEDULED`), `dueOnly` (`true|false`).

#### 45. Create Scheduled Reminder
**Method:** `POST` | **Endpoint:** `/api/v1/communication/reminders` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)
**Request Body:**
```json
{
  "messageType": "homework",
  "enrollmentId": 1,
  "sourceType": "homework",
  "sourceId": 5,
  "scheduledAt": "2027-03-01T09:00:00Z",
  "messageBody": "Reminder: Mathematics homework due tomorrow."
}
```
**Success Response (`201` or `200` if deduplicated):** Same envelope as `POST /messages`.

#### 46. Update Scheduled Reminder
**Method:** `PATCH` | **Endpoint:** `/api/v1/communication/reminders/:reminderId` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)
**Request Body (at least 1 field):** `{ "scheduledAt"?, "messageBody"? }`.
**Error Responses:** `409 INVALID_STATUS` (only `SCHEDULED` or `READY` editable).

#### 47. Cancel Scheduled Reminder
**Method:** `POST` | **Endpoint:** `/api/v1/communication/reminders/:reminderId/cancel` | **Allowed Roles:** `ADMIN`, `TEACHER` (no fees)
**Request Body:** `{ "reason": "No longer needed" }`.

---

### 6.8 Unified History

#### 48. List Communication History
**Method:** `GET` | **Endpoint:** `/api/v1/communication/history` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Query Parameters:** `page`, `limit`, `recordSource` (`all|manual_dispatch|provider_event`, default `'all'`), `messageType`, `batchId`, `enrollmentId`, `status`, `dateFrom`, `dateTo`.
**Success Response (`200` — illustrative):**
```json
{
  "data": [
    {
      "recordSource": "provider_event",
      "id": 1,
      "eventId": 1,
      "messageType": "absence",
      "enrollmentId": 6,
      "studentId": 6,
      "studentName": "Sample Student",
      "batchId": 1,
      "batchName": "Sample Batch",
      "sourceType": "attendance_records",
      "sourceId": 6,
      "sourceVersion": 1,
      "recipientMasked": null,
      "manualStatus": null,
      "providerDeliveryStatus": "suppressed",
      "eventStatus": "suppressed",
      "scheduledAt": "2026-09-01T02:50:00Z",
      "linkGeneratedAt": null,
      "confirmedSentAt": null,
      "messagePreview": null,
      "updatedAt": "2026-09-01T02:50:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 25, "total": 1295, "totalPages": 52 }
}
```

#### 49. Get History Detail
**Method:** `GET` | **Endpoint:** `/api/v1/communication/history/:notificationId` | **Allowed Roles:** `ADMIN`, `TEACHER`
**Query Parameters:** `recordSource` (`manual_dispatch` default, or `provider_event`).
**Error Responses:** `403 FORBIDDEN_BATCH`, `404 DISPATCH_NOT_FOUND` / `404 EVENT_NOT_FOUND`.

---

### 6.9 In-App Notification Inbox

#### 50. List My In-App Notifications
**Method:** `GET` | **Endpoint:** `/api/v1/communication/inbox` | **Allowed Roles:** `ADMIN`, `TEACHER`, `STUDENT` (own `user_id` only)
**Query Parameters:** `page`, `limit`, `unreadOnly` (`true|false`).
**Success Response (`200`):** Paginated `{ id, userId, title, body, createdAt, readAt, isRead }`.

#### 51. Get Unread Inbox Count
**Method:** `GET` | **Endpoint:** `/api/v1/communication/inbox/unread-count` | **Allowed Roles:** `ADMIN`, `TEACHER`, `STUDENT`
**Success Response (`200`):** `{ data: { unreadCount: 2 }, meta: {} }`.

#### 52. Mark Notification as Read
**Method:** `PATCH` | **Endpoint:** `/api/v1/communication/inbox/:notificationId/read` | **Allowed Roles:** `ADMIN`, `TEACHER`, `STUDENT`
**Success Response (`200`):** `{ data: { notificationId: 12, isRead: true, unreadCount: 1 }, meta: {} }`.
**Error Responses:** `404 NOTIFICATION_NOT_FOUND` (does not exist or belongs to another user).

#### 53. Mark All Notifications as Read
**Method:** `PATCH` | **Endpoint:** `/api/v1/communication/inbox/read-all` | **Allowed Roles:** `ADMIN`, `TEACHER`, `STUDENT`
**Success Response (`200`):** `{ data: { markedCount: 2, unreadCount: 0 }, meta: {} }`.

---

## 7. Copyable Endpoint List

```text
GET /api/v1/communication/summary
GET /api/v1/communication/queue/summary
GET /api/v1/communication/queue
POST /api/v1/communication/messages
GET /api/v1/communication/messages/:messageId
POST /api/v1/communication/messages/:messageId/preview
POST /api/v1/communication/messages/:messageId/whatsapp-link
POST /api/v1/communication/messages/:messageId/confirm-sent
POST /api/v1/communication/messages/:messageId/skip
POST /api/v1/communication/messages/:messageId/fail
POST /api/v1/communication/messages/:messageId/retry
POST /api/v1/communication/messages/:messageId/cancel
GET /api/v1/communication/attendance-alerts
GET /api/v1/communication/result-notifications
GET /api/v1/communication/fee-reminders
POST /api/v1/communication/fee-reminders
GET /api/v1/communication/notices
POST /api/v1/communication/notices
GET /api/v1/communication/notices/:noticeId
PUT /api/v1/communication/notices/:noticeId
POST /api/v1/communication/notices/:noticeId/publish
POST /api/v1/communication/notices/:noticeId/archive
GET /api/v1/communication/notices/:noticeId/recipients
GET /api/v1/communication/notices/:noticeId/progress
GET /api/v1/communication/notices/:noticeId/next-recipient
GET /api/v1/communication/templates
POST /api/v1/communication/templates
GET /api/v1/communication/templates/:templateId
PUT /api/v1/communication/templates/:templateId
POST /api/v1/communication/templates/:templateId/preview
GET /api/v1/communication/ptm
POST /api/v1/communication/ptm
GET /api/v1/communication/ptm/:ptmId
PUT /api/v1/communication/ptm/:ptmId
POST /api/v1/communication/ptm/:ptmId/cancel
GET /api/v1/communication/ptm/:ptmId/slots
POST /api/v1/communication/ptm/:ptmId/slots
POST /api/v1/communication/ptm/:ptmId/generate-slots
GET /api/v1/communication/ptm/:ptmId/bookings
POST /api/v1/communication/ptm/bookings
PATCH /api/v1/communication/ptm/bookings/:bookingId/reschedule
POST /api/v1/communication/ptm/bookings/:bookingId/cancel
POST /api/v1/communication/ptm/bookings/:bookingId/complete
GET /api/v1/communication/reminders
POST /api/v1/communication/reminders
PATCH /api/v1/communication/reminders/:reminderId
POST /api/v1/communication/reminders/:reminderId/cancel
GET /api/v1/communication/history
GET /api/v1/communication/history/:notificationId
GET /api/v1/communication/inbox
GET /api/v1/communication/inbox/unread-count
PATCH /api/v1/communication/inbox/:notificationId/read
PATCH /api/v1/communication/inbox/read-all
```

---

## 8. WhatsApp Click-to-Chat Integration

### Explicit Non-API Mode
- **No** WhatsApp Business API / Meta Cloud API integration is active.
- **No** automatic or background WhatsApp message sending exists.
- **No** paid messaging provider or webhook delivery verification is required.
- **No** automated `delivered` or `read` receipts are generated.

### URL Format
```text
https://wa.me/<international-digits>?text=<single-pass-percent-encoded-message>
```

### Step-by-Step Link Generation Flow
1. Staff selects a prepared `manual_whatsapp_dispatches` record (`messageId`).
2. Backend authenticates the user and enforces role + batch scope.
3. Backend resolves `student_guardians.is_primary = 1` for that enrollment's student (**no silent fallback** to secondary guardians).
4. Checks `guardians.phone` is present, passes `normalizePhoneNumber()` (supports `9876543210`, `09876543210`, `919876543210`, `+91 98765 43210`, `+91-98765-43210`, `(+91) 98765 43210`, plus `00`-prefixed / `+`-prefixed international numbers; rejects non-numeric/ambiguous/all-zero strings and Indian mobiles not starting with `6–9`).
5. Checks `guardians.whatsapp_opt_in === 1` and `guardians.verified_at !== null`.
6. Revalidates the underlying academic/fee/PTM source record freshness.
7. Encodes the message body in a single UTF-8 pass (`encodeURIComponent` + escaping `! ' ( ) *`) so Marathi/Hindi Unicode, `₹`, newlines, `&`, and `%` are preserved without double-encoding (`%2520`).
8. Validates the URL origin is strictly `https://wa.me/` with digits-only path and no CRLF characters.
9. Updates `dispatch_status = 'LINK_GENERATED'`, returns the URL with `Cache-Control: no-store`, and writes an audit entry **without** storing the phone number or URL.

### Example Message & Encoded Link (Sanitised)
```text
Namaste Parent,

This is to inform you that Sample Student (Batch A) was marked absent on 2026-12-30.

- Bright Future Coaching Academy
```
```text
https://wa.me/910000003210?text=Namaste%20Parent%2C%0A%0AThis%20is%20to%20inform%20you%20that%20Sample%20Student%20%28Batch%20A%29%20was%20marked%20absent%20on%202026-12-30.%0A%0A-%20Bright%20Future%20Coaching%20Academy
```

```mermaid
flowchart TD
  A["Message Prepared (READY)"] --> B["Staff clicks Preview / Open WhatsApp"]
  B --> C["Verify primary guardian, phone & opt-in"]
  C -->|Ineligible| X["422 RECIPIENT_NOT_ELIGIBLE (no link returned)"]
  C -->|Eligible| D["Revalidate source record"]
  D -->|Stale| Y["Auto-CANCEL + 409 STALE_SOURCE"]
  D -->|Valid| E["Build wa.me URL & set LINK_GENERATED (no-store)"]
  E --> F["Staff opens WhatsApp & manually presses Send"]
  F --> G["Staff clicks Confirm Sent -> MANUALLY_SENT"]
  G --> H["deliveryStatus stays null (no provider receipt)"]
```

### Status Meaning Comparison
| Concept | Meaning | Provider Verified? |
| --- | --- | --- |
| Message Prepared (`READY` / `SCHEDULED`) | Text rendered and stored in queue; no link opened yet | No |
| Link Generated (`LINK_GENERATED`) | `wa.me` URL returned to staff; message may not have been sent yet | No |
| Manual Sending Confirmed (`MANUALLY_SENT`) | Staff attested they pressed Send in WhatsApp | No (`deliveryStatus: null`) |
| Provider Delivery Confirmed (`delivered` in `notification_deliveries`) | Confirmed by WhatsApp Cloud API webhook (not active) | Yes (Future only) |
| Message Read (`read` in `notification_deliveries`) | Confirmed by WhatsApp Cloud API read receipt (not active) | Yes (Future only) |

---

## 9. Business Workflows

### A. Attendance Alert Workflow
- **Trigger:** Read from `notification_events` where `event_type = 'absence'`.
- **Steps:** List via `GET /attendance-alerts` → check `isStandaloneDaily` (omits subject/lecture time) → if manual dispatch exists, revalidate `attendance_records.status === 'absent'`, `session.status === 'submitted'`, version match, and no approved `student_leave_requests`.
- **Cancellation/Failure:** Auto-cancelled (`409 STALE_SOURCE`) if corrected, session reverted to draft, or approved leave covers the date.

### B. Examination Result Notification Workflow
- **Trigger:** Read from `notification_events` where `event_type = 'result'`.
- **Steps:** List via `GET /result-notifications` → revalidate latest `result_publications.status === 'published'`, version match, and `release_at <= now` → format marks using `institute_settings.result_include_marks`.
- **Cancellation/Failure:** Auto-cancelled if unpublished or republished with newer version.

### C. Fee Reminder Workflow
- **Trigger:** Admin calls `POST /fee-reminders` with `installmentIds`, `batchId`, or `dueBefore`.
- **Steps:** Read unpaid rows from `v_installment_balance` (`outstanding_paise > 0`, `student_fee_plans.status = 'active'`) → format INR from paise → check primary guardian eligibility → insert `READY`/`SCHEDULED`/`SUPPRESSED` dispatch → revalidate balance before link generation.
- **Cancellation/Failure:** Auto-cancelled if paid in full or fee plan becomes inactive.

### D. General Announcement Workflow
- **Trigger:** Admin creates notice with `audienceType = 'all_active'`, then calls `POST /notices/:id/publish`.
- **Steps:** Inserts `in_app_notifications` for all active students → optionally generates `manual_whatsapp_dispatches` (deduping siblings if `deduplicateSiblings: true`).
- **Cancellation/Failure:** Archiving cancels open queued dispatches.

### E. Batch-wise Communication Workflow
- **Trigger:** Admin or assigned Teacher creates notice with `audienceType = 'batch'` and `batchIds`, then publishes.
- **Steps:** Same as General Announcement, scoped to target batches → staff iterates with `GET /notices/:id/next-recipient`, opens WhatsApp link, confirms sent, tracks `GET /notices/:id/progress`.

### F. Individual WhatsApp Message Workflow
- **Trigger:** `POST /messages` with `enrollmentId` and `messageBody`.
- **Steps:** Deduplicate → check consent → create `READY`/`SCHEDULED`/`SUPPRESSED` → `POST /messages/:id/preview` → `POST /messages/:id/whatsapp-link` → staff sends manually → `POST /messages/:id/confirm-sent` (or `skip`/`fail`/`cancel`).

### G. PTM Creation Workflow
- **Trigger:** Admin calls `POST /ptm`, then `POST /ptm/:id/slots` or `POST /ptm/:id/generate-slots`.
- **Steps:** Validates batch/teacher existence → converts IST `HH:MM` window to UTC → skips overlapping `lecture_schedules` or `ptm_slots`.
- **Cancellation:** `POST /ptm/:id/cancel` cancels all confirmed bookings and open reminders.

### H. PTM Slot Booking Workflow
- **Trigger:** Admin/Teacher calls `POST /ptm/bookings` with `slotId` and `enrollmentId`.
- **Steps:** Checks slot unoccupied (`idx_ptm_occupied`), batch matches (`ptm_guardian_insert` trigger), optionally queues a manual `ptm` invite dispatch. Reschedule moves slot and cancels stale reminders.

```mermaid
sequenceDiagram
  actor Staff as Admin / Teacher
  participant API as Communication API
  participant DB as D1 Database
  Staff->>API: POST /api/v1/communication/ptm/:ptmId/generate-slots
  API->>DB: Check lecture_schedules & ptm_slots conflicts
  DB-->>API: Non-overlapping windows
  API-->>Staff: 201 createdSlotIds + skippedConflicts
  Staff->>API: POST /api/v1/communication/ptm/bookings
  API->>DB: Insert ptm_bookings + optional manual_whatsapp_dispatches
  DB-->>API: bookingId + inviteDispatchId
  API-->>Staff: 201 booking ready for manual invite
```

### I. Scheduled Reminder Workflow
- **Trigger:** `POST /reminders` with future `scheduledAt`.
- **Steps:** Stored as `SCHEDULED` (or `SUPPRESSED` if guardian ineligible) → queried via `GET /reminders?dueOnly=true` → staff manually triggers `whatsapp-link` and `confirm-sent` when due. Editable via `PATCH /reminders/:id` while `SCHEDULED`/`READY`.

### J. Notification History Workflow
- **Trigger:** `GET /history` (`recordSource=all|manual_dispatch|provider_event`).
- **Steps:** SQL `UNION ALL` across `manual_whatsapp_dispatches` and `notification_events`/`notification_deliveries`, keeping `manualStatus` and `providerDeliveryStatus` explicitly distinct.

### K. Message Template Workflow
- **Trigger:** Admin creates/updates template (`POST/PUT /templates`).
- **Steps:** Validates all `{{placeholders}}` against category allowlist → previewed via `POST /templates/:id/preview` (`no-store`) → approved templates automatically picked up by `resolveTemplateBody()` (falls back to `DEFAULT_TEMPLATES`).

### L. In-App Notification Workflow
- **Trigger:** Notice publish creates `in_app_notifications` rows per active student `user_id`.
- **Steps:** Users poll `GET /inbox/unread-count`, read via `GET /inbox`, mark individual or all read via `PATCH /inbox/:id/read` or `PATCH /inbox/read-all`.

---

## 10. Database Documentation

### Migrations Used
- **Existing (`015_communication_management.sql`):** Defines `notices`, `notice_recipients`, `notification_templates`, `notification_events`, `notification_deliveries`, `whatsapp_accounts`, `whatsapp_webhook_events`, `ptm_events`, `ptm_slots`, `ptm_bookings`, `in_app_notifications`, partial unique index `idx_ptm_occupied`, and triggers `ptm_guardian_insert`/`ptm_guardian_update`.
- **New (`022_communication_manual_dispatch.sql`):**
  - Creates `manual_whatsapp_dispatches` table with strict `CHECK` constraints and 7 indexes (`idx_mwd_status_sched`, `idx_mwd_enrollment`, `idx_mwd_guardian`, `idx_mwd_notice`, `idx_mwd_event`, `idx_mwd_ptm_booking`, `idx_mwd_source`).
  - Adds backward-compatible columns: `notices.{audience_type, scheduled_at, created_at}`, `ptm_events.{location, instructions, status, slot_duration_minutes}`, `notification_templates.{category, title, updated_at}`.
  - Inserts safe default `institute_settings` keys via `ON CONFLICT(key) DO NOTHING`: `country_code='91'`, `result_include_marks='1'`, `manual_whatsapp_enabled='1'`, `fee_reminder_enabled='1'`, `ptm_reminder_minutes_before='60'`.

### Module-Owned Tables

| Table | Purpose | Key Columns & Types | Constraints & Indexes |
| --- | --- | --- | --- |
| `manual_whatsapp_dispatches` | Manual Click-to-Chat queue & audit state (no raw phone/URL) | `id` PK, `event_id` FK, `notice_id` FK, `ptm_booking_id` FK, `enrollment_id` FK NOT NULL, `guardian_id` FK, `template_id` FK, `message_type` TEXT, `language` TEXT, `source_type` TEXT, `source_id` INT, `source_version` INT, `rendered_message` TEXT, `recipient_masked` TEXT, `eligibility_status` TEXT, `dispatch_status` TEXT, `scheduled_at` TEXT, `link_generated_at/by`, `link_generation_count` INT, `confirmed_sent_at/by`, `failure_reason`, `cancellation_reason`, `skip_reason`, `claimed_by/at`, `created_by`, `version` INT, `created_at`, `updated_at` | `UNIQUE(message_type, source_type, source_id, source_version, enrollment_id)`; CHECKs on enums & counts; 7 indexes |
| `notices` | General & batch announcements | `id` PK, `author_id` FK(`users`), `title`, `body`, `status`, `published_at`, `audience_type`, `scheduled_at`, `created_at` | `status IN ('draft','published','archived')`; `audience_type IN ('batch','all_active')` |
| `notice_recipients` | Notice-to-batch mapping | `id` PK, `notice_id` FK, `batch_id` FK | `UNIQUE(notice_id, batch_id)` |
| `notification_templates` | Reusable message templates | `id` PK, `code`, `language`, `body`, `status`, `category`, `title`, `updated_at` | `UNIQUE(code, language)`; `status IN ('draft','approved','disabled')` |
| `notification_events` | Source event log (read by Module 11) | `id` PK, `enrollment_id` FK, `event_type`, `source_type`, `source_id`, `source_version`, `due_at`, `status` | `UNIQUE(event_type, source_type, source_id, source_version, enrollment_id)`; `status IN ('pending','cancelled','processed','failed','suppressed')` |
| `notification_deliveries` | Legacy provider delivery log (never faked for manual sends) | `id` PK, `event_id` FK, `guardian_id` FK, `channel`, `status`, `provider_message_id`, `attempts`, `updated_at` | `channel='whatsapp'`; `status IN ('pending','accepted','delivered','read','failed','suppressed')` |
| `whatsapp_accounts` | Reserved future Cloud API config (unused) | `id` PK, `business_account_id`, `phone_number_id`, `enabled` | `UNIQUE(phone_number_id)` |
| `whatsapp_webhook_events` | Reserved future webhook log (unused) | `id` PK, `external_event_id`, `event_type`, `received_at`, `processed_at` | `UNIQUE(external_event_id)` |
| `ptm_events` | PTM events per batch | `id` PK, `batch_id` FK, `title`, `event_date`, `location`, `instructions`, `status`, `slot_duration_minutes` | `status IN ('scheduled','completed','cancelled')`; `slot_duration_minutes > 0` |
| `ptm_slots` | Teacher time slots for PTM | `id` PK, `ptm_id` FK, `teacher_id` FK, `starts_at`, `ends_at` | `CHECK(ends_at > starts_at)`; `UNIQUE(teacher_id, starts_at)` |
| `ptm_bookings` | Guardian bookings against slots | `id` PK, `slot_id` FK, `enrollment_id` FK, `guardian_id` FK, `status` | `idx_ptm_occupied` partial unique on `confirmed`/`completed`; triggers validate guardian-student-batch |
| `in_app_notifications` | Per-user portal inbox | `id` PK, `user_id` FK, `title`, `body`, `created_at`, `read_at` | Indexed by `(user_id)` and `(user_id, read_at)` |

### External Tables Consumed (Read-Only)
`students`, `guardians` (`phone`, `verified_at`, `whatsapp_opt_in`), `student_guardians` (`is_primary`), `enrollments`, `batches`, `branches`, `institutes`, `teachers`, `teacher_assignments`, `users`, `lecture_schedules`, `attendance_sessions`, `attendance_records`, `student_leave_requests`, `result_publications`, `exam_subjects`, `exam_marks`, `examinations`, `subjects`, `batch_subjects`, `student_fee_plans`, `v_installment_balance`, `v_fee_summary`, `institute_settings`, and write-only appends to `audit_logs`.

```mermaid
erDiagram
  students ||--o{ student_guardians : has
  guardians ||--o{ student_guardians : links
  students ||--o{ enrollments : enrolls
  batches ||--o{ enrollments : contains
  enrollments ||--o{ manual_whatsapp_dispatches : targets
  guardians ||--o{ manual_whatsapp_dispatches : receives
  notices ||--o{ notice_recipients : targets
  notices ||--o{ manual_whatsapp_dispatches : queues
  notification_templates ||--o{ manual_whatsapp_dispatches : renders
  notification_events ||--o{ notification_deliveries : provider_log
  notification_events ||--o{ manual_whatsapp_dispatches : optional_link
  ptm_events ||--o{ ptm_slots : defines
  ptm_slots ||--o{ ptm_bookings : booked_by
  ptm_bookings ||--o{ manual_whatsapp_dispatches : invites
  users ||--o{ in_app_notifications : receives
```

---

## 11. Notification Status Documentation

### Manual Dispatch Status (`manual_whatsapp_dispatches.dispatch_status`)
| Status | Meaning | Trigger | Allowed Next Status |
| --- | --- | --- | --- |
| `SCHEDULED` | Queued for a future `scheduled_at` time | System on create | `READY`, `LINK_GENERATED`, `CANCELLED`, `SKIPPED`, `FAILED`, `SUPPRESSED` |
| `READY` | Eligible and ready for staff to open WhatsApp | System / manual retry | `LINK_GENERATED`, `MANUALLY_SENT`, `SKIPPED`, `FAILED`, `CANCELLED`, `SUPPRESSED` |
| `LINK_GENERATED` | Staff generated a `wa.me` URL | `POST /whatsapp-link` | `LINK_GENERATED`, `MANUALLY_SENT`, `SKIPPED`, `FAILED`, `CANCELLED` |
| `MANUALLY_SENT` | Staff confirmed manual send in WhatsApp | `POST /confirm-sent` | Terminal (none) |
| `SKIPPED` | Staff intentionally skipped sending | `POST /skip` | `READY`, `CANCELLED` |
| `FAILED` | Manual attempt failed (e.g. not on WhatsApp) | `POST /fail` | `READY`, `CANCELLED` |
| `CANCELLED` | Cancelled manually or auto-cancelled as stale | `POST /cancel` / stale check | Terminal (none) |
| `SUPPRESSED` | Blocked due to missing phone/consent/verification | System on create | Terminal (none) |

```mermaid
stateDiagram-v2
  [*] --> SCHEDULED
  [*] --> READY
  [*] --> SUPPRESSED
  SCHEDULED --> READY
  SCHEDULED --> LINK_GENERATED
  SCHEDULED --> CANCELLED
  READY --> LINK_GENERATED
  READY --> MANUALLY_SENT
  READY --> SKIPPED
  READY --> FAILED
  READY --> CANCELLED
  LINK_GENERATED --> LINK_GENERATED
  LINK_GENERATED --> MANUALLY_SENT
  LINK_GENERATED --> SKIPPED
  LINK_GENERATED --> FAILED
  LINK_GENERATED --> CANCELLED
  FAILED --> READY
  SKIPPED --> READY
  FAILED --> CANCELLED
  SKIPPED --> CANCELLED
```

### Recipient Eligibility Status (`manual_whatsapp_dispatches.eligibility_status`)
`eligible`, `missing_guardian`, `missing_phone`, `invalid_phone`, `missing_consent`, `unverified_phone`, `suppressed`, `stale_source`.

### Other Module Status Enums
- **Notification Event (`notification_events.status`):** `pending`, `cancelled`, `processed`, `failed`, `suppressed` (system-owned).
- **Provider Delivery (`notification_deliveries.status`):** `pending`, `accepted`, `delivered`, `read`, `failed`, `suppressed` (legacy/future Cloud API only).
- **Notice (`notices.status`):** `draft` → `published` → `archived`.
- **Template (`notification_templates.status`):** `draft`, `approved`, `disabled`.
- **PTM Event (`ptm_events.status`):** `scheduled`, `completed`, `cancelled`.
- **PTM Booking (`ptm_bookings.status`):** `confirmed` → `completed` or `cancelled`.

---

## 12. Role and Permission Matrix

| Feature | `ADMIN` | `TEACHER` | `STUDENT` |
| --- | --- | --- | --- |
| Overview & Queue summary/list | Full | Assigned batches only | Forbidden (`403`) |
| General announcements (`all_active`) | Create / Edit / Publish / Archive | View only (`403` write) | View published only |
| Batch announcements | Full | Assigned batches (own edit/archive) | View published (own batch) |
| Individual messages & WhatsApp links | Full (incl. fees) | Assigned batches (no `fee_due`/`receipt`) | Forbidden (`403`) |
| Manual send confirmation | Full | Assigned batches (no fees) | Forbidden (`403`) |
| Attendance alerts | Full | Assigned batches | Forbidden (`403`) |
| Result notifications | Full | Assigned batches | Forbidden (`403`) |
| Fee reminders (`GET`/`POST`) | Full | Forbidden (`403`) | Forbidden (`403`) |
| Message templates | Read / Preview / Create / Update | Read / Preview only (`403` write) | Forbidden (`403`) |
| PTM events & slot creation | Full | View assigned (`403` write) | View own batch (`403` write) |
| PTM bookings | Full | Manage assigned batches | View own bookings only |
| Reminder management | Full | Assigned batches (no fees) | Forbidden (`403`) |
| Notification history | Full | Assigned batches | Forbidden (`403`) |
| In-app inbox | Own `user_id` | Own `user_id` | Own `user_id` |

**Security Enforcement:** Primary guardian phone numbers are never exposed in full via list/history APIs (`recipientMasked` only). Teachers are blocked from financial message types (`FORBIDDEN_FINANCE`). Students can never access guardian phones, queues, alerts, templates, or history.

---

## 13. Message Template Documentation

Implemented in `backend/src/modules/communication/templates.ts` using **snake_case** `{{placeholder}}` literal substitution (no eval, no HTML rendering). Unknown or missing variables are rejected before rendering.

| Category / Code | Approved Placeholders | Default Data Sources |
| --- | --- | --- |
| `absence` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `attendance_date`, `lecture_line`, `subject_name`, `lecture_time` | `attendance_records`, `attendance_sessions`, `lecture_schedules`, `subjects` (`lecture_line` empty for standalone daily) |
| `result` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `exam_title`, `subject_name`, `result_line`, `marks_obtained`, `max_marks`, `percentage`, `outcome` | `result_publications`, `exam_marks`, `examinations`, `subjects` (omits marks when `result_include_marks=0`) |
| `fee_due` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `installment_number`, `due_date`, `amount_due`, `outstanding_total` | `v_installment_balance`, `v_fee_summary` (formatted INR from paise) |
| `receipt` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `receipt_number`, `amount_paid`, `payment_date`, `payment_method` | `fee_receipts`, `payments` |
| `ptm` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `ptm_title`, `event_date`, `slot_time`, `teacher_name`, `location_line`, `instructions_line` | `ptm_events`, `ptm_slots`, `ptm_bookings`, `users` |
| `ptm_reminder` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `ptm_title`, `event_date`, `slot_time`, `teacher_name`, `location_line` | `ptm_events`, `ptm_slots`, `ptm_bookings` |
| `notice` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `notice_title`, `notice_body`, `published_date` | `notices`, `enrollments`, `batches` |
| `homework` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `subject_name`, `homework_title`, `due_date` | Caller / `homework` |
| `exam_reminder` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `exam_title`, `subject_name`, `exam_date`, `max_marks` | Caller / `examinations` |
| `individual` | `institute_name`, `guardian_name`, `student_name`, `batch_name`, `message_body` | Caller-supplied message body |

**Unicode & URL Encoding:** Non-ASCII scripts (Hindi, Marathi), `₹`, newlines, `&`, `%`, and RFC 3986 reserved characters (`! ' ( ) *`) are percent-encoded once via `buildWhatsAppClickToChatUrl()`, avoiding `%2520` double-encoding.

---

## 14. Module Dependencies

| Module | Data Consumed | Purpose | Integration Status |
| --- | --- | --- | --- |
| 01 Admission | None directly | — | No current dependency |
| 02 Student | `students`, `guardians`, `student_guardians`, `enrollments` | Primary guardian lookup, phone & consent validation | Direct DB dependency (Read-only) |
| 03 Fee | `student_fee_plans`, `v_installment_balance`, `v_fee_summary` | Fee reminder candidates & paid-status revalidation | Direct DB dependency (Read-only) |
| 04 Staff | `teachers`, `teacher_assignments`, `users` | Teacher scope & PTM slot assignment | Direct DB dependency (Read-only) |
| 05 Batch | `batches`, `batch_subjects`, `subjects`, `branches`, `institutes` | Notice audience, institute branding & scoping | Direct DB dependency (Read-only) |
| 06 Timetable | `lecture_schedules` | PTM slot overlap conflict detection | Direct DB dependency (Read-only) |
| 07 Attendance | `attendance_sessions`, `attendance_records`, `student_leave_requests`, `notification_events` | Absence alerts & staleness revalidation | Direct DB + event table (Read-only) |
| 08 Learning | None directly (template category `homework` supported) | Homework reminder messaging | Planned |
| 09 Examination | `examinations`, `exam_subjects`, `exam_marks`, `result_publications`, `notification_events` | Result alerts & privacy/version checks | Direct DB + event table (Read-only) |
| 10 Performance | None directly | — | No current dependency |
| 12 Reports | `notification_deliveries` (via `v_notification_summary`) | Notification reporting | Reverse read-only dependency |

```mermaid
flowchart LR
  M02["02 Students & Guardians"] --> M11["11 Communication"]
  M03["03 Fees (Balances)"] --> M11
  M04["04 Staff & Assignments"] --> M11
  M05["05 Batches & Institute"] --> M11
  M06["06 Timetable (Lectures)"] --> M11
  M07["07 Attendance (Alerts)"] --> M11
  M09["09 Exams (Results)"] --> M11
  M11 --> INBOX["In-App Inbox"]
  M11 --> WA["Manual WhatsApp wa.me"]
```

---

## 15. Frontend Developer Handover

- **Base URL:** `VITE_API_BASE_URL` (e.g. `http://127.0.0.1:8787`) + `/api/v1/communication`.
- **Auth Header:** `X-Dev-User-Id` locally (`1` Admin, `2` Teacher, `5` Student); `Authorization: Bearer <token>` in Firebase mode.
- **Envelope:** Success `{ data, meta }`; Error `{ error: { code, message, details? } }`.
- **Pagination & Dates:** `?page=1&limit=25` (max `100`). Dates `YYYY-MM-DD`, timestamps UTC ISO-8601, wall-clock PTM slots converted using `Asia/Kolkata` (`UTC+05:30`).

### Recommended Screen Integration Order
1. Dashboard / Summary → `GET /summary` + `GET /inbox/unread-count`.
2. Queue & Action Drawer → `GET /queue` → `POST /messages/:id/preview` → `POST /messages/:id/whatsapp-link` → open link → `POST /messages/:id/confirm-sent`.
3. Notices → `GET /notices` → `POST /notices` → `POST /notices/:id/publish` → step through `GET /notices/:id/next-recipient` + `GET /notices/:id/progress`.
4. Fee Reminders (Admin) → `GET /fee-reminders` → `POST /fee-reminders`.
5. PTM Scheduler → `GET /ptm` → `POST /ptm` → `POST /ptm/:id/generate-slots` → `POST /ptm/bookings`.
6. History & Inbox → `GET /history` + `GET /inbox`.

### Safe TypeScript WhatsApp Button Example (Documentation Only)
```ts
async function openWhatsAppForDispatch(api: { post: (url: string) => Promise<{ data: { data: { whatsappUrl: string } } }> }, messageId: number) {
  const res = await api.post(`/api/v1/communication/messages/${messageId}/whatsapp-link`);
  const url = res.data.data.whatsappUrl;
  if (!url.startsWith('https://wa.me/')) {
    throw new Error('Blocked unexpected URL origin');
  }
  window.open(url, '_blank', 'noopener,noreferrer');
  // Show confirmation dialog so staff calls confirm-sent ONLY after pressing Send in WhatsApp.
}
```
> **UI Note:** Show `MANUALLY_SENT` as *"Manually confirmed sent"* — never display `delivered` or `read` for manual sends. Gracefully show `missing_phone` / `missing_consent` eligibility badges on seeded demo guardians instead of treating `422` as an app error.

---

## 16. Local Setup and Testing

### Startup Commands (PowerShell)
```powershell
# 1. Apply migrations (including 022) to local D1
npx wrangler d1 migrations apply DB --config wrangler.jsonc --persist-to .wrangler/state --local

# 2. Start backend Worker on http://127.0.0.1:8787
npx wrangler dev backend/src/index.ts --config wrangler.jsonc --persist-to .wrangler/state --local --ip 127.0.0.1 --port 8787

# 3. Verify health
Invoke-RestMethod http://127.0.0.1:8787/api/v1/health
```

### Copyable PowerShell Endpoint Examples
```powershell
# Summary (Admin)
Invoke-RestMethod http://127.0.0.1:8787/api/v1/communication/summary

# Attendance alerts & result notifications
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/communication/attendance-alerts?limit=5"
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/communication/result-notifications?limit=5"

# Create draft notice
Invoke-RestMethod -Method POST -Uri http://127.0.0.1:8787/api/v1/communication/notices `
  -ContentType "application/json" `
  -Body '{"title":"Test Notice","body":"Sample body","audienceType":"batch","batchIds":[1]}'

# List PTMs & history
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/communication/ptm?limit=5"
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/communication/history?limit=5"

# Student inbox (user ID 5)
Invoke-RestMethod -Headers @{ "X-Dev-User-Id" = "5" } "http://127.0.0.1:8787/api/v1/communication/inbox?limit=5"
```

### Safe Testing Without Sending Real Messages
- Test URL generation logic using pure unit tests on `whatsapp.ts` with fake numbers (`9876543210`, `+91 98765 43210`).
- Against seeded local D1 (where all `200` guardians lack `phone`/`whatsapp_opt_in`), verify that `POST /messages/:id/whatsapp-link` strictly returns `422 RECIPIENT_NOT_ELIGIBLE` with `Cache-Control: no-store`.

---

## 17. Error Handling and Troubleshooting

| Problem | Error Code / Status | Possible Cause | Resolution |
| --- | --- | --- | --- |
| Invalid request body or query | `400 VALIDATION_ERROR` | Missing required field, invalid date/time, or enum mismatch | Check `error.details` paths against Zod schema |
| Missing/invalid template variable | `400 UNKNOWN_PLACEHOLDER` / `TEMPLATE_RENDER_ERROR` | Unapproved or missing `{{var}}` | Use only variables from `allowedVariables` |
| Missing guardian phone / consent | `422 RECIPIENT_NOT_ELIGIBLE` | Primary guardian lacks `phone`, `whatsapp_opt_in=1`, or `verified_at` | Update guardian contact & opt-in in Student module (no silent fallback) |
| Stale alert or reminder | `409 STALE_SOURCE` | Attendance corrected, approved leave added, result republished, or fee paid | Dispatch auto-cancels; use updated source event |
| Invalid state transition | `409 INVALID_STATUS_TRANSITION` / `INVALID_STATUS` | Action disallowed from current status (e.g. confirming `SUPPRESSED`) | Inspect current `dispatchStatus` or booking `status` |
| Version mismatch on confirm | `409 CONFLICT` | Concurrent staff update changed `version` | Refresh dispatch and re-check status |
| Unauthorised access | `403 FORBIDDEN` / `FORBIDDEN_BATCH` / `FORBIDDEN_FINANCE` | Student hitting staff route, Teacher hitting fees or unassigned batch | Use permitted role / assigned batch |
| PTM slot conflict | `409 SCHEDULE_CONFLICT` / `SLOT_OCCUPIED` | Teacher has overlapping lecture/PTM slot, or slot already booked | Pick an available non-overlapping window |
| Missing table/column error | `500 D1_ERROR: no such table/column` | Migration `022_communication_manual_dispatch.sql` not applied | Run `npx wrangler d1 migrations apply DB --local` |
| Local backend unreachable | Connection refused / timeout | Wrangler dev server not running | Start server on `127.0.0.1:8787` |

---

## 18. Current Limitations and Future Integration

### Current Limitations
- **Manual Sending Only:** Staff must open each `wa.me` link and manually press Send inside WhatsApp.
- **No Delivery or Read Receipts:** `MANUALLY_SENT` records staff attestation only; `deliveryStatus` is always `null`.
- **No Automatic Background Scheduler:** `SCHEDULED` reminders remain queued until staff query `dueOnly=true` and trigger link generation manually.
- **Seeded Demo Guardians Ineligible:** All `200` seeded guardians in local D1 have `phone IS NULL` and `whatsapp_opt_in = 0`.
- **Query Filter Note:** `GET /notices/:noticeId/recipients` validates an optional `eligibility` query param in `schemas.ts`, but the current repository filters on `noticeId` and `status` only.
- **No Media Attachments:** `wa.me` Click-to-Chat supports plain text only (no PDFs/images).
- **Frontend Pending:** `frontend/src/modules/communication/` currently contains only the Phase 1 landing shell.

### Future Integration Possibilities (Not Implemented)
- Official **WhatsApp Business Cloud API** adapter using existing `whatsapp_accounts` and `whatsapp_webhook_events` tables.
- Automated outbound queue processing via Cloudflare Cron Triggers / Queues.
- Provider message IDs, delivery/read receipt webhooks, and automated exponential-backoff retries.

---

## 19. Quick Reference

| Field | Value |
| --- | --- |
| **Module Purpose** | Notices, PTM scheduling, alerts, reminders, templates, history, inbox & manual WhatsApp Click-to-Chat |
| **Backend Directory** | `backend/src/modules/communication/` |
| **API Base URL** | `http://127.0.0.1:8787/api/v1/communication` |
| **Total Endpoints** | **53** (`23 GET`, `23 POST`, `3 PUT`, `4 PATCH`, `0 DELETE`) |
| **Main Files** | `routes.ts`, `service.ts`, `repository.ts`, `schemas.ts`, `types.ts`, `whatsapp.ts`, `templates.ts`, `scheduler.ts` |
| **Core Tables** | `manual_whatsapp_dispatches`, `notices`, `notice_recipients`, `notification_templates`, `notification_events`, `notification_deliveries`, `ptm_events`, `ptm_slots`, `ptm_bookings`, `in_app_notifications` |
| **Supported Roles** | `ADMIN`, `TEACHER`, `STUDENT` |
| **Manual Statuses** | `SCHEDULED`, `READY`, `LINK_GENERATED`, `MANUALLY_SENT`, `SKIPPED`, `FAILED`, `CANCELLED`, `SUPPRESSED` |
| **Default Delays (Settings)** | `absence_delay_minutes=15`, `result_release_delay_minutes=10`, `ptm_reminder_minutes_before=60` |
| **WhatsApp Method** | Manual Click-to-Chat (`https://wa.me/<digits>?text=<encoded>`) |
| **Main Workflow** | Prepare → Verify primary guardian consent → Preview (`no-store`) → Generate `wa.me` link → Manual Send → Confirm Sent |
| **Migrations** | `015_communication_management.sql` + `022_communication_manual_dispatch.sql` |
| **Key Limitations** | No Cloud API, no automatic sending, no delivery/read receipts, seeded demo guardians lack phone/opt-in, FE shell pending |
