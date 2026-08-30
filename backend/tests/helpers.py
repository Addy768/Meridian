import httpx

from app.core import http


class FakeUpstream:
    """Route requests by host+path to canned responses and record what was called."""

    def __init__(self, routes: dict):
        self.routes = routes
        self.calls: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.calls.append(request)
        handler = self.routes.get(request.url.host + request.url.path)
        if handler is None:
            return httpx.Response(404)
        return handler(request) if callable(handler) else handler

    def install(self) -> "FakeUpstream":
        http.set_client(httpx.AsyncClient(transport=httpx.MockTransport(self)))
        return self

    def count(self, host_path: str) -> int:
        return sum(1 for r in self.calls if r.url.host + r.url.path == host_path)
