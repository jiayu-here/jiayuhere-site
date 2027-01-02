"""Check the internal links and language metadata of the published site."""

from collections import Counter
from functools import cache
from html.parser import HTMLParser
from pathlib import Path
from subprocess import check_output
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
HOST = (ROOT / "CNAME").read_text(encoding="utf-8").strip()
ORIGIN = f"https://{HOST}"
SITEMAP_NS = {
    "s": "http://www.sitemaps.org/schemas/sitemap/0.9",
    "xhtml": "http://www.w3.org/1999/xhtml",
}


class Page(HTMLParser):
    def __init__(self, source: str) -> None:
        super().__init__()
        self.lang = None
        self.noindex = False
        self.ids = Counter()
        self.links = []
        self.canonicals = []
        self.alternates = []
        self.feed(source)
        self.close()

    def handle_starttag(self, tag: str, attributes: list[tuple[str, str | None]]) -> None:
        attrs = dict(attributes)
        if tag == "html":
            self.lang = attrs.get("lang")
        if tag == "meta" and attrs.get("name") == "robots":
            directives = (attrs.get("content") or "").lower().replace(",", " ").split()
            self.noindex = self.noindex or "noindex" in directives
        if attrs.get("id"):
            self.ids[attrs["id"]] += 1
        if tag == "link":
            rel = (attrs.get("rel") or "").split()
            if "canonical" in rel:
                self.canonicals.append(attrs.get("href"))
            if "alternate" in rel and "hreflang" in attrs:
                self.alternates.append((attrs["hreflang"], attrs.get("href")))
        for attr in ("href", "src"):
            if attrs.get(attr):
                self.links.append((self.getpos()[0], attrs[attr]))


def pair_for(canonical: str) -> dict[str, str]:
    route = canonical.removeprefix(ORIGIN + "/").removeprefix("en/")
    return {
        "zh-CN": f"{ORIGIN}/{route}",
        "en": f"{ORIGIN}/en/{route}",
        "x-default": f"{ORIGIN}/{route}",
    }


def main() -> None:
    file_paths = check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
        cwd=ROOT,
    ).decode("utf-8")
    files = set(file_paths.split("\0")) - {""}
    pages = {
        name: Page((ROOT / name).read_text(encoding="utf-8"))
        for name in sorted(files)
        if name.endswith(".html") and (ROOT / name).is_file()
    }

    @cache
    def local_file(url_path: str) -> str | None:
        name = unquote(url_path).removeprefix("/")
        for candidate in (name, f"{name.rstrip('/')}/index.html" if name else "index.html"):
            if candidate in files and (ROOT / candidate).is_file():
                return candidate
        return None

    errors = []
    references = fragments = 0
    expected_urls = set()
    for name, page in pages.items():
        english = name.startswith("en/")
        other = name.removeprefix("en/") if english else f"en/{name}"
        if other not in pages:
            errors.append(f"{name}: missing language counterpart {other}")
        if page.lang != ("en" if english else "zh-CN"):
            errors.append(f"{name}: incorrect or missing html lang")
        for id_value, count in page.ids.items():
            if count > 1:
                errors.append(f"{name}: duplicate id {id_value!r}")

        if not page.noindex:
            canonical = ORIGIN + "/" + name.removesuffix("index.html")
            expected_urls.add(canonical)
            if page.canonicals != [canonical]:
                errors.append(f"{name}: expected one canonical URL {canonical}")
            if len(page.alternates) != 3 or dict(page.alternates) != pair_for(canonical):
                errors.append(f"{name}: incorrect bilingual hreflang links")

        for line, href in page.links:
            target = urlsplit(urljoin(f"{ORIGIN}/{name}", href))
            if target.scheme not in ("http", "https") or target.netloc != HOST:
                continue
            references += 1
            file = local_file(target.path)
            if file is None:
                errors.append(f"{name}:{line}: missing target {href!r}")
            elif file in pages and target.fragment:
                fragments += 1
                fragment = unquote(target.fragment.split(":~:", 1)[0])
                if fragment and fragment not in pages[file].ids:
                    errors.append(f"{name}:{line}: missing fragment {href!r}")

    sitemap = ElementTree.parse(ROOT / "sitemap.xml").getroot()
    locations = Counter()
    for item in sitemap.findall("s:url", SITEMAP_NS):
        location = item.findtext("s:loc", namespaces=SITEMAP_NS)
        locations[location] += 1
        alternates = item.findall("xhtml:link", SITEMAP_NS)
        links = {link.get("hreflang"): link.get("href") for link in alternates}
        if not location or len(alternates) != 3 or links != pair_for(location):
            errors.append(f"sitemap.xml: incorrect bilingual alternates for {location!r}")
    for location in sorted(expected_urls - locations.keys()):
        errors.append(f"sitemap.xml: missing {location}")
    for location, count in locations.items():
        if location not in expected_urls or count != 1:
            errors.append(f"sitemap.xml: unexpected or repeated URL {location!r}")

    if errors:
        raise SystemExit(
            f"Site integrity check found {len(errors)} issue(s):\n" + "\n".join(errors[:30])
        )
    print(
        f"Site integrity passed: {len(pages)} HTML pages, {references} internal references, "
        f"{fragments} fragments, {len(locations)} sitemap URLs."
    )


if __name__ == "__main__":
    main()
