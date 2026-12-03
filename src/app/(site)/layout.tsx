export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div data-surface="site" className="min-h-dvh">
      {children}
    </div>
  );
}
