import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
const root=resolve('dist');
const port=Number(process.env.PORT||4173);
const types={'.css':'text/css','.js':'text/javascript','.png':'image/png','.html':'text/html','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain','.json':'application/json','.xml':'application/xml'};
const server=createServer(async(req,res)=>{
  try{
    if(!['localhost:'+port,'127.0.0.1:'+port].includes(req.headers.host)||!['GET','HEAD'].includes(req.method)){
      res.writeHead(403);return res.end();
    }
    const url=new URL(req.url,'http://localhost');
    const route=decodeURIComponent(url.pathname);
    let file=resolve(root,'.'+route);
    if(file!==root&&!file.startsWith(root+sep))throw Error();
    const meta=await stat(file).catch(()=>null);
    if(meta?.isDirectory()){
      if(!route.endsWith('/')){
        res.writeHead(308,{location:url.pathname+'/'+url.search});return res.end();
      }
      file=resolve(file,'index.html');
    }else if(!meta?.isFile()){
      file=resolve(root,'404.html');
      res.statusCode=404;
    }
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control',/^\/(app|data)\//.test(route)?'private,max-age=31536000,immutable':'no-cache');
    res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
    res.setHeader('Content-Length',(await stat(file)).size);
    if(req.method==='HEAD')return res.end();
    createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(400);res.end()}
});
server.listen(port,'127.0.0.1',()=>console.log('本机预览 http://127.0.0.1:'+port+'/'));
