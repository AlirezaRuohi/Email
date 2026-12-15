import React from "react";
import { motion } from "framer-motion";

interface FloatingInputProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  label: string;
  value: string;
  type?: string;
  autoComplete?: string;
  disabled?: boolean;
  isFocused: boolean;
  hasWarning: boolean;
  icon: React.ReactNode;
  trailingAction?: React.ReactNode;
  onFocus: () => void;
  onBlur: () => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const FloatingInput: React.FC<FloatingInputProps> = ({
  inputRef,
  label,
  value,
  type = "text",
  autoComplete,
  disabled = false,
  isFocused,
  hasWarning,
  icon,
  trailingAction,
  onFocus,
  onBlur,
  onChange,
}) => {
  const isFloated = isFocused || value.length > 0;

  return (
    <div
      className={`utl-floating-box ${
        isFocused ? "utl-floating-box--focused" : ""
      } ${hasWarning ? "utl-floating-box--warning" : ""}`}
    >
      {icon}
      <span
        aria-hidden="true"
        className={`utl-floating-label ${
          isFloated ? "utl-floating-label--active" : ""
        }`}
      >
        {label}
      </span>
      <input
        ref={inputRef}
        type={type}
        autoComplete={autoComplete}
        dir="ltr"
        value={value}
        aria-label={label}
        disabled={disabled}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={onChange}
        className={`utl-input ${trailingAction ? "utl-input--password" : ""}`}
      />
      {trailingAction}
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ scaleX: isFocused ? 1 : 0, opacity: isFocused ? 1 : 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className={`utl-floating-underline ${
          hasWarning ? "utl-floating-underline--warning" : ""
        }`}
      />
    </div>
  );
};