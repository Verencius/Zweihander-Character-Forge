const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const html=fs.readFileSync('Character Forge.html','utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match=>match[1]);
assert(scripts.length>20,'Exercise the complete standalone app, including its Core catalogs');
function start(store=new Map()){
 const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',value:'',removeAttribute(){},addEventListener(){}});return elements.get(id);};
 const ctx={document:{getElementById:el},localStorage:{getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)},window:{addEventListener(){}},setTimeout(){},clearTimeout(){}};
 vm.createContext(ctx);for(const script of scripts)vm.runInContext(script,ctx);
 return {ctx,store,run:code=>vm.runInContext(code,ctx)};
}
const fresh=start();
assert.equal(fresh.run('characters.length'),1);assert.equal(fresh.run('campaigns.length'),0);
assert.equal(fresh.run('current.values.name'),undefined);assert.equal(fresh.run('current.values.portrait'),undefined);
assert.equal(fresh.run('current.values.character_notes'),undefined);assert.equal(fresh.run('current.values.backstory'),undefined);
assert(fresh.run('referenceEntries.length')>700,'The public Core catalog remains available');
const key='zweihander-forge-v1',saved=JSON.stringify([{id:'existing-local-character',values:{name:'Existing local survivor',character_notes:'Keep this local note'}}]);
const existing=start(new Map([[key,saved]]));
assert.equal(existing.run('characters.length'),1);assert.equal(existing.run('current.id'),'existing-local-character');
assert.equal(existing.run('current.values.name'),'Existing local survivor');assert.equal(existing.store.get(key),saved,'A clean download must not erase or rewrite existing browser characters');
const privacy=spawnSync('python',['-c',String.raw`
from pathlib import Path
import json,shutil,subprocess,sys,tempfile,uuid,zipfile
root=Path.cwd()
with tempfile.TemporaryDirectory(prefix='forge-clean-release-') as name:
    staging=Path(name)
    for path in root.iterdir():
        if path.is_file() and path.name!='.git':
            shutil.copyfile(path,staging/path.name)
    shutil.copytree(root/'qa',staging/'qa')
    marker='private-'+uuid.uuid4().hex
    payload=json.dumps({'format':'zweihander-forge-backup','characters':[{'values':{'name':marker}}]})
    for filename in ['saved-character.json','full-backup.json','private-library.json','saved-page.html','saved-state.js','private-notes.md']:
        (staging/filename).write_text(payload,encoding='utf-8')
    (staging/'CharacterForge').mkdir()
    (staging/'CharacterForge'/'survivor-private.json').write_text(payload,encoding='utf-8')
    subprocess.run([sys.executable,'release_forge.py'],cwd=staging,check=True,capture_output=True)
    version=json.loads((staging/'version.json').read_text())['version']
    assert (staging/'Character Forge.html').read_bytes()==(root/'Character Forge.html').read_bytes()
    for suffix in ['', '-Source']:
        with zipfile.ZipFile(staging/'downloads'/f'Character-Forge-v{version}{suffix}.zip') as archive:
            for entry in archive.namelist():
                assert marker.encode() not in archive.read(entry),entry
                assert entry not in ['saved-character.json','full-backup.json','private-library.json','saved-page.html','saved-state.js','private-notes.md'],entry
                assert not entry.startswith('CharacterForge/'),entry
            assert 'version.json' in archive.namelist()
            assert 'database-schema.json' in archive.namelist()
            if suffix:
                assert 'release_sources.py' in archive.namelist()
                assert 'test-clean-release.cjs' in archive.namelist()
            else:
                assert f'Character-Forge-v{version}.html' in archive.namelist()
print('Release archives exclude injected character exports, full backups, custom libraries, saved pages and connected-folder data.')
`],{encoding:'utf8'});
assert.equal(privacy.status,0,privacy.stderr||privacy.stdout||String(privacy.error));
console.log('Passed: complete standalone starts blank with Core on empty storage, preserves existing local characters, and app/source archives exclude private exports and backups.');
