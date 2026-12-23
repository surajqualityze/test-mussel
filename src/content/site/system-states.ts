// Shared system states, verbatim from Figma "SHARED SYSTEM STATES" (190:7174). [Brackets] are values
// that only the running service can supply.

export type SystemStateCopy = {
  tone: "info" | "warning" | "danger" | "accent";
  status: string;
  /** The large mark: a number, or a word in the smaller size. */
  code: string;
  title: string;
  body: string;
  info?: { title: string; body: string };
  helpLead: string;
};

export const systemStates = {
  unauthorized: {
    tone: "info",
    status: "Sign-in required",
    code: "401",
    title: "Sign in to continue",
    body: "This page is only available to signed-in members and gym staff. Sign in and we’ll bring you straight back here.",
    info: { title: "After you sign in", body: "You’ll return to the page you were trying to open." },
    helpLead: "Trouble signing in?",
  },
  forbidden: {
    tone: "warning",
    status: "Access restricted",
    code: "403",
    title: "You don’t have access to this page",
    body: "You’re signed in, but this account doesn’t have permission to view it. If you think you should have access, ask your gym administrator.",
    helpLead: "Signed in with the wrong account?",
  },
  notFound: {
    tone: "accent",
    status: "Page not found",
    code: "404",
    title: "Oops! This page doesn’t exist.",
    body: "The link may be broken or the page may have moved. Let’s get you back on track.",
    helpLead: "Still can’t find it?",
  },
  serverError: {
    tone: "danger",
    status: "Server error",
    code: "500",
    title: "Something went wrong",
    body: "We hit a problem on our side. It isn’t something you did. Please try again in a moment.",
    helpLead: "Keeps happening?",
  },
  unavailable: {
    tone: "warning",
    status: "Temporarily unavailable",
    code: "503",
    title: "We’ll be back shortly",
    body: "MuscleHub is temporarily unavailable. We may be carrying out maintenance or recovering from a brief outage.",
    info: {
      title: "Maintenance information",
      body: "[Maintenance details appear here only when they are published. No schedule is shown until then.]",
    },
    helpLead: "Need help now?",
  },
  offline: {
    tone: "danger",
    status: "No internet connection",
    code: "Offline",
    title: "You’re offline",
    body: "Check your Wi-Fi or mobile data. We’ll try again automatically as soon as your connection is back.",
    info: {
      title: "Your unsaved work",
      body: "Anything you were typing stays on this page while you reconnect, where the page supports it.",
    },
    helpLead: "Still offline?",
  },
  sessionExpired: {
    tone: "info",
    status: "Session expired",
    code: "00:00",
    title: "Your session has expired",
    body: "For your security, you were signed out after a period of inactivity. Sign in again to pick up where you left off.",
    info: {
      title: "What happens to unsaved work",
      body: "Anything you already saved, such as logged sets, is kept. Changes you hadn’t saved yet may need to be entered again. After signing in you’ll return to this page.",
    },
    helpLead: "Not you?",
  },
} satisfies Record<string, SystemStateCopy>;

/** Figma's reference line. The reference is Next.js's error digest, which also appears in the server log. */
export const errorReference = (reference: string) => ({ title: "Reference", body: `${reference} · share this if you contact support` });

/**
 * `/errors/<state>`: addresses a host, proxy or backend can send people to. Next.js serves a
 * prerendered page with a 200, so whatever sends them there sets the real HTTP status.
 */
export const errorRoutes = {
  "401": "unauthorized",
  "403": "forbidden",
  "500": "serverError",
  "503": "unavailable",
  offline: "offline",
  "session-expired": "sessionExpired",
} as const satisfies Record<string, keyof typeof systemStates>;

export type ErrorRoute = keyof typeof errorRoutes;
