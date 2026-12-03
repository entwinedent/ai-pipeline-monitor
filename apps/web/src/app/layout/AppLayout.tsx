import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { SkipLink } from "../../components/a11y";
import { routeTitle } from "../router/routeMeta";
import { scheduleIdlePrefetch } from "../router/routeChunks";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

const FOCUS_RETRY_FRAMES = 30;

function useRouteChangeA11y() {
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    document.title = routeTitle(pathname);
    const changed = previousPathname.current !== pathname;
    previousPathname.current = pathname;

    // Only move focus on client-side navigations — on initial load the user
    // (or browser) owns focus, and stealing it would break the skip link.
    // Comparing pathnames (not a mount flag) stays correct under StrictMode's
    // double effect invocation.
    if (!changed) {
      return;
    }
    window.scrollTo(0, 0);

    // Lazy routes mount their <h1> after the chunk resolves, so retry for a
    // few frames before giving up. Focusing the heading announces the new
    // page to screen readers and gives keyboard users a stable start point.
    let frame = 0;
    let attempts = 0;
    const tryFocus = () => {
      const heading = document.querySelector<HTMLElement>("main h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
        return;
      }
      if (++attempts < FOCUS_RETRY_FRAMES) {
        frame = requestAnimationFrame(tryFocus);
      }
    };
    frame = requestAnimationFrame(tryFocus);
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
}

export function AppLayout() {
  useEffect(() => scheduleIdlePrefetch(), []);
  useRouteChangeA11y();

  return (
    <>
      <SkipLink />
      <div className="app-shell">
        <Sidebar />
        <div className="app-main">
          <Header />
          <main id="main" className="main" tabIndex={-1}>
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
