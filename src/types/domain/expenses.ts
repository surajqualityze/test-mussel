// Expenses (DATABASE-SCHEMA §10, EXPENSES). Contract-only in F2: demo services arrive with F8.

import type { PaymentMethod } from "@/types/enums";
import type { ExpenseCategoryId, ExpenseId, GymId, IsoDate, IsoInstant, Paise, UserId } from "@/types/primitives";

export interface ExpenseCategory {
  id: ExpenseCategoryId;
  gymId: GymId;
  name: string;
  isActive: boolean;
}

/** Owner-editable with an audit trail; voided rows are kept and excluded from reports. */
export interface Expense {
  id: ExpenseId;
  gymId: GymId;
  categoryId: ExpenseCategoryId;
  amount: Paise;
  spentOn: IsoDate;
  method: PaymentMethod;
  vendor: string | null;
  reference: string | null;
  notes: string | null;
  attachmentPath: string | null;
  recordedBy: UserId;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
  voidedAt: IsoInstant | null;
  voidedBy: UserId | null;
  voidReason: string | null;
}
