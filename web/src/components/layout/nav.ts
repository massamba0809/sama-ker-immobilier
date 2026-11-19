import { Building2, CalendarDays, Gauge, Inbox, LayoutDashboard, Settings, ShieldCheck, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  short: string;
  icon: LucideIcon;
  badge?: "approvals";
}

export const NAV: NavItem[] = [
  { to: "/", label: "Tableau de bord", short: "Accueil", icon: LayoutDashboard },
  { to: "/emails", label: "Emails", short: "Emails", icon: Inbox },
  { to: "/biens", label: "Biens immobiliers", short: "Biens", icon: Building2 },
  { to: "/calendrier", label: "Calendrier", short: "Agenda", icon: CalendarDays },
  { to: "/validations", label: "Validations", short: "Valider", icon: ShieldCheck, badge: "approvals" },
  { to: "/monitoring", label: "Agent Monitoring", short: "Suivi", icon: Gauge },
  { to: "/parametres", label: "Paramètres", short: "Réglages", icon: Settings },
];

export const MOBILE_NAV = ["/", "/emails", "/validations", "/calendrier", "/monitoring"];
