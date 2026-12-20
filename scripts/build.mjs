import {build} from 'esbuild';
import {mkdir,readFile,writeFile,rm,rename,stat,readdir} from 'node:fs/promises';
import {join,resolve,basename,dirname} from 'node:path';
import {stage} from './data.mjs';
import {themePlugin} from './theme.mjs';
import {parseArgs} from 'node:util';
const {values:{data}}=parseArgs({options:{data:{type:'string',default:process.env.ARCHIVE_DATA}}});
if(!data)throw Error('请通过 --data 指定 DaveBot 生成的公开数据目录');
const out=resolve('.cache/build-'+process.pid+'-'+Date.now());
const domain='https://archives.raivex.xyz';
const brand='DaveBot Archives';
const escaped=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const output=async(file,body)=>{const path=join(out,file);await mkdir(dirname(path),{recursive:true});await writeFile(path,body)};
await mkdir(out,{recursive:true});
const {db,indexURL,index,total}=await stage(data,out,{cache:resolve('.cache/media')});
const result=await build({
  entryPoints:{main:'src/main.js',styles:'src/styles.css'},outdir:join(out,'app'),bundle:true,format:'esm',
  loader:{'.webp':'file'},assetNames:'[name]-[hash]',publicPath:'/app/',
  splitting:true,entryNames:'[name]-[hash]',chunkNames:'part-[hash]',target:['safari16','chrome110','firefox115'],
  plugins:[themePlugin],metafile:true,minify:true,legalComments:'eof',charset:'utf8',logLevel:'warning'
});
const fileEntry=key=>'/app/'+basename(Object.entries(result.metafile.outputs).find(([,x])=>x.entryPoint===key)[0]);
const js=fileEntry('src/main.js'),css=fileEntry('src/styles.css');
const links=[];
const logo='/data/'+db.common.brand;
function navList(){
  return db.events.map(e=>'<li><a href="/events/'+e.id+'/">'+escaped(e.title)+'</a></li>').join('');
}
async function shell(path,title,description,art,privatePage=false){
  if(!privatePage)links.push(domain+path);
  const full=escaped(title?title+' · '+brand:brand+' · 世界计划国服活动档案');
  const img=art?'/data/'+art:logo;
  const noindex=privatePage?'<meta name="robots" content="noindex,nofollow,noarchive">':
    '<link rel="canonical" href="'+domain+path+'">';
  await output(path.endsWith('/')?path+'index.html':path,'<!doctype html>\n<html lang="zh-CN"><head>'+
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+
    '<meta name="color-scheme" content="light dark"><meta name="referrer" content="no-referrer">'+
    '<meta name="game-font" content="/data/'+db.common.font+'"><meta name="archive-index" content="'+indexURL+'"><meta name="description" content="'+escaped(description)+'">'+noindex+
    '<title>'+full+'</title><meta property="og:title" content="'+full+'"><meta property="og:type" content="website">'+
    '<meta property="og:description" content="'+escaped(description)+'"><meta property="og:image" content="'+domain+img+'">'+
    '<link rel="icon" type="image/webp" href="'+logo+'"><link rel="stylesheet" href="'+css+'">'+
    '<link rel="preload" href="'+indexURL+'" as="fetch" crossorigin="anonymous">'+
    (art?'<link rel="preload" href="'+img+'" as="image">':'')+
    '<script>try{const t=localStorage.getItem("archive-theme");if(["light","dark"].includes(t))document.documentElement.dataset.theme=t}catch{}</script>'+
    '<script type="module" src="'+js+'"></script></head><body><div id="app"><div class="boot" aria-label="正在打开档案"></div></div>'+
    '<noscript><h1>'+full+'</h1><p>'+escaped(description)+'</p><p>请启用 JavaScript 查看活动记录和可视化图表。</p>'+
    (path==='/'?'<ul>'+navList()+'</ul>':'<a href="/">返回活动画廊</a>')+'</noscript>'+
    '<div id="notices" role="status" aria-live="polite"></div></body></html>');
}
await shell('/','','国服历届活动画廊，按活动名称、年份、组合与类型浏览。',db.events[0].hero);
await shell('/players/','玩家查询','按游戏 UID、昵称或历史昵称查询公开记录。',null,true);
await shell('/player/','玩家档案','历届活动中的个人档案。',null,true);
await shell('/record/','玩家活动记录','本期周回热力图、积分与名次趋势。',null,true);
await shell('/stats/','历届统计','国服历届最终榜线、同组合活动对比及各档历史纪录。');
await shell('/about/','关于本站','档案收录范围、数据来源与纠错说明。');
await shell('/404.html','未找到页面','该页面不存在。',null,true);
for(const e of db.events){
  await shell('/events/'+e.id+'/',e.title,'国服活动 #'+e.id+' · '+db.common.units[e.unit]+' · '+db.common.types[e.kind]+' · 活动资料、最终榜线和历史统计。',e.hero);
}
await output('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+links.map(url=>'<url><loc>'+url+'</loc></url>').join('')+'</urlset>');
await output('robots.txt','User-agent: *\nAllow: /\nSitemap: '+domain+'/sitemap.xml\n');
await output('.nojekyll','');
await output('CNAME','archives.raivex.xyz\n');
await output('version.json',JSON.stringify({generation:index}));
const notices=await Promise.all(['lucide','lit-html','html2canvas-pro'].map(async mod=>mod+'\n'+await readFile('node_modules/'+mod+'/LICENSE','utf8')));
await output('THIRD_PARTY.txt',notices.join('\n\n'));
async function size(d){
  let n=0;
  for(const f of await readdir(d,{withFileTypes:true})){
    const p=join(d,f.name);
    n+=f.isDirectory()?await size(p):(await stat(p)).size;
  }
  return n;
}
const bytes=await size(out);
if(bytes>=970000000)throw Error('网站体积超过 Pages 发布预算');
const saved=out+'-old';
const prev=await stat('dist').catch(e=>{if(e.code!=='ENOENT')throw e});
if(prev)await rename('dist',saved);
try{await rename(out,'dist')}catch(error){if(prev)await rename(saved,'dist');throw error}
if(prev)await rm(saved,{recursive:true,force:true});
console.log('DaveBot Archives · '+db.events.length+' 期 · '+db.playerCount+' 名玩家 · '+(bytes/1048576).toFixed(2)+' MiB，含数据 '+(total/1048576).toFixed(2)+' MiB');
