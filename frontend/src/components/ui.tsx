import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3" data-reveal>
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.01em] sm:text-[26px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[14.5px]" style={{ color: "var(--fg-muted)" }}>{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="error-text" role="alert">
      <Icon name="alert" size={15} style={{ marginTop: 2 }} />
      <span>{children}</span>
    </p>
  );
}

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={`mx-auto w-full min-w-0 max-w-full overflow-x-clip px-4 py-6 sm:px-6 sm:py-8 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>{children}</div>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <span className="css-spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}
