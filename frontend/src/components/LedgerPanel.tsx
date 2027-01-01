"use client";

import { type FormEvent, useCallback, useEffect, useId, useMemo, useState } from "react";
import { getFirebaseAuth } from "@/lib/firebase";
import { portalApi } from "@/lib/api";
import { formatMoney } from "@/lib/statementCsv";
import styles from "./portal.module.css";
import { LedgerImportWizard } from "./LedgerImportWizard";
import { SagePanel } from "./SagePanel";

type Category = { id: string; name: string; sortOrder: number; isActive: boolean };
type Rule = { id: string; pattern: string; category: { id: string; name: string } };
type ImportRow = {
  id: string;
  accountName: string;
  fileName: string | null;
  rowCount: number;
  skippedCount: number;
  createdAt: string;
  uploadedBy: { email: string };
};
type Transaction = {
  id: string;
  transactionDate: string;
  description: string;
  amount: number;
  accountName: string;
  taxIncluded: boolean;
  note: string | null;
  categorizedAt: string | null;
  category: { id: string } | null;
  ledgerImport: { id: string };
};
type BookData = { categories: Category[]; rules: Rule[]; imports: ImportRow[]; transactions: Transaction[] };
type Panel = "import" | "categories" | "rules" | "imports" | "sage" | null;

const PAGE = 100;
const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const UNCATEGORIZED = "_uncategorized";
const CATEGORIZED = "_categorized";

/** "$1,234.50", "-91.96" or "91" → 9196-style cents, ignoring the sign; null if not a number. */
function parseAmountCents(value: string) {
  const cleaned = value.replace(/[\s$,]/g, "").replace(/^[-+]/, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/**
 * Transactions of one business or person ("book"): categorize, tax-included,
 * notes. Staff also import statements, manage categories and rules, export
 * and delete.
 */
export function LedgerPanel({
  workspaceId,
  book,
  mode,
  canManageCategories = false,
}: {
  workspaceId: string;
  /** "company:<id>" or "person:<id>". */
  book: string;
  mode: "admin" | "client";
  /** Client view: the client's administrator manages categories and rules too. */
  canManageCategories?: boolean;
}) {
  const idPrefix = useId();
  const isStaff = mode === "admin";
  const managesCategories = isStaff || canManageCategories;
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [data, setData] = useState<BookData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [account, setAccount] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [amountFilter, setAmountFilter] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [bulkCategory, setBulkCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmUndoId, setConfirmUndoId] = useState<string | null>(null);

  const base = `/api/workspaces/${workspaceId}/ledger`;
  const load = useCallback(async () => {
    try {
      const result = await portalApi<BookData>(`${base}?book=${encodeURIComponent(book)}&year=${year}`);
      setData(result);
      setError("");
    } catch (loadError) {
      setError(errorText(loadError, "Couldn’t load transactions."));
    }
  }, [base, book, year]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function changed(message: string) {
    setNotice(message);
    setPanel(null);
    setSelected(new Set());
    await load();
  }

  async function act(run: () => Promise<string>) {
    setBusy(true);
    setError("");
    try {
      const message = await run();
      await changed(message);
    } catch (actError) {
      setError(errorText(actError, "That didn’t work. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const categories = useMemo(() => data?.categories ?? [], [data]);
  const categoryNames = useMemo(() => new Map(categories.map((category) => [category.id, category.name])), [categories]);
  const accounts = useMemo(
    () => [...new Set((data?.transactions ?? []).map((row) => row.accountName))].sort(),
    [data],
  );
  const transactions = data?.transactions ?? [];
  const categorized = transactions.filter((row) => row.category).length;
  const term = search.trim().toLowerCase();
  // "$1,234.50" or "-91.96" → cents; a specific amount matches money in or out.
  const amountCents = parseAmountCents(amountFilter);
  const filtered = transactions.filter(
    (row) =>
      (!account || row.accountName === account) &&
      (categoryFilter === ""
        ? true
        : categoryFilter === UNCATEGORIZED
          ? !row.category
          : categoryFilter === CATEGORIZED
            ? Boolean(row.category)
            : row.category?.id === categoryFilter) &&
      (!dateFrom || row.transactionDate >= dateFrom) &&
      (!dateTo || row.transactionDate <= dateTo) &&
      (amountCents === null || Math.round(Math.abs(row.amount) * 100) === amountCents) &&
      (!term || row.description.toLowerCase().includes(term) || (row.note ?? "").toLowerCase().includes(term)),
  );
  const visible = filtered.slice(0, shown);
  // Counted for the phone "Filters (n)" button; search has its own box.
  const activeFilters = [account !== "", categoryFilter !== "", dateFrom !== "", dateTo !== "", amountCents !== null].filter(
    Boolean,
  ).length;
  function clearFilters() {
    setSearch("");
    setCategoryFilter("");
    setDateFrom("");
    setDateTo("");
    setAmountFilter("");
    setAccount("");
  }
  const totals = filtered.reduce(
    (sum, row) => ({ in: sum.in + Math.max(row.amount, 0), out: sum.out + Math.min(row.amount, 0) }),
    { in: 0, out: 0 },
  );

  const setCategory = (ids: string[], categoryId: string | null) =>
    act(async () => {
      const result = await portalApi<{ updated: number }>(`${base}/categorize`, {
        method: "POST",
        body: { book, ids, categoryId },
      });
      return ids.length === 1 ? "Saved." : `${result.updated} transactions updated.`;
    });

  const setTaxIncluded = (ids: string[], taxIncluded: boolean) =>
    act(async () => {
      const result = await portalApi<{ updated: number }>(`${base}/tax-included`, {
        method: "POST",
        body: { book, ids, taxIncluded },
      });
      return `${result.updated} transaction${result.updated === 1 ? "" : "s"} updated.`;
    });

  async function exportSelected() {
    setBusy(true);
    setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in to continue.");
      const response = await fetch(`${base}/export`, {
        method: "POST",
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ book, ids: [...selected] }),
      });
      if (!response.ok) throw new Error("Couldn’t export.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `transactions-${year}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setNotice(`Exported ${selected.size} transactions.`);
    } catch (exportError) {
      setError(errorText(exportError, "Couldn’t export."));
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string, on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  const activeCategories = categories.filter((category) => category.isActive);
  const categoryOptions = (current: string | null) => (
    <>
      <option value="">— Uncategorized —</option>
      {categories
        .filter((category) => category.isActive || category.id === current)
        .map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
    </>
  );

  return (
    <>
      <div className={styles.libraryToolbar}>
        <label className={styles.inlineField}>
          <span>Year</span>
          <select
            value={year}
            onChange={(e) => {
              setYear(Number(e.target.value));
              // Dates belong to the year just left.
              setDateFrom("");
              setDateTo("");
              setSelected(new Set());
              setShown(PAGE);
            }}
          >
            {Array.from({ length: 8 }, (_, index) => thisYear - index).map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        {!isStaff && canManageCategories && (
          <div className={styles.rowButtons}>
            <button className={styles.linkButton} type="button" onClick={() => setPanel(panel === "categories" ? null : "categories")}>
              Categories ({activeCategories.length})
            </button>
            <button className={styles.linkButton} type="button" onClick={() => setPanel(panel === "rules" ? null : "rules")}>
              Rules ({data?.rules.length ?? 0})
            </button>
          </div>
        )}
        {isStaff && (
          <div className={styles.rowButtons}>
            <button className={styles.linkButton} type="button" onClick={() => setPanel(panel === "import" ? null : "import")}>
              Import statement
            </button>
            <button className={styles.linkButton} type="button" onClick={() => setPanel(panel === "categories" ? null : "categories")}>
              Categories ({activeCategories.length})
            </button>
            <button className={styles.linkButton} type="button" onClick={() => setPanel(panel === "rules" ? null : "rules")}>
              Rules ({data?.rules.length ?? 0})
            </button>
            <button className={styles.linkButton} type="button" onClick={() => setPanel(panel === "imports" ? null : "imports")}>
              Import history
            </button>
            <button className={styles.linkButton} type="button" onClick={() => setPanel(panel === "sage" ? null : "sage")}>
              Prepare for Sage
            </button>
          </div>
        )}
      </div>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {isStaff && panel === "import" && (
        <LedgerImportWizard
          workspaceId={workspaceId}
          book={book}
          accountSuggestions={accounts}
          categoryNames={categoryNames}
          onDone={changed}
          onCancel={() => setPanel(null)}
        />
      )}
      {managesCategories && panel === "categories" && data && (
        <CategoriesManager base={base} book={book} categories={categories} onChanged={changed} />
      )}
      {managesCategories && panel === "rules" && data && (
        <RulesManager base={base} book={book} year={year} rules={data.rules} categories={activeCategories} onChanged={changed} />
      )}
      {isStaff && panel === "sage" && <SagePanel workspaceId={workspaceId} book={book} />}
      {isStaff && panel === "imports" && data && (
        <div className={styles.card}>
          <h2>Import history</h2>
          {data.imports.length === 0 ? (
            <p className={styles.emptyText}>Nothing imported yet.</p>
          ) : (
            <ul className={styles.historyList}>
              {data.imports.map((row) => (
                <li key={row.id}>
                  <strong>{row.accountName}</strong>
                  <span className={styles.subtle}>
                    {row.fileName ?? "file"} · {row.rowCount} imported
                    {row.skippedCount ? `, ${row.skippedCount} skipped` : ""} · {dateFormat.format(new Date(row.createdAt))} ·{" "}
                    {row.uploadedBy.email}
                  </span>
                  {confirmUndoId === row.id ? (
                    <span className={styles.confirmBox}>
                      <span>
                        Remove its {row.rowCount} transactions and their categories?
                      </span>
                      <button
                        className={styles.dangerLink}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirmUndoId(null);
                          void act(async () => {
                            await portalApi(`${base}/imports/${row.id}?book=${encodeURIComponent(book)}`, { method: "DELETE" });
                            return "Import undone.";
                          });
                        }}
                      >
                        Yes, undo import
                      </button>
                      <button className={styles.linkButton} type="button" onClick={() => setConfirmUndoId(null)}>
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button className={styles.dangerLink} type="button" disabled={busy} onClick={() => setConfirmUndoId(row.id)}>
                      Undo import
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!data ? (
        !error && <p className={styles.subtle}>Loading…</p>
      ) : transactions.length === 0 ? (
        <p className={styles.emptyText}>
          {isStaff
            ? `No transactions for ${year}. Use “Move to Transactions” on a bank statement in Documents, or “Import statement” here.`
            : `No transactions for ${year} yet.`}
        </p>
      ) : (
        <>
          <div className={styles.ledgerSummary}>
            <span>
              <strong>{categorized}</strong> of {transactions.length} categorized
            </span>
            <div className={styles.progressBar} aria-hidden="true">
              <span style={{ width: `${Math.round((categorized / transactions.length) * 100)}%` }} />
            </div>
          </div>

          <div className={`${styles.libraryToolbar} ${styles.ledgerFilters} ${filtersOpen ? styles.ledgerFiltersOpen : ""}`}>
            <label className={`${styles.inlineField} ${styles.ledgerSearch}`}>
              <span>Search</span>
              <input
                className={styles.statusSelect}
                type="search"
                placeholder="Description or note"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className={`${styles.inlineField} ${styles.ledgerFilter}`}>
              <span>Category</span>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="">All transactions</option>
                <option value={UNCATEGORIZED}>Uncategorized only ({transactions.length - categorized})</option>
                <option value={CATEGORIZED}>Categorized only ({categorized})</option>
                {categories.length > 0 && (
                  <optgroup label="In category">
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
            <label className={`${styles.inlineField} ${styles.ledgerFilter}`}>
              <span>From</span>
              <input
                type="date"
                min={`${year}-01-01`}
                max={dateTo || `${year}-12-31`}
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </label>
            <label className={`${styles.inlineField} ${styles.ledgerFilter}`}>
              <span>To</span>
              <input
                type="date"
                min={dateFrom || `${year}-01-01`}
                max={`${year}-12-31`}
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </label>
            <label className={`${styles.inlineField} ${styles.ledgerFilter}`}>
              <span>Amount</span>
              <input
                inputMode="decimal"
                placeholder="e.g. 91.96"
                value={amountFilter}
                onChange={(e) => setAmountFilter(e.target.value)}
              />
            </label>
            {accounts.length > 1 && (
              <label className={`${styles.inlineField} ${styles.ledgerFilter}`}>
                <span>Account</span>
                <select value={account} onChange={(e) => setAccount(e.target.value)}>
                  <option value="">All accounts</option>
                  {accounts.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {/* Phones only: the other filters stay folded away until needed. */}
            <button
              className={`${styles.secondaryButton} ${styles.ledgerFilterToggle}`}
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              Filters{activeFilters > 0 ? ` (${activeFilters})` : ""}
            </button>
          </div>
          <div className={styles.ledgerTotals}>
            <p className={styles.subtle}>
              {filtered.length} shown · in {formatMoney(totals.in)} · out {formatMoney(-totals.out)}
            </p>
            {(activeFilters > 0 || term) && (
              <button className={styles.linkButton} type="button" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>

          {categories.length === 0 && (
            <p className={styles.muted}>
              {isStaff
                ? "No categories yet: open “Categories” to add some or copy a template."
                : canManageCategories
                  ? "No categories yet: open “Categories” to add some or copy a template."
                  : "EzPath hasn’t set up categories yet."}
            </p>
          )}

          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.ledgerTable} ${styles.ledgerSelecting}`}>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Select all shown"
                      checked={visible.length > 0 && visible.every((row) => selected.has(row.id))}
                      onChange={(e) =>
                        setSelected((current) => {
                          const next = new Set(current);
                          for (const row of visible) {
                            if (e.target.checked) next.add(row.id);
                            else next.delete(row.id);
                          }
                          return next;
                        })
                      }
                    />
                  </th>
                  <th className={styles.ledgerDate}>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Category</th>
                  <th>Tax</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td className={styles.ledgerPick}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${row.description}`}
                        checked={selected.has(row.id)}
                        onChange={(e) => toggle(row.id, e.target.checked)}
                      />
                    </td>
                    <td className={`${styles.subtle} ${styles.ledgerDate}`}>{row.transactionDate}</td>
                    <td className={styles.ledgerMain}>
                      <div className={styles.ledgerName}>{row.description}</div>
                      <div className={`${styles.subtle} ${styles.ledgerMeta}`}>
                        <span className={styles.ledgerDateInline}>{row.transactionDate} · </span>
                        {row.accountName}
                      </div>
                      {noteId === row.id ? (
                        <form
                          className={`${styles.inlineConfirm} ${styles.ledgerNoteWide}`}
                          onSubmit={(event: FormEvent<HTMLFormElement>) => {
                            event.preventDefault();
                            void act(async () => {
                              await portalApi(`${base}/transactions/${row.id}`, {
                                method: "PATCH",
                                body: { book, note: noteText },
                              });
                              setNoteId(null);
                              return "Note saved.";
                            });
                          }}
                        >
                          <input
                            className={styles.statusSelect}
                            maxLength={1000}
                            autoFocus
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            placeholder="Note for EzPath / the client"
                          />
                          <button className={styles.linkButton} type="submit" disabled={busy}>
                            Save
                          </button>
                          <button className={styles.linkButton} type="button" onClick={() => setNoteId(null)}>
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          className={`${styles.linkButton} ${row.note ? styles.ledgerNoteWide : styles.ledgerNote}`}
                          type="button"
                          onClick={() => {
                            setNoteId(row.id);
                            setNoteText(row.note ?? "");
                          }}
                        >
                          {row.note ? `Note: ${row.note}` : "Add note"}
                        </button>
                      )}
                    </td>
                    <td className={`${styles.amountCell} ${row.amount < 0 ? styles.amountOut : ""}`}>{formatMoney(row.amount)}</td>
                    <td className={styles.ledgerCategory}>
                      <select
                        className={`${styles.categorySelect} ${row.category ? "" : styles.categorySelectEmpty}`}
                        aria-label={`Category for ${row.description}`}
                        value={row.category?.id ?? ""}
                        disabled={busy || categories.length === 0}
                        onChange={(e) => void setCategory([row.id], e.target.value || null)}
                      >
                        {categoryOptions(row.category?.id ?? null)}
                      </select>
                    </td>
                    <td className={styles.ledgerTax}>
                      <label className={styles.taxField}>
                        <input
                          type="checkbox"
                          checked={row.taxIncluded}
                          disabled={busy}
                          onChange={(e) => {
                            const taxIncluded = e.target.checked;
                            void act(async () => {
                              await portalApi(`${base}/transactions/${row.id}`, {
                                method: "PATCH",
                                body: { book, taxIncluded },
                              });
                              return "Saved.";
                            });
                          }}
                        />
                        <span>Sales tax included</span>
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > shown && (
            <button className={styles.secondaryButton} type="button" onClick={() => setShown(shown + PAGE)}>
              Show more ({filtered.length - shown} left)
            </button>
          )}

          {selected.size > 0 && (
            <div className={`${styles.bulkBar} ${isStaff ? "" : styles.bulkBarClient}`}>
              <strong>{selected.size} selected</strong>
              <label className={styles.inlineField} htmlFor={`${idPrefix}-bulk`}>
                <span>Set category</span>
                <select id={`${idPrefix}-bulk`} className={styles.categorySelect} value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)}>
                  {categoryOptions(null)}
                </select>
              </label>
              <button className={styles.linkButton} type="button" disabled={busy} onClick={() => void setCategory([...selected], bulkCategory || null)}>
                Apply
              </button>
              <span className={styles.bulkTax}>
                <span>Sales tax included:</span>
                <button className={styles.linkButton} type="button" disabled={busy} onClick={() => void setTaxIncluded([...selected], true)}>
                  Yes
                </button>
                <button className={styles.linkButton} type="button" disabled={busy} onClick={() => void setTaxIncluded([...selected], false)}>
                  No
                </button>
              </span>
              {isStaff && (
                <>
                  <button className={styles.linkButton} type="button" disabled={busy} onClick={exportSelected}>
                    Export CSV
                  </button>
                  {confirmDelete ? (
                    <>
                      <span>Delete {selected.size}?</span>
                      <button
                        className={styles.dangerLink}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirmDelete(false);
                          void act(async () => {
                            await portalApi(`${base}/delete`, { method: "POST", body: { book, ids: [...selected] } });
                            return "Transactions deleted.";
                          });
                        }}
                      >
                        Yes, delete
                      </button>
                      <button className={styles.linkButton} type="button" onClick={() => setConfirmDelete(false)}>
                        Keep
                      </button>
                    </>
                  ) : (
                    <button className={styles.dangerLink} type="button" onClick={() => setConfirmDelete(true)}>
                      Delete
                    </button>
                  )}
                </>
              )}
              <button className={styles.linkButton} type="button" onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function CategoriesManager({
  base,
  book,
  categories,
  onChanged,
}: {
  base: string;
  book: string;
  categories: Category[];
  onChanged: (message: string) => Promise<void>;
}) {
  const [sets, setSets] = useState<{ id: string; name: string; items: string[]; isActive: boolean }[]>([]);
  const [setId, setSetId] = useState("");
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // EzPath's templates, readable by staff and the client's administrator.
    void portalApi<{ sets: typeof sets }>(`${base}/category-sets`)
      .then((result) => setSets(result.sets.filter((set) => set.isActive)))
      .catch(() => undefined);
  }, [base]);

  async function run(request: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError("");
    try {
      await request();
      setName("");
      setRenaming(null);
      await onChanged(message);
    } catch (runError) {
      setError(errorText(runError, "That didn’t work."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.card}>
      <h2>Categories</h2>
      <p className={styles.muted}>This business’s or person’s own list. Hidden categories stay on past transactions.</p>
      <div className={styles.libraryToolbar}>
        <form
          className={styles.inlineField}
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => portalApi(`${base}/categories`, { method: "POST", body: { book, name } }), `${name} added.`);
          }}
        >
          <input className={styles.statusSelect} required maxLength={100} placeholder="New category" value={name} onChange={(e) => setName(e.target.value)} />
          <button className={styles.linkButton} type="submit" disabled={busy}>
            Add
          </button>
        </form>
        {sets.length > 0 && (
          <div className={styles.inlineField}>
            <select value={setId} onChange={(e) => setSetId(e.target.value)}>
              <option value="">Copy a template…</option>
              {sets.map((set) => (
                <option key={set.id} value={set.id}>
                  {set.name} ({set.items.length})
                </option>
              ))}
            </select>
            <button
              className={styles.linkButton}
              type="button"
              disabled={busy || !setId}
              onClick={() =>
                void run(() => portalApi(`${base}/categories`, { method: "POST", body: { book, setId } }), "Template copied (existing names kept).")
              }
            >
              Copy
            </button>
          </div>
        )}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {categories.length === 0 ? (
        <p className={styles.emptyText}>No categories yet.</p>
      ) : (
        <ul className={styles.historyList}>
          {categories.map((category) => (
            <li key={category.id}>
              {renaming?.id === category.id ? (
                <form
                  className={styles.inlineField}
                  onSubmit={(event) => {
                    event.preventDefault();
                    void run(
                      () =>
                        portalApi(`${base}/categories/${category.id}`, {
                          method: "PATCH",
                          body: { book, name: renaming.name, isActive: category.isActive, sortOrder: category.sortOrder },
                        }),
                      "Category renamed.",
                    );
                  }}
                >
                  <input className={styles.statusSelect} required maxLength={100} value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} />
                  <button className={styles.linkButton} type="submit" disabled={busy}>
                    Save
                  </button>
                  <button className={styles.linkButton} type="button" onClick={() => setRenaming(null)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <span className={category.isActive ? "" : styles.subtle}>
                    {category.name}
                    {!category.isActive && " (hidden)"}
                  </span>
                  <button className={styles.linkButton} type="button" onClick={() => setRenaming({ id: category.id, name: category.name })}>
                    Rename
                  </button>
                  <button
                    className={styles.linkButton}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          portalApi(`${base}/categories/${category.id}`, {
                            method: "PATCH",
                            body: { book, name: category.name, isActive: !category.isActive, sortOrder: category.sortOrder },
                          }),
                        category.isActive ? "Category hidden." : "Category shown.",
                      )
                    }
                  >
                    {category.isActive ? "Hide" : "Show"}
                  </button>
                  <button
                    className={styles.dangerLink}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => portalApi(`${base}/categories/${category.id}?book=${encodeURIComponent(book)}`, { method: "DELETE" }),
                        "Category deleted.",
                      )
                    }
                  >
                    Delete
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RulesManager({
  base,
  book,
  year,
  rules,
  categories,
  onChanged,
}: {
  base: string;
  book: string;
  year: number;
  rules: Rule[];
  categories: Category[];
  onChanged: (message: string) => Promise<void>;
}) {
  const [pattern, setPattern] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [applyNow, setApplyNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(request: () => Promise<string>) {
    setBusy(true);
    setError("");
    try {
      const message = await request();
      setPattern("");
      await onChanged(message);
    } catch (runError) {
      setError(errorText(runError, "That didn’t work."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.card}>
      <h2>Rules</h2>
      <p className={styles.muted}>
        When a description contains the text, new imports get that category automatically. Nothing
        already categorized is changed.
      </p>
      <form
        className={styles.libraryToolbar}
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            const result = await portalApi<{ applied: number }>(`${base}/rules`, {
              method: "POST",
              body: { book, pattern, categoryId, applyNow, year },
            });
            return applyNow ? `Rule added and applied to ${result.applied} uncategorized transactions.` : "Rule added.";
          });
        }}
      >
        <input
          className={styles.statusSelect}
          required
          minLength={3}
          maxLength={100}
          placeholder="Description contains… e.g. HYDRO"
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
        />
        <select className={styles.categorySelect} required value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Category…</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <label className={styles.inlineField}>
          <input type="checkbox" checked={applyNow} onChange={(e) => setApplyNow(e.target.checked)} />
          <span>Also apply to {year}’s uncategorized</span>
        </label>
        <button className={styles.linkButton} type="submit" disabled={busy}>
          Add rule
        </button>
      </form>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {rules.length === 0 ? (
        <p className={styles.emptyText}>No rules yet.</p>
      ) : (
        <ul className={styles.historyList}>
          {rules.map((rule) => (
            <li key={rule.id}>
              <span>
                “{rule.pattern}” → <strong>{rule.category.name}</strong>
              </span>
              <button
                className={styles.dangerLink}
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await portalApi(`${base}/rules/${rule.id}?book=${encodeURIComponent(book)}`, { method: "DELETE" });
                    return "Rule deleted.";
                  })
                }
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
