import { gymSettings } from "@/content/site/home";

/**
 * Home §6: big numerals from settings only. Each stat is hidden while its value is missing,
 * and the whole row renders nothing until at least one exists [C-03]. Today none are set.
 * Count-up on view lands with the first real values (it needs something to count to).
 */
export function GymStats() {
  const stats = [
    { value: gymSettings.floorAreaM2, unit: "m²", label: "Training floor" },
    { value: gymSettings.trainingZones, unit: "", label: "Training zones" },
    { value: gymSettings.hoursPerWeek, unit: "h", label: "Open each week" },
    { value: gymSettings.yearsOpen, unit: "", label: "Years open" },
  ].filter((s): s is { value: number; unit: string; label: string } => s.value != null);

  if (stats.length === 0) return null;

  return (
    <section aria-label="The gym in numbers" className="mx-auto max-w-[1680px] px-5 pt-24 sm:px-8 lg:px-12 lg:pt-32">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-10 border-t border-border pt-8 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse gap-2">
            <dt className="text-label text-fg-muted">{s.label}</dt>
            <dd className="text-stat-xl tabular-nums">
              {s.value.toLocaleString("en-IN")}
              {s.unit && <span className="text-heading-lg text-fg-muted">{s.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
