import { ThemeProvider } from "@/components/shared/ThemeProvider";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <ThemeProvider>
      <div data-surface="admin" className="min-h-dvh">
        {children}
      </div>
    </ThemeProvider>
  );
}
