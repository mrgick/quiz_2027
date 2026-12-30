// Run Chrome against the actual dist page in a project subdirectory.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';

async function smoke(){
  const frame=document.querySelector('iframe');
  const doc=frame.contentDocument;
  const $=s=>doc.querySelector(s);
  function check(condition,message){if(!condition)throw Error(message)}
  try{
    for(let i=0;i<400 && !$('#loading').hidden;i++) await new Promise(resolve=>setTimeout(resolve,50));
    check($('#loading').hidden && $('#modal').hidden,'Ошибка загрузки');
    const cards=[...doc.querySelectorAll('#board button')];
    check(cards.length===25,'Количество карточек');
    for(const scale of [100,105,110]){
      if(scale!==100)$('#plus').click();
      check($('#percent').textContent===scale+'%','Масштаб');
      for(const b of [...cards,$('#full'),$('#help')]){
        const r=b.getBoundingClientRect();
        check(r.width>0 && r.height>0 && r.left>=0 && r.top>=0 && r.right<=1920.5 && r.bottom<=1080.5,'За краем экрана: '+b.outerHTML.slice(0,120));
      }
    }
    $('#percent').click();
    for(const card of cards){
      card.click();
      const im=$('#photo img');
      await im.decode();
      check(im.naturalWidth===1920 && im.naturalHeight===1080,'Размер JPG');
      check($('#reveal').hidden,'Ответ виден до клика');
      im.click();
      check(!$('#reveal').hidden && $('#reveal strong').textContent,'Нет ответа');
      $('#next').click();
      check($('#play').hidden && card.classList.contains('done'),'Карточка не закрылась');
    }
    check(!$('#modal').hidden && $('h2').textContent.includes('25'),'Финал');
    await fetch('/result',{method:'POST',body:'OK'});
  }catch(e){await fetch('/result',{method:'POST',body:String(e)})}
}
const page=readFileSync('dist/index.html');
const profile=mkdtempSync(join(tmpdir(),'quiz-browser-'));
let finish;
const result=new Promise(resolve=>{finish=resolve});
const server=createServer((req,res)=>{
  if(req.url==='/result' && req.method==='POST'){
    let data='';req.on('data',chunk=>data+=chunk);req.on('end',()=>{res.end();finish(data)});return;
  }
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.url==='/project/')return res.end(page);
  if(req.url==='/')return res.end('<!doctype html><meta charset="utf-8"><iframe width="1920" height="1080" src="/project/"></iframe><script>window.onload='+smoke.toString()+'</script>');
  res.writeHead(404);res.end();
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',[
  '--headless','--disable-gpu','--no-first-run','--disable-dev-shm-usage','--user-data-dir='+profile,
  'http://127.0.0.1:'+server.address().port+'/'
],{stdio:['ignore','ignore','inherit']});
chrome.on('error',e=>finish(String(e)));
const ended=new Promise(resolve=>chrome.on('close',code=>{finish('Chrome closed: '+code);resolve()}));
const timer=setTimeout(()=>finish('Browser test timeout'),60000);
try{
  const report=await result;
  if(report!=='OK')throw Error(report);
  console.log('Chrome: Full HD, zoom and 25 cards OK');
}finally{
  clearTimeout(timer);chrome.kill();server.close();server.closeAllConnections();await ended;
  rmSync(profile,{recursive:true,force:true,maxRetries:4});
}
