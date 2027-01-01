#!/usr/bin/env python3
"""Static quality gate for the VALMEX GitHub Pages repository."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
ERRORS = []
WARNINGS = []
INLINE_SCRIPTS_CHECKED = 0
HTML_FILES = sorted(ROOT.rglob("*.html"))
JS_FILES = sorted(ROOT.rglob("*.js"))

REQUIRED = [
    "index.html",
    "Crm/admin.html",
    "Crm/dashboard.html",
    "Crm/chat.html",
    "Crm/messages.html",
    "Crm/angajati.html",
    "Crm/calculator-live.html",
    "chat-widget.js",
    "cms/content.json",
    "supabase/functions/valmex-chat-api/index.ts",
    "supabase/functions/valmex-chat-api/calculation-engine.js",
]

def fail(message):
    ERRORS.append(message)

class References(HTMLParser):
    def __init__(self, file):
        super().__init__(convert_charrefs=True)
        self.file = file
        self.refs = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for key in ("src", "href", "poster", "action"):
            value = attrs.get(key)
            if value:
                self.refs.append((key, value))
        srcset = attrs.get("srcset", "")
        for item in srcset.split(","):
            candidate = item.strip().split(" ")[0] if item.strip() else ""
            if candidate:
                self.refs.append(("srcset", candidate))

class InlineScripts(HTMLParser):
    """Collect executable inline scripts for the same Node syntax check as .js files."""
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.current = None
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() != "script":
            return
        attrs = dict(attrs)
        script_type = str(attrs.get("type") or "").lower()
        if "src" not in attrs and script_type not in ("application/ld+json", "importmap", "speculationrules"):
            self.current = (script_type, [])

    def handle_data(self, data):
        if self.current is not None:
            self.current[1].append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self.current is not None:
            script_type, chunks = self.current
            self.scripts.append((script_type, "".join(chunks)))
            self.current = None

def resolve_local(source, raw):
    value = raw.strip()
    if not value or value.startswith(("#", "//", "{")):
        return None
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc:
        return None
    path = parsed.path
    if not path:
        return None
    if path.startswith("/"):
        target = ROOT / path.lstrip("/")
    else:
        target = source.parent / path
    target = target.resolve()
    try:
        target.relative_to(ROOT.resolve())
    except ValueError:
        return None
    if target.is_dir():
        target = target / "index.html"
    return target

print("VALMEX QUALITY CHECK")
print(f"Repository root: {ROOT}")
print(f"HTML files: {len(HTML_FILES)} | JavaScript files: {len(JS_FILES)}")

for required in REQUIRED:
    if not (ROOT / required).is_file():
        fail(f"Required file missing: {required}")

for html_file in HTML_FILES:
    # Backup snapshots are archival copies, not deployed pages; their relative
    # asset paths intentionally point to the original repository root.
    if "backups" in html_file.relative_to(ROOT).parts:
        continue
    html_text = html_file.read_text(encoding="utf-8")
    parser = References(html_file)
    inline_parser = InlineScripts()
    try:
        parser.feed(html_text)
        parser.close()
        inline_parser.feed(html_text)
        inline_parser.close()
    except Exception as exc:
        fail(f"HTML parse failed: {html_file.relative_to(ROOT)}: {exc}")
        continue
    for index, (script_type, code) in enumerate(inline_parser.scripts, start=1):
        if not code.strip():
            continue
        INLINE_SCRIPTS_CHECKED += 1
        command = ["node", "--check", "-"]
        if script_type == "module":
            command = ["node", "--check", "--input-type=module", "-"]
        result = subprocess.run(command, input=code, text=True, capture_output=True)
        if result.returncode:
            detail = (result.stderr or result.stdout).strip().splitlines()
            useful = " | ".join(detail[:4]) if detail else "node --check failed"
            fail(f"Inline JavaScript syntax error: {html_file.relative_to(ROOT)} script #{index}: {useful}")
    for attr, raw in parser.refs:
        target = resolve_local(html_file, raw)
        if target is None:
            continue
        if not target.exists():
            fail(f"Broken local {attr}: {html_file.relative_to(ROOT)} -> {raw}")

# CRM sidebar consistency: every module in the navigation registry must resolve
# to a real page and use exactly one of the three supported page shells.
crm_error_start = len(ERRORS)
CRM_ROOT = ROOT / "Crm"
SIDEBAR_CSS = CRM_ROOT / "components" / "sidebar-theme.css"
APP_SHELL = CRM_ROOT / "components" / "app-shell.js"
LEGACY_NAV = CRM_ROOT / "components" / "persistent-nav.js"
DASHBOARD = CRM_ROOT / "dashboard.html"
REGISTRY = CRM_ROOT / "modules" / "module-registry.js"

for required_nav_file in (SIDEBAR_CSS, APP_SHELL, LEGACY_NAV, DASHBOARD, REGISTRY):
    if not required_nav_file.is_file():
        fail(f"CRM sidebar file missing: {required_nav_file.relative_to(ROOT)}")

if SIDEBAR_CSS.is_file() and APP_SHELL.is_file() and LEGACY_NAV.is_file():
    for nav_file in (APP_SHELL, LEGACY_NAV):
        if "sidebar-theme.css" not in nav_file.read_text(encoding="utf-8"):
            fail(f"Shared CRM sidebar stylesheet not loaded by {nav_file.relative_to(ROOT)}")

if DASHBOARD.is_file() and "sidebar-theme.css" not in DASHBOARD.read_text(encoding="utf-8"):
    fail("CRM Dashboard does not load the shared sidebar stylesheet")

if REGISTRY.is_file():
    registry_text = REGISTRY.read_text(encoding="utf-8")
    module_pages = re.findall(r"href:'([^']+)'", registry_text)
    if not module_pages:
        fail("CRM module registry has no page destinations")
    for page_name in module_pages:
        page_path = urlsplit(page_name).path
        page = CRM_ROOT / page_path
        if not page.is_file():
            fail(f"CRM navigation destination missing: Crm/{page_name}")
            continue
        page_text = page.read_text(encoding="utf-8")
        if page_path == "dashboard.html":
            if "sidebar-theme.css" not in page_text:
                fail("Dashboard must use the shared CRM sidebar stylesheet")
        elif '<meta name="crm-shell" content="standalone">' in page_text:
            # Purpose-built tools use a dedicated navigation shell instead of the shared sidebar.
            # Keep a semantic header, main content and a direct return path to the CRM dashboard.
            lower_page = page_text.lower()
            if "<header" not in lower_page:
                fail(f"Standalone CRM tool header missing on Crm/{page_name}")
            if "<main" not in lower_page:
                fail(f"Standalone CRM tool main content missing on Crm/{page_name}")
            dashboard_links = ('href="dashboard.html"', 'href="../dashboard.html"',
                               "href='dashboard.html'", "href='../dashboard.html'")
            if not any(link in lower_page for link in dashboard_links):
                fail(f"Standalone CRM tool return link missing on Crm/{page_name}")
        elif 'id="valmexApp"' in page_text:
            if "components/app-shell.js" not in page_text:
                fail(f"CRM App Shell missing on Crm/{page_name}")
            if "components/persistent-nav.js" in page_text:
                fail(f"Duplicate legacy navigation loader on App Shell page Crm/{page_name}")
        elif "components/persistent-nav.js" not in page_text:
            fail(f"CRM legacy sidebar missing on Crm/{page_name}")

if len(ERRORS) == crm_error_start:
    print(f"PASS: CRM sidebar consistency ({len(module_pages)} module destinations)")

content_json = ROOT / "cms/content.json"
if content_json.exists():
    try:
        json.loads(content_json.read_text(encoding="utf-8"))
        print("PASS: cms/content.json is valid JSON")
    except Exception as exc:
        fail(f"Invalid cms/content.json: {exc}")

if INLINE_SCRIPTS_CHECKED and not any("Inline JavaScript syntax error" in e for e in ERRORS):
    print(f"PASS: inline JavaScript syntax ({INLINE_SCRIPTS_CHECKED} scripts)")

if JS_FILES:
    for js_file in JS_FILES:
        result = subprocess.run(
            ["node", "--check", str(js_file)],
            text=True, capture_output=True
        )
        if result.returncode:
            detail = (result.stderr or result.stdout).strip().splitlines()
            fail(f"JavaScript syntax error: {js_file.relative_to(ROOT)}: " +
                 (" | ".join(detail[:5]) if detail else "node --check failed"))
    if not any("JavaScript syntax error" in e for e in ERRORS):
        print(f"PASS: JavaScript syntax ({len(JS_FILES)} files)")

if ERRORS:
    print("\nFAILED CHECKS:")
    for error in ERRORS:
        print(f"::error::{error}")
    print(f"\nRESULT: FAILED ({len(ERRORS)} errors)")
    sys.exit(1)

print(f"PASS: local references in {len(HTML_FILES)} HTML files")
print("PASS: required VALMEX application files exist")
print("\nRESULT: PASSED")
