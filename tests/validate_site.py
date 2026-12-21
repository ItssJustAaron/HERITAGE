from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote, parse_qs
import re

ROOT = Path(__file__).resolve().parents[1]

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path, self.ids, self.refs, self.h1, self.radios, self.names = path, set(), [], 0, [], set()
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids, (self.path.name, 'duplicate id', a['id'])
            self.ids.add(a['id'])
        if tag == 'h1': self.h1 += 1
        if 'name' in a: self.names.add(a['name'])
        if a.get('name') == 'move_kind': self.radios.append(a)
        for key in ('href','src','action'):
            if a.get(key): self.refs.append(a[key])
        if 'for' in a: self.refs.append('#' + a['for'])
        if 'aria-describedby' in a:
            self.refs.extend('#' + ref for ref in a['aria-describedby'].split())
        if tag == 'img': assert a.get('alt'), (self.path.name, 'missing image alt')
        if tag == 'iframe': assert a.get('title'), (self.path.name, 'missing frame title')

pages = {}
for path in ROOT.glob('*.html'):
    page = Page(path)
    page.feed(path.read_text(encoding='utf-8'))
    assert page.h1 == 1, (path.name, 'expected one h1')
    pages[path.name] = page
assert len(pages) == 16
for name,page in pages.items():
    for ref in page.refs:
        url = urlsplit(ref)
        if url.scheme or url.netloc: continue
        target = unquote(url.path) or name
        assert (ROOT / target).is_file() or target == 'admin.php', (name, 'missing local target', ref)
        if url.fragment and target in pages: assert url.fragment in pages[target].ids, (name, 'missing anchor', ref)
        if target == 'quote.html' and parse_qs(url.query).get('move'):
            assert parse_qs(url.query)['move'][0] in {a['value'] for a in pages['quote.html'].radios}
core = (ROOT / 'booking-core.php').read_text(encoding='utf-8')
allowed = re.findall(r"'([^']+)'", re.search(r'const SERVICES = \[(.*?)\];', core).group(1))
quote = pages['quote.html']
assert len(quote.radios) == 6
assert all(a['data-service'] in allowed for a in quote.radios)
assert {'name','phone','collection','delivery','service','move_date','details'} <= quote.names
for location in ['collection','delivery']:
    for suffix in ['','-postcodes','-help','-status','-map','-address']:
        assert location + suffix in quote.ids
assert 'method="post" action="booking.php"' in (ROOT / 'quote.html').read_text(encoding='utf-8')
print(f'PASS: {len(pages)} pages; local links, anchors, unique IDs, image/frame labels, six backend-compatible service mappings and form integration')
