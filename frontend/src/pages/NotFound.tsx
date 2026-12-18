import { useI18n } from "@/i18n";
import { Icon } from "@/components/Icon";
import { Page } from "@/components/ui";
import { hrefFor } from "@/lib/route";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <Page>
      <div className="flex flex-col items-center py-16 text-center">
        <span className="num text-[56px] font-semibold leading-none" style={{ color: "var(--line-strong)" }} aria-hidden="true">404</span>
        <h1 className="mt-4 text-[22px] font-semibold">{t("err.404Title")}</h1>
        <p className="mt-2 text-[14.5px]" style={{ color: "var(--fg-muted)" }}>{t("err.404Body")}</p>
        <a href={hrefFor("home")} className="btn btn-primary mt-6">
          <Icon name="home" size={16} /> {t("err.home")}
        </a>
      </div>
    </Page>
  );
}
