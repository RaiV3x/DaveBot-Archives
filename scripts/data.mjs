import {createHash} from 'node:crypto';
import {readFile, lstat, mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';
import {publicIndex,checkInfo,checkBoard,checkHistory,checkPlayer,checkSearch} from './schema.mjs';

export const sha = data => createHash('sha256').update(data).digest('hex');
const ref = /^(?:j\/[a-f0-9]{32}\.json|m\/[a-f0-9]{32}\.(?:webp|woff2))$/;
export function validateIndex(db,now=Date.now()){
  if(db.schema!==1||!Array.isArray(db.events)||!db.events.length||!db.common)throw Error('不支持的档案格式');
  if(db.feedback!==null&&db.feedback!=='archives@raivex.xyz')throw Error('反馈地址错误');
  const ids=new Set();
  for(const e of db.events){
    if(!Number.isSafeInteger(e.id)||e.id<=0||ids.has(e.id))throw Error('活动 ID 重复或非法');
    ids.add(e.id);
    if(!(e.start>=1743040800000&&e.end>e.start&&e.end+1800000<=now))throw Error('活动不在国服发布范围内');
    if(!e.scopes.length||e.scopes[0].id!==0)throw Error('缺少总榜');
    for(const s of e.scopes)if(s.top!==0&&s.top!==100)throw Error('正式前百条数错误');
  }
  publicIndex(db);
}

// Walk only typed references. In particular a nickname that resembles a path
// can never cause an unrelated file to be copied to the public directory.
export async function stage(data,out,{cache}={}){
  const media=new Set(),faces=new Set(),written=new Set();
  const stats=[],scopes=new Map(),boardStats=new Map();
  const cover=path=>{if(path)media.add(path)};
  const face=path=>{if(path){faces.add(path);cover(path)}};
  const reward=items=>items.forEach(x=>cover(x.art));
  const prizes=items=>items.forEach(range=>reward(range[2]));
  for(const name of ['j','m']){
    if(!(await lstat(join(data,name))).isDirectory())throw Error('输入子目录无效');
    await mkdir(join(out,'data',name),{recursive:true});
  }
  if(cache)await mkdir(cache,{recursive:true});
  async function bytes(file){
    if(file!=='index.json'&&!ref.test(file))throw Error('文件路径错误');
    const path=join(data,file);
    const st=await lstat(path);
    if(!st.isFile()||st.size>32*1024*1024)throw Error('单文件超出限制');
    const body=await readFile(path);
    if(file!=='index.json'&&!sha(body).startsWith(file.slice(2,34)))throw Error('素材内容校验失败');
    return body;
  }
  let total=0;
  async function write(file,body){
    if(written.has(file))return;
    written.add(file);
    total+=body.length;
    if(total>=940000000)throw Error('静态数据体积超出预算');
    await writeFile(join(out,'data',file),body);
  }
  async function doc(path){
    const raw=await bytes(path);
    const obj=JSON.parse(raw);
    await write(path,raw);
    return obj;
  }
  const raw=await bytes('index.json'),db=JSON.parse(raw);
  validateIndex(db);
  const index=sha(raw),indexURL='/data/'+index+'.json';
  await write(index+'.json',raw);
  const common=db.common;
  [common.brand,common.font,common.rankSheet,...common.medals,...Object.values(common.attrs)].forEach(cover);
  Object.values(common.chars).forEach(c=>cover(c.art));
  const players=await doc(db.search);
  for(const row of players){checkSearch(row);face(row.face)}
  const uids=new Set(players.map(p=>p.uid));
  if(db.playerCount!==players.length||uids.size!==players.length)throw Error('玩家索引有误');
  for(const e of db.events){
    cover(e.hero);cover(e.cover);
    const info=await doc(e.detail);
    checkInfo(info,e);
    prizes(info.prizes);info.chapters.forEach(c=>prizes(c.prizes));
    if(info.live)reward(info.live.rewards);
    for(const item of [...info.cards,...info.songs])cover(item.art);
    for(const s of e.scopes){
      if(!s.file)continue;
      const key=e.id+'-'+s.id;
      const board=await doc(s.file);
      const indexes=checkBoard(board,s,uids);
      scopes.set(key,{s,...indexes});
      if(s.top||s.borders){
        const lines=rows=>rows.map(r=>[r.rank,r.pt]);
        boardStats.set(key,{event:e.id,chapter:s.id,top:lines(board.top),borders:lines(board.borders)});
      }
    }
  }
  for(const row of await doc(db.stats)){
    const key=row.event+'-'+row.chapter;
    const snapshot=boardStats.get(key);
    if(!snapshot||Object.keys(row).length!==4||JSON.stringify(row.top)!==JSON.stringify(snapshot.top)||
       JSON.stringify(row.borders)!==JSON.stringify(snapshot.borders)||row.event!==snapshot.event||row.chapter!==snapshot.chapter)
      throw Error('统计索引与结榜数据冲突');
    stats.push(row);boardStats.delete(key);
  }
  if(boardStats.size)throw Error('统计索引缺失');
  for(const player of players){
    const p=await doc(player.file);
    checkPlayer(p,player);
    const seen=new Set();
    for(const r of p.records){
      const key=r.event+'-'+r.chapter;
      const entry=scopes.get(key);
      if(!entry||seen.has(key)||entry.s.start!==r.start||entry.s.end!==r.end)throw Error('活动时段冲突');
      seen.add(key);
      const holder=entry.holders.get(p.uid),sample=entry.samples.get(p.uid);
      if(r.rank!==holder?.rank||r.pt!==holder?.pt||r.rounds!==sample?.rounds)throw Error('玩家记录与活动榜单不符');
      const observed=entry.observed.get(p.uid);
      if(r.observed?.[0]!==observed?.rank||r.observed?.[1]!==observed?.pt)throw Error('档案与前百快照不符');
      if(r.frame!==(holder||observed)?.frame||observed&&observed.frame!==r.frame)throw Error('排名饰框不符');
      entry.observed.delete(p.uid);
      cover(r.frame);
      for(const match of [holder,sample,observed])if(match&&(match.name!==r.name||match.face!==r.face))throw Error('玩家展示信息冲突');
      entry.holders.delete(p.uid);entry.samples.delete(p.uid);
      face(r.face);
      if(r.file)checkHistory(await doc(r.file),r);
    }
  }
  for(const {holders,samples,observed} of scopes.values())if(holders.size||samples.size||observed.size)throw Error('缺少玩家档案');
  const queue=[...media];
  // Only large avatar strips need web compression. Preserve alpha for game glyphs.
  await Promise.all(Array.from({length:4},async()=>{
    while(queue.length){
      const file=queue.pop();
      let body=await bytes(file);
      if(faces.has(file)&&body.length>26000){
        const cached=cache&&join(cache,'face-v1-'+file.slice(2));
        const hit=cached&&await readFile(cached).catch(()=>null);
        if(hit?.length&&hit.toString('ascii',8,12)==='WEBP')body=hit;
        else{
          const webp=await sharp(body).webp({quality:88,alphaQuality:100,smartSubsample:true,effort:3}).toBuffer();
          if(webp.length<body.length)body=webp;
          if(cached)await writeFile(cached,body);
        }
      }
      await write(file,body);
    }
  }));
  return {db,indexURL,index,players,stats,total};
}
