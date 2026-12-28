"""Select public app sources without collecting local characters or backups."""
from pathlib import Path
import re


def source_entries(root, versioned):
    root = Path(root)
    names = {
        'index.html', 'Character Forge.html', 'README.md', 'RELEASE_NOTES.md',
        'DATABASE.md', 'LICENSE', '.gitattributes', '.gitignore',
        'version.json', 'database-schema.json', 'spell-name-normalization.json',
        'generate-database-schema.cjs', 'import_spell_cards.py',
        'package_app.py', 'release_forge.py', 'release_sources.py', 'run-tests.cjs',
    }
    references = re.findall(r'(?:src|href)="([^\"]+\.(?:js|css))"',
                            (root / 'index.html').read_text(encoding='utf-8-sig'))
    for name in references:
        if '/' in name or '\\' in name or ':' in name or name.startswith('.'):
            raise ValueError('Release sources must be local app files: ' + name)
        names.add(name)
    names.update(path.name for path in root.glob('test*.cjs') if path.is_file())
    names.add('qa/check-forge-schema7.cjs')
    entries = [(name, root / name) for name in sorted(names)]
    entries.append((versioned.relative_to(root).as_posix(), versioned))
    for name, path in entries:
        if not path.is_file():
            raise ValueError('Missing public release source: ' + name)
    return entries
