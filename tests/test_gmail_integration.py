import base64
import os
import unittest
from unittest.mock import Mock
from urllib.parse import parse_qs, urlsplit

os.environ.setdefault("GOOGLE_CLIENT_ID", "unit-test-client")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "unit-test-secret")
os.environ.setdefault("SESSION_SECRET", "unit-test-session-secret-with-more-than-32-bytes")
os.environ.setdefault("BASE_URL", "http://localhost:8000")

from googleapiclient.errors import HttpError
from pydantic import ValidationError

from config import load_config
from gmail import GmailAPIError, GmailClient, execute_with_retry, parse_gmail_message
from main import (
    MessageInput,
    ScanSettings,
    _scan_gmail,
    app,
    build_gmail_query,
    new_oauth_flow,
    normalize_message,
)


def encoded(text):
    return base64.urlsafe_b64encode(text.encode("utf-8")).decode("ascii").rstrip("=")


class GmailIntegrationTests(unittest.TestCase):
    def test_config_requires_every_required_environment_variable(self):
        with self.assertRaises(RuntimeError):
            load_config({})

        config = load_config({
            "GOOGLE_CLIENT_ID": "id",
            "GOOGLE_CLIENT_SECRET": "secret",
            "SESSION_SECRET": "s" * 40,
            "BASE_URL": "https://example.test",
        })
        self.assertEqual(config.base_url, "https://example.test")
        with self.assertRaises(RuntimeError):
            load_config({
                "GOOGLE_CLIENT_ID": "id",
                "GOOGLE_CLIENT_SECRET": "secret",
                "SESSION_SECRET": "s" * 40,
                "BASE_URL": "http://example.test",
            })

    def test_oauth_flow_uses_state_and_pkce_s256(self):
        flow = new_oauth_flow()
        authorization_url, state = flow.authorization_url(access_type="offline")
        query = parse_qs(urlsplit(authorization_url).query)

        self.assertTrue(flow.code_verifier)
        self.assertTrue(state)
        self.assertEqual(query["state"], [state])
        self.assertEqual(query["code_challenge_method"], ["S256"])
        self.assertIn("https://www.googleapis.com/auth/gmail.readonly", query["scope"][0])

    def test_session_cookie_is_secure_and_http_only(self):
        from starlette.middleware.sessions import SessionMiddleware

        middleware = next(item for item in app.user_middleware if item.cls is SessionMiddleware)

        self.assertTrue(middleware.kwargs["https_only"])
        self.assertEqual(middleware.kwargs["same_site"], "lax")
        self.assertEqual(middleware.kwargs["session_cookie"], "seespam_session")

    def test_query_builder_applies_source_sender_and_custom_dates(self):
        settings = ScanSettings(
            source="spam",
            sender="alerts@example.com",
            period="custom",
            date_from="2025-01-01",
            date_to="2025-01-31",
        )

        query, labels, include_spam_trash = build_gmail_query(settings)

        self.assertEqual(query, "after:2025/01/01 before:2025/02/01 from:alerts@example.com")
        self.assertEqual(labels, ["SPAM"])
        self.assertTrue(include_spam_trash)

    def test_query_builder_supports_standard_ranges(self):
        query, labels, include_spam_trash = build_gmail_query(
            ScanSettings(count=50, source="promotions", period="7d")
        )

        self.assertEqual(query, "newer_than:7d")
        self.assertEqual(labels, ["CATEGORY_PROMOTIONS"])
        self.assertFalse(include_spam_trash)

    def test_settings_validate_sender_count_and_custom_date_range(self):
        self.assertEqual(ScanSettings().count, 30)
        self.assertEqual(ScanSettings(sender="example.com").sender, "example.com")
        with self.assertRaises(ValidationError):
            ScanSettings(count=51)
        with self.assertRaises(ValidationError):
            ScanSettings(sender="example.com from:other.test")
        with self.assertRaises(ValidationError):
            ScanSettings(period="custom", date_from="2025-01-01", date_to="2025-04-03")
        self.assertEqual(
            ScanSettings(period="custom", date_from="2025-01-01", date_to="2025-04-01").date_to.isoformat(),
            "2025-04-01",
        )
        with self.assertRaises(ValidationError):
            ScanSettings(period="custom", date_from="2025-02-01")

    def test_multipart_prefers_plain_text_and_decodes_subject(self):
        parsed = parse_gmail_message({
            "id": "message-1",
            "payload": {
                "mimeType": "multipart/alternative",
                "headers": [
                    {"name": "Subject", "value": "=?utf-8?b?SGFsbyBEdW5pYQ==?="},
                    {"name": "From", "value": "sender@example.com"},
                ],
                "parts": [
                    {"mimeType": "text/plain", "body": {"data": encoded("Pesan utama\n> kutipan lama")}},
                    {"mimeType": "text/html", "body": {"data": encoded("<p>HTML alternatif</p>")}},
                ],
            },
        })
        text, processing = normalize_message(MessageInput(subject=parsed["subject"], text=parsed["text"]))

        self.assertEqual(parsed["subject"], "Halo Dunia")
        self.assertEqual(parsed["from"], "sender@example.com")
        self.assertIn("Pesan utama", text)
        self.assertNotIn("kuti", text)
        self.assertTrue(processing["quoted_removed"])
        self.assertIsNone(parsed["html"])

    def test_html_only_message_converts_markup_and_removes_quote(self):
        parsed = parse_gmail_message({
            "id": "message-2",
            "payload": {
                "mimeType": "text/html",
                "headers": [{"name": "Subject", "value": "Weekly note"}],
                "body": {"data": encoded(
                    "<html><body><p>Catatan rapat.</p><blockquote>Promo gratis</blockquote>"
                    "<script>hidden spam</script></body></html>"
                )},
            },
        })
        text, processing = normalize_message(MessageInput(subject=parsed["subject"], html=parsed["html"]))

        self.assertIn("Catatan rapat.", text)
        self.assertNotIn("Promo gratis", text)
        self.assertNotIn("hidden spam", text)
        self.assertTrue(processing["html_converted"])
        self.assertTrue(processing["quoted_removed"])

    def test_mocked_gmail_client_lists_and_fetches_messages(self):
        list_request = Mock()
        list_request.execute.return_value = {"messages": [{"id": "one"}, {"id": "two"}]}
        message_requests = {
            "one": Mock(),
            "two": Mock(),
        }
        message_requests["one"].execute.return_value = {"id": "one"}
        message_requests["two"].execute.return_value = {"id": "two"}

        messages_resource = Mock()
        messages_resource.list.return_value = list_request
        messages_resource.get.side_effect = lambda **kwargs: message_requests[kwargs["id"]]
        service = Mock()
        service.users.return_value.messages.return_value = messages_resource
        client = GmailClient(credentials=object(), service_factory=lambda credentials: service)

        listed = client.list_messages("newer_than:7d", ["INBOX"], 30)
        fetched = client.fetch_messages([item["id"] for item in listed])

        self.assertEqual(listed, [{"id": "one"}, {"id": "two"}])
        self.assertEqual(fetched, [{"id": "one"}, {"id": "two"}])
        messages_resource.list.assert_called_once_with(
            userId="me",
            maxResults=30,
            q="newer_than:7d",
            labelIds=["INBOX"],
            includeSpamTrash=False,
        )

    def test_scan_returns_unsupported_messages_without_email_body(self):
        from unittest.mock import patch

        raw_messages = [
            {"id": "empty", "payload": {"headers": []}},
            {
                "id": "quoted-only",
                "payload": {
                    "mimeType": "text/html",
                    "headers": [],
                    "body": {"data": encoded("<blockquote>Old quoted message</blockquote>")},
                },
            },
            {
                "id": "readable",
                "payload": {
                    "mimeType": "text/plain",
                    "headers": [{"name": "Subject", "value": "Rapat"}],
                    "body": {"data": encoded("private body that must not be returned")},
                },
            },
        ]
        with patch("main.GmailClient") as client_type:
            client_type.return_value.list_messages.return_value = [{"id": "empty"}, {"id": "readable"}]
            client_type.return_value.fetch_messages.return_value = raw_messages

            response = _scan_gmail(object(), ScanSettings())

        self.assertEqual(response["count"], 3)
        self.assertEqual(response["results"][0]["verdict"], "Not scored")
        self.assertEqual(response["results"][1]["verdict"], "Not scored")
        self.assertEqual(response["results"][2]["verdict"], "Safe")
        self.assertNotIn("private body", str(response))

    def test_rate_limit_errors_are_retried_with_backoff(self):
        response = Mock()
        response.status = 429
        response.reason = "Too Many Requests"
        request = Mock()
        request.execute.side_effect = [HttpError(response, b"rate limit"), {"ok": True}]
        delays = []

        result = execute_with_retry(request, sleep=delays.append)

        self.assertEqual(result, {"ok": True})
        self.assertEqual(request.execute.call_count, 2)
        self.assertEqual(delays, [0.25])

    def test_google_rate_limit_403_is_retried_but_other_forbidden_errors_are_not(self):
        response = Mock()
        response.status = 403
        response.reason = "Forbidden"
        request = Mock()
        request.execute.side_effect = [
            HttpError(response, b'{"error":{"errors":[{"reason":"userRateLimitExceeded"}]}}'),
            {"ok": True},
        ]

        result = execute_with_retry(request, sleep=lambda _delay: None)

        self.assertEqual(result, {"ok": True})
        self.assertEqual(request.execute.call_count, 2)

        request.execute.reset_mock(side_effect=True)
        request.execute.side_effect = HttpError(
            response,
            b'{"error":{"errors":[{"reason":"insufficientPermissions"}]}}',
        )
        with self.assertRaises(GmailAPIError):
            execute_with_retry(request, sleep=lambda _delay: None)
        self.assertEqual(request.execute.call_count, 1)


if __name__ == "__main__":
    unittest.main()
