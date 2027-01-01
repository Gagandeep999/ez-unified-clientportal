"""Invented statements only. Run: pip install -r requirements.txt pytest reportlab && pytest"""
import io
from decimal import Decimal

import pytest
from reportlab.pdfgen import canvas

import main
import statement_reader as reader

PATH = "workspaces/11111111-1111-1111-1111-111111111111/documents/22222222-2222-2222-2222-222222222222"


def pdf(draw) -> bytes:
    buffer = io.BytesIO()
    page = canvas.Canvas(buffer, pagesize=(612, 792))
    draw(page)
    page.save()
    return buffer.getvalue()


def td_statement(total_out="50.00", balance="1,050.00"):
    def draw(c):
        c.setFont("Helvetica", 9)
        c.drawString(90, 760, "Statement of Account Account Type Statement From To")
        c.drawString(90, 745, "Branch No. Account No. AUG 31/23 - SEP 29/23")
        for x, text in ((108, "Description"), (229, "Withdrawals"), (339, "Deposits"), (420, "Date"), (480, "Balance")):
            c.drawString(x, 700, text)
        lines = [("STARTING BALANCE", None, None, "AUG31", "1,000.00"), ("PAY COMPANY", None, "100.00", "SEP05", None),
                 ("SHOP", "50.00", None, "SEP05", balance)]
        for i, (name, out, into, day, left) in enumerate(lines):
            y = 685 - i * 14
            c.drawString(69, y, name)
            if out: c.drawRightString(305, y, out)
            if into: c.drawRightString(404, y, into)
            c.drawString(417, y, day)
            if left: c.drawRightString(534, y, left)
        c.drawRightString(305, 640, total_out)
        c.drawRightString(404, 640, "100.00")
        c.drawString(69, 600, "Account/Transaction Type Fees")
        c.drawString(69, 580, "Visit www.td.com. ACCOUNT ISSUED BY: THE TORONTO-DOMINION BANK. " + "Please check this statement. " * 3)
    return pdf(draw)


@pytest.fixture
def call(monkeypatch):
    def send(data, path=PATH):
        monkeypatch.setattr(main, "download", lambda _path: data)
        return main.app.test_client().post("/read", json={"storagePath": path})
    return send


def test_known_layout(call):
    response = call(td_statement())
    body = response.get_json()
    assert response.status_code == 200
    assert [(r["date"], r["description"], r["amountCents"]) for r in body["rows"]] == [
        ("2023-09-05", "PAY COMPANY", 10000), ("2023-09-05", "SHOP", -5000)]
    assert body["openingCents"] + sum(r["amountCents"] for r in body["rows"]) == body["closingCents"] == 105000
    assert (body["periodStart"], body["periodEnd"]) == ("2023-08-31", "2023-09-29")


@pytest.mark.parametrize("change", [{"total_out": "50.01"}, {"balance": "1,050.01"}])
def test_known_layout_that_does_not_add_up_is_refused(call, change):
    response = call(td_statement(**change))
    assert response.status_code == 422 and response.get_json()["error"]["code"] == "does_not_fit"


def test_unknown_layout_scan_and_rubbish(call):
    unknown = pdf(lambda c: [c.drawString(50, 700 - i * 15, "Some Other Bank monthly statement line of text") for i in range(10)])
    assert call(unknown).get_json()["error"]["code"] == "unknown_layout"
    assert call(pdf(lambda c: c.rect(10, 10, 100, 100))).get_json()["error"]["code"] == "scan"
    assert call(b"hello").get_json()["error"]["code"] == "unreadable"
    assert call(b"%PDF-1.4 broken").get_json()["error"]["code"] == "unreadable"


@pytest.mark.parametrize("path", ["", "../secret", "workspaces/x/documents/y", PATH + "/../../other", 5, None])
def test_only_document_paths(call, path):
    assert call(td_statement(), path).status_code == 400


def test_card_rows_are_money_out(monkeypatch, call):
    row = reader.card_row("2026-10-01", "2026-10-02", "SHOP", Decimal("12.50"))
    monkeypatch.setattr(reader, "read_statement", lambda _p: {
        "account": "X-Visa", "kind": "card", "rows": [row], "opening": Decimal("100"), "closing": Decimal("112.50"),
        "difference": Decimal(0), "period": None, "warnings": []})
    body = call(td_statement()).get_json()
    assert body["rows"][0]["amountCents"] == -1250
    assert body["openingCents"] + body["rows"][0]["amountCents"] == body["closingCents"]
