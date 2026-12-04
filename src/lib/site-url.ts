// Absolute site address for canonical URLs, Open Graph and the sitemap (SEO §2).
// The production domain is still open (Q-03). Until NEXT_PUBLIC_SITE_URL is set, preview
// deployments use their own Vercel URL and local builds use http://localhost:3000.
// A production deployment must name its domain: it never falls back to a deployment URL or to
// localhost, so a wrong canonical cannot ship silently (the build fails instead).

type Env = Record<string, string | undefined>;

export function siteUrl(env: Env = process.env): string {
  const configured = env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (env.VERCEL_ENV === "production") {
    const host = configured ? URL.canParse(configured) && new URL(configured).hostname : "";
    if (!configured || !host || host === "localhost" || host === "127.0.0.1" || host.endsWith(".vercel.app")) {
      throw new Error(
        "Mussel Hub: NEXT_PUBLIC_SITE_URL must be the production domain (https://…) on a production deployment (SEO §2, Q-03).",
      );
    }
    return configured;
  }
  if (configured) return configured;
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export const absoluteUrl = (pathname: string, env?: Env) => new URL(pathname, `${siteUrl(env)}/`).toString();
