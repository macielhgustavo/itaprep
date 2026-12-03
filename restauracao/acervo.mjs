import { guidedQuestions } from './intelligence/guided/trails.mjs';
import { buildCatalog, checkedQuestions, normalize } from './model.mjs';
import { buildPractice } from './treino.mjs';
import { buildExpandedPractice } from './treino-ampliado.mjs';
import { buildProgression } from './treino-progresso.mjs';

const sections = ['matematica','fisica','quimica','bonus'];
const fields = ['modules','lists','summaries','media'];
const build = source => source?buildCatalog(source.modules,source.lists,source.summaries,source.media):{groups:[],documents:[]};

export async function loadPublished() {
  const shards = await Promise.all(sections.map(async name=>{
    const response=await fetch(new URL('./acervo/'+name+'.json',import.meta.url));
    if (!response.ok) throw Error('O acervo publicado está temporariamente indisponível.');
    return response.json();
  }));
  const source=Object.fromEntries(fields.map(field=>[field,shards.flatMap(shard=>shard[field]||[])]));
  const data=build(source);
  const keys=new Set(data.groups.flatMap(group=>group.items.map(item=>item.key)));
  const questions=checkedQuestions({versao:1,questoes:[
    ...shards.flatMap(shard=>shard.questoes||[]),
    ...buildPractice(data.groups),
    ...buildExpandedPractice(data.groups),
    ...buildProgression(data.groups),
    ...guidedQuestions.filter(question=>keys.has(question.aula)),
  ]},keys);
  return {source,data,questions};
}

export function mergedCatalog(published, source) {
  const local=build(source);
  const groups=new Map(published.groups.map(group=>[group.id,group]));
  const documents=new Map(published.documents.map(group=>[group.area,group]));
  for (const group of local.groups) {
    const inherited=groups.get(group.id);
    if (!inherited) { groups.set(group.id,group); continue; }
    const items=new Map(inherited.items.map(item=>[item.key,item]));
    for (const lesson of group.items) {
      const original=items.get(lesson.key);
      if (!original) { items.set(lesson.key,lesson); continue; }
      items.set(lesson.key,{...original,video:original.video||lesson.video,source:original.source||lesson.source,
        filename:original.filename||lesson.filename,hosted:original.hosted||lesson.hosted});
    }
    groups.set(group.id,{...inherited,items:[...items.values()]});
  }
  for (const section of local.documents) {
    const items=new Map((documents.get(section.area)?.items||[]).map(item=>[item.href,item]));
    for (const item of section.items) items.set(item.href,item);
    documents.set(section.area,{...section,items:[...items.values()]});
  }
  return {groups:[...groups.values()],documents:[...documents.values()]};
}

export function mergedQuestions(published, local) {
  const ids=new Map([...published,...local].map(question=>[question.id,question]));
  const fingerprints=new Set();
  return [...ids.values()].filter(question=>{
    const clean=value=>normalize(value.trim().replace(/\s+/g,' '));
    const fingerprint=JSON.stringify([question.aula,clean(question.enunciado),question.alternativas.map(clean).sort()]);
    if (fingerprints.has(fingerprint)) return false;
    fingerprints.add(fingerprint);
    return true;
  });
}
