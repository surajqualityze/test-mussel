"use client";

import { GeistSans } from "geist/font/sans";
import { ServerError } from "./(site)/_components/system/ServerError";
import "./globals.css";

/** The same 500 screen when the root layout itself fails, so it brings its own document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-IN" className={GeistSans.variable}>
      <body>
        <title>Something went wrong · MuscleHub</title>
        <ServerError error={error} retry={retry} />
      </body>
    </html>
  );
}
