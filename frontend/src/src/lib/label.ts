import type { MessageKey } from "@/i18n/locales/en";
import { providerById, type ProviderId } from "./providers";

type T = (k: MessageKey, v?: Record<string, string | number>) => string;

/** Brand names stay as-is; only "Custom" is translated. */
export const providerLabel = (id: ProviderId, t: T) => (id === "custom" ? t("prov.custom") : providerById(id).name);
