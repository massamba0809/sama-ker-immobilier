import { Compass } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/ui/States";

export default function NotFound() {
  return (
    <EmptyState
      icon={<Compass className="size-5" />}
      title="Page introuvable"
      body="Cette adresse ne correspond à aucune page de la supervision."
      action={<Link to="/" className="text-[13px] font-medium text-navy hover:underline">Retour au tableau de bord</Link>}
    />
  );
}
