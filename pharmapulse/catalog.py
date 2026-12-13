"""Stage public CMS files. No tokens, redirects, or untrusted output paths."""
import hashlib
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, build_opener, Request


class Direct(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(url):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc not in {"data.medicaid.gov", "download.medicaid.gov"}:
        raise ValueError("Unapproved source")
    return build_opener(Direct).open(Request(url, headers={"User-Agent": "PharmaPulse/1.0"}), timeout=90)


def stage(folder):
    folder.mkdir(exist_ok=True)
    with fetch("https://data.medicaid.gov/data.json") as stream:
        catalog = json.loads(stream.read(64_000_000))
    snapshots = {}
    for record in catalog["dataset"]:
        title = record.get("title", "").strip()
        if title not in [f"State Drug Utilization Data {y}" for y in (2025, 2026)]:
            continue
        year = title[-4:]
        for item in record["distribution"]:
            url = item.get("downloadURL", "")
            if not url or not (url.lower().endswith(".csv") or item.get("mediaType") == "text/csv"):
                continue
            print("CMS", year, urlsplit(url).hostname, urlsplit(url).path[:180], flush=True)
            target = folder / f"{year}.csv"
            temp = target.with_suffix(".part")
            digest = hashlib.sha256()
            with fetch(url) as stream, temp.open("wb") as output:
                while chunk := stream.read(1048576):
                    if output.tell()+len(chunk) > 2_000_000_000:
                        raise ValueError("File exceeds limit")
                    output.write(chunk)
                    digest.update(chunk)
            with temp.open("rb") as raw:
                header = raw.readline(2048).decode("utf-8-sig").strip()
            if "ndc" not in header.lower():
                raise ValueError("Unexpected CSV")
            os.replace(temp, target)
            snapshots[year] = dict(url=url, sha256=digest.hexdigest(), size=target.stat().st_size)
            print("Verified header", header, snapshots[year], flush=True)
            break
    if set(snapshots) != {"2025", "2026"}:
        raise ValueError("Both annual datasets required")
    (folder/"manifest.json").write_text(json.dumps(snapshots, indent=2))


if __name__ == "__main__":
    stage(Path("cms_stage"))
