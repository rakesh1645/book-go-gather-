import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { createBrowserRouter } from "react-router";
import type { HydrationState } from "react-router";
import App from "./app/App.tsx";
import { routes } from "./app/routes.ts";
import "./styles/index.css";

declare global {
  interface Window {
    __GGG_ROUTER_HYDRATION__?: HydrationState;
  }
}

const hydrationData = window.__GGG_ROUTER_HYDRATION__;
delete window.__GGG_ROUTER_HYDRATION__;

const router = createBrowserRouter(routes, {
  hydrationData: hydrationData ?? undefined,
});

hydrateRoot(
  document.getElementById("root")!,
  <StrictMode>
    <HelmetProvider>
      <App router={router} />
    </HelmetProvider>
  </StrictMode>,
);
