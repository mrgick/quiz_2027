import {readFileSync, readdirSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {Script} from 'node:vm';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));

const read = name => readFileSync('src/' + name, 'utf8');
const packs = ['anime','games','winter','board','rebus'];
const names = packs.flatMap(pack => [100,200,300,400,500].map(points => pack+'-'+points+'.jpg'));
assert.deepEqual(readdirSync('src/img').sort(), [...names].sort(), 'Нужны ровно 25 JPG');

function jpg(path) {
  const b = readFileSync('src/'+path);
  assert.equal(b.readUInt16BE(0),0xffd8,path);
  assert.equal(b.readUInt16BE(b.length-2),0xffd9,path);
  let p = 2;
  while (p+9 < b.length && b[p]===255) {
    const tag = b[p+1];
    if (tag===0xc0) {
      assert.equal(b.readUInt16BE(p+5),1080,path);
      assert.equal(b.readUInt16BE(p+7),1920,path);
      return 'data:image/jpeg;base64,'+b.toString('base64');
    }
    const size = b.readUInt16BE(p+2);
    if (size<2 || tag===0xda) break;
    p += size+2;
  }
  throw Error('Нужен обычный JPEG 1920×1080: '+path);
}

function replace(text, pattern, replacement) {
  assert.equal(text.split(pattern).length,2,'Проверьте шаблон: '+pattern);
  return text.replace(pattern,()=>replacement);
}
const images = Object.fromEntries(names.map(n=>[n.slice(0,-4),jpg('img/'+n)]));
const css = replace(read('style.css'),'url(sky.jpg)','url('+jpg('sky.jpg')+')').trim().replace(/\n/g,'');
const js = replace(read('game.js'),"return 'img/' + n + '.jpg';",'return embedded[n];');
const code = 'var embedded='+JSON.stringify(images)+';\n'+js;
new Script(code);
let page=replace(read('index.html'),'<link rel="stylesheet" href="style.css">','<style>'+css+'</style>');
page=replace(page,'<script src="game.js"></script>','<script>'+code+'</script>');
assert.ok(Buffer.byteLength(page)<10_000_000,'Сборка превысила 10 МБ');
rmSync('dist',{recursive:true,force:true});
mkdirSync('dist');
writeFileSync('dist/index.html',page);
console.log('Full HD, 25 JPG, '+(Buffer.byteLength(page)/1e6).toFixed(2)+' MB');
