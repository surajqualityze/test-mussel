// ExpensesService (EXPENSES; `expenses.manage`). CONTRACT ONLY in F2: no demo implementation
// until F8 (C-49).

import { z } from "zod";
import { paymentMethods } from "@/types/enums";
import type { Expense, ExpenseCategory } from "@/types/domain/expenses";
import type { ExpenseCategoryId, GymId, IsoDate } from "@/types/primitives";
import {
  daysFrom,
  expenseCategoryIdSchema,
  expenseIdSchema,
  isoDateSchema,
  optionalTextSchema,
  paiseSchema,
  reasonSchema,
  textSchema,
  type DateRange,
  type Page,
  type PageRequest,
} from "./common";

/** EXPENSES §8: amount ≤ ₹1,00,00,000. */
export const MAX_EXPENSE_RUPEES = 10_000_000;

export const expenseSchema = z.object({
  categoryId: expenseCategoryIdSchema,
  amount: paiseSchema(MAX_EXPENSE_RUPEES),
  spentOn: isoDateSchema,
  method: z.enum(paymentMethods),
  vendor: optionalTextSchema(120, "Vendor"),
  reference: optionalTextSchema(60, "Reference"),
  notes: optionalTextSchema(500, "Notes"),
});
export type ExpenseInput = z.output<typeof expenseSchema>;

/** EXPENSES §8: date ≤ today and ≥ today − 400 days. */
export const spentOnWindow = <S extends z.ZodType<{ spentOn: IsoDate }>>(schema: S, today: IsoDate) =>
  schema.refine((v) => v.spentOn <= today && v.spentOn >= daysFrom(today, -400), {
    error: "Use a date within the last 400 days, not in the future.",
    path: ["spentOn"],
  });

export const updateExpenseSchema = z.object({ expenseId: expenseIdSchema, expense: expenseSchema, reason: reasonSchema() });
export type UpdateExpenseInput = z.output<typeof updateExpenseSchema>;

export const voidExpenseSchema = z.object({ expenseId: expenseIdSchema, reason: reasonSchema() });
export type VoidExpenseInput = z.output<typeof voidExpenseSchema>;

export const expenseCategorySchema = z.object({
  id: expenseCategoryIdSchema.optional(),
  name: textSchema(2, 60, "Category"),
  isActive: z.boolean(),
});
export type ExpenseCategoryInput = z.output<typeof expenseCategorySchema>;

export interface ExpensesService {
  categories(gymId: GymId): Promise<ExpenseCategory[]>;
  /** Creates a category, or updates the one with `id`. */
  saveCategory(gymId: GymId, input: ExpenseCategoryInput): Promise<ExpenseCategory>;
  list(gymId: GymId, range: DateRange, page: PageRequest, categoryId?: ExpenseCategoryId): Promise<Page<Expense>>;
  record(gymId: GymId, input: ExpenseInput): Promise<Expense>;
  update(gymId: GymId, input: UpdateExpenseInput): Promise<Expense>;
  /** Voided expenses stay visible and are excluded from reports. */
  void(gymId: GymId, input: VoidExpenseInput): Promise<Expense>;
}
