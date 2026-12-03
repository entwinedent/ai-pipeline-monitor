import { NavLink } from "react-router-dom";
import { prefetchRoute } from "../router/routeChunks";

const navItems = [
  { to: "/", label: "Overview", end: true },
  { to: "/live", label: "Live Feed" },
  { to: "/traces", label: "Traces" },
  { to: "/cost", label: "Cost" },
  { to: "/quality", label: "Quality" },
  { to: "/anomalies", label: "Anomalies" },
  { to: "/settings", label: "Settings" },
] as const;

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <span className="sidebar__brand-mark" aria-hidden="true">
          A
        </span>
        <span>AI Pipeline Monitor</span>
      </div>
      <nav className="sidebar__nav" aria-label="Primary">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className="nav-link"
            onMouseEnter={() => prefetchRoute(item.to)}
            onFocus={() => prefetchRoute(item.to)}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
