// Fiscal periods. A fiscal year is named by the calendar year it ends in
// (as CRA labels a tax year): with a November year-end, FY2026 runs
// Dec 2025 - Nov 2026 and its Q1 is Dec 2025 - Feb 2026.

export const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTH_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Calendar month (1-12) and year after adding `offset` months. */
function addMonths(month: number, year: number, offset: number) {
  const index = (year * 12 + (month - 1)) + offset;
  return { month: (index % 12) + 1, year: Math.floor(index / 12) };
}

/** First and last calendar months of a fiscal quarter. */
export function fiscalQuarterRange(fiscalYear: number, quarter: number, yearEndMonth = 12) {
  // The fiscal year starts the month after the previous year-end.
  const firstMonthOfYear = addMonths(yearEndMonth, fiscalYear - 1, 1);
  const start = addMonths(firstMonthOfYear.month, firstMonthOfYear.year, (quarter - 1) * 3);
  const end = addMonths(start.month, start.year, 2);
  return { start, end };
}

export function isCalendarYearEnd(yearEndMonth: number | null | undefined) {
  return !yearEndMonth || yearEndMonth === 12;
}

/** "Dec 2025 – Feb 2026" or "Mar – May 2026". */
export function describeRange(range: ReturnType<typeof fiscalQuarterRange>) {
  const { start, end } = range;
  return start.year === end.year
    ? `${MONTH_SHORT[start.month - 1]} – ${MONTH_SHORT[end.month - 1]} ${end.year}`
    : `${MONTH_SHORT[start.month - 1]} ${start.year} – ${MONTH_SHORT[end.month - 1]} ${end.year}`;
}

/**
 * Human label for a document period. Months are calendar months; years and
 * quarters follow the company's fiscal year when it doesn't end in December.
 */
export function formatPeriod(
  year: number | null | undefined,
  month: number | null | undefined,
  quarter: number | null | undefined,
  yearEndMonth?: number | null,
) {
  if (!year) return "";
  if (month) return `${MONTH_SHORT[month - 1]} ${year}`;
  const fiscal = !isCalendarYearEnd(yearEndMonth);
  if (quarter) {
    if (!fiscal) return `Q${quarter} ${year}`;
    const { start, end } = fiscalQuarterRange(year, quarter, yearEndMonth ?? 12);
    return `Q${quarter} FY${year} (${MONTH_SHORT[start.month - 1]}–${MONTH_SHORT[end.month - 1]})`;
  }
  return fiscal ? `FY${year}` : String(year);
}

/** ZIP folder for a quarter, e.g. "Q1_Dec-Feb". */
export function quarterFolder(year: number, quarter: number, yearEndMonth?: number | null) {
  const { start, end } = fiscalQuarterRange(year, quarter, yearEndMonth ?? 12);
  return `Q${quarter}_${MONTH_SHORT[start.month - 1]}-${MONTH_SHORT[end.month - 1]}`;
}
