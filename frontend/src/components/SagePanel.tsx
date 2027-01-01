"use client";

import { type ChangeEvent, type FormEvent, Fragment, useCallback, useEffect, useId, useRef, useState } from "react";
import { downloadFile, portalApi } from "@/lib/api";
import { TAX_CODES } from "@/lib/sageImp";
import { findVendor, patternFrom } from "@/lib/sageRules";
import { csvCell, formatMoney, parseCsv } from "@/lib/statementCsv";
import styles from "./portal.module.css";

type Rule = { id: string; pattern: string; vendor: string; item: string };
type SageFile = {
  id: string;
  fileName: string;
  purchaseCount: number;
  saleCount: number;
  purchaseCents: number;
  saleCents: number;
  createdAt: string;
  importedAt: string | null;
  replacedAt: string | null;
  createdBy: { email: string };
};
type Statement = {
  id: string;
  accountName: string;
  fileName: string | null;
  rowCount: number;
  createdAt: string;
  file: SageFile | null;
};
type Fields = { vendor: string; item: string; taxCode: string; include: boolean; isSale: boolean };
type Row = Fields & {
  id: string;
  date: string;
  description: string;
  amount: number;
  clientNote: string | null;
  category: string | null;
  invoiceNumber: string | null;
  note: { kind: "look" | "ok" | "bank"; text: string };
  problems: string[];
};
type Detail = { kind: "card" | "bank"; rows: Row[]; files: SageFile[]; current: SageFile | null; locked: boolean };

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });
const errorText = (error: unknown) => (error instanceof Error ? error.message : "That didn’t work. Try again.");
const count = (number: number, word: string) => `${number} ${word}${number === 1 ? "" : "s"}`;

/**
 * Staff only: fill in what Sage 50 needs for each transaction of a statement,
 * then create its IMP file. Clients never see any of this.
 */
export function SagePanel({ workspaceId, book }: { workspaceId: string; book: string }) {
  const listId = useId();
  const base = `/api/workspaces/${workspaceId}/sage`;
  const bookQuery = `book=${encodeURIComponent(book)}`;
  const [statements, setStatements] = useState<Statement[] | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [canUnlock, setCanUnlock] = useState(false);
  const [openId, setOpenId] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(0);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [showMapper, setShowMapper] = useState(false);
  const [remember, setRemember] = useState<{ id: string; pattern: string } | null>(null);
  const [confirm, setConfirm] = useState<"imported" | "reset" | "unlock" | null>(null);
  const [unlockReason, setUnlockReason] = useState("");
  // One request at a time, in the order things were typed.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const unsaved = useRef(0);
  const busy = pending > 0;

  const loadBook = useCallback(async () => {
    const result = await portalApi<{ statements: Statement[]; rules: Rule[]; canUnlock: boolean }>(`${base}?${bookQuery}`);
    setStatements(result.statements);
    setRules(result.rules);
    setCanUnlock(result.canUnlock);
  }, [base, bookQuery]);

  useEffect(() => {
    void Promise.resolve()
      .then(loadBook)
      .catch((loadError) => setError(errorText(loadError)));
  }, [loadBook]);

  function run(request: () => Promise<string | void>) {
    setPending((value) => value + 1);
    setError("");
    setNotice("");
    queue.current = queue.current.then(async () => {
      try {
        const message = await request();
        if (message) setNotice(message);
      } catch (runError) {
        setError(errorText(runError));
      } finally {
        setPending((value) => value - 1);
      }
    });
  }

  const statementPath = `${base}/statements/${openId}`;
  const reload = async () => {
    await loadBook();
    setDetail(await portalApi<Detail>(`${statementPath}?${bookQuery}`));
  };

  function open(id: string) {
    setOpenId(id);
    setDetail(null);
    setRemember(null);
    setConfirm(null);
    if (id) run(async () => setDetail(await portalApi<Detail>(`${base}/statements/${id}?${bookQuery}`)));
  }

  /** Shows the change at once; the answer brings its notes and problems. */
  function save(row: Row, set: Partial<Fields>) {
    setDetail((shownDetail) =>
      shownDetail && {
        ...shownDetail,
        current: null,
        rows: shownDetail.rows.map((other) => (other.id === row.id ? { ...other, ...set } : other)),
      },
    );
    unsaved.current += 1;
    run(async () => {
      try {
        const result = await portalApi<Detail>(statementPath, { method: "PATCH", body: { book, ids: [row.id], set } });
        // An answer that misses a newer change would undo it on screen.
        if (unsaved.current === 1) setDetail(result);
      } catch (saveError) {
        setDetail(await portalApi<Detail>(`${statementPath}?${bookQuery}`));
        throw saveError;
      } finally {
        unsaved.current -= 1;
      }
    });
  }

  const addRules = (added: Omit<Rule, "id">[], message: string) =>
    run(async () => {
      await portalApi(`${base}/rules`, {
        method: "POST",
        body: { book, rules: added, ...(openId ? { importId: openId } : {}) },
      });
      setRemember(null);
      if (openId) await reload();
      else await loadBook();
      return message;
    });

  const download = (file: SageFile) =>
    run(() => downloadFile(`${base}/files/${file.id}?${bookQuery}`, file.fileName));

  const mark = (file: SageFile, imported: boolean) =>
    run(async () => {
      await portalApi(`${base}/files/${file.id}`, { method: "PATCH", body: { book, imported, reason: unlockReason } });
      setConfirm(null);
      setUnlockReason("");
      await reload();
      return imported ? "Marked as imported. This statement is now locked." : "Unlocked.";
    });

  /** The mapper already gives this row its vendor and item. */
  const inMapper = (row: Row) => {
    const rule = findVendor(row.description, rules);
    return rule?.vendor === row.vendor && rule.item === row.item;
  };

  const rows = detail?.rows ?? [];
  const locked = detail?.locked ?? false;
  const included = rows.filter((row) => row.include);
  const wrong = rows.filter((row) => row.problems.length > 0);
  const toLook = rows.filter((row) => row.problems.length > 0 || row.note.kind === "look");
  const shown = onlyProblems ? toLook : rows;
  const purchases = included.filter((row) => !row.isSale);
  const sales = included.filter((row) => row.isSale);
  const sum = (list: Row[]) => list.reduce((total, row) => total + row.amount, 0);
  const current = detail?.current ?? null;
  const vendors = [...new Set(rules.map((rule) => rule.vendor))].sort();
  const items = [...new Set(rules.map((rule) => rule.item))].sort();

  return (
    <div className={styles.card}>
      <h2>Prepare for Sage</h2>
      <p className={styles.muted}>
        Only EzPath sees this. Check the vendor, item, tax and ticks, then create the IMP file for Sage.
      </p>
      <datalist id={`${listId}-vendors`}>{vendors.map((name) => <option key={name} value={name} />)}</datalist>
      <datalist id={`${listId}-items`}>{items.map((name) => <option key={name} value={name} />)}</datalist>

      <div className={styles.libraryToolbar}>
        <label className={styles.inlineField}>
          <span>Statement</span>
          <select value={openId} onChange={(event) => open(event.target.value)}>
            <option value="">{statements?.length === 0 ? "No statements yet" : "Choose…"}</option>
            {(statements ?? []).map((row) => (
              <option key={row.id} value={row.id}>
                {row.accountName} · {row.fileName ?? "file"} ({row.rowCount})
                {row.file?.importedAt ? " · in Sage" : row.file ? " · IMP created" : ""}
              </option>
            ))}
          </select>
        </label>
        <button className={styles.linkButton} type="button" onClick={() => setShowMapper(!showMapper)}>
          Mapper ({rules.length})
        </button>
      </div>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {showMapper && (
        <Mapper
          rules={rules}
          busy={busy}
          listId={listId}
          onAdd={addRules}
          onError={setError}
          onDelete={(rule) =>
            run(async () => {
              await portalApi(`${base}/rules/${rule.id}?${bookQuery}`, { method: "DELETE" });
              if (openId) await reload();
              else await loadBook();
              return `“${rule.pattern}” removed from the mapper.`;
            })
          }
        />
      )}

      {openId && !detail && !error && <p className={styles.subtle}>Loading…</p>}
      {detail && (
        <>
          <div className={styles.sageStatus}>
            {current ? (
              <>
                <span>
                  <strong>{current.fileName}</strong>{" "}
                  <span className={`${styles.badge} ${current.importedAt ? styles.badgeGood : styles.badgeInfo}`}>
                    {current.importedAt ? "In Sage · locked" : "Ready to import"}
                  </span>
                  <span className={styles.subtle}>
                    {" "}
                    {count(current.purchaseCount, "purchase")} {formatMoney(current.purchaseCents / 100)} ·{" "}
                    {count(current.saleCount, "sale")} {formatMoney(current.saleCents / 100)} ·{" "}
                    {dateFormat.format(new Date(current.createdAt))} by {current.createdBy.email}
                  </span>
                </span>
                <div className={styles.rowButtons}>
                  <button className={styles.primaryButton} type="button" disabled={busy} onClick={() => download(current)}>
                    Download IMP
                  </button>
                  {!locked && confirm !== "imported" && (
                    <button className={styles.linkButton} type="button" onClick={() => setConfirm("imported")}>
                      I imported it into Sage
                    </button>
                  )}
                  {locked && canUnlock && confirm !== "unlock" && (
                    <button className={styles.linkButton} type="button" onClick={() => setConfirm("unlock")}>
                      Unlock
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <span>
                  {detail.files.length > 0 && (
                    <span className={`${styles.badge} ${styles.badgeWarn}`}>Changed since the last IMP file</span>
                  )}{" "}
                  {count(purchases.length, "purchase")} {formatMoney(-sum(purchases))} · {count(sales.length, "sale")}{" "}
                  {formatMoney(sum(sales))} · {rows.length - included.length} left out
                  {wrong.length > 0 && <strong> · {count(wrong.length, "transaction")} to fix first</strong>}
                </span>
                <button
                  className={styles.primaryButton}
                  type="button"
                  disabled={busy || wrong.length > 0 || included.length === 0}
                  onClick={() =>
                    run(async () => {
                      const result = await portalApi<{ fileName: string }>(`${statementPath}/file`, {
                        method: "POST",
                        body: { book },
                      });
                      await reload();
                      return `${result.fileName} created.`;
                    })
                  }
                >
                  {busy ? "Working…" : "Create IMP file"}
                </button>
              </>
            )}
          </div>
          {confirm === "imported" && current && (
            <div className={styles.confirmBox}>
              <span>Did Sage accept {current.fileName}? This locks the statement.</span>
              <button className={styles.linkButton} type="button" disabled={busy} onClick={() => mark(current, true)}>
                Yes, lock it
              </button>
              <button className={styles.linkButton} type="button" onClick={() => setConfirm(null)}>
                Not yet
              </button>
            </div>
          )}
          {confirm === "unlock" && current && (
            <form
              className={styles.confirmBox}
              onSubmit={(event) => {
                event.preventDefault();
                mark(current, false);
              }}
            >
              <span>Its invoices stay in Sage. Remove them there before importing a new file.</span>
              <input
                className={styles.statusSelect}
                required
                maxLength={500}
                placeholder="Why unlock it?"
                value={unlockReason}
                onChange={(event) => setUnlockReason(event.target.value)}
              />
              <button className={styles.dangerLink} type="submit" disabled={busy}>
                Unlock
              </button>
              <button className={styles.linkButton} type="button" onClick={() => setConfirm(null)}>
                Keep locked
              </button>
            </form>
          )}

          <div className={styles.libraryToolbar}>
            <label className={styles.inlineField}>
              <input type="checkbox" checked={onlyProblems} onChange={(event) => setOnlyProblems(event.target.checked)} />
              <span>Only what needs a look ({toLook.length})</span>
            </label>
            {!locked &&
              (confirm === "reset" ? (
                <span className={styles.confirmBox}>
                  <span>Forget everything typed here and let the mapper fill it again?</span>
                  <button
                    className={styles.dangerLink}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setConfirm(null);
                      run(async () => {
                        await portalApi(`${statementPath}?${bookQuery}`, { method: "DELETE" });
                        await reload();
                        return "Filled again from the mapper.";
                      });
                    }}
                  >
                    Yes, start again
                  </button>
                  <button className={styles.linkButton} type="button" onClick={() => setConfirm(null)}>
                    Keep
                  </button>
                </span>
              ) : (
                <button className={styles.linkButton} type="button" onClick={() => setConfirm("reset")}>
                  Start again from the mapper
                </button>
              ))}
          </div>

          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.sageTable}`}>
              <thead>
                <tr>
                  <th>Sage</th>
                  <th>Transaction</th>
                  <th className={styles.amountCell}>Amount</th>
                  <th>Vendor</th>
                  <th>Item</th>
                  <th>Tax</th>
                  <th>Sale</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <Fragment key={row.id}>
                    <tr className={row.include ? "" : styles.sageLeftOut}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Put ${row.description} into Sage`}
                          checked={row.include}
                          disabled={locked}
                          onChange={(event) => save(row, { include: event.target.checked })}
                        />
                      </td>
                      <td>
                        <div>{row.description}</div>
                        <div className={styles.subtle}>
                          {[row.date, row.category, row.clientNote && `Note: ${row.clientNote}`, row.invoiceNumber]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                        {row.problems.length > 0 ? (
                          <div className={styles.error}>{row.problems.join(" ")}</div>
                        ) : (
                          row.note.text && (
                            <span
                              className={`${styles.badge} ${row.note.kind === "look" ? styles.badgeWarn : styles.badgeMuted}`}
                            >
                              {row.note.text}
                            </span>
                          )
                        )}
                        {!locked && row.vendor && row.item && remember?.id !== row.id && !inMapper(row) && (
                          <button
                            className={styles.linkButton}
                            type="button"
                            onClick={() => setRemember({ id: row.id, pattern: patternFrom(row.description) })}
                          >
                            Remember
                          </button>
                        )}
                      </td>
                      <td className={`${styles.amountCell} ${row.amount < 0 ? styles.amountOut : ""}`}>
                        {formatMoney(row.amount)}
                      </td>
                      {(["vendor", "item"] as const).map((field) => (
                        <td key={field}>
                          <input
                            // A new value from the server replaces what is shown.
                            key={row[field]}
                            className={styles.statusSelect}
                            aria-label={`${field === "vendor" ? "Vendor" : "Item"} for ${row.description}`}
                            list={`${listId}-${field}s`}
                            maxLength={100}
                            defaultValue={row[field]}
                            disabled={locked}
                            onBlur={(event) => {
                              const value = event.target.value.trim();
                              if (value !== row[field]) save(row, { [field]: value });
                            }}
                          />
                        </td>
                      ))}
                      <td>
                        <select
                          className={styles.statusSelect}
                          aria-label={`Tax for ${row.description}`}
                          value={row.taxCode}
                          disabled={locked}
                          onChange={(event) => save(row, { taxCode: event.target.value })}
                        >
                          <option value="">No tax</option>
                          {TAX_CODES.map((code) => (
                            <option key={code} value={code}>
                              {code}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${row.description} is a sale`}
                          checked={row.isSale}
                          disabled={locked || detail.kind === "card"}
                          onChange={(event) => save(row, { isSale: event.target.checked })}
                        />
                      </td>
                    </tr>
                    {remember?.id === row.id && (
                      <tr>
                        <td />
                        <td colSpan={6}>
                          <form
                            className={styles.inlineField}
                            onSubmit={(event: FormEvent) => {
                              event.preventDefault();
                              addRules(
                                [{ pattern: remember.pattern, vendor: row.vendor, item: row.item }],
                                `Saved. “${remember.pattern}” will be ${row.vendor} / ${row.item}.`,
                              );
                            }}
                          >
                            <span>When a description has</span>
                            <input
                              className={styles.statusSelect}
                              required
                              autoFocus
                              minLength={2}
                              maxLength={100}
                              value={remember.pattern}
                              onChange={(event) => setRemember({ id: row.id, pattern: event.target.value })}
                            />
                            <span>
                              use {row.vendor} / {row.item}
                            </span>
                            <button className={styles.linkButton} type="submit" disabled={busy}>
                              Save
                            </button>
                            <button className={styles.linkButton} type="button" onClick={() => setRemember(null)}>
                              Cancel
                            </button>
                          </form>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && <p className={styles.emptyText}>Nothing here needs a look.</p>}
        </>
      )}
    </div>
  );
}

/** The client's mapper: text in a description → vendor and item in Sage. */
function Mapper({
  rules,
  busy,
  listId,
  onAdd,
  onDelete,
  onError,
}: {
  rules: Rule[];
  busy: boolean;
  listId: string;
  onAdd: (rules: Omit<Rule, "id">[], message: string) => void;
  onDelete: (rule: Rule) => void;
  onError: (message: string) => void;
}) {
  const [pattern, setPattern] = useState("");
  const [vendor, setVendor] = useState("");
  const [item, setItem] = useState("");
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const shown = rules.filter((rule) => `${rule.pattern} ${rule.vendor} ${rule.item}`.toLowerCase().includes(term));

  /** The mapper.csv of the desktop tool: Key, SageVendor, VendorMapping. */
  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const [header = [], ...lines] = parseCsv(await file.text());
    const names = header.map((name) => name.trim().toLowerCase());
    const [key, sageVendor, mapping] = ["key", "sagevendor", "vendormapping"].map((name) => names.indexOf(name));
    if (key < 0 || sageVendor < 0 || mapping < 0) {
      onError("This isn’t a mapper.csv: it needs the columns Key, SageVendor and VendorMapping.");
      return;
    }
    const all = lines.map((line) => ({
      pattern: (line[key] ?? "").trim(),
      vendor: (line[sageVendor] ?? "").trim(),
      item: (line[mapping] ?? "").trim(),
    }));
    const complete = all.filter((rule) => rule.pattern.length >= 2 && rule.vendor && rule.item);
    if (complete.length === 0) {
      onError("There are no complete lines in this mapper.");
      return;
    }
    const left = all.filter((rule) => rule.pattern).length - complete.length;
    onAdd(complete, `${complete.length} texts added from ${file.name}.${left ? ` ${left} without a vendor or item left out.` : ""}`);
  }

  function exportCsv() {
    const lines = [["Key", "SageVendor", "VendorMapping"], ...rules.map((rule) => [rule.pattern, rule.vendor, rule.item])];
    const text = `${lines.map((line) => line.map(csvCell).join(",")).join("\r\n")}\r\n`;
    const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "mapper.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={styles.movePanel}>
      <strong>Mapper</strong>
      <p className={styles.muted}>When a description has the text, its vendor and item are filled in. The longest text wins.</p>
      <form
        className={styles.libraryToolbar}
        onSubmit={(event) => {
          event.preventDefault();
          onAdd([{ pattern, vendor, item }], `“${pattern}” added.`);
          setPattern("");
          setVendor("");
          setItem("");
        }}
      >
        <input className={styles.statusSelect} required minLength={2} maxLength={100} placeholder="Description has…" value={pattern} onChange={(e) => setPattern(e.target.value)} />
        <input className={styles.statusSelect} required maxLength={100} placeholder="Vendor" list={`${listId}-vendors`} value={vendor} onChange={(e) => setVendor(e.target.value)} />
        <input className={styles.statusSelect} required maxLength={100} placeholder="Item" list={`${listId}-items`} value={item} onChange={(e) => setItem(e.target.value)} />
        <button className={styles.linkButton} type="submit" disabled={busy}>
          Add
        </button>
        <label className={styles.linkButton}>
          Import mapper.csv
          <input type="file" accept=".csv,text/csv" hidden disabled={busy} onChange={(event) => void importCsv(event)} />
        </label>
        {rules.length > 0 && (
          <button className={styles.linkButton} type="button" onClick={exportCsv}>
            Download mapper.csv
          </button>
        )}
      </form>
      {rules.length > 10 && (
        <input className={styles.statusSelect} type="search" placeholder="Search the mapper" value={search} onChange={(e) => setSearch(e.target.value)} />
      )}
      {rules.length === 0 ? (
        <p className={styles.emptyText}>Nothing yet. Import the client’s mapper.csv, or add texts as you go.</p>
      ) : (
        <ul className={`${styles.historyList} ${styles.moveRows}`}>
          {shown.map((rule) => (
            <li key={rule.id}>
              <span>
                “{rule.pattern}” → <strong>{rule.vendor}</strong> / {rule.item}
              </span>
              <button className={styles.dangerLink} type="button" disabled={busy} onClick={() => onDelete(rule)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
