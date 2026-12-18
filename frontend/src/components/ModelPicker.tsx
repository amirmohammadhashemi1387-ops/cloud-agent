import { useMemo } from "react";
import { useI18n } from "@/i18n";
import { providerLabel } from "@/lib/label";
import { isChatCompatibleModel } from "@/lib/providers";
import { hrefFor } from "@/lib/route";
import { useSession } from "@/store/session";
import { Icon } from "./Icon";
import { Popover } from "./Popover";

/** Chat model selector: tested-healthy models first, plus the manually chosen one if it hasn't been tested. */
export function ModelPicker() {
  const { t } = useI18n();
  const { state, healthyModels, setActive } = useSession();
  const active = state.active;
  const activeChatModel = active && isChatCompatibleModel(active.model) ? active : null;

  const activeIsHealthy = !!activeChatModel && healthyModels.some((m) => m.providerId === activeChatModel.providerId && m.model === activeChatModel.model);
  const keyMissing = (id: string) => {
    const provider = state.providers[id as keyof typeof state.providers];
    return !provider?.apiKey.trim();
  };

  const label = useMemo(
    () => (activeChatModel ? activeChatModel.model : t("chat.modelNone")),
    [activeChatModel, t],
  );

  return (
    <Popover
      placement="top"
      align="start"
      triggerLabel={`${t("chat.model")}: ${activeChatModel ? `${providerLabel(activeChatModel.providerId, t)} ${activeChatModel.model}` : t("chat.modelNone")}`}
      triggerClassName="btn btn-sm model-picker-trigger min-w-0 max-w-[62vw] sm:max-w-[320px]"
      panelClassName="w-[min(92vw,360px)]"
      trigger={
        <>
          <span className="dot" data-tone={activeIsHealthy ? "ok" : undefined} />
          <span className="mono ltr-text truncate">{label}</span>
          <Icon name="chevronDown" size={15} />
        </>
      }
    >
      {({ close }) => (
        <div>
          <div className="scroll-y max-h-72 p-1.5">
            {healthyModels.length > 0 && (
              <>
                <div className="px-2.5 pb-1 pt-1.5 text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
                  {t("chat.healthy")}
                </div>
                {healthyModels.map((m) => {
                  const selected = active?.providerId === m.providerId && active.model === m.model;
                  return (
                    <button
                      key={`${m.providerId}::${m.model}`}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      className="menu-item"
                      onClick={() => { setActive(m.providerId, m.model); close(); }}
                    >
                      <span className="dot" data-tone="ok" />
                      <span className="min-w-0 flex-1">
                        <span className="mono ltr-text block truncate">{m.model}</span>
                        <span className="block text-[12px]" style={{ color: "var(--fg-subtle)" }}>
                          {providerLabel(m.providerId, t)}{keyMissing(m.providerId) ? ` · ${t("chat.keyMissing")}` : ""}
                        </span>
                      </span>
                      {selected && <Icon name="check" size={16} style={{ color: "var(--accent-text)" }} />}
                    </button>
                  );
                })}
              </>
            )}
            {activeChatModel && !activeIsHealthy && (
              <>
                <div className="px-2.5 pb-1 pt-2 text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
                  {t("chat.untested")}
                </div>
                <button type="button" role="menuitemradio" aria-checked className="menu-item" onClick={close}>
                  <span className="dot" />
                  <span className="min-w-0 flex-1">
                    <span className="mono ltr-text block truncate">{activeChatModel.model}</span>
                    <span className="block text-[12px]" style={{ color: "var(--fg-subtle)" }}>
                      {providerLabel(activeChatModel.providerId, t)}{keyMissing(activeChatModel.providerId) ? ` · ${t("chat.keyMissing")}` : ""}
                    </span>
                  </span>
                  <Icon name="check" size={16} style={{ color: "var(--accent-text)" }} />
                </button>
              </>
            )}
            {!activeChatModel && healthyModels.length === 0 && (
              <p className="px-3 py-4 text-[13px]" style={{ color: "var(--fg-muted)" }}>{t("chat.noModel")}</p>
            )}
          </div>
          <div className="hairline-top p-1.5">
            <a role="menuitem" href={hrefFor("providers")} className="menu-item no-underline" onClick={close} style={{ color: "var(--fg)" }}>
              <Icon name="plug" size={16} />
              <span className="flex-1">{t("chat.manage")}</span>
              <Icon name="chevronRight" size={15} directional />
            </a>
          </div>
        </div>
      )}
    </Popover>
  );
}
