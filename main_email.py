import re
from html.parser import HTMLParser

MAX_CHARS = 5_000


class EmailHTMLText(HTMLParser):
    BLOCK_TAGS = {
        "address", "article", "aside", "blockquote", "br", "dd", "div", "dl",
        "dt", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2",
        "h3", "h4", "h5", "h6", "header", "hr", "li", "main", "nav", "ol",
        "p", "pre", "section", "table", "td", "th", "tr", "ul",
    }
    QUOTE_CLASSES = {"gmail_quote", "yahoo_quoted", "protonmail_quote"}
    SIGNATURE_CLASSES = {
        "gmail_signature", "yahoo-signature", "moz-signature", "signature",
        "email-footer", "unsubscribe",
    }
    DROP_TAGS = {"head", "script", "style"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.stack = []
        self.skip_depth = 0
        self.quote_depth = 0
        self.removed_quoted = False
        self.removed_signature = False

    def handle_starttag(self, tag, attrs):
        attributes = {key: value or "" for key, value in attrs}
        classes = set(attributes.get("class", "").lower().split())
        element_id = attributes.get("id", "").lower()
        quote = (
            tag == "blockquote"
            or bool(classes & self.QUOTE_CLASSES)
            or element_id == "divrplyfwdmsg"
        )
        signature = (
            tag == "footer"
            or bool(classes & self.SIGNATURE_CLASSES)
            or element_id in {"signature", "divsignature", "emailfooter"}
        )
        skip = self.skip_depth > 0 or tag in self.DROP_TAGS or signature
        visible = self.skip_depth == 0 and self.quote_depth == 0
        self.stack.append((tag, skip, quote))
        if skip:
            self.skip_depth += 1
        if quote:
            self.quote_depth += 1
            self.removed_quoted = True
        if signature:
            self.removed_signature = True
        if visible and not skip and not quote and tag in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        match = next(
            (index for index in range(len(self.stack) - 1, -1, -1) if self.stack[index][0] == tag),
            None,
        )
        if match is None:
            return
        closing = self.stack[match:]
        del self.stack[match:]
        for _, skip, quote in reversed(closing):
            if skip:
                self.skip_depth -= 1
            if quote:
                self.quote_depth -= 1
        if self.skip_depth == 0 and self.quote_depth == 0 and tag in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data):
        if self.skip_depth == 0 and self.quote_depth == 0:
            self.parts.append(data)


QUOTE_LINE = re.compile(
    r"^\s*(?:On .{1,240}\bwrote:\s*$|Pada .{1,240}\bmenulis:\s*$|"
    r"-{2,}\s*(?:Original|Forwarded) Message\s*-{2,}\s*$|"
    r"Begin forwarded message:\s*$|From:\s+\S.*$)",
    re.IGNORECASE,
)
SIGNATURE_LINE = re.compile(
    r"^\s*(?:--\s*$|Sent from my (?:iPhone|iPad|Android)\s*$|"
    r"Sent from Outlook\s*$|Get Outlook for .*$|"
    r"(?:to )?unsubscribe(?: from .*)?\s*$|manage (?:your )?preferences\s*$|"
    r"view this email in your browser\s*$|this email was sent to .*$|"
    r"you are receiving this email because .*$)",
    re.IGNORECASE,
)


def clean_email_text(text):
    lines = str(text).replace("\r\n", "\n").replace("\r", "\n").split("\n")
    kept = []
    quoted_removed = False
    signature_removed = False
    for line in lines:
        if QUOTE_LINE.match(line) or line.lstrip().startswith(">"):
            quoted_removed = True
            break
        if SIGNATURE_LINE.match(line):
            signature_removed = True
            break
        kept.append(line)
    cleaned = re.sub(r"\n{3,}", "\n\n", "\n".join(kept)).strip()
    return cleaned, quoted_removed, signature_removed
