"use client";

import {
  documentPath,
  FOLDER_BY_CATEGORY,
  foldersFor,
  type PeriodRule,
  scopeOf,
} from "@/lib/documentFolders";
import { describeRange, fiscalQuarterRange, isCalendarYearEnd } from "@/lib/fiscal";
import { MONTH_OPTIONS, yearOptions } from "./documentCategories";
import styles from "./portal.module.css";

export type LabelOption = {
  id: string;
  label: string;
  fiscalYearEndMonth?: number | null;
  businessType?: string | null;
  localFolderName?: string | null;
  firstName?: string;
  lastName?: string;
};
export type LabelOptions = { people: LabelOption[]; companies: LabelOption[] };

export type LabelValues = {
  belongsTo: string; // "" | "person:<id>" | "company:<id>"
  category: string;
  periodYear: string;
  periodPart: "month" | "quarter" | "year";
  periodMonth: string;
  periodQuarter: string;
  detail: string;
  visibility: "CLIENT_VISIBLE" | "INTERNAL";
};

export const EMPTY_LABELS: LabelValues = {
  belongsTo: "",
  category: "",
  periodYear: "",
  periodPart: "year",
  periodMonth: "",
  periodQuarter: "",
  detail: "",
  visibility: "CLIENT_VISIBLE",
};

export function defaultPart(rule: PeriodRule | undefined): LabelValues["periodPart"] {
  if (rule === "month") return "month";
  if (rule === "quarterOrYear" || rule === "quarterOrMonth") return "quarter";
  return "year";
}

/** Request fields for the labels, following the folder's period rule. */
export function labelsToFields(values: LabelValues) {
  const rule = FOLDER_BY_CATEGORY[values.category]?.period;
  const usesYear = rule && rule !== "none";
  return {
    belongsTo: values.belongsTo,
    category: values.category,
    periodYear: usesYear ? values.periodYear : "",
    periodMonth: usesYear && values.periodPart === "month" ? values.periodMonth : "",
    periodQuarter: usesYear && values.periodPart === "quarter" ? values.periodQuarter : "",
    detail: FOLDER_BY_CATEGORY[values.category]?.detail ? values.detail : "",
    visibility: values.visibility,
  };
}

/** Belongs to → folder → only that folder's fields → visibility, with a path preview. */
export function DocumentLabelFields({
  values,
  onChange,
  options,
  categoryOptional = false,
  preview,
  accountSuggestions = [],
}: {
  values: LabelValues;
  onChange: (next: LabelValues) => void;
  options: LabelOptions;
  categoryOptional?: boolean;
  preview?: { filename: string; workspaceCode?: string };
  accountSuggestions?: string[];
}) {
  const set = (patch: Partial<LabelValues>) => onChange({ ...values, ...patch });
  const scope = scopeOf(values.belongsTo);
  const folders = foldersFor(scope);
  const folder = FOLDER_BY_CATEGORY[values.category];
  const rule = folder?.period;

  const company = values.belongsTo.startsWith("company:")
    ? options.companies.find((option) => option.id === values.belongsTo.slice(8))
    : undefined;
  const person = values.belongsTo.startsWith("person:")
    ? options.people.find((option) => option.id === values.belongsTo.slice(7))
    : undefined;
  const yearEndMonth = company?.fiscalYearEndMonth ?? 12;
  const fiscal = scope === "company" && !isCalendarYearEnd(yearEndMonth) && values.periodPart !== "month";
  const year = Number(values.periodYear);

  function changeBelongsTo(belongsTo: string) {
    const stillAllowed = FOLDER_BY_CATEGORY[values.category]?.scopes.includes(scopeOf(belongsTo));
    onChange(
      stillAllowed
        ? { ...values, belongsTo }
        : { ...values, belongsTo, category: "", detail: "", periodPart: "year" },
    );
  }

  function changeFolder(category: string) {
    const next = FOLDER_BY_CATEGORY[category];
    onChange({
      ...values,
      category,
      periodPart: defaultPart(next?.period),
      periodMonth: "",
      periodQuarter: "",
      periodYear: next?.period === "none" ? "" : values.periodYear,
      detail: next?.detail && next.detail === folder?.detail ? values.detail : "",
    });
  }

  const partChoices: { value: LabelValues["periodPart"]; label: string }[] | null =
    rule === "quarterOrYear"
      ? [
          { value: "quarter", label: "Quarter" },
          { value: "year", label: "Whole year" },
        ]
      : rule === "quarterOrMonth"
        ? [
            { value: "quarter", label: "Quarter" },
            { value: "month", label: "Month" },
          ]
        : null;

  const savedAs =
    preview && folder
      ? documentPath(
          {
            displayFilename: preview.filename,
            state: "FILED",
            category: values.category,
            detail: values.detail || null,
            periodYear: values.periodYear ? year : null,
            periodMonth: values.periodPart === "month" && values.periodMonth ? Number(values.periodMonth) : null,
            company: company
              ? {
                  name: company.label,
                  localFolderName: company.localFolderName,
                  businessType: company.businessType,
                }
              : null,
            person: person
              ? { firstName: person.firstName ?? person.label, lastName: person.lastName ?? "" }
              : null,
          },
          preview.workspaceCode ?? "CLIENT",
        ).join(" / ")
      : null;

  return (
    <div className={styles.formGrid}>
      <label className={styles.field}>
        <span>Belongs to</span>
        <select value={values.belongsTo} onChange={(e) => changeBelongsTo(e.target.value)}>
          <option value="">General (whole client)</option>
          {options.companies.length > 0 && (
            <optgroup label="Businesses">
              {options.companies.map((option) => (
                <option key={option.id} value={`company:${option.id}`}>
                  {option.label}
                </option>
              ))}
            </optgroup>
          )}
          {options.people.length > 0 && (
            <optgroup label="Personal tax filers">
              {options.people.map((option) => (
                <option key={option.id} value={`person:${option.id}`}>
                  {option.label}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>

      <label className={styles.field}>
        <span>Folder{categoryOptional ? "" : " *"}</span>
        <select required={!categoryOptional} value={values.category} onChange={(e) => changeFolder(e.target.value)}>
          <option value="">{categoryOptional ? "Leave in To review" : "Choose a folder…"}</option>
          {folders.map((option) => (
            <option key={option.category} value={option.category}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      {folder?.detail && (
        <label className={styles.field}>
          <span>
            {folder.detail.label}
            {folder.detail.required ? " *" : ""}
          </span>
          {folder.detail.kind === "select" ? (
            <select
              required={folder.detail.required}
              value={values.detail}
              onChange={(e) => set({ detail: e.target.value })}
            >
              <option value="">{folder.detail.required ? "Choose…" : "Not specified"}</option>
              {folder.detail.options?.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <>
              <input
                required={folder.detail.required}
                maxLength={80}
                list="document-detail-suggestions"
                placeholder="e.g. TD Chequing"
                value={values.detail}
                onChange={(e) => set({ detail: e.target.value })}
              />
              <datalist id="document-detail-suggestions">
                {[...new Set([...accountSuggestions, ...(folder.detail.suggestions ?? [])])].map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </>
          )}
        </label>
      )}

      {rule && rule !== "none" && (
        <label className={styles.field}>
          <span>
            {fiscal ? "Fiscal year" : "Year"}
            {rule === "optionalYear" ? "" : " *"}
          </span>
          <select
            required={rule !== "optionalYear"}
            value={values.periodYear}
            onChange={(e) => set({ periodYear: e.target.value })}
          >
            <option value="">{rule === "optionalYear" ? "No year" : "Choose…"}</option>
            {yearOptions().map((option) => (
              <option key={option} value={option}>
                {fiscal ? `FY${option}` : option}
              </option>
            ))}
          </select>
          {fiscal && values.periodYear && (
            <small className={styles.subtle}>
              {describeRange({
                start: fiscalQuarterRange(year, 1, yearEndMonth).start,
                end: fiscalQuarterRange(year, 4, yearEndMonth).end,
              })}
            </small>
          )}
        </label>
      )}

      {rule && (rule === "month" || partChoices) && (
        <label className={styles.field}>
          <span>{rule === "month" ? "Statement month *" : "Period *"}</span>
          <div className={styles.inlineInputs}>
            {partChoices && (
              <select
                value={values.periodPart}
                onChange={(e) => set({ periodPart: e.target.value as LabelValues["periodPart"] })}
              >
                {partChoices.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            )}
            {values.periodPart === "month" && (
              <select required value={values.periodMonth} onChange={(e) => set({ periodMonth: e.target.value })}>
                <option value="">Month…</option>
                {MONTH_OPTIONS.map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </select>
            )}
            {values.periodPart === "quarter" && (
              <select
                required
                disabled={!values.periodYear}
                value={values.periodQuarter}
                onChange={(e) => set({ periodQuarter: e.target.value })}
              >
                <option value="">{values.periodYear ? "Quarter…" : "Choose a year first"}</option>
                {values.periodYear &&
                  ["1", "2", "3", "4"].map((quarter) => (
                    <option key={quarter} value={quarter}>
                      Q{quarter} ({describeRange(fiscalQuarterRange(year, Number(quarter), yearEndMonth))})
                    </option>
                  ))}
              </select>
            )}
          </div>
        </label>
      )}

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

      {savedAs && (
        <p className={`${styles.savedAs} ${styles.fieldWide}`}>
          <span>Saved as</span>
          <code>{savedAs}</code>
        </p>
      )}
    </div>
  );
}
