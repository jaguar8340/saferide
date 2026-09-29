"""Iteration 69 — Backend tests for paid_amount_chf semantics on
PATCH /students/{sid}/invoices/{iid} and GET /accounting/invoices.

Scenarios:
  1. PATCH {status:'paid'} (no explicit amount) → paid_amount_chf auto-defaults
     to full total = price * (1 + mwst/100) + reminder_fee_chf
  2. PATCH {status:'paid', paid_at, paid_amount_chf} → values respected verbatim
  3. PATCH {status:'open'} → paid_at="" and paid_amount_chf=0.0
  4. GET /accounting/invoices → paid_at + paid_amount_chf present per row
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
ADMIN_EMAIL = "admin@saferide.ch"
ADMIN_PASSWORD = "SafeRide2026!"


@pytest.fixture(scope="module")
def api():
    s = requests.Session()
    r = s.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        timeout=15,
    )
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    tok = r.json().get("access_token") or r.json().get("token")
    if tok:
        s.headers.update({"Authorization": f"Bearer {tok}"})
    return s


@pytest.fixture(scope="module")
def test_invoice(api):
    """Create a test student + invoice we can freely mutate."""
    # Create student
    r = api.post(
        f"{BASE_URL}/api/students",
        json={
            "first_name": "TEST_it69",
            "last_name": "Payment",
            "email": "test_it69@example.com",
            "category": "B",
        },
        timeout=15,
    )
    assert r.status_code in (200, 201), r.text
    student = r.json()
    sid = student["id"]

    # Create invoice with price + mwst + reminder fee to test full-total calc
    r = api.post(
        f"{BASE_URL}/api/students/{sid}/invoices",
        json={
            "price_chf": 200.0,
            "title": "TEST_it69 invoice",
            "status": "open",
            "payment_method": "rechnung",
        },
        timeout=15,
    )
    assert r.status_code in (200, 201), r.text
    inv = r.json()
    iid = inv["id"]

    yield sid, iid, inv

    # cleanup
    api.delete(f"{BASE_URL}/api/students/{sid}/invoices/{iid}", timeout=15)
    api.delete(f"{BASE_URL}/api/students/{sid}", timeout=15)


def _expected_total(inv):
    price = float(inv.get("price_chf") or 0)
    mwst = float(inv.get("mwst_rate") or 0)
    fees = float(inv.get("reminder_fee_chf") or 0)
    return round(price * (1 + mwst / 100.0) + fees, 2)


def test_patch_paid_without_amount_auto_defaults_to_total(api, test_invoice):
    sid, iid, inv = test_invoice
    expected = _expected_total(inv)
    r = api.patch(
        f"{BASE_URL}/api/students/{sid}/invoices/{iid}",
        json={"status": "paid"},
        timeout=15,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["status"] == "paid"
    assert data.get("paid_at"), "paid_at should be auto-stamped"
    assert data.get("paid_amount_chf") == expected, (
        f"expected {expected}, got {data.get('paid_amount_chf')}"
    )


def test_patch_open_resets_paid_fields(api, test_invoice):
    sid, iid, _ = test_invoice
    r = api.patch(
        f"{BASE_URL}/api/students/{sid}/invoices/{iid}",
        json={"status": "open"},
        timeout=15,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["status"] == "open"
    assert data.get("paid_at") == ""
    assert data.get("paid_amount_chf") == 0.0


def test_patch_paid_with_explicit_amount_and_date(api, test_invoice):
    sid, iid, _ = test_invoice
    r = api.patch(
        f"{BASE_URL}/api/students/{sid}/invoices/{iid}",
        json={"status": "paid", "paid_at": "2026-09-25", "paid_amount_chf": 95.0},
        timeout=15,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["status"] == "paid"
    assert data["paid_at"] == "2026-09-25"
    assert data["paid_amount_chf"] == 95.0


def test_accounting_list_contains_paid_fields(api, test_invoice):
    r = api.get(f"{BASE_URL}/api/accounting/invoices", timeout=15)
    assert r.status_code == 200, r.text
    rows = r.json()
    assert isinstance(rows, list) and len(rows) > 0
    for row in rows[:20]:
        assert "paid_at" in row, "paid_at missing from row"
        assert "paid_amount_chf" in row, "paid_amount_chf missing from row"
