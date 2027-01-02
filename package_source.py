"""Build a standalone MIT distribution with neutral settings and an empty archive."""
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
FILES = """
.gitattributes .gitignore .vercelignore examples/java/RobotLog.java examples/java/TelemetryExample.java
site.example.js FORK.md CONTRIBUTING.md SECURITY.md .github/CODEOWNERS
.github/workflows/test.yml .github/pull_request_template.md plot.test.js package.json package-lock.json
package_source.py vercel.json preview.js data.test.js api.test.js history.test.js
catalog.test.js download.js api/files.js public/style.css public/app.js public/data.js
public/control.js public/instrument.js public/control.css
public/recommendations.js public/workspace.css recommendations.test.js
logger/TelemetryLog.java logger/Smoke.java logger/build.js logger/README.md
logger/pom.xml logger/central.py logger/PUBLISHING.md .github/workflows/central.yml
public/logger.js public/robots.js public/java.js public/configure.js public/guide.js public/team.css
public/banner.js public/studio.js public/studio.css public/wpilog.js
public/desk.js public/desk.css public/navigation.js public/navigation.css public/gestures.js gestures.test.js navigation.test.js public/plot.js public/plot.css public/resize.js public/favorites.css
public/scope.js public/interval.js public/comparison.js public/diagnostics.js public/lab.css public/lab.js
public/geometry.js public/overview.js public/movement.js public/library.js
public/process.js public/worker.js public/biobuzz-dark.webp public/visualizer-license.txt
public/visualizer-notice.txt public/LICENSE.txt
""".split()
def prepare_banner():
    # Strip the generated preview before distributing the reusable HTML.
    page = ROOT / 'public/index.html'
    source = page.read_text(encoding='utf-8-sig')
    template = re.sub(r'<a class="primary" id="example"[^>]*>[^<]*</a>',
                      '<a class="primary" id="example" hidden>Abrir sesión de ejemplo ↗</a>', source)
    template = re.sub(r'<figure id="preview"[^>]*><a id="previewLink"[^>]*>',
                      '<figure id="preview" hidden><a id="previewLink">', template)
    template = re.sub(r'<path id="routeArt" d="[^"]*"', '<path id="routeArt"', template)
    template = re.sub(r'<circle id="endPoint" cx="[^"]*" cy="[^"]*"', '<circle id="endPoint"', template)
    template = re.sub(r'<figcaption id="exampleCaption">[^<]*', '<figcaption id="exampleCaption">', template)
    site = (ROOT / 'public/site.js').read_text(encoding='utf-8-sig')
    chosen = re.search(r"""featured:\s*['"](teleop-(red|blue)-\d{13}\.csv)['"]""", site)
    data = json.loads((ROOT / 'public/catalog.json').read_text(encoding='utf-8-sig'))
    featured = next((key for key in data if chosen and key[51:-3] == chosen[1]
                     and re.fullmatch(r'[\da-f-]{51}teleop-(red|blue)-\d{13}\.csv\.gz', key)), None)
    output = template
    if featured and data[featured].get('path'):
        sample = data[featured]
        commands = sample['path']
        if not re.fullmatch(r'(?:[ML]\d{1,3}\.\d \d{1,3}\.\d)+', commands):
            raise ValueError('Invalid preview coordinates')
        x, y = re.split('[ML]', commands)[-1].split()
        seconds = round(sample['duration'])
        duration = f'{seconds//60}:{seconds%60:02}'
        side = 'Roja' if chosen[2] == 'red' else 'Azul'
        href = f'?session={featured}&amp;view=route#scope'
        output = template.replace('id="example" hidden>Abrir sesión de ejemplo',
                                  f'id="example" href="{href}">Abrir sesión de {duration}')
        output = output.replace('<figure id="preview" hidden><a id="previewLink">',
                                f'<figure id="preview"><a id="previewLink" href="{href}" aria-label="Ver recorrido de {duration} en Replay">')
        output = output.replace('<path id="routeArt"', f'<path id="routeArt" d="{commands}"')
        output = output.replace('<circle id="endPoint"', f'<circle id="endPoint" cx="{x}" cy="{y}"')
        output = output.replace('id="exampleCaption">', f'id="exampleCaption">{side}  /  {duration}')
    if output != source:
        page.write_text(output, encoding='utf-8')
    if 'session=' in template or 'id="routeArt" d=' in template:
        raise ValueError('Team preview in neutral source')
    return template


index = prepare_banner()
for old, new in [
    ('https://manu2w2.github.io/VelocityBucks/', '/'),
    ('Velocity Bucks', 'FTC Team'), ('VELOCITY BUCKS', 'FTC TEAM'),
    ('#39347', '#00000'), (' href="/logo.webp"', ''), (' src="/logo.webp"', ''),
    ('href="/analizador.zip"', 'href="https://github.com/manu2w2/ftc-telemetry-lab/archive/refs/heads/main.zip"'),
    ('Ciudad de México', 'UTC'), ('id="referenceRuns">30', 'id="referenceRuns">0')
]:
    index = index.replace(old, new)
ignore = (ROOT / '.gitignore').read_text(encoding='utf-8').rstrip().splitlines()
if 'public/analizador.zip' not in ignore:
    ignore.append('public/analizador.zip')
extra = {
    '.gitignore': ('\n'.join(ignore) + '\n').encode(),
    'README.md': (ROOT / 'FORK.md').read_bytes(),
    'LICENSE': (ROOT / 'public/LICENSE.txt').read_bytes(),
    'public/site.js': (ROOT / 'site.example.js').read_bytes(),
    'public/index.html': index.encode(),
    'public/history.js': b'export const historyData=null\n',
    'public/catalog.json': b'{}\n',
}
allowed = set(FILES) | set(extra)
for folder in ('public', 'api'):
    for source in (ROOT / folder).glob('*.js'):
        if source.relative_to(ROOT).as_posix() not in allowed:
            raise ValueError('Unlisted module: '+source.name)
target = ROOT / 'public' / 'analizador.zip'
with ZipFile(target, 'w', ZIP_DEFLATED) as archive:
    # Use the same timestamps and line endings on every contributor's machine.
    for name in sorted(allowed):
        content = extra[name] if name in extra else (ROOT / name).read_bytes()
        if not name.endswith('.webp'):
            content = content.replace(b'\r\n', b'\n')
        archive.writestr(ZipInfo(name), content, compress_type=ZIP_DEFLATED)
with ZipFile(target) as archive:
    assert archive.testzip() is None and set(archive.namelist()) == allowed
    assert all((b'telemetria.' + b'manuelrodz.work') not in archive.read(name) for name in allowed)
    print(len(allowed), 'files in standalone source ZIP')
