import { Component, type ErrorInfo, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";

function Fallback() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div role="alert" className="panel max-w-md p-6 text-center">
        <Icon name="alert" size={28} style={{ color: "var(--danger)", margin: "0 auto" }} />
        <h1 className="mt-3 text-lg font-semibold">{t("err.pageTitle")}</h1>
        <p className="mt-2 text-[14px]" style={{ color: "var(--fg-muted)" }}>{t("err.pageBody")}</p>
        <button type="button" className="btn btn-primary mt-5" onClick={() => location.reload()}>
          <Icon name="refresh" size={16} /> {t("err.reload")}
        </button>
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // Class name + component stack only: no request data, so no secrets can leak.
    console.error("UI error:", error.name, info.componentStack?.split("\n")[1]?.trim());
  }
  render() { return this.state.failed ? <Fallback /> : this.props.children; }
}
