const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['schema.js','app.js','forge-folder.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
async function start(supported=true){
 const nodes=new Map(),saved=new Map(),timers=new Map();let seq=0,scrolled=0;
 const el=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',hidden:true,listeners:{},removeAttribute(){},addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)},scrollIntoView(){scrolled++;}});return nodes.get(id);};
 const ctx={document:{getElementById:el},localStorage:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)},window:{addEventListener(){},...(supported?{showDirectoryPicker:async()=>{}}:{})},setTimeout(fn){const id=++seq;timers.set(id,fn);return id;},clearTimeout(id){timers.delete(id)}};
 vm.createContext(ctx);vm.runInContext(source,ctx);await new Promise(setImmediate);ctx.forgeFolderStore=async()=>null;await ctx.forgeFolderStart();ctx.persist();
 return {ctx,el,saved,get scrolled(){return scrolled},run:code=>vm.runInContext(code,ctx),click(action){for(const fn of el('forge-folder-warning').listeners.click)fn({target:{closest:selector=>selector==='[data-forge-folder]'?{dataset:{forgeFolder:action}}:null}});}};
}
(async()=>{
 const app=await start(),{ctx,el}=app,warning=el('forge-folder-warning'),characters=app.saved.get('zweihander-forge-v1');
 assert.equal(warning.hidden,false);assert(warning.innerHTML.includes('No backup folder set up'));assert(warning.innerHTML.includes('Characters are saved only in this browser'));assert(warning.innerHTML.includes('Backup settings'));
 for(const tab of ['Overview','Personal','Campaigns','Settings','Gallery']){app.run(`tab='${tab}';render()`);assert.equal(warning.hidden,false,tab);}
 app.click('settings');assert.equal(app.run('tab'),'Settings');assert(el('editor').innerHTML.includes('Saving and backups'));assert(el('editor').innerHTML.includes('Set up CharacterForge'));assert.equal(app.scrolled,1);
 let exported=0;ctx.exportLibraryBackup=()=>exported++;app.click('backup');assert.equal(exported,1);
 app.run("forgeFolder={name:'CharacterForge'};forgeFolderRemembered=forgeFolder;forgeFolderPaused=false;forgeFolderNeedsPermission=false;forgeFolderRefresh()");assert.equal(warning.hidden,true);assert.equal(warning.innerHTML,'');
 app.run("forgeFolderPaused=true;forgeFolderMessage='Disk error <img src=x onerror=alert(1)>';forgeFolderRefresh()");assert.equal(warning.hidden,false);assert(warning.innerHTML.includes('Automatic folder backups are paused'));assert(warning.innerHTML.includes('&lt;img'));assert(!warning.innerHTML.includes('<img'));
 app.run('forgeFolderNeedsPermission=true;forgeFolderRefresh()');assert(warning.innerHTML.includes('Backup folder needs reconnection'));
 let release;ctx.forgeFolderStore=()=>new Promise(resolve=>{release=resolve;});const loading=ctx.forgeFolderStart();assert.equal(warning.hidden,true,'Do not show a false missing-folder warning while checking remembered setup');
 release({name:'CharacterForge',queryPermission:async()=>'prompt'});await loading;assert.equal(warning.hidden,false);assert(warning.innerHTML.includes('Backup folder needs reconnection'));
 ctx.forgeFolderStore=async()=>null;assert(await ctx.forgeFolderDisconnect());assert.equal(warning.hidden,false);assert(warning.innerHTML.includes('No backup folder set up'));
 assert.equal(app.saved.get('zweihander-forge-v1'),characters,'Showing warnings, navigating and disconnecting must preserve saved characters');
 const unsupported=await start(false);assert.equal(unsupported.el('forge-folder-warning').hidden,false);assert(unsupported.el('forge-folder-warning').innerHTML.includes('Folder connections are unavailable'));assert(unsupported.el('forge-folder-warning').innerHTML.includes('Save JSON'));assert(unsupported.el('forge-folder-warning').innerHTML.includes('Backup options'));
 unsupported.click('settings');assert(unsupported.el('editor').innerHTML.includes('desktop Chrome or Edge'));
 const index=fs.readFileSync('index.html','utf8');assert(/id="forge-folder-warning"[^>]*class="[^"]*no-print/.test(index));assert(/id="forge-folder-warning"[^>]*role="status"[^>]*aria-live="polite"[^>]*hidden/.test(index));
 console.log('Passed: visible missing-backup warning across pages, Settings/manual-backup shortcuts, remembered setup checks, connected/paused/permission/disconnected states, unsupported-browser guidance, escaped errors and preserved saved characters.');
})().catch(error=>{console.error(error);process.exitCode=1;});
