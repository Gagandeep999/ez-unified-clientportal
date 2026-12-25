# Demo client data: Maple & Rye Bakery

Everything here is invented. Sample files are in `docs/samples/demo/`.
Phone numbers use the 555-01xx range, which is reserved for fiction;
people's emails use example.com, which can't receive mail.

## Client (Edit client)

| Field | Value |
|---|---|
| Client name | Maple & Rye Bakery |
| Code | DMO (already set) |
| Contact email | demo@ezpathconsulting.com (already set) |
| Phone | 514-555-0142 |
| Address | 1475 Rue des Érables, Laval, QC H7X 0A0 |

## People

| | Sophie Tremblay | Daniel Okafor | Marc Roy |
|---|---|---|---|
| Relationship | Primary | Other | Spouse / partner (of Sophie) |
| Email | sophie.tremblay@example.com | daniel.okafor@example.com | marc.roy@example.com |
| Phone | 514-555-0167 | 514-555-0188 | 514-555-0119 |
| EzPath does personal taxes | Yes | Yes | Yes |
| SIN / date of birth | leave blank | leave blank | leave blank |

## Business

| Field | Value |
|---|---|
| Name | Maple & Rye Bakery Inc. |
| Type | Corporation |
| Industry | Bakery and café |
| Fiscal year end | December |
| Corporation number | 1179342685 |
| Email / phone | bonjour@example.com · 514-555-0142 |
| Address | 1475 Rue des Érables, Laval, QC H7X 0A0 |

Registrations (made-up numbers):

| Authority | Type | Number |
|---|---|---|
| CRA | Business number (BN) | 741362985 |
| CRA | GST/HST account (RT) | 741362985 RT0001 |
| CRA | Payroll account (RP) | 741362985 RP0001 |
| CRA | Corporate income tax (RC) | 741362985 RC0001 |
| Revenu Québec | QST account (TQ) | 1226789541 TQ0001 |
| Revenu Québec | Identification number (IC) | 1226789541 |
| Registraire des entreprises (REQ) | NEQ | 1179342685 |

Owners & directors:

| Person | Role | Title | Ownership |
|---|---|---|---|
| Sophie Tremblay | Shareholder | | 60% |
| Sophie Tremblay | Director | President | |
| Daniel Okafor | Shareholder | | 40% |
| Daniel Okafor | Director | Secretary | |

## Filings

Status matters: **Waiting on client** is what puts an item under the client's
"We need from you". Tip: add GST/QST starting at Q3 2026, then **Mark filed**
(confirmation `QST-2026-Q3-48213`, filed Oct 30, 2026) so it moves to Q4
and shows a filed history.

Business (Maple & Rye Bakery Inc.):

| Filing | Frequency | Next period | Status |
|---|---|---|---|
| GST/QST return | Quarterly | Q4 2026 (after marking Q3 filed) | Waiting on client |
| Payroll source deductions remittance | Monthly | Dec 2026 | Ready to file |
| Québec source deductions remittance | Monthly | Dec 2026 | In progress |
| T4 slips and summary | Annual | 2026 | Not started |
| RL-1 slips and summary | Annual | 2026 | Not started |
| Financial statements | Annual | FY 2026 | Not started |
| T2 corporation income tax return | Annual | FY 2026 | Not started |
| CO-17 corporation income tax return | Annual | FY 2026 | Not started |
| Annual updating declaration (REQ) | Annual | 2026 | Not started |

People:

| Person | Filing | Period | Status |
|---|---|---|---|
| Sophie Tremblay | T1 personal | 2026 | Waiting on client |
| Sophie Tremblay | TP-1 Québec | 2026 | Waiting on client |
| Daniel Okafor | T1 + TP-1 | 2026 | Not started |
| Marc Roy | T1 + TP-1 | 2026 | Not started |

## Documents (upload as staff, visible to the client)

| File | Type | Belongs to | Year / period |
|---|---|---|---|
| 2025 Financial statements - Maple and Rye Bakery.pdf | Financial statement | Business | 2025 |
| 2025 Corporate tax summary - T2 and CO-17.pdf | Corporate tax | Business | 2025 |
| GST-QST return Q3 2026 - summary.pdf | GST/QST return | Business | 2026 Q3 |
| Engagement letter 2026 - signed.pdf | Signed document | Business | 2026 |
| 2025 Personal tax summary - Sophie Tremblay.pdf | Return summary | Sophie Tremblay | 2025 |

## Transactions

Import `demo-maple-rye-chequing-2026Q4.csv` into the business's book
(Oct 1 to Dec 22, 2026; 88 rows; account name "Desjardins chequing 0412").
Categorize most rows and leave a handful uncategorized so the progress bar
looks real. Suggested categories:

| Description contains | Category |
|---|---|
| SQUARE CANADA, TRAITEUR | Sales |
| MEUNERIE, LAITERIE | Cost of goods sold (ingredients) |
| EMBALLAGES, COSTCO | Supplies and packaging |
| PAIE | Wages |
| ARC/CRA, REVENU QUEBEC - REMISE | Payroll remittances |
| REVENU QUEBEC - TPS/TVQ | Sales tax payments |
| LOYER | Rent |
| HYDRO-QUEBEC, ENERGIR, BELL | Utilities and telecom |
| INTACT | Insurance |
| RBC VISA | Credit card payment |
| FRAIS DE SERVICE | Bank fees |

Staff-only items (notes, credentials) aren't visible in the demo, so skip them.
