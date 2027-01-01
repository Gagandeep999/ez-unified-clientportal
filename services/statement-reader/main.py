"""Private service: reads one bank-statement PDF from the portal's bucket.

Cloud Run accepts calls only from the portal's service account. The request names a
stored document; the file is read into memory, never written anywhere, and nothing from
a statement is logged.
"""

from __future__ import annotations

import logging
import os
import re
import tempfile
from decimal import Decimal
from pathlib import Path

from flask import Flask, jsonify, request

import statement_reader as reader

MAX_BYTES = 25 * 1024 * 1024
MAX_PAGES = 80
# Only the portal's own opaque document paths, in the one configured bucket.
STORAGE_PATH = re.compile(r"^workspaces/[0-9a-fA-F-]{32,36}/documents/[0-9a-fA-F-]{32,36}$")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 4096
logging.getLogger("pdfminer").setLevel(logging.ERROR)


class Refused(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


def download(path: str) -> bytes:
    from google.cloud import storage
    blob = storage.Client().bucket(os.environ["DOCUMENTS_BUCKET"]).get_blob(path)
    if blob is None:
        raise Refused(404, "not_found", "The file is no longer available.")
    if blob.size > MAX_BYTES:
        raise Refused(413, "too_large", "This PDF is over 25 MB.")
    return blob.download_as_bytes()


def cents(value) -> int:
    return int((Decimal(str(value or 0)) * 100).to_integral_value())


def read(data: bytes) -> dict:
    import pdfplumber
    if not data.startswith(b"%PDF"):
        raise Refused(422, "unreadable", "This file is not a PDF.")
    # pdfplumber reads from a path; Cloud Run's temp folder is memory and is removed here.
    with tempfile.NamedTemporaryFile(suffix=".pdf") as handle:
        handle.write(data)
        handle.flush()
        try:
            with pdfplumber.open(handle.name) as pdf:
                if len(pdf.pages) > MAX_PAGES:
                    raise Refused(422, "unreadable", f"This PDF has more than {MAX_PAGES} pages.")
            result = reader.read_statement(Path(handle.name))
        except Refused:
            raise
        except reader.UnknownLayout:
            raise Refused(422, "unknown_layout", "This statement format isn’t set up yet.")
        except reader.ScannedStatement:
            raise Refused(422, "scan", "This PDF is a scan (a picture), so there is no text to read.")
        except reader.StatementError as error:
            # The layout is known but something didn't fit. The reader's message can quote a
            # row, so only its type is logged; the message goes back to staff.
            raise Refused(422, "does_not_fit", str(error))
        except Exception as error:
            app.logger.warning("PDF not readable: %s", type(error).__name__)
            raise Refused(422, "unreadable", "This PDF couldn’t be read. It may be damaged or password-protected.")
    rows = []
    for number, row in enumerate(result["rows"], start=1):
        if "amount_cad" in row:  # cards: a purchase is money out
            rows.append({"rowNumber": number, "date": row["transaction_date"], "postedDate": row["posting_date"],
                         "description": row["description"], "amountCents": -cents(row["amount_cad"])})
        else:
            rows.append({"rowNumber": number, "date": row["Date"], "postedDate": row["Date"],
                         "description": row["Description"],
                         "amountCents": cents(row["Credit"]) - cents(row["Debit"])})
    sign = -1 if result["kind"] == "card" else 1  # a card balance is money owed
    period = result["period"]
    return {
        "account": result["account"],
        "kind": result["kind"],
        "rows": rows,
        "openingCents": sign * cents(result["opening"]),
        "closingCents": sign * cents(result["closing"]),
        "periodStart": period[0].isoformat() if period else None,
        "periodEnd": period[1].isoformat() if period else None,
        "warnings": result["warnings"],
    }


@app.post("/read")
def read_route():
    path = (request.get_json(silent=True) or {}).get("storagePath", "")
    try:
        if not isinstance(path, str) or not STORAGE_PATH.match(path):
            raise Refused(400, "invalid_path", "Invalid document.")
        return jsonify(read(download(path)))
    except Refused as refused:
        return jsonify({"error": {"code": refused.code, "message": refused.message}}), refused.status


@app.get("/")
def health():
    return jsonify({"status": "ok", "layouts": len(reader.LAYOUTS)})
