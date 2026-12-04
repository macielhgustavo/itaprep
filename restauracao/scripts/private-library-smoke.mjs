import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { approve, ingest } from '../content-engine/inventory.mjs';
import { makeServer } from '../content-engine/server.mjs';

const require=createRequire(import.meta.url);
const runtime=process.env.BBF_TEST_NODE_MODULES;
const {chromium}=runtime?require(resolve(runtime,'playwright')):require('playwright');
const root=await mkdtemp(join(tmpdir(),'bbf-private-smoke-'));
let server, browser;
try {
  const sources=join(root,'source'), store=join(root,'store');
  await mkdir(sources);
  await promisify(execFile)('ffmpeg',['-loglevel','error','-f','lavfi','-i','color=c=teal:s=320x180:r=12:d=8','-c:v','libvpx-vp9',join(sources,'Aula 01 - Trigonometria.webm')]);
  const [asset]=await ingest(sources,store,{permission:'proprio',course:'Biblioteca de teste',teacher:'Professor de teste'});
  await approve(store,asset.id,{node:'mat.geo.trigonometria'});
  const app=await makeServer(store);
  server=app.server;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.BBF_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const mobile of [false,true]) {
    const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
    const page=await context.newPage();
    page.setDefaultTimeout(6500);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin);
    await page.getByRole('heading',{name:'Biblioteca privada do BBF'}).waitFor();
    await page.getByLabel('Código de acesso').fill(app.code);
    await page.getByRole('button',{name:'Entrar'}).click();
    await page.getByRole('heading',{name:'Visão geral',level:1}).waitFor().catch(async error=>{
      console.error(await page.title(),(await page.locator('body').innerText()).slice(0,350),errors);
      throw error;
    });
    await page.goto(origin+'/#curriculo/assunto/mat.geo.trigonometria');
    await page.getByRole('link',{name:'Assistir aula'}).click();
    const video=page.locator('video');
    await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2);
    assert.equal(await video.evaluate(media=>Math.floor(media.duration)),8);
    await video.evaluate(async media=>{await media.play();});
    await page.waitForFunction(()=>document.querySelector('video').currentTime>0.25);
    await video.evaluate(media=>{media.currentTime=3;media.pause();});
    await page.getByRole('button',{name:'Marcar este instante'}).click();
    await page.getByText('Marcador salvo neste dispositivo.').waitFor();
    await page.getByText('Anotações e marcadores',{exact:true}).click();
    await page.getByRole('textbox',{name:'Anotações da aula'}).fill('Teste de persistência offline do dispositivo.');
    await page.getByRole('textbox',{name:'Anotações da aula'}).press('Tab');
    await page.getByRole('combobox',{name:'Velocidade de reprodução'}).selectOption('1.5');
    assert.equal(await video.evaluate(media=>media.playbackRate),1.5);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>=2.8);
    await page.getByText('Anotações e marcadores',{exact:true}).click();
    assert.match(await page.getByRole('textbox',{name:'Anotações da aula'}).inputValue(),/persistência/);
    assert.equal(await page.getByRole('button',{name:'Ir a 0:03'}).count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    await context.close();
  }
  console.log('Chromium desktop e mobile emulado: acesso privado, catálogo vinculado, reprodução, velocidade, marcação e retomada.');
} finally {
  await browser?.close();
  if(server) await new Promise(resolve=>server.close(resolve));
  await rm(root,{force:true,recursive:true});
}
