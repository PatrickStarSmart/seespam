"""Fuzzy spam-checking and consent-based Gmail scanning API."""
import asyncio
import json
import logging
import math
import os
import re
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleRequest
from google_auth_oauthlib.flow import Flow
from oauthlib.oauth2.rfc6749.errors import OAuth2Error
from pydantic import BaseModel, Field, model_validator
from requests.exceptions import RequestException
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.extension import _rate_limit_exceeded_handler
from slowapi.middleware import SlowAPIMiddleware
from slowapi.util import get_remote_address
from starlette.concurrency import run_in_threadpool
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.sessions import SessionMiddleware

from config import load_config
from fuzzy import RULES, featurize, infer
from gmail import GmailAPIError, GmailClient, parse_gmail_message
from main_email import MAX_CHARS, EmailHTMLText, clean_email_text

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO").upper())
logger = logging.getLogger("seespam")

BASE = Path(__file__).parent
STATIC = BASE / "static"
CONFIG = load_config()
MODEL = json.loads(Path(os.getenv("MODEL_PATH", BASE / "model_fuzzy.json")).read_text(encoding="utf-8"))
LEX = set(MODEL["lexicon"])
MAX_INPUT_CHARS = 100_000
MAX_SUBJECT_CHARS = 2_000
MAX_BATCH = 50
REVIEW_THRESHOLD = float(MODEL.get("thresholds", {}).get("review", 40))
SPAM_THRESHOLD = float(MODEL.get("thresholds", {}).get("spam", MODEL["threshold"]))
if not 0 <= REVIEW_THRESHOLD < SPAM_THRESHOLD <= 100:
    raise RuntimeError("Model verdict thresholds must satisfy 0 <= review < spam <= 100.")
GMAIL_SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"]
SCAN_COOLDOWN_SECONDS = 30
GLOBAL_SCAN_LIMIT = 2
_scan_semaphore = asyncio.Semaphore(GLOBAL_SCAN_LIMIT)
_scan_lock = threading.Lock()
_last_scan_by_session = {}


class MessageInput(BaseModel):
    subject: str = Field(default="", max_length=MAX_SUBJECT_CHARS)
    text: str = Field(default="", max_length=MAX_INPUT_CHARS)
    html: Optional[str] = Field(default=None, max_length=MAX_INPUT_CHARS)


class BatchInput(BaseModel):
    messages: list[MessageInput] = Field(min_length=1, max_length=MAX_BATCH)


class ConsentInput(BaseModel):
    accepted: bool


SENDER_PATTERN = re.compile(
    r"^(?:[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?"
    r"\.[A-Za-z]{2,}|(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)"
    r"+[A-Za-z]{2,})$"
)


class ScanSettings(BaseModel):
    count: int = Field(default=30, strict=True, ge=1, le=50)
    source: Literal["inbox", "spam", "promotions", "updates", "social"] = "inbox"
    sender: Optional[str] = Field(default=None, max_length=254)
    period: Literal["24h", "7d", "30d", "custom"] = "7d"
    date_from: Optional[date] = None
    date_to: Optional[date] = None

    @model_validator(mode="after")
    def validate_scan_settings(self):
        if self.sender:
            self.sender = self.sender.strip()
            if not SENDER_PATTERN.fullmatch(self.sender):
                raise ValueError("Sender must be an email address or domain.")
        if self.period == "custom":
            if self.date_from is None or self.date_to is None:
                raise ValueError("Custom date range requires both start and end dates.")
            if self.date_from > self.date_to:
                raise ValueError("Custom date range start must not be after its end.")
            if (self.date_to - self.date_from).days > 90:
                raise ValueError("Custom date range cannot exceed 90 days.")
            if self.date_to == date.max:
                raise ValueError("Custom end date is outside the supported range.")
        elif self.date_from is not None or self.date_to is not None:
            raise ValueError("Custom dates are only valid for a custom period.")
        return self


@dataclass
class TokenEntry:
    credentials: object
    expires_at: float
    lock: threading.Lock = field(default_factory=threading.Lock)


class InMemoryTokenStore:
    def __init__(self):
        self._entries = {}
        self._lock = threading.Lock()

    @staticmethod
    def _expiry(credentials):
        expiry = getattr(credentials, "expiry", None)
        return expiry.timestamp() if expiry else time.time() + 3600

    def put(self, session_id, credentials):
        with self._lock:
            self._entries[session_id] = TokenEntry(credentials, self._expiry(credentials))

    def get(self, session_id):
        with self._lock:
            return self._entries.get(session_id)

    def remove(self, session_id):
        with self._lock:
            return self._entries.pop(session_id, None)

    def clear(self):
        with self._lock:
            self._entries.clear()


TOKEN_STORE = InMemoryTokenStore()


@dataclass
class OAuthTransaction:
    session_id: str
    code_verifier: str
    expires_at: float


class OAuthTransactionStore:
    def __init__(self):
        self._transactions = {}
        self._lock = threading.Lock()

    def put(self, state, session_id, code_verifier):
        now = time.time()
        with self._lock:
            self._transactions = {
                key: item for key, item in self._transactions.items()
                if item.expires_at > now
            }
            self._transactions[state] = OAuthTransaction(session_id, code_verifier, now + 600)

    def pop(self, state):
        with self._lock:
            transaction = self._transactions.pop(state, None)
        if transaction and transaction.expires_at > time.time():
            return transaction
        return None


OAUTH_TRANSACTIONS = OAuthTransactionStore()


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; "
            "form-action 'self' https://accounts.google.com; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; connect-src 'self'",
        )
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        if request.url.path.startswith("/api/") or request.url.path.startswith("/auth/"):
            response.headers["Cache-Control"] = "no-store"
        if request.url.scheme == "https":
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response


limiter = Limiter(key_func=get_remote_address, default_limits=[], headers_enabled=True)
app = FastAPI(title="SeeSpam", version=str(MODEL.get("version", "1.0.0")))
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    SessionMiddleware,
    secret_key=CONFIG.session_secret,
    session_cookie="seespam_session",
    max_age=12 * 60 * 60,
    same_site="lax",
    https_only=True,
)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request, error):
    safe_errors = [
        {"loc": item.get("loc"), "msg": item.get("msg"), "type": item.get("type")}
        for item in error.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": safe_errors})


@app.exception_handler(Exception)
async def unexpected_error_handler(request, error):
    logger.exception("Unhandled request error.")
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})


def normalize_message(message):
    subject = message.subject.strip()
    raw_body = message.text if message.text.strip() else message.html or ""
    if len(subject) + len(raw_body) + (1 if subject and raw_body else 0) > MAX_INPUT_CHARS:
        raise ValueError(f"Subject and body cannot exceed {MAX_INPUT_CHARS:,} characters.")

    html_converted = False
    quoted_removed = False
    if message.text.strip():
        body = message.text
        html_signature_removed = False
    elif message.html:
        parser = EmailHTMLText()
        parser.feed(message.html)
        parser.close()
        body = "".join(parser.parts)
        html_converted = True
        quoted_removed = parser.removed_quoted
        html_signature_removed = parser.removed_signature
    else:
        body = ""
        html_signature_removed = False

    body, body_quote_removed, signature_removed = clean_email_text(body)
    quoted_removed = quoted_removed or body_quote_removed
    signature_removed = signature_removed or html_signature_removed
    combined = "\n".join(part for part in (subject, body) if part)
    if not combined.strip():
        raise ValueError("A subject or message body is required.")
    truncated = len(combined) > MAX_CHARS
    combined = combined[:MAX_CHARS]
    processing = {
        "subject_scored": bool(subject),
        "html_converted": html_converted,
        "quoted_removed": quoted_removed,
        "signature_removed": signature_removed,
        "truncated": truncated,
    }
    return combined, processing


def verdict(score):
    if score >= SPAM_THRESHOLD:
        return "spam"
    if score >= REVIEW_THRESHOLD:
        return "review"
    return "safe"


def predict_messages(messages):
    prepared = [normalize_message(message) for message in messages]
    texts = [item[0] for item in prepared]
    features, hits_by_message = featurize(texts, LEX)
    scores, strengths = infer(features, MODEL)
    results = []
    for row_index, (text, processing) in enumerate(prepared):
        label = verdict(float(scores[row_index]))
        x1, x2, x3 = features[row_index]
        rules = [
            {
                "rule": f"JIKA X1 {a} DAN X2 {b} DAN X3 {c} MAKA {output}",
                "strength": round(float(strengths[row_index, index]), 3),
            }
            for index, (a, b, c, output) in enumerate(RULES)
            if strengths[row_index, index] > 0.01
        ]
        results.append({
            "score": round(float(scores[row_index]), 1),
            "label": label,
            "verdict": label.title(),
            "threshold": SPAM_THRESHOLD,
            "thresholds": {"review": REVIEW_THRESHOLD, "spam": SPAM_THRESHOLD},
            "features": {"x1": round(float(x1), 1), "x2": round(float(x2), 1), "x3": int(x3)},
            "trigger_words": sorted(set(hits_by_message[row_index])),
            "rules": sorted(rules, key=lambda item: -item["strength"]),
            "processing": processing,
        })
    return results


def predict_message(message):
    return predict_messages([message])[0]


def build_gmail_query(settings):
    query = {
        "24h": "newer_than:1d",
        "7d": "newer_than:7d",
        "30d": "newer_than:30d",
    }
    if settings.period == "custom":
        end_exclusive = settings.date_to + timedelta(days=1)
        query_text = f"after:{settings.date_from:%Y/%m/%d} before:{end_exclusive:%Y/%m/%d}"
    else:
        query_text = query[settings.period]
    if settings.sender:
        query_text += f" from:{settings.sender}"
    labels = {
        "inbox": ["INBOX"],
        "spam": ["SPAM"],
        "promotions": ["CATEGORY_PROMOTIONS"],
        "updates": ["CATEGORY_UPDATES"],
        "social": ["CATEGORY_SOCIAL"],
    }
    return query_text, labels[settings.source], settings.source == "spam"


def get_session_id(request):
    value = request.session.get("sid")
    return value if isinstance(value, str) else None


def oauth_client_config():
    callback = CONFIG.base_url + "/auth/callback"
    return {
        "web": {
            "client_id": CONFIG.google_client_id,
            "client_secret": CONFIG.google_client_secret,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [callback],
        }
    }


def new_oauth_flow(state=None, code_verifier=None):
    flow = Flow.from_client_config(
        oauth_client_config(),
        scopes=GMAIL_SCOPES,
        state=state,
        redirect_uri=CONFIG.base_url + "/auth/callback",
        code_verifier=code_verifier,
        autogenerate_code_verifier=code_verifier is None,
    )
    return flow


def get_valid_credentials(session_id):
    entry = TOKEN_STORE.get(session_id)
    if entry is None:
        return None
    credentials = entry.credentials
    if credentials.valid and entry.expires_at > time.time():
        return credentials
    with entry.lock:
        if credentials.valid and entry.expires_at > time.time():
            return credentials
        if not credentials.refresh_token:
            TOKEN_STORE.remove(session_id)
            return None
        try:
            credentials.refresh(GoogleRequest())
            entry.expires_at = InMemoryTokenStore._expiry(credentials)
        except GoogleAuthError:
            logger.warning("Stored Google credentials could not be refreshed.")
            TOKEN_STORE.remove(session_id)
            return None
    return credentials if credentials.valid and entry.expires_at > time.time() else None


def check_consent(request):
    if not request.session.get("consent_accepted"):
        raise HTTPException(status_code=403, detail="Read and accept the privacy notice before connecting Gmail.")


def reserve_scan(session_id):
    now = time.monotonic()
    with _scan_lock:
        stale = [key for key, last_scan in _last_scan_by_session.items()
                 if last_scan < now - SCAN_COOLDOWN_SECONDS]
        for key in stale:
            _last_scan_by_session.pop(key, None)
        previous = _last_scan_by_session.get(session_id)
        remaining = SCAN_COOLDOWN_SECONDS - (now - previous) if previous is not None else 0
        if remaining > 0:
            seconds = max(1, math.ceil(remaining))
            raise HTTPException(
                status_code=429,
                detail=f"Please wait {seconds} seconds before scanning again.",
                headers={"Retry-After": str(seconds)},
            )
        _last_scan_by_session[session_id] = now


def _scan_gmail(credentials, settings):
    query, labels, include_spam_trash = build_gmail_query(settings)
    client = GmailClient(credentials)
    listed = client.list_messages(query, labels, settings.count, include_spam_trash)
    raw_messages = client.fetch_messages([item["id"] for item in listed if item.get("id")])
    parsed = [parse_gmail_message(item) for item in raw_messages]
    inputs = []
    scoreable_indices = []
    results_by_index = {}
    for index, item in enumerate(parsed):
        message_input = MessageInput(
            subject=item["subject"][:MAX_SUBJECT_CHARS],
            text=item["text"],
            html=item["html"],
        )
        try:
            normalize_message(message_input)
        except ValueError:
            results_by_index[index] = {
                "id": item["id"],
                "from": item["from"],
                "subject": item["subject"] or "(no subject)",
                "score": None,
                "verdict": "Not scored",
                "label": "unsupported",
                "thresholds": {"review": REVIEW_THRESHOLD, "spam": SPAM_THRESHOLD},
                "trigger_words": [],
                "features": {"x1": 0, "x2": 0, "x3": 0},
                "processing": {"unsupported": True},
            }
            continue
        scoreable_indices.append(index)
        inputs.append(message_input)
    predictions = predict_messages(inputs) if inputs else []
    for index, prediction in zip(scoreable_indices, predictions):
        message = parsed[index]
        results_by_index[index] = {
            "id": message["id"],
            "from": message["from"],
            "subject": message["subject"] or "(no subject)",
            "score": prediction["score"],
            "verdict": prediction["verdict"],
            "label": prediction["label"],
            "thresholds": prediction["thresholds"],
            "trigger_words": prediction["trigger_words"],
            "features": prediction["features"],
            "processing": prediction["processing"],
        }
    results = [results_by_index[index] for index in range(len(parsed))]
    return {"count": len(results), "results": results}


@app.get("/", include_in_schema=False)
async def landing_page():
    return FileResponse(STATIC / "landing.html")


@app.get("/api/health")
@limiter.limit("60/minute")
async def health(request: Request, response: Response):
    metadata = dict(MODEL.get("metadata", {}))
    metadata.setdefault("version", MODEL.get("version", "unknown"))
    metadata.setdefault("thresholds", {"review": REVIEW_THRESHOLD, "spam": SPAM_THRESHOLD})
    return {
        "version": MODEL.get("version", "unknown"),
        "threshold": SPAM_THRESHOLD,
        "thresholds": {"review": REVIEW_THRESHOLD, "spam": SPAM_THRESHOLD},
        "lexicon_size": len(LEX),
        "metadata": metadata,
    }


@app.post("/api/predict")
@limiter.limit("30/minute")
async def predict(body: MessageInput, request: Request, response: Response):
    try:
        return predict_message(body)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/predict-batch")
@limiter.limit("15/minute")
async def predict_batch(body: BatchInput, request: Request, response: Response):
    try:
        return predict_messages(body.messages)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/consent")
@limiter.limit("20/minute")
async def set_consent(body: ConsentInput, request: Request, response: Response):
    if body.accepted:
        request.session["consent_accepted"] = True
    else:
        session_id = get_session_id(request)
        if session_id and TOKEN_STORE.get(session_id):
            raise HTTPException(status_code=409, detail="Disconnect Gmail before withdrawing consent.")
        request.session.pop("consent_accepted", None)
        if session_id:
            request.session.pop("sid", None)
    return {"accepted": bool(request.session.get("consent_accepted"))}


@app.get("/api/me")
@limiter.limit("60/minute")
async def current_user(request: Request, response: Response):
    session_id = get_session_id(request)
    if not session_id:
        return {"connected": False, "expired": False, "consent_accepted": False}
    credentials = await run_in_threadpool(get_valid_credentials, session_id)
    return {
        "connected": credentials is not None,
        "expired": credentials is None,
        "consent_accepted": bool(request.session.get("consent_accepted")),
    }


@app.get("/auth/login")
@limiter.limit("10/minute")
async def auth_login(request: Request, response: Response):
    check_consent(request)
    session_id = get_session_id(request)
    if not session_id:
        session_id = secrets.token_urlsafe(32)
        request.session["sid"] = session_id
    flow = new_oauth_flow()
    authorization_url, state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
    )
    request.session["oauth_state"] = state
    OAUTH_TRANSACTIONS.put(state, session_id, flow.code_verifier)
    return RedirectResponse(authorization_url, status_code=302)


@app.get("/auth/callback")
@limiter.limit("10/minute")
async def auth_callback(request: Request, response: Response):
    expected_state = request.session.pop("oauth_state", None)
    received_state = request.query_params.get("state", "")
    if not expected_state or not secrets.compare_digest(str(expected_state), received_state):
        if expected_state:
            OAUTH_TRANSACTIONS.pop(str(expected_state))
        return RedirectResponse("/inbox.html?auth_error=state", status_code=303)
    transaction = OAUTH_TRANSACTIONS.pop(received_state)
    if not transaction or transaction.session_id != get_session_id(request):
        return RedirectResponse("/inbox.html?auth_error=state", status_code=303)

    oauth_error = request.query_params.get("error")
    if oauth_error:
        outcome = "not_test_user" if oauth_error == "access_denied" else "oauth_error"
        return RedirectResponse(f"/inbox.html?auth_error={outcome}", status_code=303)

    code = request.query_params.get("code", "")
    if not code:
        return RedirectResponse("/inbox.html?auth_error=state", status_code=303)

    try:
        flow = new_oauth_flow(state=expected_state, code_verifier=transaction.code_verifier)
        await run_in_threadpool(flow.fetch_token, code=code, timeout=10)
        credentials = flow.credentials
        if not credentials.has_scopes(GMAIL_SCOPES):
            return RedirectResponse("/inbox.html?auth_error=oauth_error", status_code=303)
    except (OAuth2Error, RequestException, GoogleAuthError, ValueError, TimeoutError):
        logger.warning("Google OAuth code exchange failed.")
        return RedirectResponse("/inbox.html?auth_error=oauth_error", status_code=303)

    session_id = transaction.session_id
    TOKEN_STORE.put(session_id, credentials)
    request.session["sid"] = session_id
    request.session["consent_accepted"] = True
    return RedirectResponse("/inbox.html?connected=1", status_code=303)


@app.post("/auth/logout")
@limiter.limit("10/minute")
async def auth_logout(request: Request, response: Response):
    session_id = get_session_id(request)
    entry = TOKEN_STORE.remove(session_id) if session_id else None
    revoke_failed = False
    try:
        token = (
            getattr(entry.credentials, "refresh_token", None)
            or getattr(entry.credentials, "token", None)
        ) if entry else None
        if token:
            body = urllib.parse.urlencode({"token": token}).encode("ascii")
            revoke_request = urllib.request.Request(
                "https://oauth2.googleapis.com/revoke",
                data=body,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                method="POST",
            )
            with urllib.request.urlopen(revoke_request, timeout=5):
                pass
    except (urllib.error.URLError, TimeoutError, OSError):
        revoke_failed = True
        logger.warning("Google token revocation request failed.")
    finally:
        request.session.clear()
    suffix = "?logout=revoke_failed" if revoke_failed else "?logout=success"
    return RedirectResponse("/inbox.html" + suffix, status_code=303)


@app.post("/api/gmail/scan")
@limiter.limit("5/minute")
async def scan_gmail(body: ScanSettings, request: Request, response: Response):
    check_consent(request)
    session_id = get_session_id(request)
    credentials = await run_in_threadpool(get_valid_credentials, session_id) if session_id else None
    if credentials is None:
        raise HTTPException(status_code=401, detail="Gmail session expired. Connect again to continue.")
    reserve_scan(session_id)
    async with _scan_semaphore:
        try:
            return await run_in_threadpool(_scan_gmail, credentials, body)
        except GmailAPIError as error:
            raise HTTPException(status_code=502, detail="Gmail could not complete the scan. Try again later.") from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error


app.mount("/", StaticFiles(directory=STATIC, html=True), name="static")
