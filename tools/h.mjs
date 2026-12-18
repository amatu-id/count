// harness: static server + headless Chrome; page has helper functions to run the workers on lab images
import http from 'http'; import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright-core';
export const APP=process.env.HOME+'/Databased Claude/count', LAB=process.env.LAB||process.cwd();
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png'};
export async function start(opt={}){
  const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=u.startsWith('/lab/')?LAB+u.slice(4):APP+(u.startsWith('/count/')?u.slice(6):u);if(f.endsWith('/'))f+='index.html';
    if(u==='/blank'){r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><body>')}
    fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','content-length':b.length,'cache-control':'no-store'});r.end(b)})}).listen(0,'127.0.0.1');
  await new Promise(r=>srv.on('listening',r)); const base='http://127.0.0.1:'+srv.address().port;
  const br=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-device-for-media-stream','--enable-unsafe-webgpu','--enable-features=WebGPU','--use-angle=metal','--use-fake-ui-for-media-stream',...(opt.args||[])]});
  const ctx=await br.newContext(opt.ctx||{}); const p=await ctx.newPage(); p.on('console',m=>{if(m.type()!=='debug'&&!/favicon/.test(m.text()))console.log('  ['+m.type()+']',m.text().slice(0,400))}); p.on('pageerror',e=>console.log('  [pageerror]',e.message));
  return {base,br,ctx,p,stop:async()=>{await br.close();srv.close()}};
}
export const HELP=()=>{
  window.mk=(u,t)=>{const w=new Worker(u,t),m=new Map();let n=0;w.onmessage=e=>{const d=e.data;if(d.load!=null)return;const f=m.get(d.id);m.delete(d.id);d.error?f[1](Error(d.error)):f[0](d)};w.onerror=e=>console.error('worker',e.message);return (o,tr)=>new Promise((a,b)=>{const id=++n;m.set(id,[a,b]);w.postMessage({id,...o},tr||[])})};
  window.img=async(u,max,wh)=>{const b=await createImageBitmap(await(await fetch(u)).blob());let k=max?Math.min(1,max/Math.max(b.width,b.height)):1;const c=document.createElement('canvas');c.width=wh?wh[0]:Math.round(b.width*k);c.height=wh?wh[1]:Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);return c};
  window.px=c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height);return{buf:d.data.buffer,w:c.width,h:c.height}};
  window.jpg=c=>c.toDataURL('image/jpeg',.85).split(',')[1];
};
