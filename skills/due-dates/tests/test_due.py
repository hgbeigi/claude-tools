import subprocess, sys, tempfile, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
DUE = HERE / "skills" / "due-dates" / "scripts" / "due.py"


def run(*args):
    r = subprocess.run([sys.executable, str(DUE), *map(str, args)], capture_output=True)
    return r.returncode, r.stdout.decode("utf-8", "replace")


def part(out, start, end):
    return out.split(start, 1)[1].split(end, 1)[0]


class Due(unittest.TestCase):
    def test_sample_sections(self):
        code, out = run(HERE / "examples", "--today", "2027-01-10")
        self.assertEqual(code, 0)
        self.assertIn("Water filter", part(out, "OVERDUE", "NEXT 30"))
        self.assertIn("Property tax", part(out, "OVERDUE", "NEXT 30"))
        self.assertIn("  nothing", part(out, "NEXT 30 DAYS", "31 TO 90"))
        self.assertIn("2027-02~", part(out, "31 TO 90", "NO DATE"))
        self.assertIn("Will has no", part(out, "NO DATE", "-----"))

    def test_due_today_is_not_overdue(self):
        _, out = run(HERE / "examples", "--today", "2027-01-05")
        self.assertIn("Property tax", part(out, "NEXT 30 DAYS", "31 TO 90"))

    def test_windows_line_ends_and_bad_rows_are_reported(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "n.md"
            f.write_bytes(b"\xef\xbb\xbf```obligations\r\n| 2027-02-30 | Bad day | once | pay | x |\r\n"
                          b"| 2027-01-20 | Good | once | pay | x |\r\n| 2027-01-21 | short |\r\n```\r\n")
            code, out = run(f, "--today", "2027-01-10")
        self.assertEqual(code, 0)
        self.assertIn("Good", part(out, "NEXT 30 DAYS", "31 TO 90"))
        self.assertIn("2 row(s) could not be read", out)

    def test_no_block_and_missing_path(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "a.md").write_text("plain note", encoding="utf-8")
            code, out = run(d)
            self.assertEqual(code, 0)
            self.assertIn("not that nothing is due", out)
            self.assertEqual(run(Path(d) / "none")[0], 2)


if __name__ == "__main__":
    unittest.main()
