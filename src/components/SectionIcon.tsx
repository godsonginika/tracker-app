import type { SVGProps } from "react";

export type SectionIconName = "overview" | "transactions" | "goals" | "reports" | "insights" | "accounts" | "budgets" | "settings" | "more";

type IconProps = SVGProps<SVGSVGElement> & { name: SectionIconName };

/** Small, consistent inline icon set shared by the React application shell. */
export function SectionIcon({ name, ...props }: IconProps) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    focusable: false,
    ...props,
  };

  switch (name) {
    case "overview":
      return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>;
    case "transactions":
      return <svg {...common}><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>;
    case "goals":
      return <svg {...common}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/></svg>;
    case "reports":
      return <svg {...common}><path d="M4 19V5M4 19h17M8 15l3-4 3 2 5-7"/></svg>;
    case "insights":
      return <svg {...common}><path d="M3 3v18h18M7 14l4-4 3 3 6-7M16 6h4v4"/></svg>;
    case "accounts":
      return <svg {...common}><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>;
    case "budgets":
      return <svg {...common}><path d="M4 19V5M4 19h17"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect x="13" y="9" width="3" height="8" rx="1"/><rect x="19" y="6" width="2" height="11" rx="1"/></svg>;
    case "settings":
      return <svg {...common} viewBox="0 0 24 24" fill="currentColor" stroke="none"><path fillRule="evenodd" d="M9.35 1.5h5.3l.72 2.63c.55.2 1.06.5 1.53.88l2.58-.86 2.65 4.6-1.87 1.82c.1.57.1 1.16 0 1.73l1.87 1.82-2.65 4.6-2.58-.86c-.47.38-.98.68-1.53.88l-.72 2.63h-5.3l-.72-2.63a7.9 7.9 0 0 1-1.53-.88l-2.58.86-2.65-4.6 1.87-1.82a7 7 0 0 1 0-1.73L1.87 8.75l2.65-4.6 2.58.86c.47-.38.98-.68 1.53-.88L9.35 1.5ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" clipRule="evenodd"/></svg>;
    case "more":
      return <svg {...common}><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>;
  }
}
