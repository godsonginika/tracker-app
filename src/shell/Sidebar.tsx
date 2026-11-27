import { useEffect, useRef, useState } from "react";
import { SectionIcon, type SectionIconName } from "../components/SectionIcon";

type NavigationItem = { id: string; label: string; icon: SectionIconName };

const navigationItems: NavigationItem[] = [
  { id: "overview", label: "Overview", icon: "overview" },
  { id: "spend", label: "Transactions", icon: "transactions" },
  { id: "goals", label: "Goals", icon: "goals" },
  { id: "reports", label: "Reports", icon: "reports" },
  { id: "insights", label: "Insights", icon: "insights" },
  { id: "accounts", label: "Accounts", icon: "accounts" },
  { id: "settings", label: "Settings", icon: "settings" },
];
const primaryItems = navigationItems.filter(item => ["overview", "spend", "accounts"].includes(item.id));
const moreItems = navigationItems.filter(item => !["overview", "spend", "accounts"].includes(item.id));
const settingsItem = navigationItems.find(item => item.id === "settings")!;
const desktopMoreItems = moreItems.filter(item => item.id !== "settings");
const currentHash = () => location.hash.replace(/^#/, "") || "overview";

export function Sidebar() {
  const [active, setActive] = useState(currentHash);
  const [moreOpen, setMoreOpen] = useState(false);
  const desktopMoreRef = useRef<HTMLDivElement>(null);
  const mobileMoreRef = useRef<HTMLDivElement>(null);
  const moreActive = desktopMoreItems.some(item => item.id === active);

  useEffect(() => {
    const syncRoute = () => { setActive(currentHash()); setMoreOpen(false); };
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const outside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!desktopMoreRef.current?.contains(target) && !mobileMoreRef.current?.contains(target)) setMoreOpen(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setMoreOpen(false); };
    document.addEventListener("mousedown", outside);
    window.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", outside); window.removeEventListener("keydown", escape); };
  }, [moreOpen]);

  const link = (item: NavigationItem, className = "") => (
    <a key={item.id} className={className} href={`#${item.id}`} data-view={item.id} aria-current={active === item.id ? "page" : undefined} onClick={() => setMoreOpen(false)}>
      <SectionIcon name={item.icon}/><span>{item.label}</span>
    </a>
  );

  return (
    <aside className="side glass" aria-label="Sections">
      <div className="brand"><img src="./trackee-mark.svg" alt=""/><span>Trackee</span></div>
      <nav className="menu desktop-menu" aria-label="Main navigation">
        {primaryItems.map(item => link(item))}
        <div className="desktop-more-wrap" ref={desktopMoreRef}>
          <button type="button" className="desktop-more-button" aria-expanded={moreOpen} aria-controls="desktop-more-panel" aria-pressed={desktopMoreItems.some(item => item.id === active)} onClick={() => setMoreOpen(open => !open)}>
            <SectionIcon name="more"/><span>More</span><span className="desktop-more-chevron" aria-hidden="true">{moreOpen ? "−" : "+"}</span>
          </button>
          {moreOpen && <div className="desktop-more-panel" id="desktop-more-panel" aria-label="More screens">{desktopMoreItems.map(item => link(item, "desktop-more-link"))}</div>}
        </div>
      </nav>
      <div className="desktop-sidebar-footer"><div className="sidefoot small">Saved on this device only.</div><a className="desktop-settings-icon" href="#settings" aria-label="Settings" title="Settings" aria-current={active === "settings" ? "page" : undefined} onClick={() => setMoreOpen(false)}><SectionIcon name={settingsItem.icon}/></a></div>
      <nav className="mobile-menu" aria-label="Main navigation">
        {primaryItems.map(item => link(item, "mobile-primary-link"))}
        <div className="mobile-more-wrap" ref={mobileMoreRef}>
          <button type="button" className="mobile-more" aria-expanded={moreOpen} aria-controls="mobile-more-panel" aria-pressed={moreActive} onClick={() => setMoreOpen(open => !open)}>
            <SectionIcon name="more"/><span>More</span>
          </button>
          {moreOpen && <div className="mobile-more-panel" id="mobile-more-panel" aria-label="More screens">{desktopMoreItems.map(item => link(item, "mobile-more-link"))}</div>}
        </div>
        <a className="mobile-settings-icon" href="#settings" aria-label="Settings" title="Settings" aria-current={active === "settings" ? "page" : undefined} onClick={() => setMoreOpen(false)}><SectionIcon name={settingsItem.icon}/></a>
      </nav>
    </aside>
  );
}
