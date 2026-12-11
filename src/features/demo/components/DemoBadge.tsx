"use client";

import { useEffect } from "react";
import { useOnDemand } from "@/lib/use-on-demand";
import { DemoPill } from "./DemoPill";

// Split out so neither the popover nor the demo runtime is in a page's first JavaScript (C-63).
const loadMenu = () => import("./DemoMenu").then((m) => m.default);
const loadStatus = () => import("./DemoBadgeStatus").then((m) => m.default);

/**
 * The "Demo data" pill (C-35, C-49, C-57 E5): on every page that uses demo data, never on the
 * website. Its menu: who is signed in and a persona switcher, the demo time, reset, the dev tools
 * and a one-line warning. Markers show when storage isn't saving or a simulation is on.
 *
 * The pill is light; its markers load after mount and the menu loads on the first click, then
 * opens (C-63). Once loaded, the menu owns the pill (a Radix trigger, so focus returns to it).
 * A failed menu download says so, with "Try again"; failed markers are simply not shown.
 */
export function DemoBadge() {
  const [menu, loadMenuNow] = useOnDemand(loadMenu);
  const [status, loadStatusNow] = useOnDemand(loadStatus);
  useEffect(loadStatusNow, [loadStatusNow]);
  const Status = status.status === "ready" ? status.value : null;
  return (
    // Narrow and mid widths: in the page flow at the end, so it never covers text or controls
    // while scrolling. From 1360 px the page leaves a side margin wide enough for the pill with
    // its markers, so it floats bottom-right.
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 min-[85rem]:fixed min-[85rem]:right-4 min-[85rem]:bottom-4 min-[85rem]:z-50">
      {menu.status === "error" && (
        <p role="alert" className="text-adm-body-sm text-fg-muted">
          The demo menu couldn&apos;t load.
        </p>
      )}
      {menu.status === "ready" ? (
        <menu.value />
      ) : (
        <DemoPill
          aria-haspopup="dialog"
          aria-expanded={false}
          aria-busy={menu.status === "loading" || undefined}
          onClick={loadMenuNow}
          {...(menu.status === "error" && { "aria-label": "Demo data: try again to open the demo menu" })}
        >
          {menu.status === "error" ? " · Try again" : Status && <Status />}
        </DemoPill>
      )}
    </div>
  );
}
