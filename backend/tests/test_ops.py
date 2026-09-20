def test_request_id_and_timing_headers(client):
    r = client.get("/api/health", headers={"X-Request-ID": "abc123"})
    assert r.headers["x-request-id"] == "abc123"
    assert r.headers["server-timing"].startswith("app;dur=")


def test_ready(client):
    r = client.get("/api/ready")
    assert r.status_code == 200 and r.json() == {"ready": True, "cities": 160}


def test_large_responses_are_gzipped(client):
    r = client.get("/api/cities", headers={"Accept-Encoding": "gzip"})
    assert r.headers.get("content-encoding") == "gzip"


def test_validation_errors_are_422(client):
    assert client.get("/api/city/berlin/household", params={"adults": 9}).status_code == 422


def test_cache_headers(client):
    assert "max-age=3600" in client.get("/api/cities").headers["cache-control"]
    assert "max-age=3600" in client.get("/api/model").headers["cache-control"]
    assert client.get("/api/city/berlin", params={"live": False}).headers["cache-control"] == "public, max-age=300"
    assert "cache-control" not in client.get("/api/health").headers
