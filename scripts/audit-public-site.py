"""Audit the production artifact without a server, network access or dependencies."""
import argparse
from collections import Counter
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree


def route_path(value):
    return unquote(urlsplit(value).path).rstrip("/") or "/"


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ""
        self.in_title = False
        self.h1 = 0
        self.description = ""
        self.canonical = ""
        self.og_image = ""
        self.robots = ""
        self.redirect = False
        self.missing_alt = 0
        self.links = []
        self.ids = set()
        self.json_ld = []
        self.schema_buffer = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if tag == "title":
            self.in_title = True
        if tag == "h1":
            self.h1 += 1
        if tag == "img" and "alt" not in attrs:
            self.missing_alt += 1
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])
        if tag == "link" and "canonical" in attrs.get("rel", "").split():
            self.canonical = attrs.get("href", "")
        if tag == "meta":
            name = attrs.get("name", "").lower()
            if name == "robots":
                self.robots += "," + attrs.get("content", "").lower()
            if name == "description":
                self.description = attrs.get("content", "")
            if attrs.get("property") == "og:image":
                self.og_image = attrs.get("content", "")
            if attrs.get("http-equiv", "").lower() == "refresh":
                self.redirect = True
        if tag == "script" and attrs.get("type") == "application/ld+json":
            self.schema_buffer = ""

    def handle_data(self, value):
        if self.in_title:
            self.title += value
        if self.schema_buffer is not None:
            self.schema_buffer += value

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "script" and self.schema_buffer is not None:
            self.json_ld.append(self.schema_buffer)
            self.schema_buffer = None


def audit(project, site_url):
    site = urlsplit(site_url)
    if site.scheme not in {"https", "http"} or not site.netloc or site.username or site.password or site.path not in {"", "/"} or site.query or site.fragment:
        raise ValueError("Site URL must be an absolute HTTP(S) origin without credentials, path, query or fragment.")
    base = site_url.rstrip("/")
    build = project / ".next/server/app"
    if not build.is_dir() or not (build / "index.html").is_file():
        raise ValueError("Production artifact is missing. Run npm run build before the audit.")
    manifest = project / ".next/server/app-paths-manifest.json"
    if not manifest.is_file():
        raise ValueError("Production route manifest is missing.")
    known_routes = {key.removesuffix("/route").removesuffix("/page") for key in json.loads(manifest.read_text())}
    pages = {}
    public = {}
    excluded = []
    for file in sorted(build.rglob("*.html")):
        route = "/" + file.relative_to(build).as_posix().removesuffix(".html")
        route = "/" if route == "/index" else route.removesuffix("/index")
        page = Page()
        page.feed(file.read_text())
        pages[route] = page
        if page.redirect or "noindex" in page.robots or route == "/app" or route.startswith(("/app/", "/auth/", "/_", "/integrations/complete")):
            excluded.append(route)
        else:
            public[route] = page
    if not public:
        raise ValueError("No indexable public pages found; refusing an empty audit.")
    issues = []
    rows = []
    schemas = 0

    def add(route, code, target=None):
        issues.append({"route": route, "code": code, **({"target": target} if target else {})})

    def asset_exists(path):
        # Resolve under public before touching files, even for an encoded URL.
        asset = (project / "public" / path.lstrip("/")).resolve()
        within_public = asset.is_relative_to((project / "public").resolve())
        return path in known_routes or (within_public and asset.is_file())

    for route, page in public.items():
        for name, value in [("title", page.title), ("description", page.description), ("canonical", page.canonical), ("og_image", page.og_image)]:
            if not value.strip():
                add(route, "missing_" + name)
        if "Metrico" not in page.title or any(old in page.title for old in ("Stride", "Northstar")):
            add(route, "title_brand")
        if page.h1 != 1:
            add(route, "h1_count")
        if page.missing_alt:
            add(route, "image_alt")
        canonical = urlsplit(page.canonical)
        if (canonical.scheme, canonical.netloc) != (site.scheme, site.netloc) or route_path(page.canonical) != route or canonical.query or canonical.fragment:
            add(route, "canonical_mismatch")
        image = urlsplit(urljoin(base + "/", page.og_image))
        if (image.scheme, image.netloc) != (site.scheme, site.netloc) or not asset_exists(route_path(image.geturl())):
            add(route, "og_image_unresolved")
        for block in page.json_ld:
            try:
                value = json.loads(block)
                if not isinstance(value, (dict, list)) or not value:
                    raise ValueError("Empty or non-object structured data")
                schemas += 1
            except (ValueError, TypeError):
                add(route, "json_ld_invalid")
        for href in set(page.links):
            target = urlsplit(urljoin(base + route, href))
            if (target.scheme, target.netloc) != (site.scheme, site.netloc):
                continue
            path = route_path(target.geturl())
            if path not in pages and not asset_exists(path):
                add(route, "internal_link_unresolved", path)
            elif target.fragment and path in public and unquote(target.fragment) not in public[path].ids:
                add(route, "fragment_unresolved", path + "#" + unquote(target.fragment))
        rows.append({"route": route, "title": page.title, "canonical": page.canonical, "h1": page.h1, "structuredDataBlocks": len(page.json_ld)})
    sitemap = build / "sitemap.xml.body"
    sitemap_routes = []
    try:
        xml = ElementTree.fromstring(sitemap.read_text())
        for location in xml.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc"):
            url = urlsplit(location.text or "")
            path = route_path(url.geturl())
            sitemap_routes.append(path)
            if (url.scheme, url.netloc) != (site.scheme, site.netloc) or url.query or url.fragment:
                add("/sitemap.xml", "sitemap_origin", path)
            if path not in public:
                add("/sitemap.xml", "sitemap_not_indexable", path)
        for path in sorted(set(public) - set(sitemap_routes)):
            add("/sitemap.xml", "sitemap_missing", path)
        for path, count in Counter(sitemap_routes).items():
            if count > 1:
                add("/sitemap.xml", "sitemap_duplicate", path)
    except (OSError, ElementTree.ParseError):
        add("/sitemap.xml", "sitemap_missing_or_invalid")
    return {"recordedAt": datetime.now(timezone.utc).isoformat(), "siteOrigin": base, "checks": "Production HTML metadata, canonical origin/path, image targets, internal links/fragments, JSON-LD syntax and sitemap coverage. No live fetches or search ranking claims.", "indexablePagesChecked": len(public), "structuredDataBlocksChecked": schemas, "sitemapEntriesChecked": len(sitemap_routes), "excludedRoutes": excluded, "issues": issues, "pages": rows}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--site-url", required=True)
    parser.add_argument("--report", type=Path, default=Path("artifacts/public-site-audit.json"))
    args = parser.parse_args()
    try:
        result = audit(args.project.resolve(), args.site_url)
    except (ValueError, OSError, json.JSONDecodeError) as error:
        result = {"issues": [{"code": "audit_setup", "message": str(error)}]}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(result, indent=2) + "\n")
    print(f"Public site: {result.get('indexablePagesChecked', 0)} pages, {result.get('structuredDataBlocksChecked', 0)} JSON-LD blocks, {len(result['issues'])} issues.")
    for issue in result["issues"]:
        print(json.dumps(issue))
    return 1 if result["issues"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
