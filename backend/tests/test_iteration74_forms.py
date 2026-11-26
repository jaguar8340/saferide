# Iteration 74 – Formulare (questionnaires): admin CRUD, send, public fill, PDF, portal
import os
import base64
import io
import struct
import zlib

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"email": "admin@saferide.ch", "password": "SafeRide2026!"}
STUDENT_LOGIN = {"email": "s.haas@auto-hinwil.ch", "password": "schueler123!"}
TEST_STUDENT_ID = "d3c39b67-ba4d-4481-9f58-fded467da98d"


def _png_data_url():
    # minimal 2x2 png
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    raw = b"".join(b"\x00" + b"\x00\x00\x00\xff" * 2 for _ in range(2))
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 2, 2, 8, 6, 0, 0, 0)) + \
        chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")
    return "data:image/png;base64," + base64.b64encode(png).decode()


@pytest.fixture(scope="module")
def admin():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json=ADMIN)
    if r.status_code != 200:
        pytest.skip("admin login failed")
    s.headers["Authorization"] = f"Bearer {r.json()['access_token']}"
    return s


@pytest.fixture(scope="module")
def created(admin):
    ids = {"forms": [], "docs": []}
    yield ids
    for fid in ids["forms"]:
        admin.delete(f"{API}/forms/{fid}")
    for did in ids["docs"]:
        admin.delete(f"{API}/students/{TEST_STUDENT_ID}/documents/{did}")


def _form_payload(title="TEST_Iter74 Form"):
    return {
        "title": title, "description": "Beschreibung", "active": True,
        "questions": [
            {"id": "q1", "type": "text", "label": "Name", "required": True},
            {"id": "q2", "type": "textarea", "label": "Bemerkung"},
            {"id": "q3", "type": "choice", "label": "Brille?", "required": True, "options": ["Ja", "Nein"]},
            {"id": "q4", "type": "multi", "label": "Interessen", "options": ["A", "B", "C"]},
            {"id": "q5", "type": "signature", "label": "Unterschrift", "required": True},
        ],
    }


# --- auth
def test_admin_endpoints_require_auth():
    assert requests.get(f"{API}/forms").status_code in (401, 403)
    assert requests.post(f"{API}/forms", json=_form_payload()).status_code in (401, 403)
    assert requests.get(f"{API}/students/{TEST_STUDENT_ID}/form-requests").status_code in (401, 403)


# --- validation
def test_create_validation(admin):
    p = _form_payload()
    p["title"] = ""
    assert admin.post(f"{API}/forms", json=p).status_code == 422
    p = _form_payload()
    p["questions"][2]["options"] = ["Ja"]
    assert admin.post(f"{API}/forms", json=p).status_code == 422
    p = _form_payload()
    p["questions"][1]["id"] = "q1"
    assert admin.post(f"{API}/forms", json=p).status_code == 422


# --- full flow
def test_full_flow(admin, created):
    r = admin.post(f"{API}/forms", json=_form_payload())
    assert r.status_code == 200, r.text
    form = r.json()
    fid = form["id"]
    created["forms"].append(fid)
    assert "_id" not in form and len(form["questions"]) == 5
    assert form["questions"][0]["options"] == []

    lst = admin.get(f"{API}/forms").json()
    item = next(f for f in lst if f["id"] == fid)
    assert item["stats"] == {"pending": 0, "completed": 0}

    # patch
    p = _form_payload("TEST_Iter74 Form v2")
    r = admin.patch(f"{API}/forms/{fid}", json=p)
    assert r.status_code == 200 and r.json()["title"] == "TEST_Iter74 Form v2"

    # send to student
    r = admin.post(f"{API}/forms/{fid}/send/{TEST_STUDENT_ID}", params={"target": "student"})
    assert r.status_code == 200, r.text
    s1 = r.json()
    assert s1["sent"] is False and "/formular/" in s1["fill_url"]
    token = s1["fill_url"].rsplit("/", 1)[1]
    # resend reuses token
    s2 = admin.post(f"{API}/forms/{fid}/send/{TEST_STUDENT_ID}", params={"target": "student"}).json()
    assert s2["fill_url"] == s1["fill_url"] and s2["id"] == s1["id"]
    # guardian gets separate token
    g = admin.post(f"{API}/forms/{fid}/send/{TEST_STUDENT_ID}", params={"target": "guardian"}).json()
    assert g["fill_url"] != s1["fill_url"] and g["email"] == "mama-form@example.com"
    assert admin.post(f"{API}/forms/{fid}/send/{TEST_STUDENT_ID}", params={"target": "xyz"}).status_code == 422

    stats = next(f for f in admin.get(f"{API}/forms").json() if f["id"] == fid)["stats"]
    assert stats["pending"] == 2

    # public get
    pub = requests.get(f"{API}/forms-public/{token}")
    assert pub.status_code == 200
    pj = pub.json()
    assert pj["form"]["title"] == "TEST_Iter74 Form v2" and pj["completed"] is False and pj["target"] == "student"
    assert "token" not in str(pj.keys())

    # missing required
    r = requests.post(f"{API}/forms-public/{token}", json={"answers": {"q1": "Max"}})
    assert r.status_code == 422 and "Bitte noch ausfüllen" in r.json()["detail"]
    # choice not in options -> treated as empty -> 422
    r = requests.post(f"{API}/forms-public/{token}", json={"answers": {"q1": "Max", "q3": "Vielleicht", "q5": _png_data_url()}})
    assert r.status_code == 422 and "Brille" in r.json()["detail"]

    # valid submit (bogus multi option filtered)
    r = requests.post(f"{API}/forms-public/{token}", json={"answers": {
        "q1": "TEST_Max", "q2": "Zeile1\nZeile2", "q3": "Ja", "q4": ["A", "C", "ZZZ"], "q5": _png_data_url()}})
    assert r.status_code == 200, r.text
    # second submit 409
    r2 = requests.post(f"{API}/forms-public/{token}", json={"answers": {"q1": "x", "q3": "Ja", "q5": _png_data_url()}})
    assert r2.status_code == 409
    # reopen -> completed
    assert requests.get(f"{API}/forms-public/{token}").json()["completed"] is True

    reqs = admin.get(f"{API}/students/{TEST_STUDENT_ID}/form-requests").json()
    done = next(x for x in reqs if x["id"] == s1["id"])
    assert done["status"] == "completed" and done["pdf_url"].startswith("/api/files/")
    assert done["fill_url"] == "" and "token" not in done and "answers" not in done
    created["docs"].append(done["document_id"])

    # PDF downloadable
    pdf = admin.get(f"{BASE_URL}{done['pdf_url']}")
    assert pdf.status_code == 200 and pdf.content[:4] == b"%PDF"

    # document stored in student docs
    docs = admin.get(f"{API}/students/{TEST_STUDENT_ID}/documents")
    assert docs.status_code == 200
    d = next(x for x in docs.json() if x["id"] == done["document_id"])
    assert d["category"] == "form" and d["label"] == "Formular: TEST_Iter74 Form v2"

    # after completion new send creates new pending
    s3 = admin.post(f"{API}/forms/{fid}/send/{TEST_STUDENT_ID}", params={"target": "student"}).json()
    assert s3["id"] != s1["id"]
    new_token = s3["fill_url"].rsplit("/", 1)[1]

    # deactivate -> 410
    p["active"] = False
    admin.patch(f"{API}/forms/{fid}", json=p)
    assert requests.get(f"{API}/forms-public/{new_token}").status_code == 410
    p["active"] = True
    admin.patch(f"{API}/forms/{fid}", json=p)
    assert requests.get(f"{API}/forms-public/{new_token}").status_code == 200

    # archive -> pending cancelled -> 404, completed stays
    assert admin.delete(f"{API}/forms/{fid}").status_code == 200
    assert all(f["id"] != fid for f in admin.get(f"{API}/forms").json())
    assert requests.get(f"{API}/forms-public/{new_token}").status_code == 404
    assert requests.get(f"{API}/forms-public/{token}").status_code == 200
    reqs = admin.get(f"{API}/students/{TEST_STUDENT_ID}/form-requests").json()
    assert any(x["id"] == s1["id"] and x["status"] == "completed" for x in reqs)
    assert admin.post(f"{API}/forms/{fid}/send/{TEST_STUDENT_ID}").status_code == 404
    assert admin.patch(f"{API}/forms/{fid}", json=p).status_code == 404


def test_unknown_token_404():
    assert requests.get(f"{API}/forms-public/garbage-token-xyz").status_code == 404
    assert requests.post(f"{API}/forms-public/garbage-token-xyz", json={"answers": {}}).status_code == 404


def test_send_errors(admin, created):
    assert admin.post(f"{API}/forms/nope/send/{TEST_STUDENT_ID}").status_code == 404
    r = admin.post(f"{API}/forms", json={"title": "TEST_Iter74 Empty", "questions": []})
    fid = r.json()["id"]
    created["forms"].append(fid)
    assert admin.post(f"{API}/forms/{fid}/send/{TEST_STUDENT_ID}").status_code == 400
    r = admin.post(f"{API}/forms", json=_form_payload("TEST_Iter74 X"))
    fid2 = r.json()["id"]
    created["forms"].append(fid2)
    assert admin.post(f"{API}/forms/{fid2}/send/does-not-exist").status_code == 404


def test_portal_forms_requires_student_and_lists(admin, created):
    assert requests.get(f"{API}/portal/forms").status_code in (401, 403)
    stud = requests.post(f"{API}/portal/login", json=STUDENT_LOGIN)
    if stud.status_code != 200:
        pytest.skip("student login failed")
    tok = stud.json().get("access_token") or stud.json().get("token")
    h = {"Authorization": f"Bearer {tok}"}
    me = requests.get(f"{API}/portal/me", headers=h).json()
    sid = me.get("id") or me.get("student", {}).get("id")
    r = admin.post(f"{API}/forms", json=_form_payload("TEST_Iter74 Portal"))
    fid = r.json()["id"]
    created["forms"].append(fid)
    s = admin.post(f"{API}/forms/{fid}/send/{sid}", params={"target": "student"})
    assert s.status_code == 200, s.text
    rows = requests.get(f"{API}/portal/forms", headers=h).json()
    assert any(x["title"] == "TEST_Iter74 Portal" and x["path"].startswith("/formular/") for x in rows)
    admin.delete(f"{API}/forms/{fid}")
    rows = requests.get(f"{API}/portal/forms", headers=h).json()
    assert not any(x["title"] == "TEST_Iter74 Portal" for x in rows)
