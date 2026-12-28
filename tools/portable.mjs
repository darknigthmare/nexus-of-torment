import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const dist = new URL('../dist/',import.meta.url);
const read = file => readFile(new URL(file,dist),'utf8');
const data = async file => {
  const mime = file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : 'image/webp';
  return 'data:'+mime+';base64,'+(await readFile(new URL(file,dist))).toString('base64');
};

// L’édition HTML réunie tient dans un seul fichier sans serveur ni requête réseau.
const out = new URL('../.qa/portable/',import.meta.url);
await mkdir(out,{recursive:true});
const version = JSON.parse(await read('version.json')).version;
const target = new URL('Nexus-of-Torment-'+version+'.html',out);
let html = (await read('index.html')).replace('  <link rel="manifest" href="manifest.webmanifest">','');
html = html.replace('icons/nexus-icon.svg',await data('icons/nexus-icon.svg'));
let css = await read('styles.css');
for (const [,file] of css.matchAll(/url\('(assets\/[\w.-]+)'\)/g)) {
  css = css.replaceAll(file,await data(file));
}
html = html.replace('<link rel="stylesheet" href="styles.css">',()=>'<style>'+css+'</style>');
const textures = {};
for (const name of ['iron','sutures','grate','receiver','membrane','ivory','hide','weave']){
  textures[name]=await data('assets/'+name+'.webp');
  textures[name+'-relief']=await data('assets/'+name+'-relief.png');
}
for (const [tag,file] of html.matchAll(/<script src="(src\/[\w./-]+\.js)"><\/script>/g)) {
  const js = await read(file);
  assert.doesNotMatch(js,/<\/script/i);
  const local = file==='src/core/engine.js' ? 'window.NT.portableTextures='+JSON.stringify(textures)+';\n' : '';
  html = html.replace(tag,()=>'<script>\n'+local+js+'\n</script>');
}
assert.doesNotMatch(html,/<script src=|<link rel="(?:manifest|stylesheet)"|url\('assets\//);
const license = await read('LICENSE');
html = html.replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+license+'\n-->');
await writeFile(target,html);
console.log('HTML autonome',fileURLToPath(target),Buffer.byteLength(html),'octets');

const browser = await chromium.launch({
  executablePath:process.env.NEXUS_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true, args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist',
    ...(process.env.NEXUS_QA_SOFTWARE_RENDERER==='1'?['--use-gl=angle','--use-angle=swiftshader']:[])]
});
try {
  for (const [file,packed] of [[new URL('index.html',dist),false],[target,true]]) {
    const page=await browser.newPage({offline:true});
    const errors=[], requests=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',req=>{if (/^https?:/.test(req.url())) requests.push(req.url());});
    await page.goto(file.href);
    await page.waitForFunction(()=>window.nexusGame?.state==='menu');
    if (packed) {
      const decoded = await page.evaluate(async () => {
        const sources = new Set();
        for (const rule of document.styleSheets[0].cssRules) {
          const src = rule.style?.backgroundImage.match(/data:image\/[\w+]+;base64,[a-zA-Z0-9+/=]+/)?.[0];
          if (src) sources.add(src);
        }
        for (const src of sources) {
          const img = new Image();
          img.src = src;
          await img.decode();
        }
        return sources.size;
      });
      assert.equal(decoded,10,'Affiche et neuf planches décodables');
    }
    await page.locator('#start-button').click();
    for (const [sector,surface] of [['sanctum','iron'],['nave','sutures'],['ossuary','grate'],['chapel','sutures'],['works','grate'],['gallery','grate'],['heart','iron']]) {
      await page.evaluate(id=>window.nexusGame.arena.setSector(id),sector);
      if (packed) await page.waitForFunction(name=>{
        const r=window.nexusGame.renderer;
        return r.sectorSurface===name && r.ironReady && r.receiverReady && r.membraneReady && r.ivoryReady && r.reliefReady;
      },surface);
      assert.equal(await page.evaluate(()=>{
        const g=window.nexusGame;
        return g.state!=='menu' && g.renderer.gl.getError()===0;
      }),true);
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    await page.close();
    console.log('OK  Lancement hors ligne dans Chrome · '+(packed?'HTML autonome et huit matières et leurs cartes de relief':'index local et matières de secours'));
  }
} finally { await browser.close(); }
