import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck, CircleX, Info, Snowflake, TriangleAlert, ArrowUpRight, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export const metadata: Metadata = { title: "Design gallery" };

// The five combinations every component must render in (THEMING.md § Testing).
const scopes = [
  { id: "site", title: "Website", attrs: { "data-surface": "site" } },
  { id: "site-inverse", title: "Website · black band", attrs: { "data-surface": "site" }, inverse: true },
  { id: "member", title: "Member app", attrs: { "data-surface": "member" } },
  { id: "admin-light", title: "Admin · light", attrs: { "data-surface": "admin", "data-theme": "light" } },
  { id: "admin-dark", title: "Admin · dark", attrs: { "data-surface": "admin", "data-theme": "dark" } },
] as const;

const swatches = [
  ["bg", "bg-bg"],
  ["bg-subtle", "bg-bg-subtle"],
  ["surface", "bg-surface"],
  ["surface-raised", "bg-surface-raised"],
  ["accent", "bg-accent"],
  ["accent-subtle", "bg-accent-subtle"],
  ["success", "bg-success"],
  ["warning", "bg-warning"],
  ["danger", "bg-danger"],
  ["info", "bg-info"],
] as const;

const chartSwatches = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5", "bg-chart-6"] as const;

function Primitives({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Typography" className="flex flex-col gap-1">
        <p className="text-eyebrow uppercase text-fg-muted">Eyebrow</p>
        <p className="text-heading-lg text-fg">Strength, measured.</p>
        <p className="text-body-sm text-fg-muted">Muted copy stays above 4.5:1 on its surface.</p>
        <p className="font-mono text-adm-mono text-fg">MH-00001 · RCP/2026-27/00001</p>
      </section>

      <section aria-label="Buttons" className="flex flex-wrap items-center gap-2">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="link">Link</Button>
        <Button size="icon" variant="secondary" aria-label="Add">
          <Plus />
        </Button>
        <Button size="lg">
          Try for free <ArrowUpRight />
        </Button>
        <Button disabled>Disabled</Button>
      </section>

      <section aria-label="Badges" className="flex flex-wrap gap-2">
        <Badge variant="success"><CircleCheck aria-hidden />Active</Badge>
        <Badge variant="warning"><TriangleAlert aria-hidden />Balance due</Badge>
        <Badge variant="danger"><CircleX aria-hidden />Expired</Badge>
        <Badge variant="info"><Snowflake aria-hidden />Frozen</Badge>
        <Badge variant="info"><Info aria-hidden />Upcoming</Badge>
        <Badge variant="outline">Tag</Badge>
        <Badge variant="count">12</Badge>
      </section>

      <section aria-label="Form controls" className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-name`}>Full name</Label>
          <Input id={`${id}-name`} placeholder="e.g. Asha Verma" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-phone`}>Phone</Label>
          <Input id={`${id}-phone`} inputMode="tel" aria-invalid aria-describedby={`${id}-phone-error`} defaultValue="98765" />
          <p id={`${id}-phone-error`} className="flex items-center gap-1 text-adm-body-sm text-danger">
            <CircleX aria-hidden className="size-4" /> Enter a 10-digit mobile number.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Switch id={`${id}-switch`} defaultChecked />
          <Label htmlFor={`${id}-switch`}>Email reminders</Label>
        </div>
      </section>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="pt-3">
          <Card>
            <CardHeader>
              <CardTitle>Card title</CardTitle>
              <CardDescription>Cards sit on the surface token.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="payments" className="pt-3 text-adm-body text-fg-muted">
          Payments tab content.
        </TabsContent>
      </Tabs>

      <Separator />

      <section aria-label="Colour tokens" className="flex flex-col gap-3">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {swatches.map(([name, cls]) => (
            <li key={name} className="flex items-center gap-2 text-adm-caption text-fg-muted">
              <span aria-hidden className={`size-6 shrink-0 rounded-xs border border-border ${cls}`} />
              {name}
            </li>
          ))}
        </ul>
        <div aria-label="Chart palette" role="img" className="flex gap-1">
          {chartSwatches.map((cls) => (
            <span key={cls} className={`h-3 flex-1 rounded-xs ${cls}`} />
          ))}
        </div>
      </section>
    </div>
  );
}

// Dev-only gallery (IMPLEMENTATION-PLAN F1 step 8). Never served on a production deployment.
export default function DesignGalleryPage() {
  if (process.env.VERCEL_ENV === "production") notFound();

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-adm-caption uppercase text-fg-muted">F1 · dev only</p>
          <h1 className="text-adm-page-title text-fg">Design gallery</h1>
          <p className="text-adm-body text-fg-muted">Primitives in all five surface and theme combinations.</p>
        </div>
        <ThemeToggle />
      </header>

      {scopes.map((scope) => (
        <section key={scope.id} aria-labelledby={`${scope.id}-title`} {...scope.attrs} className="rounded-lg border border-border">
          {"inverse" in scope ? (
            <div data-tone="inverse" className="rounded-lg p-6">
              <h2 id={`${scope.id}-title`} className="mb-6 text-adm-section text-fg">{scope.title}</h2>
              <Primitives id={scope.id} />
            </div>
          ) : (
            <div className="p-6">
              <h2 id={`${scope.id}-title`} className="mb-6 text-adm-section text-fg">{scope.title}</h2>
              <Primitives id={scope.id} />
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
