import { expect, it } from "vitest";
import { demo, gymId, rejects } from "./helpers";
import { expenseSchema } from "@/services/contracts/expenses";

it("persists category changes, keeps audited voids and refuses front desk access", async () => {
  const d = demo();
  const api = d.services.expenses;
  await d.signIn("owner");
  const category = (await api.categories(gymId))[0];
  const entry = expenseSchema.parse({ categoryId: category.id, amount: 50000, method: "cash", spentOn: "2026-12-04" });
  const expense = await api.record(gymId, entry);
  const reason = "Correct vendor";
  await api.update(gymId, { expenseId: expense.id, expense: { ...entry, vendor: "Electricity" }, reason });
  await api.saveCategory(gymId, { ...category, isActive: false });
  await rejects(api.record(gymId, entry), "VALIDATION");
  await api.void(gymId, { expenseId: expense.id, reason });
  const range = { from: entry.spentOn, to: entry.spentOn };
  expect((await api.list(gymId, range, {})).items[0]).toMatchObject({ voidReason: reason, vendor: "Electricity" });
  expect(d.store.getSnapshot().data.expenseBook?.edits).toHaveLength(2);
  await d.signIn("receptionist");
  await rejects(api.list(gymId, range, {}), "FORBIDDEN");
  await rejects(api.categories(gymId), "FORBIDDEN");
});
