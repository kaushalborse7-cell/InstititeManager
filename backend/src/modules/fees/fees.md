# Module 03 — Fee Management

- **Directory:** `backend/src/modules/fees/`
- **API Base Path:** `/api/v1/fees`
- **Status:** Complete (merged from duplicate folder, upgraded with percentage discounts, overdue endpoint, refunds, correction audit, and reminder fix)
- **Last Updated:** 2027-01-01

## 1. Overview
Handles course/academic-year fee structures, student fee plan snapshots, fixed & percentage discounts (integer paise), instalment scheduling, manual payment collection (`cash`, `upi`, `bank`, `cheque`), unique receipt metadata, outstanding balances, overdue instalment detection, fee recovery follow-ups, refunds/reversals, audited corrections, and payment reminder event queueing (no external payment gateway or automated WhatsApp API).

## 2. Folder Structure & File Responsibilities
| File | Responsibility |
| --- | --- |
| `routes.ts` | Registers 23 HTTP endpoints under `/api/v1/fees` |
| `service.ts` | Pure integer-paise helpers (`computeDiscountPaise`, `computeFeeSummary`), RBAC, validation & orchestration |
| `repository.ts` | Parameterized D1 SQL using canonical views `v_fee_summary` and `v_installment_balance` |
| `schemas.ts` | Zod schemas preventing negative amounts, invalid discounts, duplicate allocations |
| `types.ts` | Fee DTO & row interfaces |
| `fees.md` | This documentation file |

## 3. Database Tables & Views Used
- **Tables:** `fee_plans`, `student_fee_plans`, `fee_concessions`, `fee_installments`, `payments`, `payment_allocations`, `refunds`, `fee_receipts`, `fee_followups`, `notification_events`, `notification_deliveries`, `audit_logs`, `enrollments`, `students`, `student_guardians`, `guardians`, `batches`, `courses`, `academic_years`
- **Views:** `v_installment_balance`, `v_fee_summary`

## 4. Complete API Endpoint Table (23 endpoints)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/fees/structures` | `ADMIN` | List fee templates |
| `POST` | `/api/v1/fees/structures` | `ADMIN` | Create fee structure |
| `PATCH` | `/api/v1/fees/structures/:structureId` | `ADMIN` | Update template name/basePaise |
| `GET` | `/api/v1/fees/plans` | `ADMIN`, `STUDENT` (self) | List student fee plans |
| `POST` | `/api/v1/fees/plans` | `ADMIN` | Assign plan snapshot to active enrollment |
| `GET` | `/api/v1/fees/plans/:planId/installments` | `ADMIN`, `STUDENT` (self) | List installments with live IST overdue status |
| `POST` | `/api/v1/fees/plans/:planId/installments` | `ADMIN` | Create schedule matching exact net payable paise |
| `GET` | `/api/v1/fees/plans/:planId/discounts` | `ADMIN`, `STUDENT` (self) | List concessions |
| `POST` | `/api/v1/fees/plans/:planId/discounts` | `ADMIN` | Apply fixed or percentage discount |
| `GET` | `/api/v1/fees/payments` | `ADMIN`, `STUDENT` (self) | List payment history |
| `POST` | `/api/v1/fees/payments` | `ADMIN` | Record confirmed payment + allocations + receipt atomically |
| `GET` | `/api/v1/fees/payments/:paymentId` | `ADMIN`, `STUDENT` (self) | Payment details |
| `POST` | `/api/v1/fees/payments/:paymentId/correct` | `ADMIN` | Audited metadata correction (method / ref) |
| `POST` | `/api/v1/fees/payments/:paymentId/refund` | `ADMIN` | Confirmed refund against allocation (never deletes payment) |
| `GET` | `/api/v1/fees/payments/:paymentId/receipt` | `ADMIN`, `STUDENT` (self) | Get receipt metadata |
| `POST` | `/api/v1/fees/payments/:paymentId/receipt` | `ADMIN` | Idempotent receipt generation |
| `GET` | `/api/v1/fees/installments/overdue` | `ADMIN`, `STUDENT` (self) | List overdue installments (Asia/Kolkata date) |
| `GET` | `/api/v1/fees/outstanding` | `ADMIN`, `STUDENT` (self) | Outstanding balance summary |
| `GET` | `/api/v1/fees/followups` | `ADMIN`, `STUDENT` (self) | List recovery follow-ups |
| `POST` | `/api/v1/fees/followups` | `ADMIN` | Create recovery follow-up |
| `PATCH` | `/api/v1/fees/followups/:followupId` | `ADMIN` | Update follow-up |
| `GET` | `/api/v1/fees/reminders` | `ADMIN`, `STUDENT` (self) | List queued reminder events |
| `POST` | `/api/v1/fees/reminders` | `ADMIN` | Enqueue consent-checked reminder (no direct send) |

## 5. Exact Currency Rules (Integer Paise)
- `₹50,000` = `5000000` paise
- `10%` discount = `500000` paise (`₹5,000`)
- Net payable = `4500000` paise (`₹45,000`)
- Partial payment = `2000000` paise (`₹20,000`)
- Outstanding = `2500000` paise (`₹25,000`)
- Partial refund of `500000` paise (`₹5,000`) restores outstanding to `3000000` paise (`₹30,000`); final payment of `3000000` paise sets outstanding to `0`.
- Negative payments, discounts exceeding base fee, installment mismatches, and excessive refunds/allocations are rejected (`400` + SQLite triggers).

## 6. Fixes Applied During Audit
1. Added `discountType: 'fixed' | 'percentage'` support in integer paise.
2. Added `GET /installments/overdue`, `POST /payments/:paymentId/refund`, and `POST /payments/:paymentId/correct`.
3. Fixed `createReminder` to use the exact inserted `eventId` (`last_row_id`) instead of `(SELECT MAX(id) FROM notification_events)`.
4. Exported pure helpers `computeDiscountPaise` and `computeFeeSummary`.

## 7. Registration Dependency & Test Results
- **Shared Route Registration Required:** `registerFeesRoutes(router)` must be wired in `backend/src/index.ts`.
- **Executed Test Results:** **3/3 M03 tests PASSED** (pure calculation helper, full end-to-end partial/duplicate/overdue/negative/correction/refund/RBAC workflow, final balance settlement to `0`).
