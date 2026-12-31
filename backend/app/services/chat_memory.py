"""Historique de chat persistant, isolé par le sujet Keycloak."""

from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from app.config import get_settings


class ConversationNotFound(Exception):
    pass


def _database_path() -> Path:
    path = get_settings().resolved_data_dir / "processed" / "chat_memory.sqlite3"
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


@contextmanager
def _connect() -> Iterator[sqlite3.Connection]:
    path = _database_path()
    fd = os.open(path, os.O_CREAT | os.O_RDWR, 0o600)
    os.close(fd)
    path.chmod(0o600)
    connection = sqlite3.connect(path, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 10000")
    connection.executescript("""
        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS conversations_user_updated
            ON conversations(user_id, updated_at DESC);
        CREATE TABLE IF NOT EXISTS conversation_titles (
            conversation_id TEXT PRIMARY KEY REFERENCES conversations(id) ON DELETE CASCADE,
            title TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS turns (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            response_json TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS turns_conversation ON turns(conversation_id, id DESC);
    """)
    try:
        with connection:
            days = get_settings().chat_memory_retention_days
            connection.execute(
                "DELETE FROM conversations WHERE updated_at < datetime('now', ?)",
                (f"-{days} days",),
            )
            yield connection
    finally:
        connection.close()


def _owned(connection: sqlite3.Connection, user_id: str, conversation_id: str) -> bool:
    return connection.execute(
        "SELECT 1 FROM conversations WHERE id = ? AND user_id = ?",
        (conversation_id, user_id),
    ).fetchone() is not None


def recent_turns(user_id: str, conversation_id: str, limit: int = 6) -> list[dict[str, str]]:
    with _connect() as connection:
        if not _owned(connection, user_id, conversation_id):
            raise ConversationNotFound
        rows = connection.execute(
            "SELECT question FROM turns WHERE conversation_id = ? ORDER BY id DESC LIMIT ?",
            (conversation_id, limit),
        ).fetchall()
    return [{"question": row["question"]} for row in reversed(rows)]


def save_turn(user_id: str, conversation_id: str, question: str, response: dict[str, Any]) -> None:
    with _connect() as connection:
        row = connection.execute("SELECT user_id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if row is not None and row["user_id"] != user_id:
            raise ConversationNotFound
        if row is None:
            connection.execute(
                "INSERT INTO conversations(id, user_id) VALUES (?, ?)",
                (conversation_id, user_id),
            )
        connection.execute(
            "INSERT INTO turns(conversation_id, question, answer, response_json) VALUES (?, ?, ?, ?)",
            (conversation_id, question, response["answer"], json.dumps(response, ensure_ascii=False)),
        )
        connection.execute(
            "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", (conversation_id,)
        )


def load_history(user_id: str, conversation_id: str | None = None) -> dict[str, Any]:
    with _connect() as connection:
        if conversation_id is None:
            row = connection.execute(
                "SELECT id FROM conversations WHERE user_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT 1",
                (user_id,),
            ).fetchone()
            conversation_id = row["id"] if row else None
        elif not _owned(connection, user_id, conversation_id):
            raise ConversationNotFound
        if conversation_id is None:
            return {"conversationId": None, "turns": []}
        rows = connection.execute(
            "SELECT question, response_json FROM turns WHERE conversation_id = ? ORDER BY id DESC LIMIT 100",
            (conversation_id,),
        ).fetchall()
    turns: list[dict[str, Any]] = []
    for row in reversed(rows):
        response = json.loads(row["response_json"])
        turns.extend((
            {"role": "user", "text": row["question"]},
            {"role": "assistant", "text": response["answer"], "data": response},
        ))
    return {"conversationId": conversation_id, "turns": turns}


def list_conversations(user_id: str, query: str = "", limit: int = 30, offset: int = 0) -> dict[str, Any]:
    with _connect() as connection:
        connection.create_function("casefold", 1, lambda value: (value or "").casefold(), deterministic=True)
        rows = connection.execute("""
            SELECT c.id AS conversationId,
                   COALESCE(ct.title, (
                       SELECT substr(question, 1, 100) FROM turns
                       WHERE conversation_id = c.id ORDER BY id ASC LIMIT 1
                   ), 'Conversation') AS title,
                   strftime('%Y-%m-%dT%H:%M:%SZ', c.updated_at) AS updatedAt
            FROM conversations c
            LEFT JOIN conversation_titles ct ON ct.conversation_id = c.id
            WHERE c.user_id = ?
              AND (? = '' OR instr(casefold(ct.title), ?) > 0 OR EXISTS (
                  SELECT 1 FROM turns t
                  WHERE t.conversation_id = c.id AND instr(casefold(t.question), ?) > 0
              ))
            ORDER BY c.updated_at DESC, c.rowid DESC
            LIMIT ? OFFSET ?
        """, (user_id, query, query.casefold(), query.casefold(), limit + 1, offset)).fetchall()
    return {"items": [dict(row) for row in rows[:limit]], "hasMore": len(rows) > limit}


def rename_conversation(user_id: str, conversation_id: str, title: str) -> None:
    with _connect() as connection:
        if not _owned(connection, user_id, conversation_id):
            raise ConversationNotFound
        connection.execute("""
            INSERT INTO conversation_titles(conversation_id, title) VALUES (?, ?)
            ON CONFLICT(conversation_id) DO UPDATE SET title = excluded.title
        """, (conversation_id, title))


def delete_history(user_id: str, conversation_id: str | None = None) -> int:
    with _connect() as connection:
        if conversation_id is not None:
            if not _owned(connection, user_id, conversation_id):
                raise ConversationNotFound
            cursor = connection.execute(
                "DELETE FROM conversations WHERE id = ? AND user_id = ?", (conversation_id, user_id)
            )
        else:
            cursor = connection.execute("DELETE FROM conversations WHERE user_id = ?", (user_id,))
        return cursor.rowcount
