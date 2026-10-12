"""
Iteration 71 — Abo-Guthaben (lesson_credit_balance) feature tests.

Covers:
  1. Student schema accepts lesson_credit_balance (POST/PATCH).
  2. Portal /dashboard surfaces lesson_credit_balance.
  3. Creating an invoice with abo_deduct_count=N deducts min(N, balance)
     from the student and persists abo_applied / abo_balance_after on
     the invoice.
  4. Balance never goes negative (cap at 0).
  5. DIREKT-Rechnung does NOT deduct from the abo.
  6. abo_deduct_count=0 → no deduction, no abo stamp.
"""
import os
import uuid

import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")

ADMIN_EMAIL = "admin@saferide.ch"
ADMIN_PASSWORD = "SafeRide2026!"


# --------------------------- fixtures ------------------------------------
@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        timeout=15,
    )
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture
def test_student(admin_headers):
    """Create a disposable student with initial abo balance = 5."""
    tag = uuid.uuid4().hex[:6]
    payload = {
        "first_name": f"TEST_it71_{tag}",
        "last_name": "AboStudent",
        "email": f"test_it71_{tag}@example.com",
        "phone": "",
        "category": "B",
        "lesson_credit_balance": 5,
    }
    r = requests.post(f"{BASE_URL}/api/students", json=payload, headers=admin_headers, timeout=15)
    assert r.status_code in (200, 201), r.text
    sid = r.json()["id"]
    yield r.json()
    # cleanup
    try:
        requests.delete(f"{BASE_URL}/api/students/{sid}", headers=admin_headers, timeout=10)
    except Exception:
        pass


# --------------------------- 1. schema -----------------------------------
def test_student_create_accepts_lesson_credit_balance(test_student):
    assert test_student["lesson_credit_balance"] == 5


def test_student_patch_lesson_credit_balance(admin_headers, test_student):
    sid = test_student["id"]
    r = requests.patch(
        f"{BASE_URL}/api/students/{sid}",
        json={"lesson_credit_balance": 10},
        headers=admin_headers,
        timeout=15,
    )
    assert r.status_code == 200, r.text
    # GET verifies persistence
    g = requests.get(f"{BASE_URL}/api/students/{sid}", headers=admin_headers, timeout=10)
    assert g.status_code == 200
    assert g.json()["lesson_credit_balance"] == 10


def test_student_patch_rejects_negative_balance(admin_headers, test_student):
    sid = test_student["id"]
    r = requests.patch(
        f"{BASE_URL}/api/students/{sid}",
        json={"lesson_credit_balance": -3},
        headers=admin_headers,
        timeout=15,
    )
    # ge=0 → 422
    assert r.status_code in (400, 422), r.text


# --------------------------- 2. invoice deduction ------------------------
def _create_invoice(headers, sid, abo_deduct_count=0, is_direct=False, price=120.0):
    payload = {
        "lesson_date": "2026-01-15",
        "duration_min": 45,
        "price_chf": price,
        "mwst_rate": 0.0,
        "payment_method": "bar",
        "status": "open",
        "note": "",
        "abo_deduct_count": abo_deduct_count,
        "is_direct": is_direct,
    }
    r = requests.post(
        f"{BASE_URL}/api/students/{sid}/invoices",
        json=payload,
        headers=headers,
        timeout=15,
    )
    return r


def test_invoice_abo_deduct_normal(admin_headers, test_student):
    sid = test_student["id"]
    # Current balance 5
    r = _create_invoice(admin_headers, sid, abo_deduct_count=2)
    assert r.status_code in (200, 201), r.text
    inv = r.json()
    assert inv["abo_applied"] == 2
    assert inv["abo_balance_after"] == 3
    # Student balance updated
    g = requests.get(f"{BASE_URL}/api/students/{sid}", headers=admin_headers, timeout=10)
    assert g.json()["lesson_credit_balance"] == 3


def test_invoice_abo_deduct_capped_at_balance(admin_headers, test_student):
    sid = test_student["id"]
    # Set balance to 1
    requests.patch(
        f"{BASE_URL}/api/students/{sid}",
        json={"lesson_credit_balance": 1},
        headers=admin_headers,
        timeout=10,
    )
    r = _create_invoice(admin_headers, sid, abo_deduct_count=3)
    assert r.status_code in (200, 201), r.text
    inv = r.json()
    # Requested 3 but only 1 available → applied=1
    assert inv["abo_applied"] == 1
    assert inv["abo_balance_after"] == 0
    g = requests.get(f"{BASE_URL}/api/students/{sid}", headers=admin_headers, timeout=10)
    assert g.json()["lesson_credit_balance"] == 0


def test_invoice_abo_zero_no_deduct(admin_headers, test_student):
    sid = test_student["id"]
    requests.patch(
        f"{BASE_URL}/api/students/{sid}",
        json={"lesson_credit_balance": 4},
        headers=admin_headers,
        timeout=10,
    )
    r = _create_invoice(admin_headers, sid, abo_deduct_count=0)
    assert r.status_code in (200, 201)
    inv = r.json()
    assert inv["abo_applied"] == 0
    g = requests.get(f"{BASE_URL}/api/students/{sid}", headers=admin_headers, timeout=10)
    assert g.json()["lesson_credit_balance"] == 4


def test_invoice_direct_does_not_deduct(admin_headers, test_student):
    sid = test_student["id"]
    requests.patch(
        f"{BASE_URL}/api/students/{sid}",
        json={"lesson_credit_balance": 4},
        headers=admin_headers,
        timeout=10,
    )
    r = _create_invoice(admin_headers, sid, abo_deduct_count=2, is_direct=True)
    assert r.status_code in (200, 201), r.text
    inv = r.json()
    assert inv["abo_applied"] == 0, "DIREKT-Rechnung soll kein Abo abziehen"
    g = requests.get(f"{BASE_URL}/api/students/{sid}", headers=admin_headers, timeout=10)
    assert g.json()["lesson_credit_balance"] == 4


def test_invoice_zero_balance_requested(admin_headers, test_student):
    sid = test_student["id"]
    requests.patch(
        f"{BASE_URL}/api/students/{sid}",
        json={"lesson_credit_balance": 0},
        headers=admin_headers,
        timeout=10,
    )
    r = _create_invoice(admin_headers, sid, abo_deduct_count=2)
    assert r.status_code in (200, 201)
    inv = r.json()
    assert inv["abo_applied"] == 0
    assert inv["abo_balance_after"] == 0


# --------------------------- 3. portal dashboard -------------------------
def test_portal_dashboard_returns_lesson_credit_balance():
    # Login as seeded Stefan Haas
    r = requests.post(
        f"{BASE_URL}/api/portal/login",
        json={"email": "s.haas@auto-hinwil.ch", "password": "schueler123!"},
        timeout=15,
    )
    if r.status_code != 200:
        pytest.skip(f"Portal login failed: {r.status_code} {r.text[:100]}")
    tok = r.json().get("access_token")
    assert tok
    d = requests.get(
        f"{BASE_URL}/api/portal/dashboard",
        headers={"Authorization": f"Bearer {tok}"},
        timeout=10,
    )
    assert d.status_code == 200, d.text
    body = d.json()
    assert "student" in body
    assert "lesson_credit_balance" in body["student"]
    assert isinstance(body["student"]["lesson_credit_balance"], int)
