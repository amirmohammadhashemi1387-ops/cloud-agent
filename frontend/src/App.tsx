import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { I18nProvider, useI18n } from "@/i18n";
import { ThemeProvider } from "@/theme";
import { SessionProvider } from "@/store/session";
import { HealthProvider } from "@/store/health";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { NAV, Shell } from "@/components/Shell";
import { useRoute } from "@/lib/route";
import Home from "@/pages/Home";
import Browser from "@/pages/Browser";
import Chat from "@/pages/Chat";
import Providers from "@/pages/Providers";
import Files from "@/pages/Files";
import Settings from "@/pages/Settings";
import Logs from "@/pages/Logs";
import NotFound from "@/pages/NotFound";

function Router() {
  const { t } = useI18n();
  const [route] = useRoute();
  const title = route === "notfound" ? t("err.404Title") : t(NAV[route].label);

  useEffect(() => {
    document.title = route === "home" ? t("app.name") : `${title} · ${t("app.name")}`;
  }, [route, title, t]);

  return (
    <Shell route={route} title={title}>
      {route === "home" && <Home />}
      {route === "browser" && <Browser />}
      {route === "chat" && <Chat />}
      {route === "providers" && <Providers />}
      {route === "files" && <Files />}
      {route === "settings" && <Settings />}
      {route === "logs" && <Logs />}
      {route === "notfound" && <NotFound />}
    </Shell>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <ErrorBoundary>
          {/* "user": Motion drops transform/layout animations when the OS asks for reduced motion */}
          <MotionConfig reducedMotion="user">
            <SessionProvider>
              <HealthProvider>
                <Router />
              </HealthProvider>
            </SessionProvider>
          </MotionConfig>
        </ErrorBoundary>
      </ThemeProvider>
    </I18nProvider>
  );
}
