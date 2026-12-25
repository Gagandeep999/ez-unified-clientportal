# Demo client data: Q-Branch Gadgets (spy theme)

Everything here is invented, with nods to the spy films rather than their
actual characters. Sample files are in `docs/samples/demo/` (watermarked
SAMPLE). Phone numbers use the 555-01xx range reserved for fiction; people's
emails use example.com, which can't receive mail.

## Client (Edit client)

| Field | Value |
|---|---|
| Client name | Q-Branch Gadgets |
| Code | DMO |
| Contact email | demo@ezpathconsulting.com |
| Phone | 514-555-0107 |
| Address | 707 Rue des Agents-Secrets, Laval, QC H7X 0A7 |

## People

| | James Bondurant | Penny Moneyworth | Vesper Lindqvist |
|---|---|---|---|
| Preferred name | James | Penny | Vesper |
| Relationship | Primary | Other (business partner) | Spouse / partner (of James) |
| Email | james.bondurant@example.com | penny.moneyworth@example.com | vesper.lindqvist@example.com |
| Phone | 514-555-0107 | 514-555-0170 | 514-555-0177 |
| EzPath does personal taxes | Yes | Yes | Yes |
| SIN / date of birth | leave blank | leave blank | leave blank |

## Business

| Field | Value |
|---|---|
| Name | Q-Branch Gadgets Inc. |
| Type | Corporation |
| Industry | Specialty gadgets and gear |
| Fiscal year end | December |
| Corporation number | 1170070071 |
| Email / phone | hq@example.com · 514-555-0107 |
| Address | 707 Rue des Agents-Secrets, Laval, QC H7X 0A7 |

Registrations (made-up numbers):

| Authority | Type | Number |
|---|---|---|
| CRA | Business number (BN) | 870070071 |
| CRA | GST/HST account (RT) | 870070071 RT0001 |
| CRA | Payroll account (RP) | 870070071 RP0001 |
| CRA | Corporate income tax (RC) | 870070071 RC0001 |
| Revenu Québec | QST account (TQ) | 1200700707 TQ0001 |
| Revenu Québec | Identification number (IC) | 1200700707 |
| Registraire des entreprises (REQ) | NEQ | 1170070071 |

Owners & directors:

| Person | Role | Title | Ownership |
|---|---|---|---|
| James Bondurant | Shareholder | | 70% |
| James Bondurant | Director | President | |
| Penny Moneyworth | Shareholder | | 30% |
| Penny Moneyworth | Director | Secretary-Treasurer | |

## Filings

**Waiting on client** is what puts an item under the client's "We need
from you". Tip: add GST/QST starting at Q3 2026, then **Mark filed**
(confirmation `QST-2026-Q3-00707`, filed Oct 30, 2026) so it moves to Q4
and shows a filed history.

Business (Q-Branch Gadgets Inc.):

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
| James Bondurant | T1 personal | 2026 | Waiting on client |
| James Bondurant | TP-1 Québec | 2026 | Waiting on client |
| Penny Moneyworth | T1 + TP-1 | 2026 | Not started |
| Vesper Lindqvist | T1 + TP-1 | 2026 | Not started |

## Documents (upload as staff, visible to the client)

| File | Type | Belongs to | Year / period |
|---|---|---|---|
| 2025 Financial statements - Q-Branch Gadgets.pdf | Financial statement | Business | 2025 |
| 2025 Corporate tax summary - T2 and CO-17.pdf | Corporate tax | Business | 2025 |
| GST-QST return Q3 2026 - summary.pdf | GST/QST return | Business | 2026 Q3 |
| Engagement letter 2026 - signed.pdf | Signed document | Business | 2026 |
| 2025 Personal tax summary - James Bondurant.pdf | Return summary | James Bondurant | 2025 |

## Transactions

Import `demo-qbranch-chequing-2026Q4.csv` into the business's book
(Oct 1 to Dec 22, 2026; 77 rows; account name "Chequing 0070").
Categorize most rows; leave a few uncategorized. Suggested categories:

| Description contains | Category |
|---|---|
| STRIPE, DOUBLE-O AGENCY | Sales |
| GADGET PARTS, LASER OPTICS | Cost of goods sold (components) |
| PAIE | Wages |
| ARC/CRA, REVENU QUEBEC - REMISE | Payroll remittances |
| REVENU QUEBEC - TPS/TVQ | Sales tax payments |
| LOYER | Rent |
| HYDRO-QUEBEC, BELL | Utilities and telecom |
| ASSURANCE | Insurance |
| SHAKEN NOT STIRRED, TUXEDO | Meals and entertainment / Uniforms |
| VOL, HOTEL | Travel |
| COURRIER | Shipping |
| VISA AFFAIRES | Credit card payment |
| FRAIS DE SERVICE | Bank fees |

Staff-only items (notes, credentials) aren't visible in the demo, so skip them.
