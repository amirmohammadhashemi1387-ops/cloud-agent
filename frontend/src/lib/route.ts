import { useCallback, useEffect, useState } from "react";

export type RouteId = "home" | "chat" | "browser" | "providers" | "files" | "settings" | "logs";
export const ROUTES: RouteId[] = ["home", "chat", "browser", "providers", "files", "settings", "logs"];

/** Hash routing keeps deep links and refresh working on a static Worker asset host. */
function parse(hash: string): RouteId | "notfound" {
  const path = hash.replace(/^#\/?/, "").split(/[?/]/)[0];
  if (!path) return "home";
  return (ROUTES as string[]).includes(path) ? (path as RouteId) : "notfound";
}

export function useRoute(): [RouteId | "notfound", (r: RouteId) => void] {
  const [route, setRoute] = useState(() => parse(location.hash));
  useEffect(() => {
    const on = () => setRoute(parse(location.hash));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const go = useCallback((r: RouteId) => { location.hash = `#/${r === "home" ? "" : r}`; }, []);
  return [route, go];
}

export const hrefFor = (r: RouteId) => `#/${r === "home" ? "" : r}`;
