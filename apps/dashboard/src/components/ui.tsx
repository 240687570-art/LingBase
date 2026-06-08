/**
 * LingBase 现代化UI组件 - React实现
 */

import React from "react";
import "./ui.css";

// ==================== Button 按钮组件 ====================

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: boolean;
  loading?: boolean;
}

export const LBButton: React.FC<ButtonProps> = ({
  children,
  variant = "primary",
  size = "md",
  icon = false,
  loading = false,
  className = "",
  disabled,
  ...props
}) => {
  const classes = [
    "lb-btn",
    `lb-btn-${variant}`,
    `lb-btn-${size}`,
    icon ? "lb-btn-icon" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button className={classes} disabled={disabled || loading} {...props}>
      {loading && <div className="lb-spinner lb-spinner-sm" />}
      {children}
    </button>
  );
};

// ==================== Card 卡片组件 ====================

interface CardProps {
  children: React.ReactNode;
  variant?: "default" | "flat" | "raised" | "accent";
  className?: string;
  onClick?: () => void;
}

export const LBCard: React.FC<CardProps> = ({
  children,
  variant = "default",
  className = "",
  onClick,
}) => {
  const classes = [
    "lb-card",
    variant !== "default" ? `lb-card-${variant}` : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} onClick={onClick}>
      {children}
    </div>
  );
};

// ==================== Input 输入框组件 ====================

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const LBInput: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  className = "",
  id,
  ...props
}) => {
  const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <div className="lb-input-group">
      {label && (
        <label htmlFor={inputId} className="lb-label">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`lb-input ${error ? "lb-input-error" : ""} ${className}`}
        {...props}
      />
      {error ? (
        <span className="lb-input-error-text">{error}</span>
      ) : helperText ? (
        <span className="lb-input-helper">{helperText}</span>
      ) : null}
    </div>
  );
};

// ==================== Badge 徽章组件 ====================

interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "accent" | "success" | "warning" | "danger" | "info";
  className?: string;
}

export const LBBadge: React.FC<BadgeProps> = ({
  children,
  variant = "default",
  className = ""
}) => {
  const classes = [`lb-badge lb-badge-${variant}`, className]
    .filter(Boolean)
    .join(" ");

  return <span className={classes}>{children}</span>;
};

// ==================== Alert 提示框组件 ====================

interface AlertProps {
  children: React.ReactNode;
  variant?: "success" | "warning" | "danger" | "info";
  title?: string;
  className?: string;
}

export const LBAlert: React.FC<AlertProps> = ({
  children,
  variant = "info",
  title,
  className = ""
}) => {
  const classes = [`lb-alert lb-alert-${variant}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes}>
      <div>
        {title && <div className="lb-alert-title">{title}</div>}
        <div className="lb-alert-message">{children}</div>
      </div>
    </div>
  );
};

// ==================== Avatar 头像组件 ====================

interface AvatarProps {
  src?: string;
  alt?: string;
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export const LBAvatar: React.FC<AvatarProps> = ({
  src,
  alt,
  name,
  size = "md",
  className = ""
}) => {
  const classes = [`lb-avatar lb-avatar-${size}`, className]
    .filter(Boolean)
    .join(" ");

  const initials = name
    ? name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
    : "?";

  return (
    <div className={classes}>
      {src ? <img src={src} alt={alt || name} /> : initials}
    </div>
  );
};

// ==================== Skeleton 骨架屏组件 ====================

interface SkeletonProps {
  variant?: "text" | "title" | "avatar" | "circle" | "rect";
  width?: string | number;
  height?: string | number;
  className?: string;
}

export const LBSkeleton: React.FC<SkeletonProps> = ({
  variant = "text",
  width,
  height,
  className = ""
}) => {
  const baseClass =
    variant === "text"
      ? "lb-skeleton lb-skeleton-text"
      : variant === "title"
        ? "lb-skeleton lb-skeleton-title"
        : variant === "avatar" || variant === "circle"
          ? "lb-skeleton lb-skeleton-avatar"
          : "lb-skeleton";

  const classes = [baseClass, className].filter(Boolean).join(" ");

  const style: React.CSSProperties = {};
  if (width) style.width = typeof width === "number" ? `${width}px` : width;
  if (height) style.height = typeof height === "number" ? `${height}px` : height;

  return <div className={classes} style={style} />;
};

// ==================== Divider 分割线组件 ====================

interface DividerProps {
  orientation?: "horizontal" | "vertical";
  className?: string;
}

export const LBDivider: React.FC<DividerProps> = ({
  orientation = "horizontal",
  className = ""
}) => {
  const classes = [
    orientation === "vertical" ? "lb-divider-vertical" : "lb-divider",
    className
  ]
    .filter(Boolean)
    .join(" ");

  return <hr className={classes} />;
};

// ==================== Empty State 空状态组件 ====================

interface EmptyProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const LBEmpty: React.FC<EmptyProps> = ({
  icon,
  title,
  description,
  action,
  className = ""
}) => {
  return (
    <div className={`lb-empty ${className}`}>
      {icon && <div className="lb-empty-icon">{icon}</div>}
      <div className="lb-empty-title">{title}</div>
      {description && <div className="lb-empty-description">{description}</div>}
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  );
};

// ==================== Spinner 加载动画组件 ====================

interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export const LBSpinner: React.FC<SpinnerProps> = ({
  size = "md",
  className = ""
}) => {
  const classes = [`lb-spinner lb-spinner-${size}`, className]
    .filter(Boolean)
    .join(" ");

  return <div className={classes} />;
};

// ==================== Tooltip 提示组件 ====================

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  className?: string;
}

export const LBTooltip: React.FC<TooltipProps> = ({
  content,
  children,
  className = ""
}) => {
  return (
    <span className={`lb-tooltip ${className}`} data-tooltip={content}>
      {children}
    </span>
  );
};

