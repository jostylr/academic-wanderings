#!/usr/bin/env python3
"""Copy each article's created/last-modified dates into its catalogue entry.

The article's own `page-dates` line is the source. Run this after changing a
date or adding a page; `tools/check-site.py` reports entries that are out of step.
"""
from datetime import date
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1] / "docs"
ENTRY = re.compile(r'(<li class="catalogue-entry")([^>]*)>(.*?)(\n      </li>)', re.S)
DATES = re.compile(r'<p class="page-dates">Created <time datetime="([^"]+)">.*?Last modified <time datetime="([^"]+)">')


def readable(iso):
    day = date.fromisoformat(iso)
    return f"{day.strftime('%B')} {day.day}, {day.year}"


def sync(match):
    start, attributes, body, end = match.groups()
    attributes = re.sub(r' data-(created|modified)="[^"]*"', "", attributes)
    body = re.sub(r'\n        <p class="entry-dates">.*?</p>', "", body)
    href = re.search(r'class="entry-title" href="([^"]+)"', body).group(1)
    page = ROOT / href
    found = DATES.search(page.read_text()) if page.is_file() else None
    if not found:
        return f"{start}{attributes}>{body}{end}"
    created, modified = found.groups()
    line = (f'\n        <p class="entry-dates">Created <time datetime="{created}">{readable(created)}</time>'
            f' · Last modified <time datetime="{modified}">{readable(modified)}</time></p>')
    return f'{start}{attributes} data-created="{created}" data-modified="{modified}">{body}{line}{end}'


catalogue = ROOT / "browse.html"
text = catalogue.read_text()
updated, count = ENTRY.subn(sync, text)
if updated != text:
    catalogue.write_text(updated)
print(f"{count} catalogue entries checked; {'updated' if updated != text else 'already in step'}")
