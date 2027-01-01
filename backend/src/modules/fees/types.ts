// 1. Fee structures: reusable course and academic-year price templates.
export interface FeeStructureRow {
  id: number;
  course_id: number;
  course_name: string;
  academic_year_id: number;
  academic_year_name: string;
  name: string;
  base_paise: number;
}

// 2. Fee plans: enrollment-specific fee snapshots derived from a structure.
export interface StudentFeePlanRow {
  id: number;
  enrollment_id: number;
  fee_plan_id: number;
  fee_plan_name: string;
  base_paise: number;
  status: 'active' | 'cancelled';
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  batch_name: string;
  course_id: number;
  course_name: string;
  academic_year_id: number;
  academic_year_name: string;
  concession_paise: number;
  payable_paise: number;
  paid_paise: number;
  outstanding_paise: number;
  overdue_paise: number;
}

// 3. Instalments: scheduled amounts and their live allocation/refund balances.
export interface InstallmentBalanceRow {
  installment_id: number;
  student_fee_plan_id: number;
  sequence: number;
  due_date: string;
  amount_paise: number;
  paid_paise: number;
  outstanding_paise: number;
  status: 'paid' | 'partial' | 'overdue' | 'upcoming';
}

// 4. Discounts: approved student-plan concessions recorded in D1.
export interface DiscountRow {
  id: number;
  student_fee_plan_id: number;
  amount_paise: number;
  reason: string;
  approved_by: number;
  approved_by_name: string;
}

// 5. Payment collection and 6. payment history.
export interface PaymentRow {
  id: number;
  student_fee_plan_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  method: 'cash' | 'upi' | 'bank' | 'cheque' | 'razorpay';
  amount_paise: number;
  status: 'pending' | 'confirmed' | 'failed';
  external_payment_id: string | null;
  received_at: string;
  receipt_number: string | null;
  allocated_paise: number;
  refunded_paise: number;
}

// 7. Receipts: receipt metadata; PDF bytes remain in external object storage.
export interface ReceiptRow {
  id: number;
  payment_id: number;
  receipt_number: string;
  object_key: string | null;
  issued_at: string;
  amount_paise: number;
  method: string;
  received_at: string;
  student_id: number;
  student_name: string;
  admission_number: string;
  fee_plan_name: string;
}

// 8. Outstanding dues: installment-driven balances from v_fee_summary.
export interface OutstandingRow {
  student_fee_plan_id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_name: string;
  course_name: string;
  academic_year_name: string;
  payable_paise: number;
  paid_paise: number;
  outstanding_paise: number;
  overdue_paise: number;
}

// 9. Fee recovery: staff follow-up notes and promised dates.
export interface FeeFollowupRow {
  id: number;
  student_fee_plan_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  owner_id: number;
  owner_name: string;
  promised_date: string | null;
  remarks: string | null;
  status: 'open' | 'resolved' | 'paused';
}

// 10. Payment reminders: scheduled notification queue state, not delivery proof.
export interface PaymentReminderRow {
  id: number;
  enrollment_id: number;
  student_fee_plan_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  installment_id: number;
  due_at: string;
  status: 'pending' | 'cancelled' | 'processed' | 'failed' | 'suppressed';
  delivery_status: string | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
