# Iteration 72: Dateien (vehicle field, /documents/vehicles) + file-links presign/temp
import os
import io
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN = {"email": "admin@saferide.ch", "password": "SafeRide2026!"}

PDF_BYTES = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
# 1x1 jpeg
JPG_BYTES = bytes.fromhex(
    "ffd8ffe000104a46494600010100000100010000ffdb004300080606070605080707070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30313434341f27393d38323c2e333432ffc0000b080001000101011100ffc4001f0000010501010101010100000000000000000102030405060708090a0bffc400b5100002010303020403050504040000017d01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9faffda0008010100003f00fbd3ffd9"
)


@pytest.fixture(scope="module")
def token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json=ADMIN)
    if r.status_code != 200:
        pytest.skip("admin login failed")
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def h(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def created():
    ids = []
    yield ids


@pytest.fixture(scope="module", autouse=True)
def cleanup(created, token):
    yield
    for i in created:
        requests.delete(f"{BASE_URL}/api/documents/{i}", headers={"Authorization": f"Bearer {token}"})


# --- vehicles suggestions
def test_vehicles_list(h):
    r = requests.get(f"{BASE_URL}/api/documents/vehicles", headers=h)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    print("vehicles:", data)
    lower = [v.lower() for v in data]
    assert len(lower) == len(set(lower)), "not deduped"
    for v in ["Audi S3", "Opel OPC", "Range Rover Sport"]:
        assert v in data
    # booking vehicles first
    assert data.index("Opel Astra") > data.index("Range Rover Sport") if "Opel Astra" in data else True


def test_vehicles_requires_auth():
    r = requests.get(f"{BASE_URL}/api/documents/vehicles")
    assert r.status_code in (401, 403)


# --- documents CRUD with vehicle
def test_create_patch_search_vehicle(h, created):
    files = {"file": ("TEST_iter72.pdf", PDF_BYTES, "application/pdf")}
    form = {"title": "TEST_iter72 Doc", "category": "TEST_Kat72", "vehicle": "TEST_Veh72 Golf", "note": "TEST note 72"}
    r = requests.post(f"{BASE_URL}/api/documents", headers=h, files=files, data=form)
    assert r.status_code == 200, r.text
    d = r.json()
    created.append(d["id"])
    assert d["vehicle"] == "TEST_Veh72 Golf"
    assert d["category"] == "TEST_Kat72"
    assert d["note"] == "TEST note 72"
    assert "_id" not in d

    # vehicle appears in suggestions (case-insensitive dedupe)
    v = requests.get(f"{BASE_URL}/api/documents/vehicles", headers=h).json()
    assert "TEST_Veh72 Golf" in v

    # search by vehicle
    s = requests.get(f"{BASE_URL}/api/documents", headers=h, params={"q": "TEST_Veh72"}).json()
    assert any(x["id"] == d["id"] for x in s)

    # patch vehicle
    p = requests.patch(f"{BASE_URL}/api/documents/{d['id']}", headers=h, json={"vehicle": "Audi S3"})
    assert p.status_code == 200
    assert p.json()["vehicle"] == "Audi S3"
    lst = requests.get(f"{BASE_URL}/api/documents", headers=h).json()
    got = next(x for x in lst if x["id"] == d["id"])
    assert got["vehicle"] == "Audi S3"
    assert got["title"] == "TEST_iter72 Doc"

    # clear vehicle
    p = requests.patch(f"{BASE_URL}/api/documents/{d['id']}", headers=h, json={"vehicle": ""})
    assert p.status_code == 200
    assert p.json()["vehicle"] == ""

    # presign the doc's file
    url = got["url"]
    path = url.split("/api/files/", 1)[1]
    pr = requests.post(f"{BASE_URL}/api/file-links/presign", headers=h, json={"paths": [path, "saferide/does-not-exist/x.pdf"]})
    assert pr.status_code == 200, pr.text
    links = pr.json()["links"]
    assert path in links
    assert "saferide/does-not-exist/x.pdf" not in links
    assert links[path].startswith("https://fsn1.your-objectstorage.com/")
    f = requests.get(links[path])
    assert f.status_code == 200
    assert f.headers.get("content-type", "").startswith("application/pdf")
    assert "inline" in f.headers.get("content-disposition", "")
    assert f.content.startswith(b"%PDF")


def test_create_without_vehicle(h, created):
    files = {"file": ("TEST_iter72.jpg", JPG_BYTES, "image/jpeg")}
    r = requests.post(f"{BASE_URL}/api/documents", headers=h, files=files, data={"title": "TEST_iter72 img"})
    assert r.status_code == 200, r.text
    d = r.json()
    created.append(d["id"])
    assert d["vehicle"] == ""
    assert d["kind"] == "image"


# --- presign auth
def test_presign_requires_auth():
    r = requests.post(f"{BASE_URL}/api/file-links/presign", json={"paths": ["x"]})
    assert r.status_code in (401, 403)


def test_presign_empty(h):
    r = requests.post(f"{BASE_URL}/api/file-links/presign", headers=h, json={"paths": []})
    assert r.status_code == 200
    assert r.json() == {"links": {}}


def test_presign_traversal_ignored(h):
    r = requests.post(f"{BASE_URL}/api/file-links/presign", headers=h, json={"paths": ["../etc/passwd"]})
    assert r.status_code == 200
    assert r.json()["links"] == {}


# --- temp links
def test_temp_pdf(h):
    files = {"file": ("Rechnung Müller 2026.pdf", PDF_BYTES, "application/pdf")}
    r = requests.post(f"{BASE_URL}/api/file-links/temp", headers=h, files=files)
    assert r.status_code == 200, r.text
    url = r.json()["url"]
    assert url.startswith("https://fsn1.your-objectstorage.com/")
    f = requests.get(url)
    assert f.status_code == 200
    assert f.headers.get("content-type", "").startswith("application/pdf")
    cd = f.headers.get("content-disposition", "")
    print("CD:", cd)
    assert cd.startswith("inline")
    assert "Rechnung" in cd


def test_temp_rejects_txt(h):
    files = {"file": ("x.txt", b"hello", "text/plain")}
    r = requests.post(f"{BASE_URL}/api/file-links/temp", headers=h, files=files)
    assert r.status_code == 400
    assert "Nur PDF oder Bilder erlaubt" in r.text


def test_temp_requires_auth():
    files = {"file": ("x.pdf", PDF_BYTES, "application/pdf")}
    r = requests.post(f"{BASE_URL}/api/file-links/temp", files=files)
    assert r.status_code in (401, 403)
