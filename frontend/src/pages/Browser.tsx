import { useI18n } from "@/i18n";
import { Icon } from "@/components/Icon";
import { Page, PageHeader } from "@/components/ui";
import { hrefFor } from "@/lib/route";

export default function Browser() {
  const { t } = useI18n();

  return (
    <Page>
      <PageHeader title={t("browser.title")} subtitle={t("browser.subtitle")} />
      <section className="panel mx-auto grid max-w-2xl gap-4 p-5 sm:p-7" aria-labelledby="browser-unavailable-title">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl" style={{ background: "var(--warn-soft, var(--accent-soft))", color: "var(--accent-text)" }}>
            <Icon name="shield" size={22} />
          </span>
          <div className="min-w-0">
            <h2 id="browser-unavailable-title" className="text-[17px] font-semibold">{t("browser.disabledTitle")}</h2>
            <p className="mt-1 text-[14px] leading-7" style={{ color: "var(--fg-muted)" }}>{t("browser.disabledBody")}</p>
          </div>
        </div>
        <div className="rounded-xl border p-3 text-[13px] leading-6" style={{ borderColor: "var(--line)", background: "var(--bg-sunken)", color: "var(--fg-muted)" }}>
          <Icon name="info" size={15} className="me-1 inline-block" />
          {t("browser.disabledNote")}
        </div>
        <div>
          <a href={hrefFor("chat")} className="btn btn-primary inline-flex items-center gap-2">
            <Icon name="chat" size={16} /> {t("browser.goChat")}
          </a>
        </div>
      </section>
    </Page>
  );
}
