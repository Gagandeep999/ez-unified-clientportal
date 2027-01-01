"use client";

import { useCallback, useEffect, useState } from "react";
import { portalApi, PortalApiError } from "@/lib/api";
import { formatMoney } from "@/lib/statementCsv";
import styles from "./portal.module.css";

type PreviewRow = {
  rowNumber: number;
  date: string;
  postedDate: string | null;
  description: string;
  amount: number;
  existing: boolean;
  repeated: boolean;
};
type Preview = {
  source: "pdf" | "table";
  reader: string | null;
  kind: "card" | "bank";
  accountName: string;
  rows: PreviewRow[];
  unreadable: { rowNumber: number; text: string; reason: string }[];
  periodStart: string | null;
  periodEnd: string | null;
  openingCents: number | null;
  closingCents: number | null;
  differenceCents: number | null;
  balance: { ok: boolean; message: string } | null;
  warnings: string[];
  reasons: string[];
  digest: string;
};
type Format = { id: string; name: string; isActive: boolean };

const MOVABLE = new Set([
  "application/pdf",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

/** "$332.39 owed" on a card, "$20.00 credit", or a plain bank balance. */
function balanceText(kind: "card" | "bank", cents: number) {
  if (kind === "bank") return formatMoney(cents / 100);
  return `${formatMoney(Math.abs(cents) / 100)} ${cents > 0 ? "credit" : "owed"}`;
}

/** A filed bank statement that isn't a photo. */
export function canMoveStatement(document: {
  contentType: string;
  category: string | null;
  state: string;
  company: unknown;
  person: unknown;
}) {
  return (
    document.state === "FILED" &&
    document.category === "BANK_STATEMENT" &&
    Boolean(document.company || document.person) &&
    MOVABLE.has(document.contentType)
  );
}

/** Staff: check what a statement contains, then add it to Transactions. */
export function StatementMove({
  workspaceId,
  document,
  onMoved,
  onFormatNeeded,
  onCancel,
}: {
  workspaceId: string;
  document: { id: string; displayFilename: string; contentType: string };
  onMoved: (message: string) => Promise<void>;
  /** The PDF's format has no rules yet; the list shows a badge for it. */
  onFormatNeeded: () => void;
  onCancel: () => void;
}) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [problem, setProblem] = useState<{ code: string; message: string } | null>(null);
  const [accountName, setAccountName] = useState("");
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [options, setOptions] = useState<{ formatId?: string; swapSigns?: boolean; kind?: "card" | "bank" }>({});
  const [formats, setFormats] = useState<Format[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(true);
  const path = `/api/workspaces/${workspaceId}/statements/${document.id}`;
  const isTable = document.contentType !== "application/pdf";

  const read = useCallback(
    async (next: typeof options, account?: string) => {
      setBusy(true);
      setProblem(null);
      try {
        const result = await portalApi<Preview>(`${path}/read`, { method: "POST", body: { ...next, accountName: account } });
        setPreview(result);
        setOptions(next);
        setAccountName(result.accountName);
        setSkipped(new Set(result.rows.filter((row) => row.existing).map((row) => row.rowNumber)));
      } catch (error) {
        const code = error instanceof PortalApiError ? error.code : "";
        setPreview(null);
        setProblem({ code, message: error instanceof Error ? error.message : "Couldn’t read this statement." });
        if (code === "unknown_layout") onFormatNeeded();
        if (code === "choose_format") {
          const list = await portalApi<{ formats: Format[] }>("/api/admin/statement-formats").catch(() => null);
          setFormats(list?.formats.filter((format) => format.isActive) ?? []);
        }
      } finally {
        setBusy(false);
      }
    },
    [path, onFormatNeeded],
  );

  useEffect(() => {
    void Promise.resolve().then(() => read({}));
    // Only when it opens: later reads follow what staff change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function move() {
    if (!preview) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await portalApi<{ moved: number }>(`${path}/move`, {
        method: "POST",
        body: {
          ...options,
          kind: preview.kind,
          accountName,
          skipRows: [...skipped],
          digest: preview.digest,
          approvalReason: reason,
        },
      });
      await onMoved(
        `${result.moved} transaction${result.moved === 1 ? "" : "s"} from ${document.displayFilename} moved to Transactions.`,
      );
    } catch (error) {
      setProblem({
        code: error instanceof PortalApiError ? error.code : "",
        message: error instanceof Error ? error.message : "Couldn’t move this statement.",
      });
      setBusy(false);
    }
  }

  const moving = (preview?.rows ?? []).filter((row) => !skipped.has(row.rowNumber));
  const existing = (preview?.rows ?? []).filter((row) => row.existing).length;
  const moneyIn = moving.reduce((sum, row) => sum + Math.max(row.amount, 0), 0);
  const moneyOut = moving.reduce((sum, row) => sum - Math.min(row.amount, 0), 0);

  return (
    <div className={styles.movePanel}>
      <strong>Move to Transactions</strong>
      {busy && !preview && <p className={styles.subtle}>Reading the statement…</p>}
      {problem && (
        <p className={problem.code === "unknown_layout" ? styles.moveWarning : styles.error} role="alert">
          {problem.message}
        </p>
      )}
      {problem?.code === "choose_format" && formats.length > 0 && (
        <label className={styles.inlineField}>
          <span>Bank format</span>
          <select defaultValue="" disabled={busy} onChange={(event) => void read({ formatId: event.target.value })}>
            <option value="" disabled>
              Choose…
            </option>
            {formats.map((format) => (
              <option key={format.id} value={format.id}>
                {format.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {preview && (
        <>
          <div className={styles.libraryToolbar}>
            <label className={styles.inlineField}>
              <span>Account</span>
              <input
                className={styles.statusSelect}
                required
                maxLength={120}
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
                // Duplicates are looked up per account.
                onBlur={() => {
                  if (accountName.trim() && accountName.trim() !== preview.accountName) void read(options, accountName);
                }}
              />
            </label>
            {isTable ? (
              <>
                <label className={styles.inlineField}>
                  <span>Type</span>
                  <select
                    value={preview.kind}
                    disabled={busy}
                    onChange={(event) =>
                      void read({ ...options, kind: event.target.value as "card" | "bank" }, accountName)
                    }
                  >
                    <option value="bank">Bank account</option>
                    <option value="card">Credit card</option>
                  </select>
                </label>
                <label className={styles.inlineField}>
                  <input
                    type="checkbox"
                    checked={options.swapSigns ?? false}
                    disabled={busy}
                    onChange={(event) => void read({ ...options, swapSigns: event.target.checked }, accountName)}
                  />
                  <span>Money in and out are the wrong way round</span>
                </label>
              </>
            ) : (
              <span className={styles.subtle}>{preview.kind === "card" ? "Credit card" : "Bank account"}</span>
            )}
          </div>

          {preview.reasons.length === 0 && (preview.differenceCents === 0 || preview.balance?.ok) && (
            <p className={styles.success}>
              {preview.openingCents !== null && preview.closingCents !== null && preview.source === "pdf"
                ? `Complete: ${balanceText(preview.kind, preview.openingCents)} at the start plus these transactions gives ${balanceText(preview.kind, preview.closingCents)} at the end${preview.periodStart ? ` (${preview.periodStart} to ${preview.periodEnd})` : ""}, as the statement says.`
                : `Complete: ${preview.balance?.message}`}
            </p>
          )}
          {preview.source === "table" && !preview.balance && (
            <p className={styles.muted}>This file has no balances, so compare the totals below with the statement.</p>
          )}
          {preview.warnings.map((warning) => (
            <p key={warning} className={styles.moveWarning}>
              {warning}
            </p>
          ))}
          {existing > 0 && (
            <p className={styles.moveWarning}>
              {existing} of these {existing === 1 ? "is" : "are"} already in Transactions for this account, so{" "}
              {existing === 1 ? "it is" : "they are"} unticked.
            </p>
          )}
          {preview.reasons.length > 0 && (
            <div className={styles.moveWarning}>
              {preview.reasons.map((text) => (
                <div key={text}>{text}</div>
              ))}
              {preview.unreadable.slice(0, 10).map((line) => (
                <div key={line.rowNumber} className={styles.subtle}>
                  Line {line.rowNumber}: {line.text}
                </div>
              ))}
              <label className={styles.field}>
                <span>If you checked it and it’s fine, say why</span>
                <input maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
              </label>
            </div>
          )}

          <p className={styles.subtle}>
            {moving.length} of {preview.rows.length} to move · in {formatMoney(moneyIn)} · out {formatMoney(moneyOut)} · the
            client sees them right away
          </p>
          <div className={`${styles.tableWrap} ${styles.moveRows}`}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th aria-label="Move" />
                  <th>Date</th>
                  <th>Description</th>
                  <th className={styles.amountCell}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.rowNumber}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Move ${row.description}`}
                        checked={!skipped.has(row.rowNumber)}
                        onChange={(event) =>
                          setSkipped((current) => {
                            const next = new Set(current);
                            if (event.target.checked) next.delete(row.rowNumber);
                            else next.add(row.rowNumber);
                            return next;
                          })
                        }
                      />
                    </td>
                    <td className={styles.moveDate}>{row.date}</td>
                    <td>
                      {row.description}{" "}
                      {row.existing && <span className={`${styles.badge} ${styles.badgeMuted}`}>Already in Transactions</span>}
                      {row.repeated && <span className={`${styles.badge} ${styles.badgeWarn}`}>Twice in this file</span>}
                    </td>
                    <td className={`${styles.amountCell} ${row.amount < 0 ? styles.amountOut : ""}`}>
                      {formatMoney(row.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className={styles.rowButtons}>
        {preview && (
          <button
            className={styles.primaryButton}
            type="button"
            disabled={
              busy || moving.length === 0 || !accountName.trim() || (preview.reasons.length > 0 && !reason.trim())
            }
            onClick={() => void move()}
          >
            {busy ? "Working…" : `Move ${moving.length} transaction${moving.length === 1 ? "" : "s"}`}
          </button>
        )}
        {problem && !preview && (
          <button className={styles.secondaryButton} type="button" disabled={busy} onClick={() => void read(options)}>
            Try again
          </button>
        )}
        <button className={styles.linkButton} type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
