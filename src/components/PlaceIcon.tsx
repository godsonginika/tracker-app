import type { SVGProps } from "react";

export const PLACE_ICONS = ["bank", "piggy", "wallet", "cash", "card", "phone", "home", "chart", "lock"] as const;
export type PlaceIconName = (typeof PLACE_ICONS)[number];
export const PLACE_ICON_LABELS: Record<PlaceIconName, string> = {
  bank: "Bank", piggy: "Piggy bank", wallet: "Wallet", cash: "Cash", card: "Card", phone: "Mobile app", home: "Home", chart: "Investment", lock: "Locked savings",
};

/** Picks a sensible icon from a savings place's name (used until the user chooses one). */
export function suggestPlaceIcon(name: string): PlaceIconName {
  const n = name.toLowerCase();
  if (/piggy|cowry|esusu|thrift|ajo/.test(n)) return "piggy";
  if (/risevest|bamboo|chaka|trove|invest|stock|mutual|fund|t-?bill|bond|crypto|binance/.test(n)) return "chart";
  if (/safelock|vault|lock|fixed|target/.test(n)) return "lock";
  if (/wallet|opay|palmpay|moniepoint|kuda|paga|paypal|wise|domiciliary|dollar/.test(n)) return "wallet";
  if (/cash|home safe|under the/.test(n)) return "cash";
  if (/card|visa|master/.test(n)) return "card";
  if (/app|mobile|ussd/.test(n)) return "phone";
  if (/house|home|rent|mortgage/.test(n)) return "home";
  return "bank";
}

export function PlaceIcon({ name, ...props }: SVGProps<SVGSVGElement> & { name?: string }) {
  const common = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const, focusable: false, ...props };
  switch (name) {
    case "piggy":
      return <svg {...common}><path d="M19 12.5c0-3.4-3.1-6-7-6s-7 2.6-7 6c0 1.9 1 3.500 2.500 4.600V19h3v-1.500h3V19h3v-1.900c1.300-.900 2.200-2.200 2.400-3.600H21v-3h-2.200"/><path d="M9.500 9.500h3.500"/><path d="M15.500 11.500h.01"/><path d="M5.500 10.500c-1 0-2 .6-2 1.800"/></svg>;
    case "wallet":
      return <svg {...common}><path d="M3 7a2 2 0 0 1 2-2h12v3"/><path d="M3 7v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-1Z"/><circle cx="16.500" cy="14" r="1.100"/></svg>;
    case "cash":
      return <svg {...common}><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.600"/><path d="M6 12h.01M18 12h.01"/></svg>;
    case "card":
      return <svg {...common}><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>;
    case "phone":
      return <svg {...common}><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>;
    case "home":
      return <svg {...common}><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>;
    case "chart":
      return <svg {...common}><path d="M4 19V5M4 19h16"/><path d="m8 15 3-4 3 2 5-6"/></svg>;
    case "lock":
      return <svg {...common}><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>;
    default:
      return <svg {...common}><path d="m3 9 9-6 9 6M5 10v8m5-8v8m4-8v8m5-8v8M3 20h18"/></svg>;
  }
}
