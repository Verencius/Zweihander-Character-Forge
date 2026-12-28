const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('schema.js','utf8')+'\n'+fs.readFileSync('app.js','utf8');
const roster=[
 {id:'a',characterId:'permanent-a',revision:4,updatedAt:null,campaignId:'road',values:{name:'First survivor',character_notes:'Keep my notes'}},
 {id:'b',characterId:'permanent-b',revision:8,updatedAt:null,campaignId:'road',locked:true,values:{name:'Locked survivor',portrait:'data:image/png;base64,AAAA'}},
 {id:'c',characterId:'permanent-c',revision:2,updatedAt:null,campaignId:'other',values:{name:'Other survivor'}}
];
function start(saved=new Map([
 ['zweihander-forge-v1',JSON.stringify(roster)],
 ['zweihander-forge-campaigns-v1',JSON.stringify([{id:'road',name:'Ashen Road'},{id:'other',name:'Other Campaign'},{id:'empty',name:'Empty Campaign'}])]
])){
 const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',listeners:{},removeAttribute(){},addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)}});return nodes.get(id);};
 let writes=0;
 const ctx={document:{getElementById:el},localStorage:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>{writes++;saved.set(key,value);}},window:{addEventListener(){},confirm(){throw Error('Use the inline campaign confirmation');}}};
 vm.createContext(ctx);vm.runInContext(source,ctx);ctx.persist();
 return {ctx,el,saved,get writes(){return writes},run:code=>vm.runInContext(code,ctx),click(action,id){for(const fn of el('editor').listeners.click)fn({target:{id:'',dataset:{},closest:selector=>selector==='[data-campaign-action]'?{dataset:{campaignAction:action,campaignId:id}}:null}});},submit(id,value){el('rename-campaign-name').value=value;for(const fn of el('editor').listeners.submit)fn({target:{id:'rename-campaign-form',dataset:{campaignId:id}},preventDefault(){}});}};
}
const app=start(),{ctx,el}=app;
app.run("tab='Campaigns';render()");assert(el('editor').innerHTML.includes('data-campaign-action="rename"'));assert(el('editor').innerHTML.includes('data-campaign-action="remove"'));
const icons=ctx.campaignManagementButtons('road',true);assert.equal((icons.match(/<svg /g)||[]).length,3);for(const action of ['Open','Rename','Remove']){assert(icons.includes(`aria-label="${action} campaign: Ashen Road"`));assert(icons.includes(`title="${action} campaign: Ashen Road"`));assert(!icons.includes(`>${action} campaign</button>`));}assert.equal((icons.match(/aria-hidden="true"/g)||[]).length,3);assert(icons.includes('data-open-campaign="road"'));
app.run("tab='campaign:road';render()");assert(el('editor').innerHTML.includes('Rename campaign'));assert(el('editor').innerHTML.includes('Remove campaign'));
const sheets=app.run('JSON.stringify(characters.map(c=>({id:c.id,characterId:c.characterId,locked:c.locked,values:c.values})))');
const revisions=app.run('characters.map(c=>c.revision)');
app.click('rename','road');assert(el('editor').innerHTML.includes('id="rename-campaign-form"'));assert(el('editor').innerHTML.includes('value="Ashen Road"'));
let writes=app.writes;app.submit('road','   ');assert.equal(app.writes,writes);assert(el('status').textContent.includes('Enter a campaign name'));
app.submit('road',' OTHER campaign ');assert.equal(app.writes,writes);assert(el('status').textContent.includes('already exists'));
const renamed='New <Road> & "Sky"';app.submit('road','  '+renamed+'  ');
assert.equal(app.run('campaigns.find(c=>c.id==="road").name'),renamed);assert.equal(app.run('characters[0].campaignId'),'road');assert.equal(app.run('characters[1].campaignId'),'road');
assert(el('nav').innerHTML.includes('New &lt;Road&gt; &amp; &quot;Sky&quot;'));assert(!el('editor').innerHTML.includes('New <Road>'));
assert.equal(ctx.createCharacterExport().campaign,renamed);assert.equal(app.run('characters[0].revision'),revisions[0]+1);assert.equal(app.run('characters[1].revision'),revisions[1]+1);assert.equal(app.run('characters[2].revision'),revisions[2]);
assert.equal(app.run('JSON.stringify(characters.map(c=>({id:c.id,characterId:c.characterId,locked:c.locked,values:c.values})))'),sheets);
assert.equal(start(new Map(app.saved)).run('campaigns.find(c=>c.id==="road").name'),renamed);
app.click('rename','road');writes=app.writes;app.submit('road',renamed);assert.equal(app.writes,writes,'An unchanged name does not save or bump revisions');
app.click('rename','road');app.click('cancel','road');assert.equal(app.writes,writes);assert(!el('editor').innerHTML.includes('id="rename-campaign-form"'));
app.click('remove','road');assert(el('editor').innerHTML.includes('2 characters will move to Unassigned'));assert(el('editor').innerHTML.includes('1 locked character'));assert.equal(app.writes,writes);
app.click('cancel','road');assert.equal(app.run('campaigns.length'),3);assert.equal(app.writes,writes);assert.equal(ctx.removeCampaign('road'),false,'Removal requires an active confirmation');
app.click('remove','road');app.click('confirm-remove','other');assert.equal(app.run('campaigns.length'),3,'A stale button must not remove another campaign');
app.click('confirm-remove','road');
assert.equal(app.run('tab'),'Campaigns');assert.equal(app.run('campaigns.length'),2);assert.equal(app.run('characters.length'),3);assert.equal(app.run('current.id'),'a');
assert.equal(app.run('characters[0].campaignId'),null);assert.equal(app.run('characters[1].campaignId'),null);assert.equal(app.run('characters[2].campaignId'),'other');assert.equal(app.run('characters[1].locked'),true);
assert.equal(app.run('JSON.stringify(characters.map(c=>({id:c.id,characterId:c.characterId,locked:c.locked,values:c.values})))'),sheets);
assert.equal(app.run('characters[0].revision'),revisions[0]+2);assert.equal(app.run('characters[1].revision'),revisions[1]+2);assert.equal(app.run('characters[2].revision'),revisions[2]);
assert.equal(ctx.createCharacterExport().campaign,null);assert(!el('nav').innerHTML.includes('data-tab="campaign:road"'));
const backup=ctx.createLibraryBackup();assert(!backup.campaigns.some(c=>c.id==='road'));assert(backup.characters.filter(c=>c.id==='a'||c.id==='b').every(c=>c.campaignId===null));
const reloaded=start(new Map(app.saved));assert.equal(reloaded.run('characters[1].campaignId'),null);assert.equal(reloaded.run('characters[1].locked'),true);assert.equal(reloaded.run('campaigns.length'),2);
app.click('remove','empty');app.click('confirm-remove','empty');assert.equal(app.run('campaigns.length'),1);assert.equal(app.run('characters.length'),3);
app.click('remove','other');app.click('confirm-remove','other');assert.equal(app.run('campaigns.length'),0);assert.equal(app.run('characters[2].campaignId'),null);assert.equal(app.run('characters.length'),3);
const stale=start();stale.click('rename','road');stale.run("campaigns[0].name='Changed elsewhere'");writes=stale.writes;stale.submit('road','Old form');assert.equal(stale.writes,writes);assert.equal(stale.run('campaigns[0].name'),'Changed elsewhere');
stale.click('remove','road');stale.run("campaigns[0].name='Changed again'");stale.click('confirm-remove','road');assert.equal(stale.run('campaigns.length'),3);assert.equal(stale.writes,writes);
const limits=start();limits.click('rename','road');limits.submit('road','x'.repeat(120));assert.equal(limits.run('campaigns[0].name.length'),100);
assert.equal(limits.ctx.beginCampaignAction('rename','missing'),false);assert.equal(limits.ctx.beginCampaignAction('invalid','road'),false);
console.log('Passed: campaign rename/remove controls and inline confirmation, duplicate/empty names, cancellation and stale guards, stable IDs, auto-unassignment including locked sheets, preserved character data, source revisions, reloads and backups.');
