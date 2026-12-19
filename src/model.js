export const HOUR=3600000, DAY=24*HOUR, BEIJING=8*HOUR;
export function pad(n){return String(n).padStart(2,'0')}
export const number=n=>n==null?'—':Number(n).toLocaleString('en-US');
export const time=(ms,sec=false)=>new Date(ms+BEIJING).toISOString().slice(11,sec?19:16);
export const date=(ms,year=true)=>new Date(ms+BEIJING).toISOString().slice(year?0:5,10).replaceAll('-','.');
export const stamp=ms=>date(ms)+' '+time(ms);
export const monthDay=ms=>date(ms,false).replace('.','/');
export const year=ms=>String(new Date(ms+BEIJING).getUTCFullYear());
export const firstDay=ms=>Math.floor((ms+BEIJING)/DAY)*DAY-BEIJING;
export const compact=n=>n>=1e8?+(n/1e8).toFixed(2)+' 亿':n>=1e4?+(n/1e4).toFixed(1)+' 万':number(n);
export const tidy=s=>String(s||'').normalize('NFKC').toLowerCase().trim().replace(/[\s·•.。_:/ -]/g,'');
export const playerLink=(uid)=>'/player/?uid='+encodeURIComponent(uid);
export const eventLink=(id,tab='',ch=0)=>'/events/'+id+'/'+(tab||ch?'?'+new URLSearchParams({...tab&&{tab}, ...ch&&{ch}}):'');
const origins=['top','borders','stats'];
export const recordLink=(uid,event,ch=0,from='')=>'/record/?'+new URLSearchParams({uid,event,...ch&&{ch},...origins.includes(from)&&{from}});
export function returnLink(event,scope,r,from){
  const rank=r.rank||r.observed?.[0];
  const fallback=r.observed||r.rank&&r.rank<=100&&scope.top?'top':r.rank?'borders':'stats';
  const tab=origins.includes(from)?from:fallback;
  return eventLink(event,tab,scope.id)+(tab==='stats'?'#samples':rank?'&rank='+rank:'');
}
// Explicit blanks belong to the current record. Old names are searchable only.
export const bestName=p=>p.name??p.records?.[0]?.name??p.names[0]??'';
export const formerNames=p=>p.names.filter(n=>n.trim()&&n!==bestName(p));
export const initialTab=scope=>scope.top||scope.captured?'top':scope.borders?'borders':'info';
// The game returns the lower cutoffs separately. Fill the requested places
// from a confirmed top 100 only. Never infer a cutoff from a sampled row.
export const boundaryRanks=Object.freeze([1,2,3,4,5,6,7,8,9,10,20,30,40,50,100,200,300,400,500,1000]);
export function finalCutoffs({top,borders},{keepEmpty=false}={}){
  const byRank=new Map(borders.map(row=>[row.rank,row]));
  if(top.length===100)for(const row of top){
    if(boundaryRanks.includes(row.rank))byRank.set(row.rank,row);
  }
  if(keepEmpty)for(const rank of boundaryRanks){
    if(!byRank.has(rank))byRank.set(rank,{rank,name:'暂无数据',pt:null});
  }
  return [...byRank.values()].sort((a,b)=>a.rank-b.rank);
}
export function playerMatches(index,q){
  q=String(q).trim();
  if(!q)return [];
  if(/^\d{8,24}$/.test(q))return index.filter(p=>p.uid===q);
  const name=tidy(q);
  return index.filter(p=>p.names.some(n=>name?tidy(n).includes(name):n.includes(q)))
    .sort((a,b)=>Number(tidy(b.names[0])===name)-Number(tidy(a.names[0])===name)||b.count-a.count);
}
export function filterEvents(db,{query='',season='',kind='',unit='',oldest=false}={}){
  const key=tidy(query);
  const result=db.events.filter(e=>{
    if(season&&year(e.start)!==season || unit&&e.unit!==unit || kind&&e.kind!==kind)return false;
    if(!key)return true;
    if(/^(?:#|第)?\d+期?$/.test(key))return e.id===Number(key.replace(/\D/g,''));
    return [e.title,db.common.units[e.unit],db.common.types[e.kind],...e.chars.map(id=>db.common.chars[id]?.name)].some(s=>tidy(s).includes(key));
  });
  return oldest?result.reverse():result;
}
export function dayRows(history){
  const {start,end,hours}=history;
  const byHour=new Map(hours.map(c=>[c[0],c]));
  const rows=[];
  for(let day=firstDay(start);day<=end;day+=DAY){
    rows.push({day,hours:Array.from({length:24},(_,i)=>{
      const at=day+i*HOUR;
      const cell=byHour.get(at);
      return {at,active:at+HOUR>start&&at<=end,count:cell?.[1]??null,gain:cell?.[2]??0,gap:cell?.[3]||false,uncertain:cell?.[4]??0};
    })});
  }
  return rows;
}
export function level(n,peak){
  if(n==null)return 0;
  if(n<=32)return n===0?1:Math.ceil(n/8)+1;
  return 6+Math.min(3,Math.floor(4*(n-33)/Math.max(1,peak-32)));
}
export function perHour(rows,start,hour) {
  return rows.filter(([t])=>t+start>=hour && t+start<hour+HOUR).sort(([a],[b])=>a-b);
}
export function selectedStats(stats,events,{rank=100,unit='',type='',character='',season=''}={}){
  const data=new Map(events.map(e=>[e.id,e]));
  return stats.flatMap(s=>{
    const e=data.get(s.event), scope=e?.scopes.find(c=>c.id===s.chapter);
    if(!scope || !matchesScope(scope,character) || unit&&e.unit!==unit || type&&e.kind!==type || season&&year(e.start)!==season)return [];
    const exact=s.top.find(p=>p[0]===rank)??s.borders.find(p=>p[0]===rank);
    return exact?[{e,chapter:s.chapter,rank,pt:exact[1],tab:boundaryRanks.includes(rank)||s.borders.some(p=>p[0]===rank)?'borders':'top'}]:[];
  }).sort((a,b)=>b.pt-a.pt||b.e.start-a.e.start);
}
export function recordSummary(records){
  const all=records.filter(r=>r.chapter===0);
  const confirmed=all.filter(r=>r.rank!=null);
  return {entries:all.length,confirmed,highest:confirmed.length?Math.max(...confirmed.map(r=>r.pt)):null,
    best:confirmed.length?Math.min(...confirmed.map(r=>r.rank)):null};
}
export function scales(series){
  let low=Infinity,high=-Infinity,best=Infinity,worst=-Infinity;
  for(const [,r,pt] of series){low=Math.min(low,pt);high=Math.max(high,pt);best=Math.min(best,r);worst=Math.max(worst,r)}
  if(low===high){low=Math.max(0,low-1);high+=1}
  if(best===worst){best=Math.max(1,best-1);worst+=1}
  return {low,high,best,worst,rank:r=>(r-best)/(worst-best),score:pt=>(high-pt)/(high-low)};
}

// Some older periods kept the actual rank/PT at each gain but discarded
// the denser per-rank feed. Never invent a point at the start or end.
export function observedTrend(history){
  if(!history)return null;
  const points=new Map();
  for(const row of [...history.rounds,...history.breaks]){
    const [at,,pt,rank]=row;
    if(rank>0&&pt>=0)points.set(at,[at,rank,pt]);
  }
  for(const row of history.series)points.set(row[0],row);
  const series=[...points.values()].sort((a,b)=>a[0]-b[0]);
  return {start:history.start,end:history.end,series,gainsOnly:history.series.length===0};
}
export function matchesScope(scope,character=''){
  if(!character)return scope.id===0;
  return scope.id!==0 && (character==='finale'?scope.char==null:String(scope.char)===character);
}
