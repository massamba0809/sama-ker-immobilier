import { useMutation, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/hooks/queries";
import { api } from "@/lib/api";

/** Force une nouvelle vérification réelle des intégrations (contourne le cache serveur de 20 s). */
export function useRecheckIntegrations() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.integrations(true),
    onSuccess: (data) => qc.setQueryData(qk.integrations, data),
  });
}
