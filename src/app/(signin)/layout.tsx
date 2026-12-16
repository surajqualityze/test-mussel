export const metadata = { robots: { index: false, follow: false } };

/** The member sign-in screen (C-84) has its own White glass layout, unlike the reset and invite screens. */
export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
