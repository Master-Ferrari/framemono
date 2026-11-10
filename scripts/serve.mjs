import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.gif':'image/gif'};
const server=http.createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+(pathname==='/'?'/demo/index.html':pathname));
    if(!file.startsWith(root)||path.relative(root,file).split(path.sep).some(part=>part.startsWith('.'))){res.writeHead(403).end();return;}
    const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]??'application/octet-stream','cache-control':'no-store'});res.end(data);
  }catch{res.writeHead(404).end('not found');}
});
server.listen(Number(process.env.PORT??4178),'127.0.0.1',()=>console.log('framemono: http://127.0.0.1:'+server.address().port));
