import csv, json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
SCRIPT = HERE / "skills" / "session-backup" / "scripts" / "backup.py"


def run(*args):
    r = subprocess.run([sys.executable, str(SCRIPT), *map(str, args)], capture_output=True)
    return r.returncode, r.stdout.decode("utf-8", "replace")


def line(**kw):
    return json.dumps(kw) + "\n"


def make_home(root):
    """A made-up home Claude folder: two sessions, a helper transcript, tool output, memory."""
    claude = root / "claude"
    p = claude / "projects" / "C--work-garden"
    (p / "aaaa1111" / "subagents").mkdir(parents=True)
    (p / "aaaa1111" / "tool-results").mkdir()
    (p / "memory").mkdir()
    (p / "aaaa1111.jsonl").write_text(
        line(type="custom-title", customTitle="Garden plan")
        + line(type="user", isMeta=True, message={"content": "meta line"}, cwd="C:/work/garden")
        + line(type="user", message={"role": "user", "content": "Plan the spring   planting"}, cwd="C:/work/garden")
        + line(type="assistant", message={"content": [{"type": "text", "text": "Done."}]}),
        encoding="utf-8")
    (p / "bbbb2222.jsonl").write_text(
        "not json\n" + line(type="user", message={"content": [{"type": "text", "text": "Compare two mowers"}]}),
        encoding="utf-8")
    (p / "aaaa1111" / "subagents" / "agent-1.jsonl").write_text(line(type="user"), encoding="utf-8")
    (p / "aaaa1111" / "tool-results" / "out.txt").write_text("long output", encoding="utf-8")
    (p / "memory" / "MEMORY.md").write_text("- a note\n", encoding="utf-8")
    (claude / "settings.json").write_text('{"model": "x"}', encoding="utf-8")
    (claude / ".credentials.json").write_text('{"made-up": "secret"}', encoding="utf-8")
    (claude / "skills" / "demo").mkdir(parents=True)
    (claude / "skills" / "demo" / "SKILL.md").write_text("# demo\n", encoding="utf-8")
    (claude / "skills" / "demo" / "api-token.txt").write_text("made-up", encoding="utf-8")
    dest = root / "drive"
    dest.mkdir()
    return claude, dest


class Backup(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.claude, self.dest = make_home(Path(self.tmp.name))
        self.base = self.dest / "pc"
        self.args = ["--dest", self.dest, "--claude-dir", self.claude, "--name", "pc"]

    def tearDown(self):
        # The long-path test leaves folders that Windows removes only with the prefix.
        root = os.path.abspath(self.tmp.name)
        shutil.rmtree("\\\\?\\" + root if os.name == "nt" else root, ignore_errors=True)
        self.tmp.cleanup()

    def index(self):
        with open(self.base / "session-index.csv", encoding="utf-8-sig") as fh:
            return {r["session_id"]: r for r in csv.DictReader(fh)}

    def test_copies_every_file_under_a_session(self):
        code, out = run(*self.args)
        self.assertEqual(code, 0, out)
        p = self.base / "projects" / "C--work-garden"
        for rel in ("aaaa1111.jsonl", "bbbb2222.jsonl", "aaaa1111/subagents/agent-1.jsonl",
                    "aaaa1111/tool-results/out.txt", "memory/MEMORY.md"):
            self.assertTrue((p / rel).is_file(), rel)
        self.assertIn("5 copied, 0 current, 0 failed", out)
        self.assertFalse((self.base / "setup").exists())

    def test_second_run_copies_only_what_changed(self):
        run(*self.args)
        with open(self.claude / "projects" / "C--work-garden" / "bbbb2222.jsonl", "a", encoding="utf-8") as fh:
            fh.write(line(type="assistant"))
        code, out = run(*self.args)
        self.assertEqual(code, 0)
        self.assertIn("TOTAL: 1 copied, 4 current, 0 failed", out)

    def test_deleted_session_stays_in_backup_and_index(self):
        run(*self.args)
        (self.claude / "projects" / "C--work-garden" / "aaaa1111.jsonl").unlink()
        code, _ = run(*self.args)
        self.assertEqual(code, 0)
        self.assertTrue((self.base / "projects" / "C--work-garden" / "aaaa1111.jsonl").is_file())
        rows = self.index()
        self.assertEqual(rows["aaaa1111"]["still_on_computer"], "no")
        self.assertEqual(rows["bbbb2222"]["still_on_computer"], "yes")

    def test_index_has_title_and_first_prompt(self):
        run(*self.args)
        rows = self.index()
        self.assertEqual(len(rows), 2)  # the helper transcript gets no row of its own
        self.assertEqual(rows["aaaa1111"]["title"], "Garden plan")
        self.assertEqual(rows["aaaa1111"]["first_prompt"], "Plan the spring planting")
        self.assertEqual(rows["aaaa1111"]["working_folder"], "C:/work/garden")
        self.assertEqual(rows["bbbb2222"]["first_prompt"], "Compare two mowers")

    def test_setup_copies_settings_but_never_secrets(self):
        code, out = run(*self.args, "--setup")
        self.assertEqual(code, 0)
        self.assertTrue((self.base / "setup" / "settings.json").is_file())
        self.assertTrue((self.base / "setup" / "skills" / "demo" / "SKILL.md").is_file())
        names = [p.name for p in self.base.rglob("*")]
        self.assertNotIn(".credentials.json", names)
        self.assertNotIn("api-token.txt", names)
        self.assertIn("1 secret files left out", out)

    def test_setup_notices_an_edit_of_the_same_size(self):
        run(*self.args, "--setup")
        (self.claude / "settings.json").write_text('{"model": "y"}', encoding="utf-8")
        run(*self.args, "--setup")
        self.assertEqual((self.base / "setup" / "settings.json").read_text(encoding="utf-8"), '{"model": "y"}')

    def test_dry_run_writes_nothing(self):
        code, out = run(*self.args, "--dry-run")
        self.assertEqual(code, 0)
        self.assertIn("5 copied", out)
        self.assertEqual(list(self.dest.iterdir()), [])

    def test_missing_destination_is_not_created(self):
        gone = Path(self.tmp.name) / "not-mounted"
        code, out = run("--dest", gone, "--claude-dir", self.claude)
        self.assertEqual(code, 1)
        self.assertIn("not found", out)
        self.assertFalse(gone.exists())

    def test_destination_inside_claude_folder_is_refused(self):
        inside = self.claude / "backup"
        inside.mkdir()
        code, out = run("--dest", inside, "--claude-dir", self.claude)
        self.assertEqual(code, 1)
        self.assertIn("outside", out)

    @unittest.skipUnless(os.name == "nt", "drive letters exist on Windows only")
    def test_destination_on_another_drive_is_not_inside(self):
        sys.path.insert(0, str(SCRIPT.parent))
        try:
            import backup
        finally:
            sys.path.pop(0)
        self.assertFalse(backup.inside("D:\\drive\\backup", "C:\\home\\.claude"))
        self.assertTrue(backup.inside("C:\\Home\\.claude\\x", "c:\\home\\.claude"))
        self.assertFalse(backup.inside("C:\\home\\.claude-backup", "C:\\home\\.claude"))

    def test_long_paths(self):
        deep = self.claude / "projects" / "C--work-garden" / "cccc3333" / "tool-results"
        for i in range(6):
            deep = deep / ("level-%d-" % i + "x" * 40)
        try:
            os.makedirs("\\\\?\\" + str(deep) if os.name == "nt" else str(deep))
            target = ("\\\\?\\" if os.name == "nt" else "") + str(deep / "out.txt")
            with open(target, "w") as fh:
                fh.write("deep")
        except OSError:
            self.skipTest("this system cannot create the long path")
        code, out = run(*self.args)
        self.assertEqual(code, 0, out)
        self.assertIn("6 copied, 0 current, 0 failed", out)


if __name__ == "__main__":
    unittest.main()
