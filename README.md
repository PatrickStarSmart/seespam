# SeeSpam

SeeSpam is a bilingual (English/Indonesian) message checker and consent-based Gmail scanner. It uses a fuzzy model to surface text patterns; it does not understand intent and must not be treated as a security guarantee.

## Pages

- `/` — landing page (`static/landing.html`)
- `/checker.html` — manual text and email checker
- `/inbox.html` — read-only Gmail connection and scan
- `/settings.html` — theme and Gmail scan choices
- `/privacy.html` — Gmail consent and data handling
- `/help.html` — FAQ, limits, and model metadata

The shared stylesheet is `static/style.css`; early theme setup is in `static/theme.js`; `static/i18n.js` stores the language choice locally. CSV upload is not part of this app.

## Requirements and local setup

Use Python 3.9 or newer. Install the dependencies:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

The application intentionally refuses to start unless all OAuth/session variables are set. Create a Google OAuth **Web application** credential in Google Cloud Console, enable the Gmail API, add the callback URI below, and use your own local secret values:

```powershell
$env:GOOGLE_CLIENT_ID = "<your OAuth client ID>"
$env:GOOGLE_CLIENT_SECRET = "<your OAuth client secret>"
$env:SESSION_SECRET = "<at least 32 random characters; do not commit>"
$env:BASE_URL = "http://localhost:8000"
uvicorn main:app --host 127.0.0.1 --port 8000
```

Register `$env:BASE_URL/auth/callback` as an authorized redirect URI in Google Cloud Console. If the OAuth consent screen is in testing mode, add each account under **Test users**. Production must use an HTTPS `BASE_URL`; the session cookie is always Secure, HttpOnly, and SameSite=Lax. Never paste credentials into source control, the browser, or chat.

OAuth tokens live only in a server-side in-memory store and are not written to cookies or browser storage. Run one application process: multiple worker processes do not share that store. Restarting the process discards tokens and requires reconnecting. Gmail access is limited to `gmail.readonly`; disconnect requests token revocation at Google and clears the local session.

## Gmail scanning

1. Read [the privacy notice](/privacy.html) and select the consent checkbox in the Inbox page.
2. Connect the Google account. Gmail access is requested only after consent and uses OAuth state plus PKCE.
3. Configure count, source, sender, and date range on Settings. Defaults are 30 messages, Inbox, and the last 7 days.
4. Start a scan from Inbox. The server independently validates all options.

Limits: 1–50 messages per scan; sources are Inbox, Spam, Promotions, Updates, and Social; sender filters accept only an email address or domain; custom dates require both endpoints and may span no more than 90 days. Each session has a 30-second scan cooldown; scans have a process-wide concurrency limit, bounded Gmail fetch workers, request timeouts, and retry with exponential backoff on rate limits/transient errors.

Messages are fetched and scored in memory. The API returns message identifiers, subject, sender, verdict, score, trigger words, and feature details—not the email body. SeeSpam does not store the messages or scan results. Images and attachments are not analyzed. OAuth tokens and email contents are never written to application logs.

## Message scoring

`POST /api/predict` accepts a plain-text message or HTML email, with an optional subject. The subject is scored together with the body. Recognized quoted replies and signatures are removed. HTML scripts, styles, and known quoted/signature sections are excluded from text conversion. A cleaned message is scored using at most 5,000 characters; longer inputs are truncated rather than rejected. Raw inputs are still bounded at 100,000 characters and the subject at 2,000 characters.

The output verdicts use the thresholds stored in `model_fuzzy.json`:

- **Safe:** score below 40
- **Review:** score from 40 up to (but not including) 55
- **Spam:** score 55 or higher

These are initial thresholds selected for this model, not empirically calibrated cutoffs. The supplied model has no verified training date, dataset details, or evaluation metrics; those fields are reported as unavailable. Version, parameters, and thresholds are loaded from the model JSON and shown on Help.

`POST /api/predict-batch` accepts 1–50 messages and uses the same batched inference and normalization path as the single-message endpoint. A parity regression test verifies matching results.

## API summary

- `GET /api/health` — model version, metadata, lexicon size, and verdict thresholds.
- `POST /api/predict` — one text or HTML message.
- `POST /api/predict-batch` — 1–50 messages.
- `POST /api/consent` — record or withdraw browser-session consent.
- `GET /api/me` — connection and consent status; never returns tokens.
- `POST /api/gmail/scan` — scan within the server-enforced settings.
- `GET /auth/login`, `GET /auth/callback`, `POST /auth/logout` — OAuth connection lifecycle.

All API and auth routes are rate-limited. Responses include a restrictive Content Security Policy, `nosniff`, referrer, framing, and permissions headers. Validation errors omit submitted input values, and unexpected errors return a generic message.

Example manual request:

```powershell
curl.exe -X POST http://localhost:8000/api/predict `
  -H "Content-Type: application/json" `
  -d '{"subject":"Informasi hadiah","text":"Selamat, klaim hadiah Anda sekarang"}'
```

## Tests

Run the focused suite:

```powershell
python -m pytest tests -q
```

Coverage includes input cleanup and truncation, regression phrases, single/batch parity, model verdict thresholds, OAuth environment validation, Gmail MIME parsing, query/settings validation, retry behavior, and a mocked Gmail client. Real OAuth/Gmail calls require locally configured Google credentials and a Google test user; automated tests do not access Gmail.
