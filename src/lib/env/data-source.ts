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

// Called from next.config.ts by every build and every start. Demo sign-in uses published passwords, so:
// - a production deployment must never run on demo data, whatever else is set;
// - any other production-mode build or server (another host, a container, a preview) needs an explicit
//   DEMO_DATA=allow. `pnpm demo …` sets it from .env.demo for local work, browser tests and CI.
export function assertDataSourceAllowed(env: Env = process.env): void {
  if (resolveDataSource(env) !== "mock") return;
  if (isProductionDeployment(env)) {
    throw new Error(
      "MuscleHub: production builds are blocked while the data source is mock (decisions C-31, C-34). " +
        "Production launch requires the Supabase backend (Phase 1B).",
    );
  }
  if (env.NODE_ENV === "production" && env.DEMO_DATA !== "allow") {
    throw new Error(
      "MuscleHub: no real data source is configured, and demo data (with its published passwords) is never used by default. " +
        "For a local or test build, run `pnpm demo build` and `pnpm demo start`.",
    );
  }
}
