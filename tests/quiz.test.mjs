import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const page=readFileSync('dist/index.html','utf8');
const script=new Script(page.split('<script>')[1].split('</script>')[0]);
const expected='Атака титанов|Стальной алхимик|Магическая битва|Сейлор Мун|Тетрадь смерти|Minecraft|Genshin Impact|Valheim|Clair Obscur: Expedition 33|Dota 2|Один дома|Зима в Простоквашино|Шрек Мороз, зелёный нос|Coca-Cola|Ну, погоди!|Дженга|Взрывные котята|Шакал|Катан (Колонизаторы)|Настольная ролевая игра (НРИ)|Китай|Парус|Банкрот|Полоса|Барсук'.split('|');
const paths=['anime','games','winter','board','rebus'].flatMap(p=>[1,2,3,4,5].map(n=>p+'-'+n+'00.jpg'));

function start(store,broken=-1){
  const dom={}, requests=[];
  function element(tag){
    return {tagName:tag.toUpperCase(),children:[],style:{},
      setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
      appendChild(el){this.children.push(el);this.firstChild=this.children[0]},
      set innerHTML(v){this.html=v;this.children=[];this.firstChild=null},
      focus(){document.activeElement=this;this.onfocus?.()},
      click(){this.onclick?.({target:this})}
    };
  }
  const $=s=>dom[s]??=element(s.startsWith('#')?'button':'div');
  const document={body:element('body'),querySelector:$,createElement:element,addEventListener(k,f){this[k]=f}};
  const window={innerWidth:1920,innerHeight:1080,addEventListener(){}};
  class Image {constructor(){requests.push(this);this.style={};this.naturalWidth=1920;this.naturalHeight=1080}}
  const localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  script.runInNewContext({document,window,Image,localStorage,Promise:undefined,Map:undefined,Set:undefined},{timeout:5000});
  assert.equal(requests.length,3);
  for(let i=0;i<25;i++) requests[i][i===broken?'onerror':'onload']();
  assert.equal($('#loading progress').value,25);
  assert.ok($('#loading').hidden);
  const cells=$('#board').children.flatMap(row=>row.children.slice(1));
  assert.equal(cells.length,25);
  const key=keyCode=>document.keydown({keyCode,preventDefault(){}});
  return {$,cells,key,requests};
}
test('Автономная сборка без внешних ресурсов',()=>{
  assert.equal(page.match(/data:image\/jpeg;base64,/g).length,26);
  assert.doesNotMatch(page,/<script src|<link rel="stylesheet"|https?:\/\//);
  assert.ok(Buffer.byteLength(page)<10_000_000);
});
test('25 картинок, все ответы, финал и повторная партия без хранилища',()=>{
  const {$,cells,key,requests}=start();
  cells.forEach((b,i)=>{
    b.click();
    assert.ok($('#reveal').hidden);
    assert.equal($('#photo').firstChild.src,'data:image/jpeg;base64,'+readFileSync('src/img/'+paths[i],'base64'),paths[i]);
    key(32);assert.equal($('#reveal strong').textContent,expected[i]);
    key(13);assert.ok($('#play').hidden);assert.equal(b.className,'done');
  });
  assert.equal(requests.length,25);
  assert.match($('h2').textContent,/25/);
  key(39);key(13);
  assert.equal($('#counter').textContent,'Сыграно 0 из 25');
});
test('Стрелки, OK и отмена на разных пультах',()=>{
  const {key,$}=start();
  key(40);key(39);
  for(const back of [461,10009,27,8]){
    key(13);assert.match($('#tag').textContent,/Игры.*200/);key(back);
    assert.ok($('#play').hidden);assert.equal($('#counter').textContent,'Сыграно 0 из 25');
  }
  key(13);key(13);assert.equal($('#reveal strong').textContent,'Genshin Impact');
});
test('Сохранение, границы масштаба и возврат карточки',()=>{
  const store=new Map(),g=start(store);
  g.cells[0].click();g.key(13);g.key(13);
  for(let i=0;i<10;i++)g.key(107);
  const {$,cells,key}=start(store);
  assert.equal($('#percent').textContent,'110%');assert.equal(cells[0].className,'done');
  cells[0].click();key(39);key(13);assert.equal(cells[0].className,'');
  for(let i=0;i<10;i++)key(109);
  assert.equal($('#percent').textContent,'70%');key(48);assert.equal($('#percent').textContent,'100%');
});
test('Повреждённая фотография не блокирует остальные вопросы',()=>{
  const {$,key,cells}=start(new Map(),2);
  assert.match($('#info').textContent,/anime-300/);key(13);cells[2].click();
  assert.equal($('h2').textContent,'Нет картинки');key(13);cells[1].click();key(13);
  assert.equal($('#reveal strong').textContent,expected[1]);
});
