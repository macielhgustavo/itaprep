const name='bbf-intelligence-1-1';
const assets=new Set([
  '/',
  '/acervo.mjs',
  '/acervo/bonus.json',
  '/acervo/fisica.json',
  '/acervo/matematica.json',
  '/acervo/quimica.json',
  '/app.mjs',
  '/assets/geist-latin.woff2',
  '/calendar.mjs',
  '/design.mjs',
  '/desk.mjs',
  '/extras.mjs',
  '/guided.css',
  '/intelligence.css',
  '/intelligence/adaptive/select.mjs',
  '/intelligence/assessment/objectives.mjs',
  '/intelligence/assessment/templates.mjs',
  '/intelligence/core/config.mjs',
  '/intelligence/core/engine.mjs',
  '/intelligence/core/provider.mjs',
  '/intelligence/diagnostic/probe.mjs',
  '/intelligence/forecasting/scenarios.mjs',
  '/intelligence/guided/session.mjs',
  '/intelligence/guided/trails.mjs',
  '/intelligence/guided/view.mjs',
  '/intelligence/knowledge/graph.mjs',
  '/intelligence/mastery/model.mjs',
  '/intelligence/memory/fsrs.mjs',
  '/intelligence/memory/vendor/fsrs-6.0.1.mjs',
  '/intelligence/persistence/events.mjs',
  '/intelligence/persistence/sync.mjs',
  '/intelligence/planning/bridge.mjs',
  '/intelligence/recommendations/next.mjs',
  '/intelligence/view.mjs',
  '/learning.mjs',
  '/math.mjs',
  '/model.mjs',
  '/planner-controller.mjs',
  '/planner-view.mjs',
  '/planner.mjs',
  '/portable.mjs',
  '/studio.css',
  '/study.mjs',
  '/styles.css',
  '/treino-ampliado.mjs',
  '/treino-progresso.mjs',
  '/treino.mjs',
  '/ui.mjs',
]);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(name).then(cache=>cache.addAll([...assets])).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('bbf-intelligence-')&&key!==name).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||url.search||!assets.has(url.pathname)) return;
  // Serve one coherent release until a new service worker finishes installing.
  event.respondWith(caches.open(name).then(async cache=>await cache.match(url.pathname)??fetch(event.request)));
});
