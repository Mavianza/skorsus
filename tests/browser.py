"""Uji Vue, CSV, dan penyimpanan pada HTML yang dibuka offline."""
import csv
from io import StringIO
import os
from pathlib import Path
import unittest

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGE = Path(os.environ.get("SKORSUS_HTML", ROOT / "SkorSUS.html")).resolve()
SHOTS = os.environ.get("SKORSUS_SCREENSHOTS")
HEADER = "id,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10"


class BrowserFlow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.chromium.launch(
            executable_path=os.environ.get("SKORSUS_CHROMIUM") or None, args=["--no-sandbox"]
        )
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        ctx = self.browser.new_context(offline=True, accept_downloads=True, viewport={"width": 1366, "height": 768})
        self.addCleanup(ctx.close)
        self.page = ctx.new_page()
        self.errors = []
        self.remote = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("request", lambda req: self.remote.append(req.url) if req.url.startswith(("http:", "https:")) else None)
        self.page.goto(PAGE.as_uri())

    def tearDown(self):
        self.assertEqual(self.errors, [])
        self.assertEqual(self.remote, [])

    def button(self, label):
        return self.page.get_by_role("button", name=label, exact=True)

    def shot(self, file):
        if SHOTS:
            self.page.screenshot(path=Path(SHOTS) / file, quality=64, full_page=True)

    def download(self, label):
        with self.page.expect_download() as item:
            self.button(label).click()
        return item.value.suggested_filename, item.value.path().read_bytes()

    def upload(self, content):
        self.page.locator('input[type=file]').set_input_files({
            "name": "respons.csv", "mimeType": "text/csv", "buffer": content,
        })

    def test_demo_trace_and_exact_recap(self):
        p = self.page
        expect(self.button("Unduh rekap CSV")).to_be_disabled()
        self.shot("awal.jpg")
        self.button("Muat contoh fiktif").focus()
        p.keyboard.press("Enter")
        expect(p.locator("#mean")).to_have_text("68,33")
        expect(p.locator("#incomplete")).to_have_text("1")
        expect(p.locator("#calculation")).to_have_text("34 × 2,5 = 85")
        self.shot("hasil.jpg")
        expect(p.get_by_role("row").nth(2)).to_contain_text("5 − 2")
        file, content = self.download("Unduh rekap CSV")
        self.assertEqual(file, "rekap-sus.csv")
        rows = list(csv.DictReader(StringIO(content.decode("utf-8-sig"))))
        self.assertEqual([r["skor_sus"] for r in rows], ["85", "70", "50", ""])
        self.assertEqual(rows[3]["butir_kosong"], "Q2 Q7")
        p.get_by_label("Status").select_option("incomplete")
        expect(p.locator("#calculation")).to_have_text("Lengkapi Q2, Q7 untuk memperoleh skor.")

    def test_malformed_import_preserves_then_valid_import_survives_reload(self):
        p = self.page
        self.button("Muat contoh fiktif").click()
        before = self.download("Unduh data CSV")[1]
        self.upload((HEADER + "\nR-11,5,1,5,1,5,1,5,1,5,9\n").encode())
        expect(p.get_by_role("status")).to_contain_text("Baris 2, Q10")
        expect(p.locator("#mean")).to_have_text("68,33")
        self.assertEqual(self.download("Unduh data CSV")[1], before)
        self.shot("gagal.jpg")

        p.once("dialog", lambda dialog: dialog.accept())
        valid = (HEADER + "\nR-11,5,1,5,1,5,1,5,1,5,1\nR-12,1,5,1,5,1,5,1,5,1,5\n").encode()
        self.upload(valid)
        expect(p.get_by_role("status")).to_contain_text("2 respons diimpor")
        expect(p.locator("#mean")).to_have_text("50,00")
        p.reload()
        expect(p.locator("#mean")).to_have_text("50,00")
        report = self.download("Unduh rekap CSV")[1].decode("utf-8-sig")
        self.assertIn("R-12,lengkap,0,", report)

    def test_manual_form_mobile_and_completion(self):
        p = self.page
        p.set_viewport_size({"width": 390, "height": 844})
        self.button("Tambah respons").click()
        self.button("Simpan respons").click()
        expect(p.get_by_role("alert")).to_contain_text("ID pada respons")
        p.get_by_label("ID responden").fill("R-15")
        for n in range(1, 10):
            p.get_by_label(f"Q{n}", exact=True).select_option("3")
        self.button("Simpan respons").click()
        expect(p.locator("#calculation")).to_contain_text("Q10")
        expect(p.locator("#mean")).to_have_text("—")
        self.button("Ubah respons").click()
        p.get_by_label("Q10", exact=True).select_option("3")
        self.button("Simpan respons").click()
        expect(p.locator("#calculation")).to_have_text("20 × 2,5 = 50")
        for width in (390, 320):
            p.set_viewport_size({"width": width, "height": 844})
            self.assertLessEqual(p.evaluate("document.documentElement.scrollWidth"), width)
        p.set_viewport_size({"width": 390, "height": 844})
        self.shot("ponsel.jpg")


if __name__ == "__main__":
    unittest.main(verbosity=2)
