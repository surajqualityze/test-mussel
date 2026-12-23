// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
import { dateRangeSchema, expenseCategoryIdSchema, pageRequestSchema } from "@/services/contracts/common";
import {
  expenseCategorySchema,
  expenseSchema,
  spentOnWindow,
  updateExpenseSchema,
  voidExpenseSchema,
  type ExpensesService,
} from "@/services/contracts/expenses";
import type { Expense } from "@/types/domain/expenses";
import type { ExpenseCategoryId, ExpenseId, GymId } from "@/types/primitives";
import { copy, type Runtime } from "../runtime/context";
import { paginate } from "../runtime/mappers";
import { fail } from "../rules/fail";
import type { DemoData, ExpenseBook } from "../store/records";

const defaults = [
  "Rent",
  "Salaries",
  "Utilities",
  "Equipment",
  "Maintenance",
  "Marketing",
  "Supplies",
  "Software",
  "Taxes & Fees",
  "Other",
];

// Older browser exports have no book. Stable default IDs let a first record reference a category
// without a write during render.
export function book(data: DemoData): ExpenseBook {
  return (
    data.expenseBook ?? {
      entries: [],
      edits: [],
      categories: defaults.map((name, index) => ({
        id: ("ad420014-d930-4edb-8aab-" + String(index + 1).padStart(12, "0")) as ExpenseCategoryId,
        gymId: data.gym.id,
        name,
        isActive: true,
      })),
    }
  );
}

export function createExpenses(rt: Runtime): ExpensesService {
  async function owner(gymId: GymId) {
    await rt.enter();
    const actor = rt.actor(gymId);
    rt.need(actor, "expenses.manage");
    return actor;
  }
  function write<T>(gymId: GymId, mutate: (b: ExpenseBook) => T) {
    return rt.write((d) => {
      rt.sameGym(d, gymId);
      d.expenseBook ??= book(d);
      return copy(mutate(d.expenseBook));
    });
  }
  function revise(
    gymId: GymId,
    actor: Awaited<ReturnType<typeof owner>>,
    id: ExpenseId,
    reason: string,
    changes: Partial<Expense>,
  ) {
    return write(gymId, (b) => {
      const index = b.entries.findIndex((e) => e.id === id);
      const before = b.entries[index];
      if (!before) fail("NOT_FOUND");
      if (before.voidedAt) fail("VALIDATION");
      if (
        changes.categoryId &&
        before.categoryId !== changes.categoryId &&
        !b.categories.some((c) => c.id === changes.categoryId && c.isActive)
      )
        fail("VALIDATION");
      const after = { ...before, ...changes, updatedAt: actor.now };
      b.entries[index] = after;
      b.edits.push({ before, after, actor: actor.user.id, reason, at: actor.now });
      return after;
    });
  }
  return {
    async categories(gymId) {
      await owner(gymId);
      return copy(book(rt.data()).categories);
    },
    async saveCategory(gymId, input) {
      await owner(gymId);
      const category = rt.parse(expenseCategorySchema, input);
      return write(gymId, (b) => {
        const { id, name, isActive } = category;
        if (b.categories.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase()))
          fail("VALIDATION", undefined, { name: "Choose a unique category name." });
        const current = b.categories.find((c) => c.id === id);
        if (current) return Object.assign(current, { name, isActive });
        if (id) fail("NOT_FOUND");
        const added = { id: rt.newId() as ExpenseCategoryId, gymId, name, isActive };
        b.categories.push(added);
        return added;
      });
    },
    async list(gymId, range, page, categoryId) {
      await owner(gymId);
      const { from, to } = rt.parse(dateRangeSchema, range);
      const filter = categoryId && rt.parse(expenseCategoryIdSchema, categoryId);
      const rows = book(rt.data())
        .entries.filter((e) => e.spentOn >= from && e.spentOn <= to && (!filter || e.categoryId === filter))
        .sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt));
      return copy(paginate(rows, rt.parse(pageRequestSchema, page)));
    },
    async record(gymId, input) {
      const a = await owner(gymId);
      const entry = rt.parse(spentOnWindow(expenseSchema, a.today), input);
      return write(gymId, (b) => {
        if (!b.categories.some((c) => c.isActive && c.id === entry.categoryId)) fail("VALIDATION");
        const added: Expense = {
          ...entry,
          id: rt.newId() as ExpenseId,
          gymId,
          attachmentPath: null,
          recordedBy: a.user.id,
          createdAt: a.now,
          updatedAt: a.now,
          voidedAt: null,
          voidedBy: null,
          voidReason: null,
        };
        b.entries.push(added);
        return added;
      });
    },
    async update(gymId, input) {
      const a = await owner(gymId);
      const { expenseId, expense, reason } = rt.parse(updateExpenseSchema, input);
      return revise(gymId, a, expenseId, reason, rt.parse(spentOnWindow(expenseSchema, a.today), expense));
    },
    async void(gymId, input) {
      const a = await owner(gymId);
      const { expenseId, reason } = rt.parse(voidExpenseSchema, input);
      return revise(gymId, a, expenseId, reason, { voidedAt: a.now, voidedBy: a.user.id, voidReason: reason });
    },
  };
}
