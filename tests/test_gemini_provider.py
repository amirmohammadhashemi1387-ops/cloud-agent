import unittest
from secrets import token_hex
from types import SimpleNamespace as Obj
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from railway.app import main as m


GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"


class GeminiProviderCompatibility(unittest.TestCase):
    def setUp(self):
        secret_patch = patch.object(m, "SHARED_SECRET", token_hex())
        secret_patch.start()
        self.addCleanup(secret_patch.stop)
        self.api = TestClient(m.app)
        self.api.headers["authorization"] = f"Bearer {m.SHARED_SECRET}"
        self.addCleanup(self.api.close)

    def test_only_gemini_resource_model_ids_are_unprefixed(self):
        self.assertEqual(
            m.normalize_provider_model(GEMINI_BASE_URL, "models/gemini-helium"),
            "gemini-helium",
        )
        self.assertEqual(
            m.normalize_provider_model(GEMINI_BASE_URL, "gemini-helium"),
            "gemini-helium",
        )
        self.assertEqual(
            m.normalize_provider_model("https://api.openai.com/v1", "models/example"),
            "models/example",
        )

    def test_reasoning_support_matches_documented_gemini_families(self):
        self.assertTrue(m.supports_reasoning_effort(GEMINI_BASE_URL, "gemini-helium"))
        self.assertTrue(m.supports_reasoning_effort(GEMINI_BASE_URL, "gemini-3.8-flash"))
        self.assertTrue(m.supports_reasoning_effort(GEMINI_BASE_URL, "gemini-4-neon"))
        self.assertTrue(m.supports_reasoning_effort(GEMINI_BASE_URL, "gemini-2.5-pro"))
        self.assertFalse(m.supports_reasoning_effort(GEMINI_BASE_URL, "text-embedding-004"))

    def test_model_discovery_returns_usable_gemini_model_ids(self):
        client = AsyncMock()
        client.models.list.return_value = Obj(data=[
            Obj(id="models/gemini-helium"),
            Obj(id="models/gemini-3.8-flash"),
        ])
        with patch.object(m, "get_ai_client", return_value=client):
            response = self.api.post(
                "/api/models",
                json={"api_key": token_hex(), "base_url": GEMINI_BASE_URL},
            )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(
            response.json()["models"],
            ["gemini-3.8-flash", "gemini-helium"],
        )
        client.close.assert_awaited_once()

    def test_chat_uses_bare_gemini_model_id_and_reasoning_effort(self):
        client = AsyncMock()
        client.chat.completions.create.return_value = Obj(
            choices=[Obj(message=Obj(content="Gemini response"))]
        )
        with (
            patch.object(m, "validate_provider_base_url", return_value=GEMINI_BASE_URL),
            patch.object(m, "get_ai_client", return_value=client),
        ):
            response = self.api.post(
                "/api/chat",
                data={
                    "api_key": token_hex(),
                    "base_url": GEMINI_BASE_URL,
                    "model": "models/gemini-helium",
                    "message": "Hello",
                    "thinking_level": "high",
                },
            )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {"reply": "Gemini response"})
        request_args = client.chat.completions.create.await_args.kwargs
        self.assertEqual(request_args["model"], "gemini-helium")
        self.assertEqual(request_args["reasoning_effort"], "high")
        client.close.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
