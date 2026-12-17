"use client";

import {
  DOCUMENT_CATEGORY_GROUPS,
  DOCUMENT_CATEGORY_LABELS,
  MONTH_OPTIONS,
  yearOptions,
} from "./documentCategories";
import styles from "./portal.module.css";

export type LabelOption = { id: string; label: string };
export type LabelOptions = { people: LabelOption[]; companies: LabelOption[] };

export type LabelValues = {
  belongsTo: string; // "" | "person:<id>" | "company:<id>"
  category: string;
  periodYear: string;
  periodKind: "year" | "month" | "quarter";
  periodMonth: string;
  periodQuarter: string;
  visibility: "CLIENT_VISIBLE" | "INTERNAL";
};

export const EMPTY_LABELS: LabelValues = {
  belongsTo: "",
  category: "",
  periodYear: "",
  periodKind: "year",
  periodMonth: "",
  periodQuarter: "",
  visibility: "CLIENT_VISIBLE",
};

/** Request fields for the labels (empty values are omitted by the server). */
export function labelsToFields(values: LabelValues) {
  return {
    belongsTo: values.belongsTo,
    category: values.category,
    periodYear: values.periodYear,
    periodMonth: values.periodKind === "month" ? values.periodMonth : "",
    periodQuarter: values.periodKind === "quarter" ? values.periodQuarter : "",
    visibility: values.visibility,
  };
}

/** Belongs to / category / period / visibility inputs. */
export function DocumentLabelFields({
  values,
  onChange,
  options,
  categoryOptional = false,
}: {
  values: LabelValues;
  onChange: (next: LabelValues) => void;
  options: LabelOptions;
  categoryOptional?: boolean;
}) {
  const set = (patch: Partial<LabelValues>) => onChange({ ...values, ...patch });
  // Show the personal categories first when filing under a person.
  const groups = values.belongsTo.startsWith("person:")
    ? [
        ...DOCUMENT_CATEGORY_GROUPS.filter((group) => group.label === "Personal"),
        ...DOCUMENT_CATEGORY_GROUPS.filter((group) => group.label !== "Personal"),
      ]
    : DOCUMENT_CATEGORY_GROUPS;

  return (
    <div className={styles.formGrid}>
      <label className={styles.field}>
        <span>Belongs to</span>
        <select value={values.belongsTo} onChange={(e) => set({ belongsTo: e.target.value })}>
          <option value="">General (whole client)</option>
          {options.people.length > 0 && (
            <optgroup label="Personal tax filers">
              {options.people.map((person) => (
                <option key={person.id} value={`person:${person.id}`}>
                  {person.label}
                </option>
              ))}
            </optgroup>
          )}
          {options.companies.length > 0 && (
            <optgroup label="Companies">
              {options.companies.map((company) => (
                <option key={company.id} value={`company:${company.id}`}>
                  {company.label}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>

      <label className={styles.field}>
        <span>Category{categoryOptional ? "" : " *"}</span>
        <select
          required={!categoryOptional}
          value={values.category}
          onChange={(e) => set({ category: e.target.value })}
        >
          <option value="">{categoryOptional ? "Leave in To review" : "Choose…"}</option>
          {groups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.values.map((value) => (
                <option key={value} value={value}>
                  {DOCUMENT_CATEGORY_LABELS[value]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <label className={styles.field}>
        <span>Year</span>
        <select value={values.periodYear} onChange={(e) => set({ periodYear: e.target.value })}>
          <option value="">No year</option>
          {yearOptions().map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </label>

      <label className={styles.field}>
        <span>Period</span>
        <div className={styles.inlineInputs}>
          <select
            value={values.periodKind}
            disabled={!values.periodYear}
            onChange={(e) => set({ periodKind: e.target.value as LabelValues["periodKind"] })}
          >
            <option value="year">Whole year</option>
            <option value="month">Month</option>
            <option value="quarter">Quarter</option>
          </select>
          {values.periodKind === "month" && values.periodYear && (
            <select
              required
              value={values.periodMonth}
              onChange={(e) => set({ periodMonth: e.target.value })}
            >
              <option value="">Month…</option>
              {MONTH_OPTIONS.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
          )}
          {values.periodKind === "quarter" && values.periodYear && (
            <select
              required
              value={values.periodQuarter}
              onChange={(e) => set({ periodQuarter: e.target.value })}
            >
              <option value="">Quarter…</option>
              {["1", "2", "3", "4"].map((quarter) => (
                <option key={quarter} value={quarter}>
                  Q{quarter}
                </option>
              ))}
            </select>
          )}
        </div>
      </label>

      <fieldset className={`${styles.radioGroup} ${styles.fieldWide}`}>
        <legend>Visibility</legend>
        <label>
          <input
            type="radio"
            checked={values.visibility === "CLIENT_VISIBLE"}
            onChange={() => set({ visibility: "CLIENT_VISIBLE" })}
          />
          Shared with client
        </label>
        <label>
          <input
            type="radio"
            checked={values.visibility === "INTERNAL"}
            onChange={() => set({ visibility: "INTERNAL" })}
          />
          EzPath only
        </label>
      </fieldset>
    </div>
  );
}
