import test from 'node:test';
import assert from 'node:assert/strict';
import {firstDay,HOUR,year,date,time,filterEvents,playerMatches,dayRows,perHour,level,initialTab,
  eventLink,recordLink,returnLink,bestName,formerNames,selectedStats,recordSummary,observedTrend,scales,finalCutoffs,boundaryRanks} from '../src/model.js';
import {themeCSS} from '../scripts/theme.mjs';

const start=Date.parse('2025-12-31T15:30:00Z');
const db={common:{chars:{1:{name:'星乃一歌'}},units:{u:'Leo/need'},types:{m:'马拉松'}},events:[
  {id:2,title:'Moon light',chars:[],unit:'x',kind:'m',start:start+HOUR,scopes:[{id:0},{id:201,char:1},{id:202,char:null}]},
  {id:1,title:'Hello·Good·Day！',chars:[1],unit:'u',kind:'m',start,scopes:[{id:0}]}
]};
test('Beijing day boundary does not depend on browser time zone',()=>{
  assert.equal(time(start),'23:30');
  assert.equal(date(start+HOUR),'2026.01.01');
  assert.equal(year(start),'2025');
  assert.equal(firstDay(start),Date.parse('2025-12-30T16:00:00Z'));
});
test('filter by year, unit, role, normalized title or exact numbered event',()=>{
  for(const query of ['第 1 期','#1','星乃','hello good day!','Leo / need']){
    assert.deepEqual(filterEvents(db,{query}).map(e=>e.id),[1]);
  }
  assert.equal(filterEvents(db,{season:'2026',unit:'u'}).length,0);
  assert.equal(filterEvents(db,{oldest:true})[0].id,1);
  assert.equal(db.events[0].id,2);
});
test('UID never rounds through a JS number, historical aliases are searchable',()=>{
  const users=[{uid:'9012345678901234567',names:['当前昵称','旧 名'],count:1},{uid:'9012345678901234568',names:['另一个'],count:2}];
  assert.deepEqual(playerMatches(users,users[1].uid),[users[1]]);
  assert.deepEqual(playerMatches(users,'旧名'),[users[0]]);
  assert.equal(playerMatches(users,'9012345678').length,0);
  assert.equal(playerMatches(users,'').length,0);
});
test('always show 24 hourly slots, distinguish outside the event, empty, zero and gaps',()=>{
  const hour=start-HOUR/2;
  const rows=dayRows({start,end:start+2*HOUR,hours:[[hour,0,0,false,0],[hour+HOUR,null,0,true,200]]});
  assert.equal(rows.length,2);assert.ok(rows.every(d=>d.hours.length===24));
  assert.equal(rows[0].hours[22].active,false);assert.equal(rows[0].hours[23].count,0);
  assert.equal(rows[1].hours[0].uncertain,200);assert.equal(rows[1].hours[0].count,null);
  assert.equal(rows[1].hours[1].active,true);assert.equal(rows[1].hours[1].count,null);
  assert.equal(rows[1].hours[2].active,false);
  assert.deepEqual(perHour([[HOUR],[0],[100],[HOUR/2]],start,hour),[[0],[100]]);
});
test('0–32 use five Teto shades, above 32 use Miku shades on a common scale',()=>{
  assert.deepEqual([null,0,1,32,33,200].map(n=>level(n,200)),[0,1,2,5,6,9]);
  assert.ok(level(100,200)>level(33,200));
});
test('prefer an official top 100, then the border, then information',()=>{
  assert.equal(initialTab({top:100,borders:12}),'top');
  assert.equal(initialTab({top:0,borders:12}),'borders');
  assert.equal(initialTab({top:0,captured:1234,borders:12}),'top');
  assert.equal(initialTab({top:0,borders:0,histories:300}),'info');
  assert.equal(eventLink(2,'top',201),'/events/2/?tab=top&ch=201');
  assert.equal(recordLink('12345678',2,201),'/record/?uid=12345678&event=2&ch=201');
});
test('comparison includes exactly the requested confirmed ranks and WL sub-board',()=>{
  const stats=[
    {event:1,chapter:0,top:[],borders:[[100,600]]},
    {event:2,chapter:0,top:[],borders:[[100,900]]},
    {event:2,chapter:201,top:[[1,1200]],borders:[[100,800]]},
    {event:2,chapter:202,top:[],borders:[[100,300]]}
  ];
  const values=opts=>selectedStats(stats,db.events,opts).map(x=>x.pt);
  assert.deepEqual(values({}),[900,600]);
  assert.deepEqual(values({character:'1'}),[800]);
  assert.deepEqual(values({character:'finale'}),[300]);
  assert.deepEqual(values({unit:'u'}),[600]);
  assert.deepEqual(values({rank:200}),[]);
  assert.deepEqual(values({season:'2026',rank:1,character:'1'}),[1200]);
});
test('do not convert a sample or a chapter into the player’s final standing',()=>{
  const s=recordSummary([{chapter:0,rank:7,pt:100},{chapter:0,rounds:40},{chapter:1,rank:1,pt:300}]);
  assert.equal(s.entries,2);assert.equal(s.highest,100);assert.equal(s.best,7);
  assert.equal(recordSummary([{chapter:0,rounds:1}]).best,null);
});
test('observed trends use recorded endpoints only and keep rank above score independent',()=>{
  const history={start:0,end:500,series:[[120,3,140]],rounds:[[100,50,120,4],[120,20,140,5]],breaks:[[150,15,155,2]]};
  assert.deepEqual(observedTrend(history).series,[[100,4,120],[120,3,140],[150,2,155]]);
  const old=observedTrend({...history,series:[]});
  assert.ok(old.gainsOnly);assert.equal(old.series.length,3);
  const axes=scales(old.series);
  assert.ok(axes.rank(2)<axes.rank(4));assert.ok(axes.score(155)<axes.score(120));
  assert.ok(Number.isFinite(scales([[100,1,100],[120,1,100]]).rank(1)));
});
test('compiled color tokens support explicit and system themes',()=>{
  const css=themeCSS(':root{--paper:light-dark(#fff,#111)}.card{color:light-dark(#fff,#111)}','theme');
  assert.doesNotMatch(css,/light-dark/);assert.match(css,/prefers-color-scheme:dark/);
  assert.match(css,/theme-0:#111/);assert.doesNotMatch(css,/theme-1/);
});
test('final cutoffs use the confirmed board, deduplicate T100 and preserve nonstandard game borders',()=>{
  const top=Array.from({length:100},(_,i)=>({rank:i+1,pt:10000-i}));
  const borders=[100,200,300,400,500,1000,1500,2000,2500,3000,4000,5000,10000,20000,30000,40000,50000,100000,200000]
    .map((rank,i)=>({rank,pt:9901-i}));
  const merged=finalCutoffs({top,borders});
  assert.equal(merged.length,33);
  assert.deepEqual(merged.slice(0,20).map(r=>r.rank),[1,2,3,4,5,6,7,8,9,10,20,30,40,50,100,200,300,400,500,1000]);
  assert.equal(merged.filter(r=>r.rank===100).length,1);
  assert.equal(merged[14],top[99]);
  assert.equal(merged.at(-1).rank,200000);
  assert.equal(top.length,100);assert.equal(borders.length,19);
  const sampled={top:[],observed:top,borders};
  assert.deepEqual(finalCutoffs(sampled),borders);
  const kept=finalCutoffs(sampled,{keepEmpty:true});
  assert.equal(kept.filter(r=>r.pt==null).length,14);
  assert.equal(kept[0].name,'暂无数据');
  assert.deepEqual(finalCutoffs({top:[],borders:[]},{keepEmpty:true}).map(r=>r.rank),boundaryRanks);
});
test('cutoff statistics jump to their own row and other ranks still open the full board',()=>{
  const stats=[{event:1,chapter:0,top:[[8,12],[11,9]],borders:[]}];
  assert.equal(selectedStats(stats,db.events,{rank:8})[0].tab,'borders');
  assert.equal(selectedStats(stats,db.events,{rank:11})[0].tab,'top');
  assert.deepEqual(selectedStats([{...stats[0],observed:[[1,30]]}],db.events,{rank:1}),[]);
});

test('blank current names stay blank even if old names or a UID are available',()=>{
  const p={uid:'100000000000004321',names:[],face:null};
  assert.equal(bestName(p),'');
  assert.deepEqual(playerMatches([p],'4321'),[]);
  assert.deepEqual(playerMatches([p],p.uid),[p]);
  for(const name of ['', '  ', '　']){
    const ref={...p,name,names:['曾用名']};
    const profile={...p,records:[{name}],names:ref.names};
    for(const player of [ref,profile]){
      assert.equal(bestName(player),name);
      assert.deepEqual(formerNames(player),['曾用名']);
      assert.deepEqual(playerMatches([player],'曾用名'),[player]);
    }
  }
  const named={...p,names:[' 当前昵称 ','旧昵称']};
  assert.equal(bestName(named),' 当前昵称 ');
  assert.deepEqual(formerNames(named),['旧昵称']);
});
test('return from a player preserves sample, cutoff and top 100 origins, never an arbitrary URL',()=>{
  const scope={id:0,top:100};
  assert.equal(recordLink('12345678',189,0,'borders'),'/record/?uid=12345678&event=189&from=borders');
  assert.equal(recordLink('12345678',189,0,'//example.org'),'/record/?uid=12345678&event=189');
  assert.equal(returnLink(189,scope,{rank:20},'borders'),'/events/189/?tab=borders&rank=20');
  assert.equal(returnLink(189,scope,{rank:20},'stats'),'/events/189/?tab=stats#samples');
  assert.equal(returnLink(189,scope,{rank:20},'//example.org'),'/events/189/?tab=top&rank=20');
  assert.equal(returnLink(189,scope,{rank:200},''),'/events/189/?tab=borders&rank=200');
  assert.equal(returnLink(189,{id:4},{observed:[52,500]},''),'/events/189/?tab=top&ch=4&rank=52');
});
