import type { ReactNode } from "react";
import { cx } from "../cx.ts";
import "./Button.css";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

interface ButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "md" | "sm";
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  type?: "button" | "submit";
  form?: string;
  className?: string;
  onClick?: () => void;
  "aria-describedby"?: string;
}

export function Button({
  children,
  variant = "secondary",
  size = "md",
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  type = "button",
  className,
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx("btn", `btn--${variant}`, `btn--${size}`, fullWidth && "btn--full", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={onClick}
      {...rest}
    >
      {loading ? (
        <span className="btn__spinner" aria-hidden="true" />
      ) : icon ? (
        <span className="btn__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}

interface IconButtonProps {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  className?: string;
}

/** Botão só com ícone: alvo de toque de 44px e nome acessível obrigatório. */
export function IconButton({ label, icon, onClick, className }: IconButtonProps) {
  return (
    <button type="button" className={cx("icon-btn", className)} aria-label={label} title={label} onClick={onClick}>
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}

/** Link só com ícone (navegação), mesma aparência do IconButton. */
export function IconLink({ label, icon, href }: { label: string; icon: ReactNode; href: string }) {
  return (
    <a className="icon-btn" href={href} aria-label={label} title={label}>
      <span aria-hidden="true">{icon}</span>
    </a>
  );
}

interface LinkButtonProps {
  href: string;
  children: ReactNode;
  icon?: ReactNode;
  variant?: ButtonVariant;
}

/** Link com aparência de botão (navegação, não ação). */
export function LinkButton({ href, children, icon, variant = "secondary" }: LinkButtonProps) {
  return (
    <a href={href} className={cx("btn", `btn--${variant}`, "btn--md")}>
      {icon ? (
        <span className="btn__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </a>
  );
}
