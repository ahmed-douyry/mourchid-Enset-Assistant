import pytest

from app.agents.verification_agent import verify_answer
from app.graph.nodes import final_response
from app.llm.prompts import INSUFFICIENT_SOURCES_REPLY


class FakeLLM:
    def __init__(self, response):
        self.response = response

    async def complete(self, *args, **kwargs):
        return self.response


@pytest.mark.asyncio
async def test_partial_or_unreliable_verification_does_not_publish_draft():
    docs = [{"text": "Extrait fictif", "score": 0.9}]
    for model_result in (
        '{"status":"partial","confidence":0.8}',
        '{"status":"passed","confidence":0.2}',
        '{"status":"passed","confidence":"NaN"}',
        '{"status":"passed","confidence":true}',
        '{"status":["passed"],"confidence":0.9}',
        '["passed", 0.9]',
        'réponse invalide',
    ):
        verification = await verify_answer(FakeLLM(model_result), "Affirmation non justifiée", docs)
        result = await final_response({
            "query_type": "legal_question",
            "draft_answer": "Affirmation non justifiée",
            "verification_result": verification,
        })
        assert result["final_answer"] == INSUFFICIENT_SOURCES_REPLY


@pytest.mark.asyncio
async def test_passed_verification_keeps_supported_draft():
    verification = await verify_answer(
        FakeLLM('{"status":"passed","confidence":0.9}'),
        "Réponse soutenue",
        [{"text": "Extrait fictif"}],
    )
    result = await final_response({
        "query_type": "legal_question",
        "draft_answer": "Réponse soutenue",
        "verification_result": verification,
    })
    assert result["final_answer"] == "Réponse soutenue"
