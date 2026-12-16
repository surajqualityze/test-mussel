import { TrainerShell } from "../_components/TrainerShell";

export default function TrainerShellLayout({ children }: LayoutProps<"/trainer">) {
  return <TrainerShell>{children}</TrainerShell>;
}
