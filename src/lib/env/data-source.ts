// Where data comes from (FRONTEND-DATA-STRATEGY §8, decisions C-31, C-34, C-37).
// Phase 1A has exactly one source: browser demo data. Supabase arrives in Phase 1B.
export type DataSource = "mock" | "supabase";

type Env = Record<string, string | undefined>;

export function resolveDataSource(env: Env = process.env): DataSource {
  void env; // Phase 1B reads env.DATA_SOURCE here.
  return "mock";
}

export function isProductionDeployment(env: Env = process.env): boolean {
  return env.VERCEL_ENV === "production";
}

// Called from next.config.ts: a production deployment must never run on demo data.
export function assertDataSourceAllowed(env: Env = process.env): void {
  if (isProductionDeployment(env) && resolveDataSource(env) === "mock") {
    throw new Error(
      "Mussel Hub: production builds are blocked while the data source is mock (decisions C-31, C-34). " +
        "Production launch requires the Supabase backend (Phase 1B).",
    );
  }
}
