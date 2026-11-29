import os
import unittest

os.environ.setdefault("GOOGLE_CLIENT_ID", "unit-test-client")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "unit-test-secret")
os.environ.setdefault("SESSION_SECRET", "unit-test-session-secret-with-more-than-32-bytes")
os.environ.setdefault("BASE_URL", "http://localhost:8000")

from pydantic import ValidationError

from main import (
    MAX_BATCH,
    MAX_CHARS,
    MAX_INPUT_CHARS,
    BatchInput,
    MessageInput,
    normalize_message,
    predict_message,
    predict_messages,
    verdict,
)


class EmailInputTests(unittest.TestCase):
    def test_common_non_spam_phrases_remain_safe(self):
        for text in ("kamu kamu kamu", "Selamat ulang tahun!"):
            with self.subTest(text=text):
                result = predict_message(MessageInput(text=text))
                self.assertEqual(result["verdict"], "Safe")

    def test_html_is_converted_and_quoted_content_is_removed(self):
        message = MessageInput(html=(
            "<html><body><p>Halo &amp; selamat datang.</p>"
            "<blockquote>Promo gratis lama</blockquote>"
            "<div class='gmail_signature'>Nama pengirim</div>"
            "<footer>Unsubscribe from promotional mail</footer>"
            "<script>kata spam tersembunyi</script></body></html>"
        ))

        text, processing = normalize_message(message)

        self.assertIn("Halo & selamat datang.", text)
        self.assertNotIn("Promo gratis lama", text)
        self.assertNotIn("kata spam tersembunyi", text)
        self.assertTrue(processing["html_converted"])
        self.assertTrue(processing["quoted_removed"])
        self.assertTrue(processing["signature_removed"])

    def test_signature_is_removed_when_a_known_separator_is_present(self):
        text, processing = normalize_message(MessageInput(text="Pesan utama\n-- \nNama pengirim"))

        self.assertEqual(text, "Pesan utama")
        self.assertTrue(processing["signature_removed"])

    def test_subject_words_are_included_in_the_score(self):
        result = predict_message(MessageInput(subject="kamu", text="Pesan biasa"))

        self.assertIn("kamu", result["trigger_words"])
        self.assertTrue(result["processing"]["subject_scored"])

    def test_messages_over_five_thousand_characters_are_truncated(self):
        text, processing = normalize_message(MessageInput(text="x" * (MAX_CHARS + 1)))

        self.assertEqual(len(text), MAX_CHARS)
        self.assertTrue(processing["truncated"])

    def test_single_and_batch_predictions_have_identical_output(self):
        messages = [
            MessageInput(subject="Promo khusus", text="Selamat, hadiah tersedia untuk Anda."),
            MessageInput(text="Rapat tim dipindah ke besok pukul sepuluh."),
        ]

        single = predict_message(messages[0])
        batch = predict_messages(messages)

        self.assertEqual(batch[0], single)
        self.assertEqual(batch[1], predict_message(messages[1]))

    def test_verdict_threshold_boundaries(self):
        self.assertEqual(verdict(39.9), "safe")
        self.assertEqual(verdict(40.0), "review")
        self.assertEqual(verdict(54.9), "review")
        self.assertEqual(verdict(55.0), "spam")

    def test_message_and_batch_input_limits_are_enforced(self):
        self.assertEqual(len(MessageInput(text="x" * (MAX_CHARS + 1)).text), MAX_CHARS + 1)
        with self.assertRaises(ValidationError):
            MessageInput(text="x" * (MAX_INPUT_CHARS + 1))
        with self.assertRaises(ValidationError):
            BatchInput(messages=[MessageInput(text="pesan")] * (MAX_BATCH + 1))


if __name__ == "__main__":
    unittest.main()
