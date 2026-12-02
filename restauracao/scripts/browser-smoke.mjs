import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const runtime = process.env.BBF_TEST_NODE_MODULES || process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const require = createRequire(import.meta.url);
const { chromium } = runtime ? require(resolve(runtime,'playwright')) : require('playwright');
const chromePath = process.env.BBF_CHROMIUM;
const screenshots = process.env.BBF_SCREENSHOTS;
const localVideo = process.env.BBF_TEST_VIDEO;
const app = new URL('../', import.meta.url);
const config = JSON.parse(await readFile(new URL('vercel.json',app),'utf8'));
const headers = Object.fromEntries(config.headers[0].headers.map(({key,value})=>[key,value]));
const contentTypes={mjs:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json; charset=utf-8'};

const server = createServer(async (req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const article=path==='/'?'/index.html':path;
  if (!/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+$/i.test(article)) { res.writeHead(404).end(); return; }
  try {
    const contents=await readFile(new URL(article.slice(1),app));
    res.writeHead(200,{...headers,'Content-Type':contentTypes[article.split('.').at(-1)] ?? 'application/octet-stream'}).end(contents);
  } catch {
    res.writeHead(404,headers).end();
  }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
let browser;
try {
  if (screenshots) await mkdir(screenshots,{recursive:true});
  browser=await chromium.launch({executablePath:chromePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const context=await browser.newContext({viewport:{width:1440,height:1000},colorScheme:'light'});
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  await page.route('https://drive.google.com/**',route=>route.abort());
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const heading=title=>page.getByRole('heading',{name:title,exact:true,level:1}).waitFor();
  const go=async route=>{
    await page.getByRole('navigation').getByRole('link',{name:route,exact:true}).click();
    await heading(route);
  };
  const shot=name=>screenshots?page.screenshot({path:resolve(screenshots,name+'.png'),animations:'disabled'}):null;
  await page.goto(url);
  await heading('Visão geral');
  await shot('visao-geral');
  await go('Cronograma');
  await page.getByRole('button',{name:'Nova atividade'}).click();
  await page.getByLabel('Título').fill('Treino de integração');
  await page.getByRole('button',{name:'Salvar atividade'}).click();
  await page.getByText('Treino de integração',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Editar Treino de integração'}).click();
  await page.getByLabel('Duração em minutos').fill('25');
  await page.getByRole('button',{name:'Salvar atividade'}).click();
  await page.getByRole('button',{name:'Concluir Treino de integração'}).click();
  await page.getByRole('button',{name:'Disponibilidade e metas'}).click();
  for(const day of ['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo']) await page.getByLabel(day,{exact:true}).fill('35');
  await page.getByLabel('Objetivo').selectOption('ITA / IME');
  await page.getByLabel('Meta semanal em minutos').fill('175');
  await page.getByRole('button',{name:'Salvar preferências'}).click();
  await page.getByRole('button',{name:'Planejar 7 dias'}).click();
  await page.getByText('Planejamento dos próximos sete dias atualizado.').waitFor();
  await page.getByRole('button',{name:'Mês',exact:true}).click();
  assert.ok(await page.locator('[data-day]').count()>=28);
  await page.getByRole('button',{name:'Semana',exact:true}).click();
  await shot('cronograma');
  await go('Questões');
  assert.match(await page.locator('.question-count').textContent(),/1266/);
  await page.getByLabel('Dificuldade').selectOption('6');
  assert.ok(await page.locator('form[data-question]').count()>0);
  const first=page.locator('form[data-question]').first();
  await first.getByRole('button',{name:'Favoritar'}).click();
  await first.getByRole('button',{name:'Favoritada'}).waitFor();
  await first.getByRole('radio').first().check();
  await first.getByRole('button',{name:'Corrigir'}).click();
  assert.match(await first.locator('.answer strong').textContent(),/Gabarito/);
  await first.getByRole('button',{name:'Revisar depois'}).click();
  await page.getByText('Questão adicionada à fila de revisão.').waitFor();
  await page.getByLabel('Andamento').selectOption('favorites');
  assert.equal(await page.locator('form[data-question]').count(),1);
  await shot('questao');
  await go('Revisões');
  await page.getByText('Mostrar gabarito e avaliar lembrança').click();
  await page.getByRole('button',{name:'Bom',exact:true}).click();
  await page.getByText('Revisão registrada.').waitFor();
  await go('Simulados');
  await page.getByLabel('Questões',{exact:true}).fill('2');
  await page.getByRole('button',{name:'Iniciar simulado'}).click();
  await heading('Simulado em andamento');
  await page.locator('#exam-answer').getByRole('radio').first().check();
  await page.getByRole('button',{name:'Salvar resposta'}).click();
  await page.getByText('1 de 2 respondidas').waitFor().catch(async error=>{
    console.error('Status:',await page.locator('#status').textContent(),'View:',(await page.locator('#view').innerText()).slice(0,1500));
    throw error;
  });
  await page.reload();
  await heading('Simulado em andamento');
  await page.getByText('1 de 2 respondidas').waitFor();
  await page.getByRole('button',{name:'Finalizar simulado'}).click();
  await page.getByRole('button',{name:'Confirmar entrega'}).click();
  await page.getByRole('heading',{name:'Resultado do simulado'}).waitFor();
  await page.getByText('Conferir gabaritos e resoluções').click();
  await page.getByText(/em branco/).waitFor();
  await go('Desempenho');
  await page.getByRole('heading',{name:'Domínio estimado por assunto'}).waitFor();
  await go('Aulas');
  await page.getByRole('button',{name:/Matemática do zero/}).click();
  await page.locator('iframe.video').waitFor();
  assert.match(await page.locator('iframe.video').getAttribute('src'),/^https:\/\/drive\.google\.com\/file\/d\//);
  if (localVideo) {
    await page.locator('#video-file').setInputFiles(localVideo);
    await page.waitForFunction(()=>document.querySelector('video')?.readyState>=1);
    await page.locator('video').evaluate(video=>{ video.currentTime=3; });
    await page.waitForTimeout(350);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>=2.8);
    await page.locator('video').evaluate(video=>video.play());
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>3.15);
    await page.locator('video').evaluate(video=>video.pause());
  }
  await page.getByRole('button',{name:'Marcar como concluída'}).click();
  await page.getByRole('button',{name:'Concluída',exact:true}).waitFor();
  await go('Apostilas');
  await page.getByRole('link',{name:'Adição e subtração de arcos',exact:true}).waitFor();
  await go('Meu acervo');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Exportar progresso'}).click()]);
  const exported=await download.path();
  const payload=JSON.parse(await readFile(exported,'utf8'));
  assert.equal(payload.study.exams.length,1);
  assert.equal(payload.study.attempts.length,2);
  assert.equal(Object.values(payload.progress).filter(Boolean).length,1);
  await page.locator('#import-study').setInputFiles({name:'progresso-bbf.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
  await page.getByText('Progresso importado e mesclado.').waitFor();
  await page.reload();
  await heading('Meu acervo');
  assert.deepEqual(errors,[]);

  const mobile=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,colorScheme:'dark'});
  const device=await mobile.newPage();
  await device.goto(url+'#questoes');
  await device.getByRole('heading',{name:'Questões',exact:true,level:1}).waitFor();
  assert.ok(await device.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await device.getByRole('button',{name:'Abrir menu'}).click();
  await device.getByRole('navigation').getByRole('link',{name:'Simulados'}).click();
  await device.getByRole('heading',{name:'Simulados',exact:true,level:1}).waitFor();
  assert.ok(await device.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  if(screenshots) await device.screenshot({path:resolve(screenshots,'mobile-escuro.png'),animations:'disabled'});
  console.log('Chromium: nove rotas, cronograma, questão, revisão, simulado, aula, exportação/importação, player e tela mobile.');
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
