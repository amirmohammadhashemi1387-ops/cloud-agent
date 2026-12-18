import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { checkHealth } from "@/lib/api";

export type ServiceStatus = "checking" | "online" | "offline" | "unconfigured";

interface HealthValue {
  gateway: ServiceStatus;
  agent: ServiceStatus;
  ms: number | null;
  recheck: () => void;
}

const HealthContext = createContext<HealthValue | null>(null);

/**
 * Probes GET /api/health once (and on reconnect / manual recheck).
 * - Any HTTP answer from the Worker means the gateway is up.
 * - 200 means the Railway agent API answered with the shared secret accepted.
 * - 503 means the Worker or backend secret/URL isn't configured.
 */
export function HealthProvider({ children }: { children: ReactNode }) {
  const [gateway, setGateway] = useState<ServiceStatus>("checking");
  const [agent, setAgent] = useState<ServiceStatus>("checking");
  const [ms, setMs] = useState<number | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  const recheck = useCallback(() => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setGateway("checking");
    setAgent("checking");
    checkHealth(c.signal)
      .then((r) => {
        if (c.signal.aborted) return;
        setMs(r.ok ? r.ms : null);
        if (r.ok) { setGateway("online"); setAgent("online"); }
        else if (r.status === 503) { setGateway("online"); setAgent("unconfigured"); }
        else if (r.status === 0) { setGateway("offline"); setAgent("offline"); }
        else { setGateway("online"); setAgent("offline"); }
      })
      .catch(() => { /* aborted by a newer check */ });
  }, []);

  useEffect(() => {
    recheck();
    window.addEventListener("online", recheck);
    return () => { window.removeEventListener("online", recheck); ctrl.current?.abort(); };
  }, [recheck]);

  const value = useMemo(() => ({ gateway, agent, ms, recheck }), [gateway, agent, ms, recheck]);
  return <HealthContext.Provider value={value}>{children}</HealthContext.Provider>;
}

export function useHealth(): HealthValue {
  const ctx = useContext(HealthContext);
  if (!ctx) throw new Error("useHealth must be used inside HealthProvider");
  return ctx;
}
