"use client";

import { type FormEvent, useId, useState } from "react";
import styles from "./portal.module.css";

export type FieldDef = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "date" | "textarea" | "select" | "checkbox";
  options?: { value: string; label: string }[];
  suggestions?: string[];
  required?: boolean;
  maxLength?: number;
  wide?: boolean;
  hint?: string;
};

export type FormValues = Record<string, string | boolean>;

export function RecordForm({
  title,
  description,
  fields,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  title: string;
  description?: string;
  fields: FieldDef[];
  initial: FormValues;
  submitLabel: string;
  onSubmit: (values: FormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [values, setValues] = useState<FormValues>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSubmit(values);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Couldn’t save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={handleSubmit}>
      <h2>{title}</h2>
      {description && <p className={styles.muted}>{description}</p>}
      <div className={styles.formGrid}>
        {fields.map((field) => {
          const id = `${idPrefix}-${field.name}`;
          const value = values[field.name];
          const className = `${styles.field} ${field.wide ? styles.fieldWide : ""}`;
          const label = `${field.label}${field.required ? " *" : ""}`;

          if (field.type === "checkbox") {
            return (
              <label key={field.name} className={`${styles.checkboxField} ${field.wide ? styles.fieldWide : ""}`}>
                <input
                  type="checkbox"
                  checked={value === true}
                  onChange={(e) => setValues({ ...values, [field.name]: e.target.checked })}
                />
                <span>{field.label}</span>
              </label>
            );
          }

          return (
            <label key={field.name} className={className} htmlFor={id}>
              <span>{label}</span>
              {field.type === "textarea" ? (
                <textarea
                  id={id}
                  rows={2}
                  required={field.required}
                  maxLength={field.maxLength}
                  value={String(value ?? "")}
                  onChange={(e) => setValues({ ...values, [field.name]: e.target.value })}
                />
              ) : field.type === "select" ? (
                <select
                  id={id}
                  required={field.required}
                  value={String(value ?? "")}
                  onChange={(e) => setValues({ ...values, [field.name]: e.target.value })}
                >
                  {field.options?.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input
                    id={id}
                    type={field.type ?? "text"}
                    required={field.required}
                    maxLength={field.maxLength}
                    list={field.suggestions ? `${id}-list` : undefined}
                    value={String(value ?? "")}
                    onChange={(e) => setValues({ ...values, [field.name]: e.target.value })}
                  />
                  {field.suggestions && (
                    <datalist id={`${id}-list`}>
                      {field.suggestions.map((suggestion) => (
                        <option key={suggestion} value={suggestion} />
                      ))}
                    </datalist>
                  )}
                </>
              )}
              {field.hint && <small className={styles.subtle}>{field.hint}</small>}
            </label>
          );
        })}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
