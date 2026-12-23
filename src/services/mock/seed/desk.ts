// MOCK RUNTIME: invented expenses and personal training records for the owner's screens.
import { addDays } from "@/lib/iso-date";
import type { ExpenseCategoryId, ExpenseId, IsoDate, Paise, UserId } from "@/types/primitives";
import { gymInstant } from "../clock";
import { endDateForMonths } from "../rules/calendar";
import { snapshot } from "../services/coaching";
import { book } from "../services/expenses";
import type { DemoData } from "../store/records";
import type { createRng } from "./prng";

/** Category, vendor, day of the month, rupees, method. */
const monthly = [
  ["Rent", "Workspace rent", 1, 12000, "bank_transfer"],
  ["Utilities", "Electricity bill", 6, 3400, "upi"],
  ["Supplies", "Cleaning supplies", 9, 950, "cash"],
  ["Software", "Internet connection", 11, 999, "upi"],
  ["Maintenance", "Treadmill service", 17, 1800, "cash"],
  ["Marketing", "Flyers and banners", 21, 1200, "upi"],
] as const;

/** Category, type, sessions, months, rupees; null keeps "Price not set" reviewable. */
const packages = [
  ["Strength", "Single", 12, 2, 14400],
  ["Strength", "Single", 24, 3, 26400],
  ["Weight loss", "Single", 24, 3, 25200],
  ["Functional", "Buddy", 12, 2, 21600],
  ["Mobility", "Single", 12, 2, null],
] as const;

export function seedDesk(data: DemoData, today: IsoDate, rng: ReturnType<typeof createRng>, owner: UserId, desk: UserId) {
  const expenses = book(data);
  const [year, month] = today.split("-").map(Number) as [number, number];
  for (let back = 5; back >= 0; back--) {
    const key = new Date(Date.UTC(year, month - 1 - back, 1)).toISOString().slice(0, 8);
    for (const [category, vendor, day, rupees, method] of monthly) {
      const spentOn = (key + String(day).padStart(2, "0")) as IsoDate;
      if (spentOn > today || (vendor === "Treadmill service" && back % 2)) continue;
      const at = gymInstant(spentOn, "09:00");
      expenses.entries.push({
        id: rng.uuid() as ExpenseId,
        gymId: data.gym.id,
        categoryId: expenses.categories.find((c) => c.name === category)!.id as ExpenseCategoryId,
        amount: ((category === "Rent" || category === "Software" ? rupees : rupees + rng.int(-6, 6) * 50) * 100) as Paise,
        spentOn,
        method,
        vendor,
        reference: null,
        notes: null,
        attachmentPath: null,
        recordedBy: owner,
        createdAt: at,
        updatedAt: at,
        voidedAt: null,
        voidedBy: null,
        voidReason: null,
      });
    }
  }
  data.expenseBook = expenses;

  const pt = snapshot(data);
  const coach = pt.coaches.find((c) => c.status === "active");
  if (!coach) return;
  pt.offers = packages.map(([category, type, sessions, months, rupees]) => ({
    id: rng.uuid(), category, type, sessions, months, minutes: 60, price: rupees && rupees * 100, coaches: [coach.id], active: true,
  }));
  // The last members in the directory, so the review personas keep an account without PT.
  const clients = data.members.filter((m) => m.status === "active" && !m.userId).slice(-5);
  clients.forEach((m, i) => {
    const on = [addDays(today, -40 + i * 6), m.joinedOn].sort().at(-1)!;
    const at = gymInstant(on, "08:30");
    pt.links.push({ coachId: coach.id, memberId: m.id, started: at, ended: null });
    if (i > 2) return;
    const terms = pt.offers[i]!;
    const id = rng.uuid();
    pt.requests.push({
      id, memberId: m.id, buddyId: null, coachId: coach.id, terms: { ...terms }, requestedAt: at, requestedBy: desk, deadline: null, cancelledAt: null,
      paid: { method: "cash", reference: null, amount: terms.price!, on, expires: endDateForMonths(on, terms.months), by: desk },
    });
    pt.credits.push({ purchase: id, delta: terms.sessions, at, by: desk, reason: "grant" });
  });
  data.coaching = pt;
}
