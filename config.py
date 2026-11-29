import os
from dataclasses import dataclass
from urllib.parse import urlsplit


@dataclass(frozen=True)
class AppConfig:
    google_client_id: str
    google_client_secret: str
    session_secret: str
    base_url: str


def load_config(environ=None):
    values = os.environ if environ is None else environ
    required = (
        "GOOGLE_CLIENT_ID",
        "GOOGLE_CLIENT_SECRET",
        "SESSION_SECRET",
        "BASE_URL",
    )
    missing = [name for name in required if not values.get(name, "").strip()]
    if missing:
        raise RuntimeError("Missing required environment variables: " + ", ".join(missing))

    secret = values["SESSION_SECRET"].strip()
    if len(secret) < 32:
        raise RuntimeError("SESSION_SECRET must contain at least 32 characters.")

    base_url = values["BASE_URL"].rstrip("/")
    parsed = urlsplit(base_url)
    if (
        parsed.scheme not in {"http", "https"}
        or not parsed.netloc
        or parsed.path not in {"", "/"}
        or parsed.query
        or parsed.fragment
        or parsed.username
        or parsed.password
    ):
        raise RuntimeError("BASE_URL must be an absolute http(s) origin without a path.")
    if parsed.scheme != "https" and parsed.hostname not in {"localhost", "127.0.0.1"}:
        raise RuntimeError("BASE_URL must use HTTPS except for localhost development.")

    return AppConfig(
        google_client_id=values["GOOGLE_CLIENT_ID"].strip(),
        google_client_secret=values["GOOGLE_CLIENT_SECRET"].strip(),
        session_secret=secret,
        base_url=base_url,
    )
