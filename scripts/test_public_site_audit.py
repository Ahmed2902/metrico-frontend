import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("public_site_audit", Path(__file__).with_name("audit-public-site.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

ORIGIN = "https://metrico.test"


class PublicAuditTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.project = Path(self.temp.name)
        self.build = self.project / ".next/server/app"
        self.build.mkdir(parents=True)
        manifest = {"/page": "app/page.js", "/opengraph-image.png/route": "app/image.js", "/.well-known/security.txt/route": "app/security.js"}
        (self.build.parent / "app-paths-manifest.json").write_text(json.dumps(manifest))
        self.write_page("index.html")
        self.write_sitemap([ORIGIN])

    def write_page(self, filename, path="/", extra="", robots="index, follow"):
        file = self.build / filename
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(f'''<!doctype html><html><head><title>Metrico — Shopify intelligence</title>
<meta name="description" content="Commerce &amp; advertising intelligence"><meta name="robots" content="{robots}">
<link rel="canonical" href="{ORIGIN}{path}"><meta property="og:image" content="{ORIGIN}/opengraph-image.png">
<script type="application/ld+json">{{"@context":"https://schema.org","@type":"WebPage","name":"Metrico"}}</script></head>
<body><h1 id="start">Know your next move.</h1>{extra}</body></html>''')

    def write_sitemap(self, locations):
        (self.build / "sitemap.xml.body").write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{url}</loc></url>' for url in locations) + '</urlset>')

    def codes(self):
        return {issue["code"] for issue in module.audit(self.project, ORIGIN)["issues"]}

    def test_valid_fragment_and_dynamic_security_route_do_not_require_static_files(self):
        self.write_page("index.html", extra='<a href="#start">Start</a><a href="/.well-known/security.txt">Security</a>')
        self.assertEqual(self.codes(), set())

    def test_missing_build_cannot_pass_with_zero_pages(self):
        (self.build / "index.html").unlink()
        with self.assertRaisesRegex(ValueError, "Production artifact"):
            module.audit(self.project, ORIGIN)

    def test_private_pages_are_excluded_from_report_content(self):
        self.write_page("login.html", path="/login", extra="SENSITIVE_FIXTURE", robots="noindex, nofollow")
        report = module.audit(self.project, ORIGIN)
        self.assertEqual(report["indexablePagesChecked"], 1)
        self.assertIn("/login", report["excludedRoutes"])
        self.assertNotIn("SENSITIVE_FIXTURE", json.dumps(report))

    def test_wrong_canonical_host_and_query_are_rejected(self):
        file = self.build / "index.html"
        file.write_text(file.read_text().replace(f'href="{ORIGIN}/"', 'href="https://other.test/?campaign=1"'))
        self.assertIn("canonical_mismatch", self.codes())

    def test_invalid_structured_data_does_not_pass_as_plain_script(self):
        file = self.build / "index.html"
        file.write_text(file.read_text().replace('"@context":', 'broken-json:'))
        self.assertIn("json_ld_invalid", self.codes())

    def test_nonexistent_link_and_fragment_are_both_reported(self):
        self.write_page("index.html", extra='<a href="/missing">Gone</a><a href="#missing-section">Section</a>')
        self.assertTrue({"internal_link_unresolved", "fragment_unresolved"}.issubset(self.codes()))

    def test_sitemap_must_cover_install_and_exclude_private_routes(self):
        self.write_page("install.html", path="/install")
        self.write_page("login.html", path="/login", robots="noindex")
        self.write_sitemap([ORIGIN, ORIGIN + "/login"])
        self.assertTrue({"sitemap_missing", "sitemap_not_indexable"}.issubset(self.codes()))

    def test_duplicate_and_foreign_sitemap_entries_are_rejected(self):
        self.write_sitemap([ORIGIN, ORIGIN, "https://other.test/"])
        self.assertTrue({"sitemap_duplicate", "sitemap_origin"}.issubset(self.codes()))

    def test_missing_image_and_heading_and_unbranded_title_are_detected(self):
        file = self.build / "index.html"
        file.write_text(file.read_text().replace("Metrico — Shopify intelligence", "Shopify intelligence").replace('id="start"', 'id="start" hidden').replace('<h1 id="start" hidden>Know your next move.</h1>', '<p>Intro</p>').replace('/opengraph-image.png', '/missing.png') + '<img src="/missing.png">')
        self.assertTrue({"title_brand", "h1_count", "og_image_unresolved", "image_alt"}.issubset(self.codes()))

    def test_relative_site_url_and_credential_urls_are_rejected(self):
        for url in ("/metrico", "https://user:secret@metrico.test", "https://metrico.test/app"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                module.audit(self.project, url)


if __name__ == "__main__":
    unittest.main()
