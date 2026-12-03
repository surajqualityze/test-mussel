"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// Admin-only theming (THEMING.md): data-theme on <html>, persisted in localStorage, default system.
// enableColorScheme is off because each surface sets its own color-scheme in tokens.css.
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="data-theme" defaultTheme="system" enableSystem enableColorScheme={false}>
      {children}
    </NextThemesProvider>
  );
}
