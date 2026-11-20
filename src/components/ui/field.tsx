"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Check, Search } from "lucide-react";

function join(...parts: (string | false | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

interface FieldShellProps {
  label?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ label, required, hint, error, htmlFor, children, className }: FieldShellProps) {
  return (
    <div className={join("ui-field", className)}>
      {label && (
        <label className="ui-label" htmlFor={htmlFor}>
          {label}
          {required && <span className="ui-label__req" aria-hidden>*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="ui-error" role="alert">{error}</p>
      ) : hint ? (
        <p className="ui-hint">{hint}</p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, required, className, containerClassName, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <Field label={label} required={required} hint={hint} error={error} htmlFor={inputId} className={containerClassName}>
      <input
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        className={join("ui-input", className)}
        {...rest}
      />
    </Field>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, required, className, containerClassName, id, rows = 4, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <Field label={label} required={required} hint={hint} error={error} htmlFor={inputId} className={containerClassName}>
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        className={join("ui-textarea", className)}
        {...rest}
      />
    </Field>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, required, className, containerClassName, id, children, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <Field label={label} required={required} hint={hint} error={error} htmlFor={inputId} className={containerClassName}>
      <select
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        className={join("ui-select", className)}
        {...rest}
      >
        {children}
      </select>
    </Field>
  );
});

export interface SearchInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { label, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <div className="ui-search">
      <Search size={16} className="ui-search__icon" aria-hidden />
      <input
        ref={ref}
        id={inputId}
        type="search"
        aria-label={label}
        className={join("ui-input", className)}
        {...rest}
      />
    </div>
  );
});

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
  variant?: "checkbox" | "radio";
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, variant = "checkbox", className, ...rest },
  ref,
) {
  return (
    <label className={join("ui-check", variant === "radio" && "ui-check--radio", className)}>
      <input ref={ref} type={variant} {...rest} />
      <span className="ui-check__box" aria-hidden>
        {variant === "checkbox" ? <Check size={13} strokeWidth={3.5} /> : <span className="block h-2 w-2 rounded-full bg-current" />}
      </span>
      <span>{label}</span>
    </label>
  );
});

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  { label, className, ...rest },
  ref,
) {
  return (
    <label className={join("ui-switch", className)}>
      <input ref={ref} type="checkbox" role="switch" {...rest} />
      <span className="ui-switch__track" aria-hidden />
      <span>{label}</span>
    </label>
  );
});
