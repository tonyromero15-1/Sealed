import { useCallback, useEffect, useState } from "react";

// Wall-clock seconds, ticking once a second (countdowns are computed
// client-side from the auction's absolute end times).
export function useNow(): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

// Tiny path router: "/", "/launch", "/auction/<v1|v2>/<id>".
// Deep links work on a static host through web/vercel.json's rewrite.
export type Route =
  | { page: "home" }
  | { page: "launch" }
  | { page: "auction"; version: "v1" | "v2"; id: number }
  | { page: "notfound" };

export function parseRoute(pathname: string): Route {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/") return { page: "home" };
  if (p === "/launch") return { page: "launch" };
  const m = p.match(/^\/auction\/(v1|v2)\/(\d+)$/);
  if (m) return { page: "auction", version: m[1] as "v1" | "v2", id: Number(m[2]) };
  return { page: "notfound" };
}

export function navigate(to: string) {
  if (to === window.location.pathname) return;
  window.history.pushState({}, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const on = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  return route;
}

// Loads data with a refresh function and a polling interval.
export function useLoader<T>(load: () => Promise<T>, deps: unknown[], pollMs = 10_000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    load()
      .then((d) => live && (setData(d), setError(null)))
      .catch((e) => live && setError(String(e?.message ?? e)));
    const t = setInterval(() => setTick((x) => x + 1), pollMs);
    return () => {
      live = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, refresh };
}
