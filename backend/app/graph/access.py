"""Rôle de recherche issu exclusivement de l'API authentifiée.

L'état LangGraph est contrôlable par l'appelant du graphe exporté et ne doit donc
jamais servir de preuve d'identité. Hors de l'appel FastAPI, la recherche est publique.
"""

from contextlib import contextmanager
from contextvars import ContextVar
from collections.abc import Iterator

from app.security import Principal


_retrieval_role: ContextVar[str] = ContextVar("mourchid_retrieval_role", default="student")


def current_retrieval_role() -> str:
    return _retrieval_role.get()


@contextmanager
def authenticated_graph_access(principal: Principal | None) -> Iterator[None]:
    role = "admin" if principal is not None and principal.role == "admin" else "student"
    token = _retrieval_role.set(role)
    try:
        yield
    finally:
        _retrieval_role.reset(token)
