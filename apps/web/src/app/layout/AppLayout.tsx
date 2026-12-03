import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { SkipLink } from "../../components/a11y";
import { scheduleIdlePrefetch } from "../router/routeChunks";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

export function AppLayout() {
  useEffect(() => scheduleIdlePrefetch(), []);

  return (
    <>
      <SkipLink />
      <div className="app-shell">
        <Sidebar />
        <div className="app-main">
          <Header />
          <main id="main" className="main">
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
