import json
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import ASGITransport, AsyncClient

from app.config import get_settings
from app.main import app
from app.models.schemas import DocumentItem
from app.agents.retriever_agent import retrieve_for_query
from app.rag.vector_store import SearchHit
from app.services import document_service, workflow_service
from app import security
from app.security import Principal, _requests
from app.graph import nodes
from app.graph.access import authenticated_graph_access, current_retrieval_role
from app.graph.legal_workflow import graph
from app.services import chat_service
from app.services import chat_memory
from app.models.schemas import ChatRequest
from app.agents.supervisor_agent import classify_intent
from app.llm.local_llm import GroqRateLimitError
from app.mcp.tools import extract_pdf_text as mcp_extract_pdf_text


@pytest.fixture
def tokens(monkeypatch):
    issuer = "http://localhost:8080/realms/mourchid"
    monkeypatch.setenv("KEYCLOAK_ISSUER", issuer)
    monkeypatch.setenv("KEYCLOAK_AUDIENCE", "mourchid-api")
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(private_key.public_key()))
    jwk.update({"kid": "test-key", "use": "sig"})

    async def fake_jwks(url):
        assert url == f"{issuer}/protocol/openid-connect/certs"
        return {"keys": [jwk]}

    monkeypatch.setattr(security, "_get_jwks", fake_jwks)

    def make(role="student", **overrides):
        now = datetime.now(UTC)
        claims = {
            "iss": issuer,
            "aud": "mourchid-api",
            "sub": "user-123",
            "iat": now,
            "exp": now + timedelta(minutes=5),
            "resource_access": {"mourchid-api": {"roles": [role]}},
        }
        claims.update(overrides)
        return jwt.encode(claims, private_key, algorithm="RS256", headers={"kid": "test-key"})

    return make


@pytest.mark.asyncio
async def test_auth_and_document_permissions(monkeypatch, tokens):
    monkeypatch.setattr(document_service, "list_documents", lambda: [
        DocumentItem(document_id="a", filename="public.txt", status="indexed", metadata={"access_level": "public"}),
        DocumentItem(document_id="b", filename="secret.txt", status="indexed", metadata={"access_level": "restricted"}),
        DocumentItem(document_id="c", filename="legacy.txt", status="indexed", metadata={}),
    ])
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get("/api/documents")).status_code == 401
        student = {"Authorization": f"Bearer {tokens('student')}"}
        admin = {"Authorization": f"Bearer {tokens('admin')}"}
        assert [d["filename"] for d in (await client.get("/api/documents", headers=student)).json()] == ["public.txt"]
        assert len((await client.get("/api/documents", headers=admin)).json()) == 3
        assert (await client.post("/api/documents/index", json={"reindex_all": True}, headers=student)).status_code == 403
        assert (await client.get("/api/workflow/traces", headers=student)).status_code == 403
        assert (await client.get("/api/auth/me", headers=admin)).json() == {"role": "admin"}


@pytest.mark.asyncio
async def test_invalid_keycloak_tokens_are_rejected(tokens):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        for token in (
            tokens(exp=datetime.now(UTC) - timedelta(minutes=1)),
            tokens(aud="other-api"),
            tokens(iss="http://attacker.example/realms/mourchid"),
            tokens(sub=""),
        ):
            assert (await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})).status_code == 401
        assert (await client.get("/api/auth/me", headers={"Authorization": f"Bearer {tokens('other')}"})).status_code == 403
        assert (await client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-jwt"})).status_code == 401


@pytest.mark.asyncio
async def test_chat_history_http_is_owned_by_keycloak_subject(monkeypatch, tmp_path, tokens):
    monkeypatch.setattr(chat_memory, "_database_path", lambda: tmp_path / "memory.sqlite3")
    conversation_id = "75c77243-129b-4eb3-abdf-85a011345921"
    chat_memory.save_turn("alice", conversation_id, "Question", {"answer": "Réponse"})
    alice = {"Authorization": f"Bearer {tokens(sub='alice')}"}
    bob = {"Authorization": f"Bearer {tokens(sub='bob')}"}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = f"/api/chat/history/{conversation_id}"
        assert (await client.get("/api/chat/history")).status_code == 401
        assert (await client.get("/api/chat/conversations")).status_code == 401
        title_path = f"/api/chat/conversations/{conversation_id}/title"
        assert (await client.get("/api/chat/conversations", headers=bob)).json()["items"] == []
        assert (await client.post(title_path, json={"title": "Titre"}, headers=bob)).status_code == 404
        assert (await client.post(title_path, json={"title": "  "}, headers=alice)).status_code == 422
        assert (await client.post(title_path, json={"title": "Inscription"}, headers=alice)).json() == {"title": "Inscription"}
        matching = await client.get("/api/chat/conversations", params={"query": "inscription"}, headers=alice)
        assert matching.json()["items"][0]["conversationId"] == conversation_id
        assert (await client.get("/api/chat/history", params={"conversationId": conversation_id}, headers=bob)).status_code == 404
        assert (await client.delete(path, headers=bob)).status_code == 404
        assert len((await client.get("/api/chat/history", params={"conversationId": conversation_id}, headers=alice)).json()["turns"]) == 2
        assert (await client.delete(path, headers=alice)).json() == {"deleted": 1}
        assert (await client.get("/api/chat/history", headers=alice)).json()["turns"] == []


@pytest.mark.asyncio
async def test_http_delete_all_is_scoped_to_subject(monkeypatch, tmp_path, tokens):
    monkeypatch.setattr(chat_memory, "_database_path", lambda: tmp_path / "memory.sqlite3")
    for subject, conv in (("alice", "a1"), ("alice", "a2"), ("bob", "b")):
        chat_memory.save_turn(subject, conv, "Question", {"answer": subject})
    alice = {"Authorization": f"Bearer {tokens(sub='alice')}"}
    bob = {"Authorization": f"Bearer {tokens(sub='bob')}"}
    path = "/api/chat/history"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.delete(path)).status_code == 401
        assert (await client.delete(path, headers=alice)).json() == {"deleted": 2}
        assert (await client.get(path, headers=alice)).json()["turns"] == []
        assert (await client.get(path, headers=bob)).json()["turns"][-1]["text"] == "bob"


@pytest.mark.asyncio
async def test_http_upload_limits_and_role(monkeypatch, tmp_path, tokens):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setenv("MAX_UPLOAD_BYTES", "1024")
    admin = {"Authorization": f"Bearer {tokens('admin')}"}
    student = {"Authorization": f"Bearer {tokens('student')}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        for headers, name, data, expected in (
            (student, "demo.txt", b"demo", 403),
            (admin, "demo.exe", b"demo", 400),
            (admin, "demo.txt", b"x" * 1025, 413),
        ):
            r = await client.post("/api/documents/upload", headers=headers, files={"file": (name, data)})
            assert r.status_code == expected
        assert document_service.list_documents() == []


@pytest.mark.asyncio
async def test_http_chat_error_keeps_provider_text_out_of_logs(monkeypatch, tokens, caplog):
    async def fail(*args):
        raise RuntimeError("CANARI_SERVICE")

    monkeypatch.setattr(chat_service, "run_chat", fail)
    headers = {"Authorization": f"Bearer {tokens(sub='error-test')}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        result = await client.post("/api/chat", headers=headers, json={"message": "demo"})
        assert result.status_code == 503
        assert "CANARI_SERVICE" not in result.text + caplog.text


def test_retrieval_filters_before_vector_search():
    class FakeRetriever:
        def retrieve(self, query, *, top_k, metadata_filter):
            assert top_k == 12
            assert metadata_filter == {"access_level": "public"}
            return [SearchHit("1", "public", 0.9, {"access_level": "public"})]

    assert retrieve_for_query("question", retriever=FakeRetriever(), access_role="student")[0]["text"] == "public"


def test_mcp_pdf_tool_rejects_paths_outside_demo_corpus():
    with pytest.raises(ValueError, match="corpus de démonstration"):
        mcp_extract_pdf_text("/etc/passwd")


@pytest.mark.asyncio
async def test_corpus_question_is_not_rejected_before_role_filtered_search():
    class OutOfScopeLLM:
        async def complete(self, *args, **kwargs):
            return '{"query_type":"out_of_scope","agent_decision":"none","reason":"interne"}'

    result = await classify_intent(
        OutOfScopeLLM(),
        "Quel est le code de vérification fictif indiqué dans la note interne MCH-ADMIN-TEST-2027 ?",
    )
    assert result["query_type"] == "legal_question"


@pytest.mark.asyncio
async def test_classifier_does_not_hide_provider_rate_limit():
    class LimitedLLM:
        async def complete(self, *args, **kwargs):
            raise GroqRateLimitError("limite")

    with pytest.raises(GroqRateLimitError):
        await classify_intent(LimitedLLM(), "Question sur une attestation")


@pytest.mark.asyncio
async def test_direct_graph_input_cannot_claim_admin_role(monkeypatch):
    roles = []
    monkeypatch.setattr(nodes, "retrieve_for_query", lambda query, *, access_role: roles.append(access_role) or [])
    await nodes.retrieve_documents({"user_query": "test", "access_role": "admin"})
    assert roles == ["student"]

    with authenticated_graph_access(Principal("admin")):
        await nodes.retrieve_documents({"user_query": "test", "access_role": "student"})
    assert roles == ["student", "admin"]
    assert current_retrieval_role() == "student"


@pytest.mark.asyncio
async def test_full_graph_keeps_authenticated_role_across_nodes(monkeypatch):
    roles = []

    async def classify(*args, **kwargs):
        return {"query_type": "legal_question", "agent_decision": "academic", "reason": "test"}

    monkeypatch.setattr(nodes, "get_llm", lambda: object())
    monkeypatch.setattr(nodes.supervisor_agent, "classify_intent", classify)
    monkeypatch.setattr(nodes, "retrieve_for_query", lambda query, *, access_role: roles.append(access_role) or [])
    await graph.ainvoke({"user_query": "test", "access_role": "admin", "workflow_trace": []})
    with authenticated_graph_access(Principal("admin")):
        await graph.ainvoke({"user_query": "test", "workflow_trace": []})
    assert roles == ["student", "admin"]


@pytest.mark.asyncio
async def test_chat_grants_admin_role_only_during_authenticated_graph_call(monkeypatch):
    observed = []

    class FakeGraph:
        async def ainvoke(self, state):
            observed.append((current_retrieval_role(), "access_role" in state))
            return {"final_answer": "ok", "workflow_trace": []}

    monkeypatch.setattr(chat_service, "graph", FakeGraph())
    monkeypatch.setattr(workflow_service, "save_trace", lambda *args, **kwargs: None)
    monkeypatch.setattr(chat_service.stats_service, "record_question", lambda *args, **kwargs: None)
    monkeypatch.setattr(chat_service.chat_memory, "recent_turns", lambda *args, **kwargs: [])
    monkeypatch.setattr(chat_service.chat_memory, "save_turn", lambda *args, **kwargs: None)
    await chat_service.run_chat(ChatRequest(message="test"), Principal("admin", "admin-id"))
    await chat_service.run_chat(ChatRequest(message="test"), Principal("student", "student-id"))
    assert observed == [("admin", False), ("student", False)]
    assert current_retrieval_role() == "student"


@pytest.mark.asyncio
async def test_chat_rate_limit_before_model(monkeypatch, tokens):
    _requests.clear()
    from app.services import chat_service
    from app.models.schemas import ChatResponse

    async def fake_chat(body, principal):
        return ChatResponse(answer="ok", query_type="legal_question", citations=[],
                            confidence_score=0, workflow_trace=[], llm_model="test")

    monkeypatch.setattr(chat_service, "run_chat", fake_chat)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {tokens('student')}"}
        for _ in range(10):
            assert (await client.post("/api/chat", json={"message": "bonjour"}, headers=headers)).status_code == 200
        assert (await client.post("/api/chat", json={"message": "bonjour"}, headers=headers)).status_code == 429
    _requests.clear()


@pytest.mark.asyncio
async def test_upload_validation_and_trace_path(tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    get_settings.cache_clear()
    with pytest.raises(ValueError):
        await document_service.save_upload("payload.exe", b"bad")
    with pytest.raises(ValueError):
        await document_service.save_upload("fake.pdf", b"not a pdf")
    assert workflow_service.load_trace("../../etc/passwd") is None


@pytest.mark.asyncio
async def test_dashboard_counts_only_visible_indexed_documents(monkeypatch, tokens):
    from app.api import routes_stats

    docs = {
        "a": {"status": "indexed", "metadata": {"access_level": "public"}},
        "b": {"status": "indexed", "metadata": {"access_level": "restricted"}},
        "c": {"status": "indexed"},
        "d": {"status": "uploaded", "metadata": {"access_level": "public"}},
    }
    monkeypatch.setattr(routes_stats, "load_registry", lambda _: {"documents": docs})
    monkeypatch.setattr(routes_stats, "load_stats", lambda: {})
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        student = await client.get("/api/stats/dashboard", headers={"Authorization": f"Bearer {tokens('student')}"})
        assert student.status_code == 403
        admin = await client.get("/api/stats/dashboard", headers={"Authorization": f"Bearer {tokens('admin')}"})
        assert admin.status_code == 200
        assert admin.json()["documentsIndexed"] == 3


@pytest.mark.asyncio
async def test_import_requires_explicit_publication(monkeypatch, tmp_path, tokens):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    admin = {"Authorization": f"Bearer {tokens('admin')}"}
    student = {"Authorization": f"Bearer {tokens('student')}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        for name, fields in (("note.txt", {}), ("guide.txt", {"access_level": "public"})):
            response = await client.post("/api/documents/upload", headers=admin, data=fields,
                                         files={"file": (name, b"demo")})
            assert response.status_code == 200
        assert len((await client.get("/api/documents", headers=admin)).json()) == 2
        assert [d["filename"] for d in (await client.get("/api/documents", headers=student)).json()] == ["guide.txt"]
