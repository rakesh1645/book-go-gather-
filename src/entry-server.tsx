import { renderToString } from "react-dom/server";
import { HelmetProvider } from "react-helmet-async";
import type { HelmetServerState } from "react-helmet-async";
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
} from "react-router";
import type { StaticHandlerContext } from "react-router";
import { AppShell } from "./app/AppShell";
import { routes } from "./app/routes";

const staticHandler = createStaticHandler(routes);

function helmetHeadFragment(helmetContext: { helmet?: HelmetServerState | null }) {
  const h = helmetContext.helmet;
  if (!h) return "";
  return [
    h.base?.toString() ?? "",
    h.title?.toString() ?? "",
    h.priority?.toString() ?? "",
    h.meta?.toString() ?? "",
    h.link?.toString() ?? "",
    h.script?.toString() ?? "",
    h.style?.toString() ?? "",
  ].join("");
}

function serializeHydration(context: StaticHandlerContext) {
  const payload: Record<string, unknown> = {};
  if (context.loaderData && Object.keys(context.loaderData).length) {
    payload.loaderData = context.loaderData;
  }
  if (context.actionData != null) payload.actionData = context.actionData;
  if (context.errors != null) payload.errors = context.errors;
  const json = JSON.stringify(payload);
  return json.replace(/</g, "\\u003c");
}

export type SsrRenderResult =
  | {
      kind: "html";
      appHtml: string;
      headFragment: string;
      hydrationScript: string;
      statusCode: number;
    }
  | { kind: "response"; response: Response };

export async function render(request: Request): Promise<SsrRenderResult> {
  const context = await staticHandler.query(request);
  if (context instanceof Response) {
    return { kind: "response", response: context };
  }

  const router = createStaticRouter(staticHandler.dataRoutes, context);
  const helmetContext: { helmet?: HelmetServerState | null } = {};

  const appHtml = renderToString(
    <HelmetProvider context={helmetContext}>
      <AppShell>
        <StaticRouterProvider
          router={router}
          context={context}
          hydrate={false}
        />
      </AppShell>
    </HelmetProvider>,
  );

  const headFragment = helmetHeadFragment(helmetContext);
  const hydrationScript = `window.__GGG_ROUTER_HYDRATION__=${serializeHydration(context)};`;

  return {
    kind: "html",
    appHtml,
    headFragment,
    hydrationScript,
    statusCode: context.statusCode,
  };
}
