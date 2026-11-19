import { CheckCheck, Forward, Hourglass, Inbox, type LucideIcon } from "lucide-react";
import type { EmailFolder } from "@/lib/types";

export const FOLDERS: Array<{ value: EmailFolder; label: string; short: string; icon: LucideIcon; hint: string }> = [
  { value: "inbox", label: "À traiter", short: "À traiter", icon: Inbox, hint: "Libellé Gmail « à traiter »" },
  { value: "pending", label: "En attente de validation", short: "En attente", icon: Hourglass, hint: "Une action attend un conseiller" },
  { value: "processed", label: "Traités / répondu", short: "Traités", icon: CheckCheck, hint: "Réponse envoyée après validation" },
  { value: "escalated", label: "Transmis à un conseiller", short: "Transmis", icon: Forward, hint: "Hors périmètre ou suspect" },
];

export const isFolder = (v: string | null): v is EmailFolder => FOLDERS.some((f) => f.value === v);
