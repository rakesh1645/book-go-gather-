import type { Router } from "react-router";
import { RouterProvider } from "react-router";
import { AppShell } from "./AppShell";

export default function App({ router }: { router: Router }) {
  return (
    <AppShell>
      <RouterProvider router={router} />
    </AppShell>
  );
}
