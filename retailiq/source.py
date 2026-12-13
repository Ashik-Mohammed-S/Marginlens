"""Acquire the UCI Online Retail archive outside the checkout."""
import hashlib
import io
import zipfile
import urllib.request

URL = 'https://archive.ics.uci.edu/static/public/352/online+retail.zip'


def fetch():
    with urllib.request.urlopen(URL, timeout=90) as source:
        if source.geturl() != URL:
            raise ValueError('Unexpected source URL')
        body = source.read(25_000_001)
    if len(body) > 25_000_000:
        raise ValueError('Archive exceeds limit')
    with zipfile.ZipFile(io.BytesIO(body)) as archive:
        entry = archive.getinfo('Online Retail.xlsx')
        if entry.file_size > 30_000_000:
            raise ValueError('Unexpected workbook size')
        payload = archive.read(entry)
    digest = hashlib.sha256(payload).hexdigest()
    print('SUMMARY workbook SHA256', digest)
    return payload


if __name__ == '__main__':
    fetch()
