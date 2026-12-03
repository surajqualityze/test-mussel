export default function MemberLayout({ children }: LayoutProps<"/app">) {
  return (
    <div data-surface="member" className="min-h-dvh">
      {children}
    </div>
  );
}
