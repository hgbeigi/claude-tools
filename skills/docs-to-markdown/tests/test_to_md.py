import os, subprocess, sys, tempfile, unittest, zipfile
from pathlib import Path

TOOL = Path(__file__).resolve().parents[1] / "skills" / "docs-to-markdown" / "scripts" / "to_md.py"


def run(*args):
    r = subprocess.run([sys.executable, str(TOOL), *map(str, args)], capture_output=True)
    return r.returncode, r.stdout.decode("utf-8", "replace")


class ToMd(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.d = Path(self.t.name)

    def tearDown(self):
        self.t.cleanup()

    def test_html_then_skip_then_own_note_is_kept(self):
        f = self.d / "a.html"
        f.write_text("<style>x</style><p>Hello &amp; bye</p><tr><td>1</td><td>2</td></tr>", encoding="utf-8")
        self.assertEqual(run(f)[0], 0)
        text = (self.d / "a.html.md").read_text(encoding="utf-8")
        self.assertIn("Hello & bye", text)
        self.assertIn("1 | 2", text)
        self.assertIn("skip", run(f)[1])
        (self.d / "a.html.md").write_text("my own note", encoding="utf-8")
        self.assertIn("kept", run("--force", f)[1])
        self.assertEqual((self.d / "a.html.md").read_text(encoding="utf-8"), "my own note")

    def test_docx(self):
        f = self.d / "b.docx"
        with zipfile.ZipFile(f, "w") as z:
            z.writestr("word/document.xml", "<w:p><w:t>One</w:t></w:p><w:p><w:t>Two</w:t></w:p>")
        run(f)
        self.assertIn("One\nTwo", (self.d / "b.docx.md").read_text(encoding="utf-8"))

    def test_failure_is_reported_and_tried_again(self):
        f = self.d / "c.docx"
        f.write_bytes(b"not a zip")
        self.assertEqual(run(f)[0], 1)
        self.assertEqual(run(f)[0], 1)

    def test_bad_path(self):
        self.assertEqual(run(self.d / "none.pdf")[0], 2)

    def test_pdf_text_and_scan(self):
        try:
            import pymupdf
        except ImportError:
            self.skipTest("pymupdf is not installed")
        doc = pymupdf.open()
        p = doc.new_page()
        p.insert_text((72, 100), "This page has a normal text layer with more than forty letters.", fontsize=12)
        pix = p.get_pixmap(dpi=200)
        scan = doc.new_page()
        scan.insert_image(scan.rect, pixmap=pix)
        f = self.d / "d.pdf"
        doc.save(f)
        self.assertEqual(run(self.d)[0], 0)
        text = (self.d / "d.pdf.md").read_text(encoding="utf-8")
        self.assertIn("Page 1 (text layer)", text)
        self.assertIn("Page 2 (OCR)", text)
        second = text.split("## Page 2")[1]
        self.assertIn("normal text layer" if os.name == "nt" else "page not read", second)

    def test_xlsx(self):
        try:
            import openpyxl
        except ImportError:
            self.skipTest("openpyxl is not installed")
        wb = openpyxl.Workbook()
        wb.active["A1"], wb.active["A2"] = 5, "=A1*2"
        wb.save(self.d / "e.xlsx")
        self.assertEqual(run(self.d)[0], 0)
        self.assertIn("A2==A1*2", (self.d / "e.xlsx.md").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
