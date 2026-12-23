import { categoryName } from "@/features/trainer/format";
import { cn } from "@/lib/utils";
import type { PackCategory } from "@/services/contracts/trainer";

export const categoryText: Record<PackCategory, string> = { personal: "text-cat-personal", strength: "text-cat-strength", weight: "text-cat-weight", muscle: "text-cat-muscle", functional: "text-cat-functional", sports: "text-cat-sports", mobility: "text-cat-mobility", custom: "text-cat-custom" };

export const CategoryDot = ({ category }: { category: PackCategory }) => <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full bg-current", categoryText[category])} />;
export const CategoryPill = ({ category, plain }: { category: PackCategory; plain?: boolean }) => <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5", plain ? "h-7 text-glass-caption tracking-normal" : "h-6 text-glass-chip text-fg-muted")}><CategoryDot category={category} />{categoryName[category]}</span>;
