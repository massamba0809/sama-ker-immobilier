import { RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "react-router";
import { EmailList } from "@/components/emails/EmailList";
import { FolderList, FolderTabs } from "@/components/emails/FolderNav";
import { FOLDERS, isFolder } from "@/components/emails/folders";
import { ThreadDetail } from "@/components/emails/ThreadDetail";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useProcessInbox } from "@/hooks/useAgentJobs";
import { ease } from "@/lib/motion";
import type { EmailFolder } from "@/lib/types";

export default function Emails() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("folder");
  const folder: EmailFolder = isFolder(raw) ? raw : "inbox";
  const thread = params.get("thread");
  const wide = useMediaQuery("(min-width: 1280px)");
  const twoCols = useMediaQuery("(min-width: 768px)");
  const process = useProcessInbox();

  const update = (next: { folder?: EmailFolder; thread?: string | null }) => {
    const p = new URLSearchParams(params);
    if (next.folder) p.set("folder", next.folder);
    if (next.thread !== undefined) {
      if (next.thread) p.set("thread", next.thread);
      else p.delete("thread");
    }
    setParams(p, { replace: next.folder !== undefined });
  };

  const header = (
    <PageHeader
      eyebrow="Gmail · compte de l'agence"
      title="Emails"
      subtitle="Les demandes reçues, classées par les libellés que pose l'agent, avec ce qu'il en a réellement fait."
      actions={
        <Button variant="primary" loading={process.isPending} onClick={() => process.mutate()}>
          {!process.isPending && <RefreshCw className="size-4" />}
          {process.isPending ? "Traitement en cours…" : "Traiter la boîte maintenant"}
        </Button>
      }
    />
  );

  const list = <EmailList folder={folder} selected={thread} onSelect={(t) => update({ thread: t })} />;
  const folderLabel = FOLDERS.find((f) => f.value === folder)?.label;

  // Mobile : liste, ou détail plein écran avec retour
  if (!twoCols) {
    return (
      <div>
        {header}
        <AnimatePresence mode="wait" initial={false}>
          {thread ? (
            <motion.div key="detail" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.28, ease }} className="card overflow-hidden">
              <ThreadDetail threadId={thread} onBack={() => update({ thread: null })} />
            </motion.div>
          ) : (
            <motion.div key="list" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} transition={{ duration: 0.28, ease }} className="space-y-3">
              <FolderTabs value={folder} onChange={(f) => update({ folder: f })} />
              <div className="card overflow-hidden">{list}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div>
      {header}
      {!wide && (
        <div className="mb-3">
          <FolderTabs value={folder} onChange={(f) => update({ folder: f })} />
        </div>
      )}
      <div className="card grid h-[calc(100dvh-230px)] min-h-[540px] overflow-hidden xl:grid-cols-[220px_360px_minmax(0,1fr)] md:grid-cols-[320px_minmax(0,1fr)]">
        {wide && (
          <aside className="scroll-thin overflow-y-auto border-r border-line bg-paper">
            <FolderList value={folder} onChange={(f) => update({ folder: f })} />
          </aside>
        )}
        <section aria-label={folderLabel} className="scroll-thin min-w-0 overflow-y-auto border-r border-line">
          <div className="sticky top-0 z-[1] border-b border-line bg-paper/95 px-4 py-3 backdrop-blur">
            <p className="text-[13px] font-semibold text-ink">{folderLabel}</p>
          </div>
          {list}
        </section>
        <section aria-label="Détail du fil" className="scroll-thin min-w-0 overflow-y-auto bg-warm/40">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={thread ?? "none"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="h-full">
              <ThreadDetail threadId={thread} />
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
