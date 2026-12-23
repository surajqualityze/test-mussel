import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { errorReference, errorRoutes, systemStates, type ErrorRoute } from "@/content/site/system-states";
import { SiteButton } from "../../../(site)/_components/SiteButton";
import { SlimFooter } from "../../../(site)/_components/SiteFooter";
import { OfflinePage } from "../../../(site)/_components/system/Offline";
import { Reload } from "../../../(site)/_components/system/actions";
import { SystemState } from "../../../(site)/_components/system/SystemState";
import { SignIn, SwitchAccount } from "./SignIn";

export const generateStaticParams = () => Object.keys(errorRoutes).map((state) => ({ state }));

const isRoute = (state: string): state is ErrorRoute => Object.hasOwn(errorRoutes, state);

export async function generateMetadata({ params }: PageProps<"/errors/[state]">): Promise<Metadata> {
  const { state } = await params;
  return isRoute(state) ? { title: systemStates[errorRoutes[state]].title, robots: { index: false } } : {};
}

/**
 * Shared system states by address (Figma 190:7174). src/proxy.ts 404s unknown ones.
 * Nothing on the website needs 401, 403 or 503 yet, and the app shells keep their own
 * redirects and in-shell states: these are where a host or the Phase 1B backend sends people.
 */
export default async function ErrorPage({ params }: PageProps<"/errors/[state]">) {
  const { state } = await params;
  if (!isRoute(state)) notFound();
  if (state === "offline") return <OfflinePage footer={<SlimFooter />} />;

  const screens = {
    "401": {
      actions: (
        <>
          <SignIn>Sign in</SignIn>
          <SiteButton href="/">Go home</SiteButton>
        </>
      ),
      help: (
        <SiteButton href="/forgot-password" tone="link">
          Reset your password
        </SiteButton>
      ),
    },
    "403": {
      // Each app sends a signed-in person on to their own home.
      actions: (
        <>
          <SiteButton href="/app" tone="dark">
            Return to dashboard
          </SiteButton>
          <SiteButton href="/contact">Contact administrator</SiteButton>
        </>
      ),
      help: <SwitchAccount />,
    },
    "500": {
      actions: (
        <>
          <Reload>Try again</Reload>
          <SiteButton href="/">Return home</SiteButton>
        </>
      ),
      help: (
        <SiteButton href="/report" tone="link">
          Report a problem
        </SiteButton>
      ),
    },
    "503": {
      actions: <Reload>Retry</Reload>,
      help: (
        <SiteButton href="/contact" tone="link">
          Contact the front desk
        </SiteButton>
      ),
    },
    "session-expired": {
      actions: (
        <>
          <SignIn>Sign in again</SignIn>
          <SiteButton href="/">Go home</SiteButton>
        </>
      ),
      help: (
        <SiteButton href="/login" tone="link">
          Sign in with a different account
        </SiteButton>
      ),
    },
  }[state];

  return (
    <SystemState
      state={systemStates[errorRoutes[state]]}
      {...(state === "500" && { info: errorReference("[Error reference]") })}
      {...screens}
      footer={<SlimFooter />}
    />
  );
}
