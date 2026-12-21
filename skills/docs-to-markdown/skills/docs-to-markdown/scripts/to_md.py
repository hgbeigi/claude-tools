"""Convert documents to markdown next to the source: <file>.<ext>.md

Usage: python to_md.py [--force] [--text-only] PATH [PATH ...]   (a PATH may be a folder; it is walked)

PDF: the text layer of each page. A page with under 40 letters or digits in its
text layer is treated as a scan: it is rendered at 300 dpi and read with the
text recognition built into Windows 10 and 11. On macOS and Linux such a page
is marked as not read. DOCX, XLSX, HTML and images are handled too.
Needs: pymupdf for PDF, openpyxl for XLSX. The rest uses the standard library.

Each .md starts with the source, its size, the pages and how they were read.
A file whose .md is newer than the source is skipped unless --force.
A .md that this script did not write is never overwritten.
Exit 0 when every file was converted or skipped, 1 when any failed, 2 for a bad path.
"""
import sys, os, re, zipfile, subprocess, tempfile, datetime, html

HERE = os.path.dirname(os.path.abspath(__file__))
OCR_PS = os.path.join(HERE, "ocr-windows.ps1")
NOT_READ = "[page not read: it is a scan, and text recognition here needs Windows]"
MARK = "by to_md.py from `"
EXTS = {".pdf", ".docx", ".xlsx", ".html", ".htm", ".jpg", ".jpeg", ".png"}


def ocr_images(paths):
    """Return {path: text} using Windows OCR, in one PowerShell call."""
    if not paths:
        return {}
    if os.name != "nt":
        return {p: NOT_READ for p in paths}
    with tempfile.NamedTemporaryFile("w", delete=False, suffix=".txt", encoding="utf-8") as f:
        f.write("\n".join(paths))
        lst = f.name
    try:
        out = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", OCR_PS, lst],
                             capture_output=True, timeout=3600).stdout.decode("utf-8", "replace")
    finally:
        os.unlink(lst)
    res, cur = {}, None
    for line in out.splitlines():
        if line.startswith("=====OCRPAGE "):
            cur = line[len("=====OCRPAGE "):].strip()
            res[cur] = []
        elif cur is not None:
            res[cur].append(line)
    return {k: "\n".join(v) for k, v in res.items()}


TEXT_ONLY = False


def pdf_to_md(path):
    import pymupdf
    doc = pymupdf.open(path)
    pages, need = [], []
    tmp = tempfile.mkdtemp(prefix="ocr_")
    for i, page in enumerate(doc):
        txt = page.get_text("text", sort=True)
        if TEXT_ONLY or len(re.findall(r"[^\W_]", txt)) >= 40:
            pages.append(["text", txt])
        else:
            png = os.path.join(tmp, f"p{i+1:04d}.png")
            page.get_pixmap(dpi=300).save(png)
            need.append(png)
            pages.append(["ocr", png])
    got = ocr_images(need)
    for p in pages:
        if p[0] == "ocr":
            p[1] = got.get(p[1], "[no OCR result]")
    for f in os.listdir(tmp):
        os.unlink(os.path.join(tmp, f))
    os.rmdir(tmp)
    n_ocr = sum(1 for p in pages if p[0] == "ocr")
    body = []
    for i, (m, t) in enumerate(pages, 1):
        body.append(f"\n## Page {i} ({'OCR' if m == 'ocr' else 'text layer'})\n\n{t.strip()}\n")
    return len(pages), n_ocr, "".join(body)


def docx_to_md(path):
    x = zipfile.ZipFile(path).read("word/document.xml").decode("utf-8")
    x = re.sub(r"<w:tab/>", "\t", x)
    x = re.sub(r"</w:p>", "\n", x)
    t = html.unescape(re.sub(r"<[^>]+>", "", x))
    return 1, 0, "\n" + t.strip() + "\n"


def xlsx_to_md(path):
    import openpyxl
    out = []
    for vals in (False, True):
        wb = openpyxl.load_workbook(path, data_only=vals)
        for ws in wb.worksheets:
            out.append(f"\n## Sheet {ws.title} ({'saved values' if vals else 'formulas'})\n")
            for row in ws.iter_rows():
                cells = [f"{c.coordinate}={c.value}" for c in row if c.value is not None]
                if cells:
                    out.append(" | ".join(cells))
    return 1, 0, "\n".join(out) + "\n"


def html_to_md(path):
    raw = open(path, "rb").read().decode("utf-8", "replace")
    raw = re.sub(r"(?is)<(script|style).*?</\1>", "", raw)
    raw = re.sub(r"(?i)<br\s*/?>|</p>|</div>|</tr>|</h\d>|</li>", "\n", raw)
    raw = re.sub(r"(?i)</td>|</th>", " | ", raw)
    t = html.unescape(re.sub(r"<[^>]+>", "", raw))
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\n\s*\n+", "\n\n", t)
    return 1, 0, "\n" + t.strip() + "\n"


def image_to_md(path):
    got = ocr_images([os.path.abspath(path)])
    return 1, 1, "\n## Image (OCR)\n\n" + (list(got.values()) or ["[no OCR result]"])[0].strip() + "\n"


def convert(path, force=False):
    ext = os.path.splitext(path)[1].lower()
    md = path + ".md"
    if os.path.exists(md):
        with open(md, encoding="utf-8", errors="replace") as f:
            top = f.read(2000)
        if MARK not in top:
            return "kept (a .md this script did not write)", md
        failed = "[conversion failed: " in top
        if not force and not failed and os.path.getmtime(md) >= os.path.getmtime(path):
            return "skip", md
    fn = {".pdf": pdf_to_md, ".docx": docx_to_md, ".xlsx": xlsx_to_md, ".html": html_to_md,
          ".htm": html_to_md, ".jpg": image_to_md, ".jpeg": image_to_md, ".png": image_to_md}[ext]
    try:
        n, n_ocr, body = fn(path)
        status = "ok"
    except Exception as e:  # keep going; record the failure in the file
        n, n_ocr, body, status = 0, 0, f"\n[conversion failed: {e!r}]\n", "failed"
    head = (f"# {os.path.basename(path)}\n\n"
            f"_Converted {datetime.date.today().isoformat()} by to_md.py from `{os.path.basename(path)}` "
            f"({os.path.getsize(path):,} bytes). Pages {n}, of which {n_ocr} had no text layer. "
            f"Pages marked OCR can carry misread characters: check the source page before relying on a figure._\n")
    with open(md, "w", encoding="utf-8") as f:
        f.write(head + body)
    return status, md


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    args = sys.argv[1:]
    global TEXT_ONLY
    force = "--force" in args
    TEXT_ONLY = "--text-only" in args
    args = [a for a in args if a not in ("--force", "--text-only")]
    files = []
    for a in args:
        if os.path.isdir(a):
            for root, _, names in os.walk(a):
                files += [os.path.join(root, n) for n in sorted(names)
                          if os.path.splitext(n)[1].lower() in EXTS]
        elif os.path.isfile(a) and os.path.splitext(a)[1].lower() in EXTS:
            files.append(a)
        else:
            print(f"cannot read: {a}")
            return 2
    if not files:
        print("nothing to convert")
        return 2
    failed = 0
    for f in files:
        st, md = convert(f, force)
        failed += st == "failed"
        print(f"{st}\t{f}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
