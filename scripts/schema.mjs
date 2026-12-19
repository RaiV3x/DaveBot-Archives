// Public data is a closed format. New fields must be reviewed on both sides
// before they are allowed to enter any Pages artifact.
const media=/^m\/[a-f0-9]{32}\.webp$/;
const json=/^j\/[a-f0-9]{32}\.json$/;
const uid=/^[1-9]\d{7,23}$/;
const int=Number.isSafeInteger;
const text=x=>typeof x==='string';
const file=(value,pattern=json)=>text(value)&&pattern.test(value);
const optional=(value,predicate)=>value==null||predicate(value);
const keys=new Map();
function check(ok,msg='档案格式不正确'){
  if(!ok)throw Error(msg);
}
function record(value,allowed){
  let set=keys.get(allowed);
  if(!set){set=new Set(allowed.split(' '));keys.set(allowed,set)}
  check(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>set.has(k)),'档案含有意外字段');
}
function identity(row){
  check(text(row.uid)&&uid.test(row.uid),'玩家索引的 UID 必须是字符串');
  check(optional(row.face,v=>file(v,media)));
}
const count=x=>int(x)&&x>=0;
const mediaOrNone=v=>optional(v,p=>file(p,media));
const names=n=>Array.isArray(n)&&n.every(text);
function numeric(rows,length){
  check(Array.isArray(rows)&&rows.every(a=>Array.isArray(a)&&a.length===length&&a.every(int)),'统计记录格式错误');
}
export function publicIndex(db){
  record(db,'schema common events search stats updatedAt playerCount feedback');
  check(file(db.stats)&&file(db.search)&&count(db.playerCount)&&int(db.updatedAt));
  const common=db.common;
  record(common,'attrs brand chars font medals rankSheet types units');
  check(mediaOrNone(common.rankSheet));
  check(file(common.brand,media)&&file(common.font,/^m\/[a-f0-9]{32}\.woff2$/));
  check(common.medals.length===3&&common.medals.every(x=>file(x,media)));
  for(const [index,role] of Object.entries(common.chars)){
    check(/^\d{1,2}$/.test(index));
    record(role,'name art');check(text(role.name)&&mediaOrNone(role.art));
  }
  record(common.types,'cheerful_carnival marathon world_bloom');
  record(common.attrs,'cool cute happy mysterious pure');
  record(common.units,'idol light_sound none piapro school_refusal street theme_park');
  check(Object.values(common.types).every(text)&&Object.values(common.units).every(text));
  check(Object.values(common.attrs).every(p=>file(p,media)));
  const ids=new Set();
  for(const e of db.events){
    record(e,'attr chars cover detail end hero id kind scopes start title unit');
    check(text(e.title)&&int(e.start)&&int(e.end)&&file(e.detail)&&mediaOrNone(e.hero)&&mediaOrNone(e.cover));
    check(Object.hasOwn(common.units,e.unit)&&Object.hasOwn(common.types,e.kind)&&optional(e.attr,v=>Object.hasOwn(common.attrs,v)));
    check(e.chars.every(k=>int(k)&&Object.hasOwn(common.chars,k)));
    for(const s of e.scopes){
      record(s,'borders captured char end file histories id start top');
      const k=e.id+'-'+s.id;
      check(count(s.id)&&!ids.has(k)&&optional(s.char,int),'活动章节编号冲突');
      ids.add(k);
      check(int(s.start)&&int(s.end)&&e.start<=s.start&&s.start<s.end&&s.end<=e.end,'章节超出活动时间');
      check(s.id!==0||s.start===e.start&&s.end===e.end,'总榜时间不匹配');
      check(count(s.borders)&&count(s.histories)&&optional(s.file,v=>file(v)));
      check(s.captured===undefined||(!s.top&&int(s.captured)&&s.captured>=s.start&&s.captured<s.end),'前百采样时刻不属于本期');
      check(!(s.top||s.captured||s.borders||s.histories)||!!s.file,'有记录却缺少榜单文件');
    }
  }
}
function rewards(items){
  for(const x of items){
    record(x,'art count kind name');
    check(text(x.name)&&text(x.kind)&&count(x.count)&&mediaOrNone(x.art));
  }
}
function prizes(items){
  for(const range of items){
    check(range.length===3&&int(range[0])&&optional(range[1],int));rewards(range[2]);
  }
}
export function checkInfo(info,event){
  record(info,'bonuses cards chapters episodes gacha intro live prizes songs');
  check(optional(info.intro,text));
  for(const x of info.bonuses)check(x.length===3&&typeof x[0]==='boolean'&&optional(x[1],text)&&Number.isFinite(x[2]));
  for(const c of info.cards){
    record(c,'art attr char cost id name stars');
    check(mediaOrNone(c.art)&&text(c.name)&&text(c.attr)&&int(c.id)&&int(c.char)&&text(c.stars)&&/^[1-4]$/.test(c.stars)&&optional(c.cost,count));
  }
  for(const x of info.episodes)check(x.length===2&&int(x[0])&&text(x[1]));
  for(const item of info.songs){
    record(item,'art author title');check(text(item.title)&&optional(item.author,text)&&mediaOrNone(item.art));
  }
  for(const x of info.gacha){
    record(x,'end source start title');check(text(x.title)&&optional(x.source,text)&&optional(x.start,int)&&optional(x.end,int));
  }
  check(info.chapters.length===event.scopes.length-1);
  for(const s of info.chapters){
    record(s,'char end id no prizes start');
    check(int(s.no)&&event.scopes.some(c=>c.id===s.id&&c.start===s.start&&c.end===s.end&&c.char===s.char));
    prizes(s.prizes);
  }
  prizes(info.prizes);
  if(info.live){
    const l=info.live;
    record(l,'end rewards schedule songs start title');
    check(text(l.title)&&names(l.songs)&&int(l.start)&&int(l.end));numeric(l.schedule,2);rewards(l.rewards);
  }
}
export function checkBoard(b,scope,players){
  record(b,'top observed borders distribution hours samples');
  const observed=new Map();
  if(scope.captured!=null){
    check(!b.top.length&&Array.isArray(b.observed)&&b.observed.length===100,'前百快照必须为同一时刻的完整榜单');
    let previous=Infinity;
    for(const [i,r] of b.observed.entries()){
      record(r,'uid name face frame rank pt');
      check(r.rank===i+1&&count(r.pt)&&r.pt<=previous&&text(r.name)&&mediaOrNone(r.frame),'前百快照名次或积分有误');
      previous=r.pt;
      if(r.uid!=null){
        identity(r);
        check(players.has(r.uid)&&!observed.has(r.uid),'前百快照玩家冲突');
        observed.set(r.uid,r);
      }else check(Object.keys(r).length===3&&r.name==='匿名玩家','快照匿名行不得包含身份素材');
    }
  }else check(b.observed===undefined,'快照缺少采样时间');
  check(b.top.length===scope.top&&b.borders.length===scope.borders&&b.samples.length===scope.histories,'榜单条数不符');
  const ranks=new Map(),holders=new Map(),samples=new Map();
  for(const rows of [b.top,b.borders]){
    let prev=0;
    for(const r of rows){
      record(r,'uid name face frame rank pt');
      check(mediaOrNone(r.frame));
      check(text(r.name)&&int(r.rank)&&r.rank>prev&&count(r.pt),'榜单名次或积分无效');
      if(rows===b.top)check(r.rank===prev+1,'正式前百必须连续');
      if(r.uid!=null){
        identity(r);check(players.has(r.uid)&&(!holders.has(r.uid)||holders.get(r.uid).rank===r.rank),'玩家与榜单冲突');
        holders.set(r.uid,r);
      }else check(Object.keys(r).length===3&&r.name==='匿名玩家','匿名名次不得包含用户资料');
      const old=ranks.get(r.rank);
      if(old)check(old.pt===r.pt&&old.uid===r.uid,'前百与榜线冲突');
      ranks.set(r.rank,r);prev=r.rank;
    }
  }
  let score=Infinity;
  for(const row of [...ranks.values()].sort((a,b)=>a.rank-b.rank)){
    check(row.pt<=score,'结榜分数与名次矛盾');score=row.pt;
  }
  for(const row of b.samples){
    record(row,'uid name face rounds');identity(row);
    check(text(row.name)&&count(row.rounds)&&players.has(row.uid)&&!samples.has(row.uid),'采样玩家错误');
    samples.set(row.uid,row);
  }
  numeric(b.hours,5);check(b.distribution.length===7&&b.distribution.every(count));
  return {holders,samples,observed};
}
export function checkHistory(h,recordRef){
  record(h,'breaks end hours rounds series start');
  check(h.start===recordRef.start&&h.end===recordRef.end&&h.rounds.length===recordRef.rounds,'采样时间或周回条数不符');
  for(const [rows,len] of [[h.rounds,4],[h.breaks,4],[h.series,3]]){
    numeric(rows,len);
    let prev=-1;
    for(const x of rows){
      check(prev<x[0]&&x[0]<=h.end-h.start&&x[2]>=0&&x[len===3?1:3]>0,'活动采样超出时段或次序错误');prev=x[0];
    }
  }
  const counters=new Map();
  for(const [offset,pt] of h.rounds){
    check(pt>0);
    const at=Math.floor((h.start+offset)/3600000)*3600000;
    const [n,gain]=counters.get(at)||[0,0];counters.set(at,[n+1,gain+pt]);
  }
  let last=-1;
  for(const x of h.hours){
    const [at,n,pt,gap,delta]=x;
    check(x.length===5&&int(at)&&at%3600000===0&&last<at&&at+3600000>h.start&&at<=h.end&&optional(n,count)&&count(pt)&&typeof gap==='boolean'&&count(delta));
    const [total,score]=counters.get(at)||[0,0];
    check(total===(n??0)&&score===pt,'热力格与周回明细不一致');
    counters.delete(at);last=at;
  }
  check(!counters.size,'缺少小时采样');
}
export function checkSearch(row){
  record(row,'count face file name names uid');identity(row);
  check(row.name===undefined||text(row.name));
  check(file(row.file)&&names(row.names)&&count(row.count));
}
export function checkPlayer(p,ref){
  record(p,'face names records uid');identity(p);
  check(p.uid===ref.uid&&p.face===ref.face&&JSON.stringify(p.names)===JSON.stringify(ref.names)&&p.records.length>0,'玩家资料索引不匹配');
  check(ref.count===p.records.filter(r=>!r.chapter).length);
  if(ref.name!==undefined)check(ref.name===p.records[0].name&&ref.face===p.records[0].face,'当前昵称与玩家图必须来自同一条记录');
  for(const r of p.records){
    record(r,'chapter end event face file frame name observed pt rank rounds start');
    check(mediaOrNone(r.frame));
    if(r.observed!==undefined)check(Array.isArray(r.observed)&&r.observed.length===2&&int(r.observed[0])&&r.observed[0]>=1&&r.observed[0]<=100&&count(r.observed[1]),'玩家前百快照无效');
    check(text(r.name)&&int(r.chapter)&&int(r.event)&&mediaOrNone(r.face)&&optional(r.file,v=>file(v)));
    check((r.file&&count(r.rounds))||(!r.file&&r.rounds==null));
    check(r.rank!==undefined?int(r.rank)&&r.rank>0&&count(r.pt):r.pt===undefined&&!!(r.file||r.observed));
  }
}
