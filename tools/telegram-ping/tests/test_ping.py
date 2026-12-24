"""Runs ping.py against a made-up Telegram server on this computer. Nothing leaves it."""
import json, os, subprocess, sys, tempfile, threading, unittest, urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
SCRIPT = HERE / "skills" / "telegram-ping" / "scripts" / "ping.py"
TOKEN = "111:made-up-token"


class Fake(BaseHTTPRequestHandler):
    seen = []          # (method, fields) of every request
    updates = []       # what getUpdates returns
    refuse = False     # answer sendMessage with a refusal

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        fields = dict(urllib.parse.parse_qsl(self.rfile.read(length).decode("utf-8")))
        token, method = self.path.strip("/").split("/", 1)
        Fake.seen.append((method, fields))
        if token != "bot" + TOKEN:
            code, body = 401, {"ok": False, "description": "Unauthorized"}
        elif method == "getUpdates":
            code, body = 200, {"ok": True, "result": Fake.updates}
        elif Fake.refuse:
            code, body = 400, {"ok": False, "description": "Bad Request: chat not found"}
        else:
            code, body = 200, {"ok": True, "result": {"message_id": 40 + len(Fake.seen)}}
        raw = json.dumps(body).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *args):
        pass


class Ping(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), Fake)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        Fake.seen, Fake.updates, Fake.refuse = [], [], False
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith("TELEGRAM_")}
        self.env["TELEGRAM_PING_DIR"] = str(self.dir)
        self.env["TELEGRAM_API_BASE"] = "http://127.0.0.1:%d" % self.server.server_address[1]

    def tearDown(self):
        self.tmp.cleanup()

    def ready(self):
        (self.dir / "token").write_text(TOKEN + "\n", encoding="utf-8")
        (self.dir / "chat-id").write_text("5550001\n", encoding="utf-8")

    def run_ping(self, *args):
        r = subprocess.run([sys.executable, str(SCRIPT), *map(str, args)], capture_output=True, env=self.env)
        out = (r.stdout + r.stderr).decode("utf-8", "replace")
        self.assertNotIn(TOKEN, out)  # the token is never printed, whatever happens
        return r.returncode, out

    def test_sends_one_message(self):
        self.ready()
        code, out = self.run_ping("Nightly check finished. Résumé ok.")
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r"sent \(message id \d+\)")
        method, fields = Fake.seen[0]
        self.assertEqual(method, "sendMessage")
        self.assertEqual(fields["chat_id"], "5550001")
        self.assertEqual(fields["text"], "Nightly check finished. Résumé ok.")

    def test_token_from_environment(self):
        (self.dir / "chat-id").write_text("5550001", encoding="utf-8")
        self.env["TELEGRAM_BOT_TOKEN"] = TOKEN
        code, _ = self.run_ping("hello")
        self.assertEqual(code, 0)

    def test_long_file_goes_in_parts_and_loses_nothing(self):
        self.ready()
        blocks = ["Item %d. " % i + "word " * 150 for i in range(12)]
        f = self.dir / "report.txt"
        f.write_text("\n\n".join(blocks), encoding="utf-8")
        code, out = self.run_ping("--file", f)
        self.assertEqual(code, 0, out)
        texts = [fields["text"] for _, fields in Fake.seen]
        self.assertGreater(len(texts), 1)
        self.assertIn("%d parts" % len(texts), out)
        self.assertTrue(all(len(t) <= 4000 for t in texts))
        self.assertEqual("".join("".join(texts).split()), "".join("".join(blocks).split()))

    def test_one_huge_line_is_still_cut(self):
        self.ready()
        code, _ = self.run_ping("x" * 9000)
        self.assertEqual(code, 0)
        self.assertEqual([len(f["text"]) for _, f in Fake.seen], [4000, 4000, 1000])

    def test_refusal_gives_telegrams_reason(self):
        self.ready()
        Fake.refuse = True
        code, out = self.run_ping("hello")
        self.assertEqual(code, 1)
        self.assertIn("Telegram refused: Bad Request: chat not found", out)

    def test_wrong_token_is_refused_without_printing_it(self):
        self.ready()
        (self.dir / "token").write_text("222:other-made-up", encoding="utf-8")
        code, out = self.run_ping("hello")
        self.assertEqual(code, 1)
        self.assertIn("Unauthorized", out)
        self.assertNotIn("222:other-made-up", out)

    def test_no_answer_says_do_not_send_again(self):
        self.ready()
        self.env["TELEGRAM_API_BASE"] = "http://127.0.0.1:9"  # nothing listens there
        code, out = self.run_ping("hello", "--timeout", "3")
        self.assertEqual(code, 1)
        self.assertIn("do not send it again", out)

    def test_missing_token_and_chat(self):
        code, out = self.run_ping("hello")
        self.assertEqual(code, 1)
        self.assertIn("no token", out)
        (self.dir / "token").write_text(TOKEN, encoding="utf-8")
        code, out = self.run_ping("hello")
        self.assertEqual(code, 1)
        self.assertIn("run --setup first", out)
        self.assertEqual(Fake.seen, [])

    def test_setup_saves_the_private_chat(self):
        (self.dir / "token").write_text(TOKEN, encoding="utf-8")
        code, out = self.run_ping("--setup")
        self.assertEqual(code, 1)
        self.assertIn("send it one message", out)
        Fake.updates = [
            {"update_id": 1, "message": {"chat": {"id": -100777, "type": "group"}}},
            {"update_id": 2, "message": {"chat": {"id": 5550001, "type": "private"}}},
            {"update_id": 3, "edited_message": {"chat": {"id": 999, "type": "private"}}},
        ]
        code, out = self.run_ping("--setup")
        self.assertEqual(code, 0, out)
        self.assertEqual((self.dir / "chat-id").read_text(encoding="utf-8").strip(), "5550001")

    def test_check_and_dry_run_send_nothing(self):
        code, out = self.run_ping("--check")
        self.assertEqual(code, 1)
        self.assertIn("token: missing", out)
        self.ready()
        code, out = self.run_ping("--check")
        self.assertEqual(code, 0)
        code, out = self.run_ping("--dry-run", "hello there")
        self.assertEqual(code, 0)
        self.assertIn("would send 1 part(s), 11 characters", out)
        self.assertEqual(Fake.seen, [])

    def test_empty_message(self):
        self.ready()
        code, out = self.run_ping("   ")
        self.assertEqual(code, 1)
        self.assertIn("nothing to send", out)


if __name__ == "__main__":
    unittest.main()
