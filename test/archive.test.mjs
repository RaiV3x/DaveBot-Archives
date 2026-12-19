import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile,readFile,readdir,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {validateIndex,stage,sha} from '../scripts/data.mjs';
import {checkBoard,checkHistory,checkPlayer,checkSearch} from '../scripts/schema.mjs';

const uid='1000000000000000001',start=1743120000000,end=start+3600000;
const sample={uid,rounds:1,name:'测试',face:null};
const slot={id:0,start,end,char:null,top:0,borders:0,histories:0};
const board={top:[],borders:[],samples:[],hours:[],distribution:Array(7).fill(0)};
const art='m/'+'a'.repeat(32)+'.webp';
const font='m/'+'b'.repeat(32)+'.woff2';
const path='j/'+'f'.repeat(32)+'.json';
function index(){
  return {schema:1,updatedAt:end+1800000,stats:path,search:path,playerCount:0,feedback:null,
    common:{brand:art,font,chars:{},units:{none:'混合组合'},types:{marathon:'马拉松'},attrs:{},medals:[art,art,art]},
    events:[{id:1,title:'示例',start,end,unit:'none',kind:'marathon',attr:null,chars:[],hero:art,cover:art,detail:path,scopes:[{...slot}]}]};
}
test('release exactly 30 minutes after the end, reject future/scheduled events',()=>{
  const x=index();
  assert.throws(()=>validateIndex(x,end+1799999));
  validateIndex(x,end+1800000);
  x.events[0].start=0;assert.throws(()=>validateIndex(x));
});
test('reject unrelated fields, unknown mailbox, malformed chapter and invalid paths',()=>{
  for(const mutate of [
    db=>db.common.privateNote='unrelated',db=>db.events[0].extra={},db=>db.events[0].cover='../secret',
    db=>db.events.push(db.events[0]),db=>db.events[0].scopes[0].top=99,
    db=>db.events[0].scopes.push({...slot,id:7,start:start-1}),db=>db.feedback='test@example.org']){
    const x=index();mutate(x);assert.throws(()=>validateIndex(x));
  }
});
test('no private fields in players and no numeric UID',()=>{
  const ref={uid,count:1,names:[sample.name],face:null,file:path};
  checkSearch(ref);
  assert.throws(()=>checkSearch({...ref,uid:Number(uid)}));
  assert.throws(()=>checkSearch({...ref,qq:'ignored'}));
  const player={uid,names:ref.names,face:null,records:[{event:1,chapter:0,start,end,name:sample.name,face:null,rounds:1,file:path}]};
  checkPlayer(player,ref);
  player.records[0].profile={private:true};assert.throws(()=>checkPlayer(player,ref));
});
test('current blank nickname and face in search must match the latest record',()=>{
  const ref={uid,name:'  ',count:1,names:['曾用名'],face:art,file:path};
  const p={uid,names:ref.names,face:art,records:[{event:1,chapter:0,start,end,name:'  ',face:art,rank:34,pt:12}]};
  checkSearch(ref);
  checkPlayer(p,ref);
  assert.throws(()=>checkSearch({...ref,name:34}));
  assert.throws(()=>checkPlayer(p,{...ref,name:'曾用名'}));
  assert.throws(()=>checkPlayer({...p,face:null},{...ref,face:null}));
});
test('anonymous standings contain only rank, score and the fixed placeholder',()=>{
  const row={rank:100,pt:120,name:'匿名玩家'},s={...slot,borders:1};
  const check=r=>checkBoard({...board,borders:[r]},s,new Set());
  check(row);
  assert.throws(()=>check({...row,face:null}));
  assert.throws(()=>check({...row,uid}));
  assert.throws(()=>check({...row,name:'旧昵称'}));
});
test('no incomplete top 100 or conflicting rank and score records',()=>{
  const top=Array.from({length:100},(_,i)=>({rank:i+1,pt:10000-i,name:'匿名玩家'}));
  const good={...board,top,borders:[top[99]]};
  const s={...slot,top:100,borders:1};
  checkBoard(good,s,new Set());
  assert.throws(()=>checkBoard({...good,top:top.slice(0,99)},s,new Set()));
  assert.throws(()=>checkBoard({...good,borders:[{...top[99],pt:1}]},s,new Set()));
  assert.throws(()=>checkBoard({...good,borders:[{...top[99],rank:500,pt:20000}]},s,new Set()));
});
test('hourly metrics must reconcile to observed gains, excluding interruption deltas',()=>{
  const hour=Math.floor(start/3600000)*3600000;
  const h={start,end,rounds:[[120,30,80,4]],breaks:[[200,20,100,3]],hours:[[hour,1,30,true,20]],series:[[120,4,80]]};
  checkHistory(h,{...sample,start,end});
  for(const values of [[hour,2,50,true,20],[hour,1,50,true,20],[hour+3600000,1,30,true,20]]){
    assert.throws(()=>checkHistory({...h,hours:[values]},{...sample,start,end}));
  }
});
test('staging follows typed links only, ignores old data and rejects symlinks',async t=>{
  const src=await mkdtemp(join(tmpdir(),'archives-test-'));
  t.after(()=>rm(src,{recursive:true,force:true}));
  for(const d of ['j','m'])await mkdir(join(src,d));
  async function add(ext,raw){
    const file=(ext==='json'?'j':'m')+'/'+sha(raw).slice(0,32)+'.'+ext;
    await writeFile(join(src,file),raw);return file;
  }
  const db=index();
  const webp=await add('webp','media');
  const ignored=await add('webp','not used');
  db.common.brand=webp;db.common.medals.fill(webp);
  db.common.font=await add('woff2','font');
  db.stats=db.search=await add('json','[]');
  Object.assign(db.events[0],{cover:webp,hero:webp,title:ignored,
    detail:await add('json',JSON.stringify({intro:'示例',chapters:[],cards:[],episodes:[],gacha:[],prizes:[],songs:[],bonuses:[],live:null}))});
  await writeFile(join(src,'index.json'),JSON.stringify(db));
  await writeFile(join(src,'secret.txt'),'private');
  const out=join(src,'out');
  const {indexURL}=await stage(src,out);
  assert.ok(indexURL.includes(sha(JSON.stringify(db))));
  assert.equal((await readdir(join(out,'data/m'))).length,2);
  await assert.rejects(readFile(join(out,'secret.txt')));
  await rm(join(src,webp));await symlink(join(src,ignored),join(src,webp));
  await assert.rejects(stage(src,join(src,'other')));
});
test('a complete, timestamped snapshot never becomes an official record and cannot leak anonymous identity',()=>{
  const observed=Array.from({length:100},(_,i)=>({rank:i+1,pt:10000-i,name:'匿名玩家'}));
  const s={...slot,captured:end-1,file:path};
  const check=(rows,scope=s)=>checkBoard({...board,observed:rows},scope,new Set());
  assert.equal(check(observed).holders.size,0);
  assert.throws(()=>check(observed,slot));
  assert.throws(()=>check(observed.slice(0,99)));
  for(const extra of [{name:'旧昵称'},{frame:art},{uid},{rank:2},{pt:1}]){
    assert.throws(()=>check([{...observed[0],...extra},...observed.slice(1)]));
  }
  const db=index();db.events[0].scopes[0]=s;
  validateIndex(db);
  for(const extra of [{captured:start-1},{captured:end},{top:100},{file:null}]){
    db.events[0].scopes[0]={...s,...extra};assert.throws(()=>validateIndex(db));
  }
});
test('a snapshot must link to a unique UID from the public player index',()=>{
  const observed=Array.from({length:100},(_,i)=>({rank:i+1,pt:10000-i,name:'匿名玩家'}));
  const s={...slot,captured:end-1,file:path};
  const data={...board,observed};
  observed[0]={...observed[0],uid,name:'测试',face:art,frame:art};
  assert.throws(()=>checkBoard(data,s,new Set()));
  assert.equal(checkBoard(data,s,new Set([uid])).observed.size,1);
  observed[1]={...observed[1],uid,name:'测试',face:art};
  assert.throws(()=>checkBoard(data,s,new Set([uid])));
  assert.throws(()=>checkBoard({...data,top:observed},{...s,top:100},new Set([uid])));
});
