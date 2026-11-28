import { useEffect, useState } from "react";
import { SectionIcon, type SectionIconName } from "../components/SectionIcon";

type NavigationItem = { id: string; label: string; short?: string; icon: SectionIconName };

const navigationItems: NavigationItem[] = [
  { id: "overview", label: "Overview", icon: "overview" },
  { id: "spend", label: "Spending", icon: "transactions" },
  { id: "accounts", label: "Accounts", icon: "accounts" },
  { id: "goals", label: "Goals", icon: "goals" },
  { id: "reports", label: "Reports", icon: "reports" },
  { id: "insights", label: "Insights", icon: "insights" },
  { id: "settings", label: "Settings", icon: "settings" },
];
/** Desktop and phone both keep the four main screens; Insights (with Reports) and Settings live in the profile menu. */
const desktopItems = navigationItems.filter(item => ["overview", "spend", "accounts", "goals"].includes(item.id));
const mobileItems = navigationItems.filter(item => ["overview", "spend", "accounts", "goals"].includes(item.id));
const currentHash = () => location.hash.replace(/^#/, "") || "overview";

export function Sidebar() {
  const [active, setActive] = useState(currentHash);

  useEffect(() => {
    const syncRoute = () => setActive(currentHash());
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  const link = (item: NavigationItem, className = "", mobile = false) => {
    const current = active === item.id || (item.id === "insights" && active === "reports");
    return (
      <a key={item.id} className={className} href={`#${item.id}`} data-view={item.id} aria-current={current ? "page" : undefined} aria-label={mobile && item.short ? item.label : undefined}>
        <SectionIcon name={item.icon}/><span>{mobile && item.short ? item.short : item.label}</span>
      </a>
    );
  };

  return (
    <aside className="side glass" aria-label="Sections">
      <div className="brand"><img src="./trackee-mark.svg" alt=""/><span>Trackee</span></div>
      <nav className="menu desktop-menu" aria-label="Main navigation">
        {desktopItems.map(item => link(item))}
      </nav>
      <div className="desktop-sidebar-footer"><div className="sidefoot small">Saved on this device only.</div></div>
      <nav className="mobile-menu" aria-label="Main navigation">
        {mobileItems.map(item => link(item, "mobile-primary-link", true))}
      </nav>
    </aside>
  );
}
