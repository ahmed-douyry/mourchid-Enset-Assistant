"""Preuves ciblées : isolation, non-réinjection et conservation de la mémoire."""

import sqlite3

import pytest

from app.services import chat_memory


@pytest.fixture
def memory_db(monkeypatch, tmp_path):
    path = tmp_path / "memory.sqlite3"
    monkeypatch.setattr(chat_memory, "_database_path", lambda: path)
    return path


def test_memory_is_private_and_model_answer_is_not_reused(memory_db):
    chat_memory.save_turn("alice", "conversation-a", "Question sur la filière", {"answer": "CANARI_MODELE"})
    chat_memory.save_turn("bob", "conversation-b", "Autre question", {"answer": "Réponse B"})

    assert chat_memory.recent_turns("alice", "conversation-a") == [{"question": "Question sur la filière"}]
    assert "CANARI_MODELE" in chat_memory.load_history("alice", "conversation-a")["turns"][1]["text"]
    with pytest.raises(chat_memory.ConversationNotFound):
        chat_memory.load_history("bob", "conversation-a")
    with pytest.raises(chat_memory.ConversationNotFound):
        chat_memory.delete_history("bob", "conversation-a")
    assert memory_db.stat().st_mode & 0o777 == 0o600


def test_owner_can_delete_without_erasing_other_accounts(memory_db):
    chat_memory.save_turn("alice", "conversation-a", "A", {"answer": "1"})
    chat_memory.save_turn("bob", "conversation-b", "B", {"answer": "2"})

    assert chat_memory.delete_history("alice", "conversation-a") == 1
    assert chat_memory.load_history("alice")["turns"] == []
    assert len(chat_memory.load_history("bob", "conversation-b")["turns"]) == 2


def test_expired_conversation_is_removed(memory_db):
    chat_memory.save_turn("alice", "conversation-a", "Ancienne question", {"answer": "Ancienne réponse"})
    with sqlite3.connect(memory_db) as connection:
        connection.execute(
            "UPDATE conversations SET updated_at = '2000-01-01 00:00:00' WHERE id = ?",
            ("conversation-a",),
        )

    assert chat_memory.load_history("alice")["turns"] == []
    with pytest.raises(chat_memory.ConversationNotFound):
        chat_memory.recent_turns("alice", "conversation-a")


def test_interface_and_model_history_limits(memory_db):
    for i in range(101):
        chat_memory.save_turn("alice", "conversation-a", f"Q{i}", {"answer": f"R{i}"})
    turns = chat_memory.load_history("alice")["turns"]
    assert len(turns) == 200
    assert (turns[0]["text"], turns[-1]["text"]) == ("Q1", "R100")
    assert chat_memory.recent_turns("alice", "conversation-a") == [
        {"question": f"Q{i}"} for i in range(95, 101)
    ]


def test_conversation_search_and_title_keep_owner_scope(memory_db):
    chat_memory.save_turn("alice", "older", "Une inscription", {"answer": "Réponse"})
    chat_memory.save_turn("alice", "newer", "Modalités d’accès", {"answer": "Échange"})
    chat_memory.save_turn("bob", "private", "Modalités confidentielles", {"answer": "B"})

    page = chat_memory.list_conversations("alice", limit=1)
    assert page["hasMore"]
    assert page["items"][0]["conversationId"] == "newer"
    assert chat_memory.list_conversations("alice", limit=1, offset=1)["items"][0]["conversationId"] == "older"
    assert chat_memory.list_conversations("alice", "MODALITÉS")["items"][0]["conversationId"] == "newer"

    with pytest.raises(chat_memory.ConversationNotFound):
        chat_memory.rename_conversation("bob", "newer", "Nouveau titre")
    chat_memory.rename_conversation("alice", "newer", "À consulter")
    assert chat_memory.list_conversations("alice", "à CONSULTER")["items"][0]["title"] == "À consulter"
    assert chat_memory.list_conversations("bob", "CONSULTER") == {"items": [], "hasMore": False}
    assert chat_memory.load_history("alice", "newer")["turns"][0]["text"] == "Modalités d’accès"
    chat_memory.delete_history("alice", "newer")
    assert chat_memory.list_conversations("alice", "CONSULTER") == {"items": [], "hasMore": False}
