import pytest

from app.models.schemas import ChatRequest
from app.services import chat_service
from app.security import Principal
import app.services.workflow_service as workflow_service_mod
import app.services.stats_service as stats_service_mod


class _FakeGraph:
    async def ainvoke(self, state: dict):
        return {
            "final_answer": "Réponse démo.",
            "query_type": "procedure",
            "citations": [],
            "confidence_score": 0.81,
            "workflow_trace": [{"step": "finalResponse", "detail": "", "payload": {}}],
            "verification_result": {"status": "passed", "confidence": 0.9, "explanation": "ok"},
        }


@pytest.mark.asyncio
async def test_chatService_returnsOkWithMockedGraph(monkeypatch, tmp_path):
    monkeypatch.setattr(chat_service, "graph", _FakeGraph())
    monkeypatch.setattr(workflow_service_mod, "save_trace", lambda *a, **k: None)
    monkeypatch.setattr(stats_service_mod, "record_question", lambda *a, **k: None)
    monkeypatch.setattr(chat_service.chat_memory, "_database_path", lambda: tmp_path / "memory.sqlite3")

    res = await chat_service.run_chat(ChatRequest(message="Comment renouveler ma CIN ?"), Principal("student", "user-a"))
    assert res.answer
    assert res.query_type == "procedure"
    assert res.confidence_score >= 0.8


@pytest.mark.asyncio
async def test_chat_reuses_only_owners_history(monkeypatch, tmp_path):
    states = []

    class FakeGraph:
        async def ainvoke(self, state):
            states.append(state)
            return {"final_answer": "Réponse", "workflow_trace": []}

    monkeypatch.setattr(chat_service, "graph", FakeGraph())
    monkeypatch.setattr(workflow_service_mod, "save_trace", lambda *a, **k: None)
    monkeypatch.setattr(stats_service_mod, "record_question", lambda *a, **k: None)
    monkeypatch.setattr(chat_service.chat_memory, "_database_path", lambda: tmp_path / "memory.sqlite3")

    owner = Principal("student", "user-a")
    first = await chat_service.run_chat(ChatRequest(message="Ma première question"), owner)
    second = await chat_service.run_chat(
        ChatRequest(message="Et ensuite ?", conversationId=first.conversation_id), owner
    )
    assert second.conversation_id == first.conversation_id
    assert states[1]["chat_history"] == [{"question": "Ma première question"}]
    with pytest.raises(chat_service.chat_memory.ConversationNotFound):
        await chat_service.run_chat(
            ChatRequest(message="Lecture croisée", conversationId=first.conversation_id),
            Principal("student", "user-b"),
        )
    assert len(states) == 2
    assert chat_service.chat_memory.load_history("user-b")["turns"] == []
    assert len(chat_service.chat_memory.load_history("user-a", first.conversation_id)["turns"]) == 4


@pytest.mark.asyncio
async def test_chat_model_selection_is_request_scoped(monkeypatch, tmp_path):
    import asyncio
    from app.config import Settings
    from app.llm import local_llm

    settings = Settings(_env_file=None, LLM_MODEL="default", CHAT_GROQ_MODELS="alternate")
    monkeypatch.setattr(chat_service, "get_settings", lambda: settings)
    monkeypatch.setattr(local_llm, "get_settings", lambda: settings)
    monkeypatch.setattr(chat_service.chat_memory, "_database_path", lambda: tmp_path / "memory.sqlite3")
    monkeypatch.setattr(workflow_service_mod, "save_trace", lambda *a, **k: None)
    monkeypatch.setattr(stats_service_mod, "record_question", lambda *a, **k: None)

    class ModelGraph:
        async def ainvoke(self, state):
            await asyncio.sleep(0)
            return {"final_answer": local_llm.get_llm()._model, "workflow_trace": []}

    monkeypatch.setattr(chat_service, "graph", ModelGraph())
    principal = Principal("student", "alice")
    alternate, default = await asyncio.gather(
        chat_service.run_chat(ChatRequest(message="Question", model="alternate"), principal),
        chat_service.run_chat(ChatRequest(message="Question"), principal),
    )
    assert alternate.answer == alternate.llm_model == "alternate"
    assert default.answer == default.llm_model == local_llm.get_llm()._model == "default"
    with pytest.raises(chat_service.UnsupportedChatModel):
        await chat_service.run_chat(ChatRequest(message="Question", model="unsupported"), principal)
