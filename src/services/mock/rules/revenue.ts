// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// Demo revenue figures are not financial records.
//
// Cash-basis revenue (PY-10, A-08, BUSINESS-ANALYTICS §5): payments not reversed minus refunds
// not reversed, by `paid_on`. Reversed rows count as if never recorded; waivers are not revenue.

import type { Payment } from "@/types/domain/payments";
import type { IsoDate, Paise } from "@/types/primitives";
import { reversedIds } from "./payments";

export interface Revenue {
  collections: Paise;
  refunds: Paise;
  net: Paise;
}

export function cashRevenue(ledger: readonly Payment[], from: IsoDate, to: IsoDate): Revenue {
  const reversed = reversedIds(ledger);
  let collections = 0;
  let refunds = 0;
  for (const p of ledger) {
    if (reversed.has(p.id) || p.paidOn < from || p.paidOn > to) continue;
    if (p.kind === "payment") collections += p.amount;
    if (p.kind === "refund") refunds += p.amount;
  }
  return { collections: collections as Paise, refunds: refunds as Paise, net: (collections - refunds) as Paise };
}
