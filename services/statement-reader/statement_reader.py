#!/usr/bin/env python3
"""Read bank-statement PDFs that contain real text (not scans or photos).

Each statement is proved: opening balance + transactions must equal the closing
balance printed by the bank. Nothing is sent anywhere; it all runs locally.

Supported: Amex, CIBC Mastercard (English/French), Scotiabank Visa,
TD Visa, Canadian Tire / Triangle Mastercard, Wealthsimple Visa,
BMO, RBC business, TD (statement and EasyWeb page) and Wealthsimple chequing,
TD savings and TD line of credit.

To add a layout: write one read_... function that returns (account, kind, rows,
opening, closing), add it to LAYOUTS, and run tests over every saved statement.
"""

from __future__ import annotations

import re
import unicodedata
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

ZERO = Decimal("0")
MONTHS = {"jan": 1, "feb": 2, "fev": 2, "mar": 3, "apr": 4, "avr": 4, "may": 5, "mai": 5,
          "jun": 6, "juin": 6, "jul": 7, "juil": 7, "jlt": 7, "aug": 8, "aou": 8, "sep": 9,
          "oct": 10, "nov": 11, "dec": 12}
PROVINCES = "QC|ON|BC|AB|MB|SK|NS|NB|NL|PE|YT|NT|NU"
CIBC_CATEGORIES = [
    "Magasins de détail et épicerie", "Rénovation de maison et de bureau",
    "Dépenses personnelles et dépenses du", "Services professionnels ou services",
    "Services professionnels et services", "Transports", "Transport", "Restaurants",
    "Voyages", "Hôtels, divertissement et loisirs", "Hôtel, divertissement et loisirs",
    "Santé et éducation", "Versements au comptant et chèques", "Retail and Grocery",
    "Home and Office Improvement", "Personal and Household Expenses",
    "Professional and Financial Services", "Transportation",
    "Hotel, Entertainment and Recreation", "Health and Education", "Foreign Currency Transactions",
]


class StatementError(Exception):
    pass


class UnknownLayout(StatementError):
    """No rules exist for this PDF yet, so nothing is read from it."""


class ScannedStatement(StatementError):
    """A picture of a statement, with no text to read."""


def plain(text: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))


def month_number(text: str) -> int:
    key = plain(text).lower().strip(".")
    for size in (4, 3):
        if key[:size] in MONTHS:
            return MONTHS[key[:size]]
    raise StatementError(f"Unknown month: {text}")


def amount(text: str) -> Decimal:
    """'1 479,19', '1,479.19', '220.97-', '-17,24' and '–$500.00' all work."""
    text = text.replace("–", "-").replace("−", "-").replace("$", "").strip()
    negative = "-" in text
    text = re.sub(r"[^\d.,]", "", text)
    if re.search(r",\d{2}$", text):
        text = text.replace(".", "").replace(",", ".")
    value = Decimal(text.replace(",", ""))
    return -value if negative else value


def dated(month: str, day: str, end: date) -> str:
    """Statements omit the year; use the closing date to work it out."""
    m = month_number(month)
    year = end.year - 1 if m > end.month else end.year
    return date(year, m, int(day)).isoformat()


def tidy(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    # Statements glue the province to a long city name: "VAUDREUIL-DORQC"
    return re.sub(rf"(?<=[A-Za-zÀ-ÿ])(?<! )({PROVINCES})$", r" \1", text) if re.search(
        rf"[A-Za-zÀ-ÿ]{{2,}}({PROVINCES})$", text) else text


def search(pattern: str, text: str, what: str):
    found = re.search(pattern, text, re.I | re.S)
    if not found:
        raise StatementError(f"Could not find the {what} on this statement.")
    return found


def pdf_lines(path: Path) -> list[str]:
    import pdfplumber
    lines: list[str] = []
    with pdfplumber.open(str(path)) as pdf:
        for page in pdf.pages:
            lines += (page.extract_text(x_tolerance=1.5) or "").split("\n")
    return lines


def card_type(value: Decimal, description: str) -> str:
    if value >= 0:
        return "Purchase"
    return "Payment" if re.search(r"PAYMENT|PAIEMENT", description, re.I) else "Credit/Refund"


def card_row(trans: str, post: str, description: str, value: Decimal) -> dict:
    description = re.sub(r"\s+", " ", description).strip()
    return {"transaction_date": trans, "posting_date": post, "description": description,
            "amount_cad": f"{value:.2f}", "transaction_type": card_type(value, description)}


def read_amex(lines, text):
    end = datetime.strptime(search(r"received\s*by\s*([A-Z][a-z]{2}\s*\d+,\s*\d{4})", text, "closing date")
                            .group(1).replace(" ", ""), "%b%d,%Y").date()
    opening = amount(search(r"Previous Balance\s*(-?\$?-?[\d,]+\.\d\d)", text, "previous balance").group(1))
    closing = amount(search(r"Equals New Balance\s*(-?\$?-?[\d,]+\.\d\d)", text, "new balance").group(1))
    rows = []
    for line in lines:
        m = re.match(r"^([A-Z][a-z]{2}) (\d{1,2}) ([A-Z][a-z]{2}) (\d{1,2}) (.+?) (-?[\d,]+\.\d\d)$", line.strip())
        if m:
            rows.append(card_row(dated(m[1], m[2], end), dated(m[3], m[4], end), m[5], amount(m[6])))
    return "Amex-Card", "card", rows, opening, closing


def read_cibc(lines, text):
    french = "Solde ant" in text
    money = r"(-?\d{1,3}(?:[ \u00a0]\d{3})*,\d{2}|-?[\d,]+\.\d{2})"
    if french:
        m = search(r"Date du relev[ée].{0,80}?(\d{1,2})\s*([a-zéûA-Z]+)\.?\s+(\d{4})", text, "statement date")
        end = date(int(m[3]), month_number(m[2]), int(m[1]))
        first, last = r"Solde ant[ée]rieur\s*", r"Solde total\s*=?\s*"
    else:
        m = search(r"Statement Date.{0,80}?([A-Z][a-z]+)\s*(\d{1,2}),?\s*(\d{4})", text, "statement date")
        end = date(int(m[3]), month_number(m[1]), int(m[2]))
        first, last = r"Previous balance\s*", r"Total balance\s*=?\s*"

    def balance(label, what):
        m = search(label + r"\$?\s*" + money + r"\s*\$?\s*(CR)?", text, what)
        value = amount(m.group(1))
        return -value if m.group(2) else value

    opening, closing = balance(first, "previous balance"), balance(last, "total balance")
    rows, section = [], ""
    for line in lines:
        line = re.sub(r"^[ÝŸ]\s*", "", line.strip())  # CIBC's bonus-points mark
        head = plain(line).lower()
        if head.startswith(("vos paiements", "your payments")):
            section = "payments"
        elif head.startswith(("vos interets", "your interest")):
            section = "interest"
        elif head.startswith(("vos nouveaux frais", "your new charges")):
            section = "charges"
        m = re.match(r"^([^\W\d]{3,5})\.? (\d{1,2}) ([^\W\d]{3,5})\.? (\d{1,2}) (.+?) " + money + r"$", line)
        if not m or not section:
            continue
        try:
            trans, post = dated(m[1], m[2], end), dated(m[3], m[4], end)
        except (StatementError, ValueError):
            continue
        description, value = m[5], amount(m[6])
        description = re.sub(r"^[ÝŸ]\s*", "", description)
        description = re.sub(r"\s*\d+[.,]\d+\s*%$", "", description)
        for category in CIBC_CATEGORIES:
            if description.lower().endswith(category.lower()):
                description = description[: -len(category)]
                break
        rows.append(card_row(trans, post, tidy(description), -abs(value) if section == "payments" else value))
    return "CIBC-Mastercard", "card", rows, opening, closing


def read_scotia(lines, text):
    end = datetime.strptime(re.sub(r"\s", "", search(
        r"Statement\s*Date\s*([A-Z][a-z]{2}\s*\d+,\s*\d{4})", text, "statement date").group(1)), "%b%d,%Y").date()
    opening = amount(search(r"Previous\s*balance.*?/\d\d\s*(-?\$[\d,]+\.\d\d-?)", text, "previous balance").group(1))
    closing = amount(search(r"Account\s*Balance[^=\n]{0,6}=\s*(-?\$[\d,]+\.\d\d-?)", text, "account balance").group(1))
    rows, open_row = [], None
    for line in lines:
        line = line.strip()
        m = re.match(r"^(\d{3}) ([A-Z][a-z]{2}) ?(\d{1,2}) ([A-Z][a-z]{2}) ?(\d{1,2}) (.+?) ([\d,]+\.\d\d-?)$", line)
        if m:
            open_row = {"reference_number": m[1], **card_row(
                dated(m[2], m[3], end), dated(m[4], m[5], end), tidy(m[6]), amount(m[7]))}
            rows.append(open_row)
        elif open_row:
            # Continuations are capitals ending in a province, or the province alone
            if re.fullmatch(rf"[A-Z0-9#&'*. /-]*({PROVINCES})", line) and len(line) < 45:
                open_row["description"] = tidy(open_row["description"] + " " + re.sub(r"(#\d+)(?=[A-Z])", r"\1 ", line))
            open_row = None
    return "Scotiabank-Visa", "card", rows, opening, closing


def bank_row(day: str, description: str, change: Decimal, balance: Decimal) -> dict:
    return {"Date": day, "Description": re.sub(r"\s+", " ", description).strip(),
            "Debit": f"{-change:.2f}" if change < 0 else "",
            "Credit": f"{change:.2f}" if change >= 0 else "", "Balance": f"{balance:.2f}"}


def read_bmo(lines, text):
    m = search(r"For\s*the\s*period\s*ending\s*([A-Z][a-z]+)\s*(\d+),\s*(\d{4})", text, "period end")
    end = date(int(m[3]), month_number(m[1]), int(m[2]))
    rows, opening, balance, last, printed = [], None, None, None, None
    m = re.search(r"#\s*\d{4}\s*[\d-]+\s+(-?[\d,]+\.\d\d)\s+([\d,]+\.\d\d)\s+([\d,]+\.\d\d)\s+(-?[\d,]+\.\d\d)", text)
    if m:
        printed = amount(m[4])
    for line in lines:
        line = line.strip()
        m = re.match(r"^([A-Z][a-z]{2}) ?(\d{2}) (.+?) ((?:-?[\d,]+\.\d\d ?)+)$", line)
        if m:
            numbers = [amount(n) for n in m[4].split()]
            label = re.sub(r"\s", "", m[3]).lower()
            if label.startswith("openingbalance"):
                opening = balance = numbers[-1]
            elif label.startswith("closingtotals"):
                last = None
            elif balance is not None and len(numbers) >= 2:
                change = numbers[-1] - balance
                if abs(change) != abs(numbers[-2]):
                    raise StatementError(f"A line does not fit the running balance: {line}")
                balance = numbers[-1]
                last = bank_row(dated(m[1], m[2], end), m[3], change, balance)
                rows.append(last)
        elif last and re.match(r"^\d{1,2}[A-Z]{3}\d{4},|^REMITLY", line):
            last["Description"] += " " + line
    if opening is None:
        raise StatementError("Could not find the opening balance on this statement.")
    if printed is None:
        raise StatementError("Could not find the closing balance on this statement.")
    return "BMO-Chequing", "bank", rows, opening, printed


def pdf_words(path: Path, cut_notices: bool = False) -> list[list[list[dict]]]:
    """Pages > lines > words with positions. Bold text drawn twice is read once.
    cut_notices: keep only what lies between the DATE and AMOUNT($) headings; cards print
    notices to the right and printing codes to the left."""
    import pdfplumber
    pages = []
    with pdfplumber.open(str(path)) as pdf:
        for page in pdf.pages:
            lines: list[list[dict]] = []
            words = page.dedupe_chars().extract_words(x_tolerance=1.5)
            edge = max((w["x1"] + 3 for w, before in zip(words[1:], words)
                        if w["text"] == "AMOUNT($)" or (w["text"] == "($)" and before["text"] == "AMOUNT")), default=None)
            left = min((w["x0"] - 10 for w in words if w["text"] == "DATE"), default=0)
            for word in sorted(words, key=lambda w: (w["top"], w["x0"])):
                if cut_notices and edge is not None and not (word["x0"] >= left and word["x1"] <= edge):
                    continue
                if lines and abs(word["top"] - lines[-1][0]["top"]) < 4:
                    lines[-1].append(word)
                else:
                    lines.append([word])
            pages.append([sorted(line, key=lambda w: w["x0"]) for line in lines])
    return pages


def parse_rbc(pages, text):
    """RBC prints the date once a day and the balance only after some rows, so the
    column an amount sits in decides debit or credit, and each printed balance is checked."""
    m = search(r"to\s+([A-Z][a-z]+) (\d{1,2}), (\d{4})", text, "statement period")
    end = date(int(m[3]), month_number(m[1]), int(m[2]))
    opening = amount(search(r"Opening balance on [A-Za-z]+ \d+, \d{4}\s*(-?\s*\$?-?[\d,]+\.\d\d)", text, "opening balance")[1])
    closing = amount(search(r"Closing balance on [A-Za-z]+ \d+, \d{4}\s*=?\s*(-?\s*\$?-?[\d,]+\.\d\d)", text, "closing balance")[1])
    rows, balance, day, waiting = [], opening, "", []
    for lines in pages:
        columns = None
        for line in lines:
            words = [w["text"] for w in line]
            joined = " ".join(words)
            if joined.startswith("Date Description"):
                columns = [w["x1"] for w in line if w["text"] == "($)"]
                if len(columns) != 3:
                    raise StatementError("The amount columns on this RBC statement look different from usual.")
                continue
            if not columns or joined.startswith("Opening balance"):
                continue
            if joined.startswith(("Closing balance", "Account Fees")):
                columns = None
                continue
            if re.fullmatch(r"\d+ of \d+", joined):
                continue
            values, rest = {}, []
            for w in line:
                near = min(range(3), key=lambda i: abs(columns[i] - w["x1"]))
                if re.fullmatch(r"-?[\d,]+\.\d\d-?", w["text"]) and abs(columns[near] - w["x1"]) < 6:
                    values[near] = amount(w["text"])
                else:
                    rest.append(w["text"])
            if len(rest) >= 2 and re.fullmatch(r"\d{1,2}", rest[0]) and re.fullmatch(r"[A-Z][a-z]{2}", rest[1]):
                day, rest = dated(rest[1], rest[0], end), rest[2:]
            waiting += rest
            if 0 in values or 1 in values:
                if not day:
                    raise StatementError(f"A row has no date: {joined}")
                change = values.get(1, ZERO) - values.get(0, ZERO)
                balance += change
                rows.append(bank_row(day, " ".join(waiting), change, balance))
                waiting = []
            if 2 in values and values[2] != balance:
                raise StatementError(f"The balance does not follow at: {joined}")
    return "RBC-Chequing", "bank", rows, opening, closing


def read_wealthsimple(lines, text):
    m = search(r"BALANCE\s+[A-Z]{3} \d+ BALANCE\s+([–-]?\$[\d,]+\.\d\d)\s+([–-]?\$[\d,]+\.\d\d)", text, "balances")
    opening, closing = amount(m[1]), amount(m[2])
    rows = []
    for line in lines:
        line = line.strip()
        m = re.match(r"^(\d{4}-\d\d-\d\d) (\d{4}-\d\d-\d\d) (.+?) ([–-]?\$[\d,]+\.\d\d) ([–-]?\$[\d,]+\.\d\d)$", line)
        if m:
            rows.append(bank_row(m[2], m[3], amount(m[4]), amount(m[5])))
        elif rows and (line.startswith("∙∙∙∙") or "(executed at" in line):
            rows[-1]["Description"] += " " + line
    return "WS-Chequing", "bank", rows, opening, closing


def parse_td(pages, text):
    """TD prints the date after the amounts and a balance once a day, so the column
    an amount sits in decides in or out. Each printed balance and both totals are checked."""
    m = search(r"([A-Z]{3}) ?(\d{2})/(\d{2}) ?- ?([A-Z]{3}) ?(\d{2})/(\d{2})", text, "statement period")
    end = date(2000 + int(m[6]), month_number(m[4]), int(m[5]))
    rows, opening, balance, checked = [], None, None, 0
    for lines in pages:
        edges, totals = None, [ZERO, ZERO]  # TD prints totals page by page
        for line in lines:
            joined = " ".join(w["text"] for w in line)
            head = {w["text"].lower(): w["x0"] for w in line}
            if {"description", "withdrawals", "deposits", "date", "balance"} <= set(head):
                edges = head
                continue
            if not edges:
                continue
            if joined.startswith("Account/Transaction Type"):
                edges = None
                continue
            out = into = left = day = None
            words = []
            for w in line:
                if w["x1"] < edges["description"] - 45:
                    continue  # printing codes in the left margin
                value = re.fullmatch(r"(-?[\d,]*\.\d\d)(OD|-)?", w["text"])
                if value and w["x1"] > edges["withdrawals"]:
                    number = amount(value[1]) * (-1 if value[2] else 1)
                    if w["x1"] < edges["deposits"]: out = number
                    elif w["x1"] < edges["date"]: into = number
                    else: left = number
                elif re.fullmatch(r"[A-Z]{3}\d{2}", w["text"]) and abs(w["x0"] - edges["date"]) < 25:
                    day = dated(w["text"][:3], w["text"][3:], end)
                elif w["text"] == "OD" and left is not None:
                    left = -abs(left)
                else:
                    words.append(w["text"])
            name = " ".join(words)
            if name.upper() in ("BALANCE FORWARD", "STARTING BALANCE"):
                if opening is None:
                    opening = balance = left
                elif left != balance:
                    raise StatementError("The balance carried to the next page does not follow.")
            elif day and (out is not None or into is not None) and balance is not None:
                change = (into or ZERO) - (out or ZERO)
                balance += change
                totals[0] += out or ZERO
                totals[1] += into or ZERO
                rows.append(bank_row(day, name, change, balance))
                if left is not None and left != balance:
                    raise StatementError(f"The balance does not follow at: {joined}")
            elif not words and not day and out is not None and into is not None:
                if [out, into] != totals:
                    raise StatementError(f"The printed totals do not match the rows: {joined}")
                checked = len(rows)
    if opening is None:
        raise StatementError("Could not find the opening balance on this statement.")
    if checked != len(rows):
        raise StatementError("Could not find the printed totals on this statement.")
    return "TD-Chequing", "bank", rows, opening, balance


def parse_td_easyweb(lines, text):
    """A printed EasyWeb account page. Newest first, with a balance on every row."""
    rows = []
    for line in lines:
        m = re.match(r"^([A-Z][a-z]{2}) (\d{1,2}), (\d{4}) (.+?) ([\d,]+\.\d\d) (\(?-?\$[\d,]+\.\d\d\)?)$", line.strip())
        if m:
            left = amount(m[6]) * (-1 if m[6].startswith("(") else 1)
            name = re.sub(r"^View (more|Cheque) ", "", m[4])
            rows.append((date(int(m[3]), month_number(m[1]), int(m[2])).isoformat(), name, amount(m[5]), left))
    if len(rows) < 2:
        raise StatementError("No transactions were found on this TD page.")
    rows.reverse()
    out, balance = [], None
    for day, name, value, left in rows:
        change = value if balance is None else left - balance
        if abs(change) != value:
            raise StatementError(f"The balance does not follow at: {day} {name}")
        out.append(bank_row(day, name, change, left))
        balance = left
    first = out[0]  # no earlier balance on the page, so its direction can't be proved
    sign = 1 if re.search(r"DEPOSIT|PAYROLL|TFR-FR|REFUND", first["Description"], re.I) else -1
    first.update(bank_row(first["Date"], first["Description"], rows[0][2] * sign, rows[0][3]))
    return "TD-Chequing", "bank", out, rows[0][3] - rows[0][2] * sign, balance


def read_td_loc(lines, text):
    m = search(r"Statement Period: ?[A-Z][a-z]+ \d+, \d{4} to ([A-Z][a-z]+) (\d+), (\d{4})", text, "statement period")
    end = date(int(m[3]), month_number(m[1]), int(m[2]))
    rows, opening, closing, balance = [], None, None, ZERO
    for line in lines:
        m = re.match(r"^([A-Z][a-z]{2}) (\d{2}) (.+?) (-?[\d,]+\.\d\d)$", line.strip())
        if not m:
            continue
        name = re.sub(r"\s", "", m[3]).upper()
        if name == "OPENINGBALANCE":
            opening = balance = amount(m[4])
        elif name == "CLOSINGBALANCE":
            closing = amount(m[4])
            break
        elif opening is not None:
            # A line of credit owes money: an advance is money out, a payment money in
            balance += amount(m[4])
            rows.append(bank_row(dated(m[1], m[2], end), m[3], -amount(m[4]), -balance))
    if opening is None or closing is None:
        raise StatementError("Could not find the balances on this statement.")
    return "TD-LOC", "bank", rows, -opening, -closing


def page_text(pages) -> list[str]:
    return [" ".join(w["text"] for w in line) for page in pages for line in page]


def parse_td_visa(pages, text):
    m = search(r"STATEMENT DATE: ?([A-Z][a-z]+) (\d+), (\d{4})", text, "statement date")
    end = date(int(m[3]), month_number(m[1]), int(m[2]))
    opening = amount(search(r"PREVIOUS STATEMENT BALANCE (-? ?\$[\d,]+\.\d\d)", text, "previous balance")[1])
    closing = amount(search(r"TOTAL NEW BALANCE (-? ?\$[\d,]+\.\d\d)", text, "new balance")[1])
    rows, open_row = [], None
    for line in page_text(pages):
        m = re.match(r"^([A-Z]{3}) (\d{1,2}) ([A-Z]{3}) (\d{1,2}) (.+?) (-?\$[\d,]+\.\d\d)$", line)
        if m:
            open_row = card_row(dated(m[1], m[2], end), dated(m[3], m[4], end), m[5], amount(m[6]))
            rows.append(open_row)
        elif line.startswith(("FOREIGN CURRENCY", "@ EXCHANGE", "@EXCHANGE")) or not line:
            continue
        else:
            if open_row and re.fullmatch(r"[A-Za-zÀ-ÿ0-9 .'&/*#-]{2,24}", line) and "Continued" not in line:
                open_row["description"] += " " + line
            open_row = None
    return "TD-Visa", "card", rows, opening, closing


def parse_canadian_tire(pages, text):
    m = search(r"For the period: [A-Z][a-z]+ \d+, \d{4} to ([A-Z][a-z]+) (\d+), (\d{4})", text, "statement period")
    end = date(int(m[3]), month_number(m[1]), int(m[2]))
    opening = amount(search(r"Balance from your last statement (-?\$[\d,]+\.\d\d)", text, "last balance")[1])
    closing = amount(search(r"Your New Balance (-?\$[\d,]+\.\d\d)", text, "new balance")[1])
    rows, open_row = [], None
    for line in page_text(pages[1:]):
        if line.startswith("Other details about your account") or line.startswith("Details of your Canadian Tire store"):
            break  # itemizes purchases already listed above
        m = re.match(r"^([A-Z][a-z]{2}) (\d{1,2}) ([A-Z][a-z]{2}) (\d{1,2}) (.+?) (-?[\d,]+\.\d\d)$", line)
        if m:
            open_row = card_row(dated(m[1], m[2], end), dated(m[3], m[4], end), m[5], amount(m[6]))
            rows.append(open_row)
        elif line:
            if open_row and not re.match(r"Total |Purchases|TRANSACTION|DATE ", line) and len(line) < 30:
                open_row["description"] += " " + line
            open_row = None
    for row in rows:
        row["description"] = tidy(row["description"])
    return "Triangle-Mastercard", "card", rows, opening, closing


def read_wealthsimple_visa(lines, text):
    m = search(r"Statement date ([A-Z][a-z]+) (\d+), (\d{4})", text, "statement date")
    end = date(int(m[3]), month_number(m[1]), int(m[2]))
    opening = amount(search(r"Previous balance ([–-]?\$[\d,]+\.\d\d)", text, "previous balance")[1])
    closing = amount(search(r"New balance ([–-]?\$[\d,]+\.\d\d)", text, "new balance")[1])
    kinds = r"Purchase|Payment|Refund initiated|Refund settled|Refund|Fee|Interest|Cash advance|Credit|Adjustment"
    rows = []
    for line in lines:
        m = re.match(rf"^([A-Z][a-z]{{2}}) (\d+) ([A-Z][a-z]{{2}}) (\d+) ({kinds}) (.+?) ([–-]?\$[\d,]+\.\d\d)$", line.strip())
        if m:
            row = card_row(dated(m[1], m[2], end), dated(m[3], m[4], end), m[6], amount(m[7]))
            if m[5] == "Payment":
                row["transaction_type"] = "Payment"
                row["description"] = "PAYMENT " + row["description"]
            rows.append(row)
    return "WealthSimple-Visa", "card", rows, opening, closing


DATE_TEXT = r"(?:[A-Za-z]{3,9}\.? ?\d{1,2}(?:, ?\d{4})?|\d{1,2} [^\W\d_]{3,9}(?: \d{4})?)"


def find_period(text: str):
    """The period printed on the statement, or None. Used for a warning, never a block."""
    def parse(value, year):
        m = re.search(r"([^\W\d_]{3,9})", value)
        day = re.search(r"(?<!\d)(\d{1,2})(?!\d)", value)
        own = re.search(r"\d{4}", value)
        return date(int(own[0]) if own else year, month_number(m[1]), int(day[1]))
    m = re.search(r"([A-Z]{3}) ?(\d{2})/(\d{2}) ?- ?([A-Z]{3}) ?(\d{2})/(\d{2})", text)
    try:
        if m:
            return (date(2000 + int(m[3]), month_number(m[1]), int(m[2])), date(2000 + int(m[6]), month_number(m[4]), int(m[5])))
        for m in re.finditer(rf"({DATE_TEXT}) ?(?:-|–|—|to|au|\s) ?({DATE_TEXT})", text):
            if not re.search(r"\d{4}", m[2]):
                continue
            try:
                last = parse(m[2], 0)
                first = parse(m[1], last.year)
                if first > last:
                    first = first.replace(year=last.year - 1)
            except (StatementError, ValueError):
                continue
            if 5 <= (last - first).days <= 100:
                return first, last
    except (StatementError, ValueError):
        pass
    return None


# What identifies each layout: words that must all appear (spaces removed, lower case).
# "lines" readers work on plain text lines, "words" readers on positions,
# "left" readers on positions without the column of notices on the right.
LAYOUTS = [
    (("triangle", "mastercard", "balancefromyourlaststatement"), "left", parse_canadian_tire),
    (("americanexpress", "equalsnewbalance"), "lines", read_amex),
    (("cibc.com", "mastercard"), "lines", read_cibc),
    (("scotiabank", "visa", "accountbalance"), "lines", read_scotia),
    (("businessbankingstatement", "bmo.com"), "lines", read_bmo),
    (("royalbankofcanada", "businessaccountstatement"), "words", parse_rbc),
    (("easyweb", "accountactivity", "withdrawals", "yourtransactionsfor"), "lines", parse_td_easyweb),
    (("yourlineofcreditstatement", "td"), "lines", read_td_loc),
    (("previousstatementbalance", "activitydescription", "tdcanadatrust"), "left", parse_td_visa),
    (("statementofaccount", "withdrawals", "deposits", "td"), "words", parse_td),
    (("wealthsimple", "creditcard", "minimumpayment"), "lines", read_wealthsimple_visa),
    (("wealthsimple", "chequing"), "lines", read_wealthsimple),
]


def read_statement(path) -> dict:
    """Return the transactions and whether they add up to the bank's own balance."""
    path = Path(path)
    lines = pdf_lines(path)
    text = "\n".join(lines)
    if len(text.strip()) < 200:
        raise ScannedStatement("This PDF is a scan (a picture), so there is no text to read.")
    squashed = re.sub(r"\s", "", text).lower()
    for marks, source, reader in LAYOUTS:
        if all(mark in squashed for mark in marks):
            name, kind, rows, opening, closing = reader(
                lines if source == "lines" else pdf_words(path, source == "left"), text)
            break
    else:
        raise UnknownLayout("This bank or account type is not set up yet.")
    if kind == "card":
        total = sum((Decimal(r["amount_cad"]) for r in rows), ZERO)
    else:
        total = sum((Decimal(r["Credit"] or 0) - Decimal(r["Debit"] or 0) for r in rows), ZERO)
    warnings, period = [], find_period(text)
    if period:
        late = [r for r in rows if not period[0].isoformat() <= (r.get("posting_date") or r["Date"]) <= period[1].isoformat()]
        if late:
            warnings.append(f"{len(late)} posting date(s) fall outside the statement period "
                            f"{period[0]} to {period[1]}.")
    if reader is parse_td_easyweb:
        warnings.append("This is a printed web page, not a statement: there is no closing balance to prove the "
                        "first and last rows. Check them by eye.")
    return {"account": name, "kind": kind, "rows": rows, "opening": opening, "closing": closing,
            "difference": closing - opening - total, "period": period, "warnings": warnings}
