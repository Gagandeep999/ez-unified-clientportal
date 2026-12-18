// Reports EzPath files on a schedule, and the date rules behind them.
// Due dates computed here are suggestions: staff can always edit them (e.g.
// June 15 for a self-employed T1, or a date the REQ assigns).

export type FilingFrequency = "MONTHLY" | "QUARTERLY" | "ANNUAL" | "ONE_TIME";
export type FilingTarget = "business" | "person";

type DueRule =
  /** N months after the period end (end of that month when the period ends on a month end). */
  | { kind: "monthsAfter"; months: number }
  /** N days after the period end. */
  | { kind: "daysAfter"; days: number }
  /** A fixed day of a month in the year after the period end (month/day; day 0 = last day). */
  | { kind: "nextYear"; month: number; day: number }
  /** The 15th of the month after the period end. */
  | { kind: "fifteenthNext" }
  /** No rule: staff enter the date. */
  | { kind: "manual" };

export type CatalogEntry = {
  code: string;
  name: string;
  authority: string;
  appliesTo: FilingTarget[];
  frequencies: FilingFrequency[];
  defaultFrequency: FilingFrequency;
  due: DueRule;
  /** Rule overrides by frequency (e.g. annual GST/HST is 3 months, not 1). */
  dueByFrequency?: Partial<Record<FilingFrequency, DueRule>>;
  /** Rule override for personal filers (e.g. T1135 with the T1). */
  personDue?: DueRule;
  hint?: string;
};

export const CUSTOM_REPORT = "CUSTOM";

export const FILING_CATALOG: CatalogEntry[] = [
  {
    code: "GST_HST",
    name: "GST/HST return",
    authority: "CRA",
    appliesTo: ["business"],
    frequencies: ["MONTHLY", "QUARTERLY", "ANNUAL"],
    defaultFrequency: "QUARTERLY",
    due: { kind: "monthsAfter", months: 1 },
    dueByFrequency: { ANNUAL: { kind: "monthsAfter", months: 3 } },
    hint: "Annual filers who are individuals with business income: June 15.",
  },
  {
    code: "GST_QST",
    name: "GST/QST return",
    authority: "Revenu Québec",
    appliesTo: ["business"],
    frequencies: ["MONTHLY", "QUARTERLY", "ANNUAL"],
    defaultFrequency: "QUARTERLY",
    due: { kind: "monthsAfter", months: 1 },
    dueByFrequency: { ANNUAL: { kind: "monthsAfter", months: 3 } },
    hint: "Québec businesses file GST and QST together with Revenu Québec. Annual filers who are individuals with business income: June 15.",
  },
  {
    code: "PST",
    name: "Provincial sales tax return (PST)",
    authority: "Provincial",
    appliesTo: ["business"],
    frequencies: ["MONTHLY", "QUARTERLY", "ANNUAL"],
    defaultFrequency: "MONTHLY",
    due: { kind: "monthsAfter", months: 1 },
    hint: "BC, Saskatchewan and Manitoba. Check the province’s due date.",
  },
  {
    code: "T2",
    name: "T2 corporation income tax return",
    authority: "CRA",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "monthsAfter", months: 6 },
    hint: "Filing is due 6 months after year-end; the balance is usually payable at 2 or 3 months.",
  },
  {
    code: "CO17",
    name: "CO-17 corporation income tax return",
    authority: "Revenu Québec",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "monthsAfter", months: 6 },
  },
  {
    code: "FINANCIAL_STATEMENTS",
    name: "Financial statements",
    authority: "EzPath",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "monthsAfter", months: 6 },
  },
  {
    code: "T1",
    name: "T1 personal income tax return",
    authority: "CRA",
    appliesTo: ["person"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "nextYear", month: 4, day: 30 },
    hint: "June 15 when the person or their spouse is self-employed (any balance is still due April 30).",
  },
  {
    code: "TP1",
    name: "TP-1 Québec income tax return",
    authority: "Revenu Québec",
    appliesTo: ["person"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "nextYear", month: 4, day: 30 },
    hint: "June 15 when the person or their spouse is self-employed.",
  },
  {
    code: "T1135",
    name: "T1135 foreign income verification",
    authority: "CRA",
    appliesTo: ["business", "person"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "monthsAfter", months: 6 },
    personDue: { kind: "nextYear", month: 4, day: 30 },
    hint: "Due with the income tax return.",
  },
  {
    code: "PAYROLL_REMITTANCE",
    name: "Payroll source deductions remittance",
    authority: "CRA",
    appliesTo: ["business"],
    frequencies: ["MONTHLY", "QUARTERLY"],
    defaultFrequency: "MONTHLY",
    due: { kind: "fifteenthNext" },
    hint: "Regular remitters: the 15th of the following month.",
  },
  {
    code: "QC_SOURCE_DEDUCTIONS",
    name: "Québec source deductions remittance",
    authority: "Revenu Québec",
    appliesTo: ["business"],
    frequencies: ["MONTHLY", "QUARTERLY"],
    defaultFrequency: "MONTHLY",
    due: { kind: "fifteenthNext" },
  },
  {
    code: "T4",
    name: "T4 slips and summary",
    authority: "CRA",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "nextYear", month: 2, day: 0 },
  },
  {
    code: "RL1",
    name: "RL-1 slips and summary",
    authority: "Revenu Québec",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "nextYear", month: 2, day: 0 },
  },
  {
    code: "T5",
    name: "T5 slips and summary",
    authority: "CRA",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "nextYear", month: 2, day: 0 },
  },
  {
    code: "RL3",
    name: "RL-3 slips and summary",
    authority: "Revenu Québec",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "nextYear", month: 2, day: 0 },
  },
  {
    code: "T5018",
    name: "T5018 contract payments",
    authority: "CRA",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "monthsAfter", months: 6 },
  },
  {
    code: "CNESST",
    name: "CNESST declaration of wages",
    authority: "CNESST",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "nextYear", month: 3, day: 15 },
  },
  {
    code: "FEDERAL_ANNUAL_RETURN",
    name: "Annual return (Corporations Canada)",
    authority: "Corporations Canada",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "daysAfter", days: 60 },
    hint: "Set the period end to the anniversary date; due within 60 days after it.",
  },
  {
    code: "REQ_ANNUAL_UPDATE",
    name: "Annual updating declaration (REQ)",
    authority: "Registraire des entreprises (REQ)",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "manual" },
    hint: "Enter the period assigned by the REQ.",
  },
  {
    code: "PROVINCIAL_ANNUAL_RETURN",
    name: "Provincial annual return",
    authority: "Provincial registry",
    appliesTo: ["business"],
    frequencies: ["ANNUAL"],
    defaultFrequency: "ANNUAL",
    due: { kind: "manual" },
    hint: "Ontario, Alberta, BC and other provincial registries. Enter the date they set.",
  },
  {
    code: CUSTOM_REPORT,
    name: "Other",
    authority: "",
    appliesTo: ["business", "person"],
    frequencies: ["MONTHLY", "QUARTERLY", "ANNUAL", "ONE_TIME"],
    defaultFrequency: "ANNUAL",
    due: { kind: "manual" },
  },
];

export const FREQUENCY_LABELS: Record<FilingFrequency, string> = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  ANNUAL: "Annual",
  ONE_TIME: "One time",
};

export const WORK_STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: "Not started",
  WAITING_ON_CLIENT: "Waiting on client",
  IN_PROGRESS: "In progress",
  READY_TO_FILE: "Ready to file",
};

export const OUTCOME_LABELS: Record<string, string> = {
  FILED: "Filed",
  NIL_RETURN: "Nil return filed",
  NOT_REQUIRED: "Not required",
};

export function catalogEntry(code: string) {
  return FILING_CATALOG.find((entry) => entry.code === code);
}

export function catalogFor(target: FilingTarget) {
  return FILING_CATALOG.filter((entry) => entry.appliesTo.includes(target));
}

// ---------------------------------------------------------------------------
// Dates are ISO strings (YYYY-MM-DD) handled as calendar dates, never as
// instants, so time zones can't shift them.

type Ymd = { year: number; month: number; day: number };

export function parseYmd(value: string): Ymd {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

export function formatYmd({ year, month, day }: Ymd) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isMonthEnd({ year, month, day }: Ymd) {
  return day === daysInMonth(year, month);
}

/** Adds months; a month-end date stays a month-end (Jan 31 + 1 = Feb 28). */
export function addMonthsToDate(value: string, months: number) {
  const date = parseYmd(value);
  const index = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = daysInMonth(year, month);
  const day = isMonthEnd(date) ? last : Math.min(date.day, last);
  return formatYmd({ year, month, day });
}

export function addDaysToDate(value: string, days: number) {
  const { year, month, day } = parseYmd(value);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return formatYmd({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() });
}

/** Today's date in the browser's or server's local time zone. */
export function todayYmd(now = new Date()) {
  return formatYmd({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string) {
  const a = parseYmd(from);
  const b = parseYmd(to);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
}

export function monthsPerPeriod(frequency: FilingFrequency) {
  return frequency === "MONTHLY" ? 1 : frequency === "QUARTERLY" ? 3 : frequency === "ANNUAL" ? 12 : 0;
}

/** Last day of the month `months` after the given month-end. */
export function monthEnd(year: number, month: number) {
  return formatYmd({ year, month, day: daysInMonth(year, month) });
}

function applyRule(rule: DueRule, periodEnd: string): string | null {
  switch (rule.kind) {
    case "monthsAfter":
      return addMonthsToDate(periodEnd, rule.months);
    case "daysAfter":
      return addDaysToDate(periodEnd, rule.days);
    case "nextYear": {
      const year = parseYmd(periodEnd).year + 1;
      const day = rule.day === 0 ? daysInMonth(year, rule.month) : rule.day;
      return formatYmd({ year, month: rule.month, day });
    }
    case "fifteenthNext": {
      const next = parseYmd(addMonthsToDate(periodEnd, 1));
      return formatYmd({ year: next.year, month: next.month, day: 15 });
    }
    case "manual":
      return null;
  }
}

/** Suggested due date for a period, or null when staff must enter it. */
export function suggestDueDate(
  code: string,
  frequency: FilingFrequency,
  periodEnd: string,
  target: FilingTarget,
) {
  const entry = catalogEntry(code);
  if (!entry || !periodEnd) return null;
  const rule =
    (target === "person" ? entry.personDue : undefined) ??
    entry.dueByFrequency?.[frequency] ??
    entry.due;
  return applyRule(rule, periodEnd);
}

/**
 * A sensible first period end: the most recent period that has ended, or
 * the current one if none has. Annual business filings follow the fiscal
 * year-end month; personal filings the calendar year.
 */
export function suggestPeriodEnd(frequency: FilingFrequency, yearEndMonth = 12, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  if (frequency === "MONTHLY") {
    // Last month.
    return month === 1 ? monthEnd(year - 1, 12) : monthEnd(year, month - 1);
  }
  if (frequency === "QUARTERLY") {
    // Quarters end in the year-end month and every third month from it.
    for (let back = 1; back <= 3; back += 1) {
      const index = year * 12 + (month - 1) - back;
      const candidateMonth = (index % 12) + 1;
      if ((candidateMonth - yearEndMonth + 12) % 3 === 0) {
        return monthEnd(Math.floor(index / 12), candidateMonth);
      }
    }
  }
  // Annual (and one-time): the last fiscal year-end that has passed.
  const endYear = month > yearEndMonth ? year : year - 1;
  return monthEnd(endYear, yearEndMonth);
}

/**
 * The period after `periodEnd` and its due date. The due date keeps the
 * same distance from the period end as the current one, so a custom date
 * (June 15 for a self-employed T1) carries forward.
 */
export function nextPeriod(frequency: FilingFrequency, periodEnd: string, dueDate: string) {
  const months = monthsPerPeriod(frequency);
  if (months === 0) return null;
  return {
    periodEnd: addMonthsToDate(periodEnd, months),
    dueDate: addMonthsToDate(dueDate, months),
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mar 2026", "Jan – Mar 2026", "2025", "FY2026 (ends Jun 30)". */
export function periodLabel(frequency: FilingFrequency | string, periodEnd: string) {
  const end = parseYmd(periodEnd);
  if (frequency === "MONTHLY") return `${MONTHS[end.month - 1]} ${end.year}`;
  if (frequency === "QUARTERLY") {
    const startIndex = end.year * 12 + (end.month - 1) - 2;
    const startYear = Math.floor(startIndex / 12);
    const startMonth = (startIndex % 12) + 1;
    return startYear === end.year
      ? `${MONTHS[startMonth - 1]} – ${MONTHS[end.month - 1]} ${end.year}`
      : `${MONTHS[startMonth - 1]} ${startYear} – ${MONTHS[end.month - 1]} ${end.year}`;
  }
  if (frequency === "ANNUAL") {
    if (end.month === 12 && end.day === 31) return String(end.year);
    if (isMonthEnd(end)) return `FY${end.year} (ends ${MONTHS[end.month - 1]} ${end.day})`;
  }
  return formatDate(periodEnd);
}

export function formatDate(value: string) {
  const { year, month, day } = parseYmd(value);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export type DueState = "overdue" | "soon" | "upcoming";

/** Overdue once the due date has passed; "soon" within `soonDays`. */
export function dueState(dueDate: string, today = todayYmd(), soonDays = 14): DueState {
  const days = daysBetween(today, dueDate);
  if (days < 0) return "overdue";
  if (days <= soonDays) return "soon";
  return "upcoming";
}

export function dueText(dueDate: string, today = todayYmd()) {
  const days = daysBetween(today, dueDate);
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}
