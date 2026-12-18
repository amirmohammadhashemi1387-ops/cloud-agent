import { useState } from "react";
import { useI18n } from "@/i18n";
import { useStaggerReveal } from "@/anim/anime";
import { Dialog } from "@/components/Dialog";
import { Icon } from "@/components/Icon";
import { LanguageList, ThemeList } from "@/components/Pickers";
import { Page, PageHeader } from "@/components/ui";
import { useSession } from "@/store/session";

function Section({ title, desc, children, id }: { title: string; desc?: string; children: React.ReactNode; id: string }) {
  return (
    <section className="panel p-4 sm:p-5" data-reveal aria-labelledby={id}>
      <h2 id={id} className="text-[16px] font-semibold">{title}</h2>
      {desc && <p className="mb-4 mt-1 text-[13.5px]" style={{ color: "var(--fg-muted)" }}>{desc}</p>}
      {children}
    </section>
  );
}

export default function Settings() {
  const { t } = useI18n();
  const s = useSession();
  const root = useStaggerReveal<HTMLDivElement>();
  const [confirm, setConfirm] = useState(false);
  const [cleared, setCleared] = useState(false);

  return (
    <Page wide>
      <div ref={root} className="mx-auto max-w-4xl">
        <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
        <div className="grid gap-6">
          <Section id="s-lang" title={t("settings.language")} desc={t("settings.languageDesc")}>
            <LanguageList variant="grid" />
          </Section>

          <Section id="s-theme" title={t("settings.theme")} desc={t("settings.themeDesc")}>
            <ThemeList variant="grid" />
            <p className="hint mt-3">{t("settings.motion")}</p>
          </Section>

          <Section id="s-session" title={t("settings.session")} desc={t("settings.sessionDesc")}>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-danger" onClick={() => { setCleared(false); setConfirm(true); }}>
                <Icon name="trash" size={16} /> {t("settings.clear")}
              </button>
              <span role="status" aria-live="polite" className="flex items-center gap-1.5 text-[13.5px]" style={{ color: "var(--ok)" }}>
                {cleared && <><Icon name="check" size={16} /> {t("settings.cleared")}</>}
              </span>
            </div>
          </Section>
        </div>
      </div>

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("settings.clearTitle")}
        description={t("settings.clearBody")}
        actions={
          <>
            <button type="button" className="btn" data-autofocus onClick={() => setConfirm(false)}>{t("common.cancel")}</button>
            <button type="button" className="btn btn-danger" onClick={() => { s.clearSession(); setConfirm(false); setCleared(true); }}>
              {t("settings.clear")}
            </button>
          </>
        }
      />
    </Page>
  );
}
