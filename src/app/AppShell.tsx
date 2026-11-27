import type { ReactNode } from "react";
import { GlobalAppMetaHelmet } from "./components/GlobalAppMetaHelmet";
import { Toaster } from "sonner";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <GlobalAppMetaHelmet />
      {children}
      <Toaster position="top-right" richColors closeButton />
    </>
  );
}
