# Module 03 — Fee Management

- **Responsible Team:** Team A (Gunesh & Tofik)
- **Status:** Phase 1 landing shell implemented (business logic & backend pending)
- **Entry Page:** `pages/FeesPage.tsx` (registered at `/admin/fees` and read-only view at `/student/fees`)
- **Planned Scope:** Fee structures, fee plans, instalments, discounts, payment collection, payment history, receipts, outstanding dues, recovery, reminders.
- **Data Ownership:** Canonical source of `paymentId` and outstanding fee balances. Financial records must never be permanently deleted unsafely.
