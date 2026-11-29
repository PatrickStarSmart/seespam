import base64
import json
import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from email.header import decode_header, make_header
from email.message import Message

import httplib2
from google_auth_httplib2 import AuthorizedHttp
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

logger = logging.getLogger(__name__)
MAX_GMAIL_WORKERS = 4
MAX_RETRIES = 3
RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}
RETRYABLE_ERROR_REASONS = {"rateLimitExceeded", "userRateLimitExceeded"}
MAX_ENCODED_PART_CHARS = 120_000


class GmailAPIError(Exception):
    pass


def _is_retryable(error):
    status = getattr(getattr(error, "resp", None), "status", None)
    if status in RETRYABLE_STATUS_CODES:
        return True
    if status != 403:
        return False
    try:
        content = error.content.decode("utf-8")
        payload = json.loads(content)
    except (AttributeError, TypeError, ValueError):
        return False
    error_body = payload.get("error", {})
    errors = error_body.get("errors", []) if isinstance(error_body, dict) else []
    return any(item.get("reason") in RETRYABLE_ERROR_REASONS for item in errors if isinstance(item, dict))


def execute_with_retry(request, sleep=time.sleep):
    for attempt in range(MAX_RETRIES + 1):
        try:
            return request.execute(num_retries=0)
        except HttpError as error:
            status = getattr(getattr(error, "resp", None), "status", None)
            if not _is_retryable(error) or attempt == MAX_RETRIES:
                logger.warning("Gmail API request failed with status %s.", status)
                raise GmailAPIError("Gmail could not complete the request.") from error
            sleep(min(0.25 * (2 ** attempt), 2.0))


def decode_header_value(value):
    if not value:
        return ""
    try:
        return str(make_header(decode_header(value)))
    except (LookupError, UnicodeError, ValueError):
        return value


def _decode_part(part):
    data = part.get("body", {}).get("data")
    if not data:
        return ""
    try:
        data = data[:MAX_ENCODED_PART_CHARS]
        raw = base64.urlsafe_b64decode(data + ("=" * (-len(data) % 4)))
    except (ValueError, TypeError):
        return ""
    headers = {
        item.get("name", "").lower(): item.get("value", "")
        for item in part.get("headers", [])
    }
    content_type = Message()
    content_type["Content-Type"] = headers.get("content-type", "text/plain; charset=utf-8")
    charset = content_type.get_content_charset() or "utf-8"
    try:
        return raw.decode(charset, errors="replace")
    except LookupError:
        return raw.decode("utf-8", errors="replace")


def _collect_text_parts(payload, plain_parts, html_parts):
    if payload.get("filename"):
        return
    mime_type = payload.get("mimeType", "").lower()
    if mime_type in {"text/plain", "text/html"}:
        content = _decode_part(payload)
        if content.strip():
            (plain_parts if mime_type == "text/plain" else html_parts).append(content)
    for part in payload.get("parts", []):
        _collect_text_parts(part, plain_parts, html_parts)


def parse_gmail_message(message):
    payload = message.get("payload", {})
    headers = {
        item.get("name", "").lower(): item.get("value", "")
        for item in payload.get("headers", [])
    }
    plain_parts = []
    html_parts = []
    _collect_text_parts(payload, plain_parts, html_parts)

    parsed = {
        "id": message.get("id", ""),
        "from": decode_header_value(headers.get("from", "")),
        "subject": decode_header_value(headers.get("subject", "")),
        "text": "",
        "html": None,
    }
    if plain_parts:
        parsed["text"] = "\n".join(plain_parts)
    elif html_parts:
        parsed["html"] = "\n".join(html_parts)
    return parsed


def create_gmail_service(credentials):
    http = AuthorizedHttp(credentials, http=httplib2.Http(timeout=10))
    return build("gmail", "v1", http=http, cache_discovery=False)


class GmailClient:
    def __init__(self, credentials, service_factory=create_gmail_service):
        self.credentials = credentials
        self.service_factory = service_factory
        self._thread_local = threading.local()

    def _thread_service(self):
        service = getattr(self._thread_local, "service", None)
        if service is None:
            service = self.service_factory(self.credentials)
            self._thread_local.service = service
        return service

    def list_messages(self, query, label_ids, count, include_spam_trash=False):
        service = self.service_factory(self.credentials)
        request = service.users().messages().list(
            userId="me",
            maxResults=count,
            q=query,
            labelIds=label_ids,
            includeSpamTrash=include_spam_trash,
        )
        return execute_with_retry(request).get("messages", [])

    def fetch_message(self, message_id):
        request = self._thread_service().users().messages().get(
            userId="me",
            id=message_id,
            format="full",
        )
        return execute_with_retry(request)

    def fetch_messages(self, message_ids):
        with ThreadPoolExecutor(max_workers=MAX_GMAIL_WORKERS) as executor:
            return list(executor.map(self.fetch_message, message_ids))
