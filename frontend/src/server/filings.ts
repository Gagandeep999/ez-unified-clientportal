import "server-only";

import {
  FilingFrequency,
  FilingOutcome,
  FilingWorkStatus,
  getFilingObligationForServer,
} from "@dataconnect/admin-generated";
import { catalogEntry, CUSTOM_REPORT, todayYmd } from "@/lib/filingCatalog";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid, optionalString, requiredString } from "./http";
import { optionalDate } from "./records";

const FREQUENCIES = Object.values(FilingFrequency) as string[];
const WORK_STATUSES = Object.values(FilingWorkStatus) as string[];
const OUTCOMES = Object.values(FilingOutcome) as string[];

function requiredDate(value: unknown, field: string) {
  const date = optionalDate(value, field);
  if (!date) throw new ApiError(400, "missing_field", `${field} is required.`);
  return date;
}

export function parseWorkStatus(value: unknown) {
  const status = String(value ?? "NOT_STARTED") as FilingWorkStatus;
  if (!WORK_STATUSES.includes(status)) {
    throw new ApiError(400, "invalid_field", "Choose a valid status.");
  }
  return status;
}

/** Fields shared by create and update. */
export function parseObligation(body: Record<string, unknown>) {
  const reportCode = requiredString(body.reportCode, "Report", 60);
  const entry = catalogEntry(reportCode);
  if (!entry) throw new ApiError(400, "invalid_field", "Choose a report from the list, or Other.");
  const frequency = String(body.frequency ?? entry.defaultFrequency) as FilingFrequency;
  if (!FREQUENCIES.includes(frequency) || !entry.frequencies.includes(frequency)) {
    throw new ApiError(400, "invalid_field", `Choose a valid frequency for ${entry.name}.`);
  }
  const nextPeriodEnd = requiredDate(body.nextPeriodEnd, "Period end");
  const nextDueDate = requiredDate(body.nextDueDate, "Due date");
  if (nextDueDate < nextPeriodEnd && frequency !== "ONE_TIME") {
    throw new ApiError(400, "invalid_field", "The due date can’t be before the period end.");
  }
  const reportName =
    reportCode === CUSTOM_REPORT
      ? requiredString(body.reportName, "Report name", 160)
      : (optionalString(body.reportName, "Report name", 160) ?? entry.name);
  return {
    reportCode,
    reportName,
    authority: optionalString(body.authority, "Authority", 120) ?? (entry.authority || null),
    frequency,
    nextPeriodEnd,
    nextDueDate,
    status: parseWorkStatus(body.status),
    notes: optionalString(body.notes, "Internal notes", 2000),
  };
}

export function parseFilingRecord(body: Record<string, unknown>) {
  const outcome = String(body.outcome ?? "FILED") as FilingOutcome;
  if (!OUTCOMES.includes(outcome)) {
    throw new ApiError(400, "invalid_field", "Choose what happened with this period.");
  }
  const filedAt = optionalDate(body.filedAt, "Date") ?? todayYmd();
  return {
    outcome,
    filedAt,
    confirmationNumber: optionalString(body.confirmationNumber, "Confirmation number", 120),
    notes: optionalString(body.notes, "Internal notes", 2000),
  };
}

export async function loadObligation(id: string) {
  if (!isUuid(id)) throw new ApiError(404, "not_found", "Filing not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getFilingObligationForServer(dataConnect, { id });
  if (!data.filingObligation) throw new ApiError(404, "not_found", "Filing not found.");
  return { dataConnect, obligation: data.filingObligation };
}
