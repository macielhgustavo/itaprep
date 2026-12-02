import { readFile } from 'node:fs/promises';
import { loadPublished } from '../acervo.mjs';
import { catalogIndex,metadata } from '../learning.mjs';

const originalFetch=globalThis.fetch;
let catalog;
try {
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  catalog=await loadPublished();
} finally {
  globalThis.fetch=originalFetch;
}

const {data,questions}=catalog;
const index=catalogIndex(data.groups);
const lessons=[...index.values()];
const videos=lessons.filter(({lesson})=>lesson.video);
const native=lessons.filter(({lesson})=>lesson.hosted);
const distribution={};
for (const question of questions) {
  const row=metadata(question,index);
  distribution[row.subject] ??= Array(6).fill(0);
  distribution[row.subject][row.level-1]++;
}

if (process.argv.includes('--media')) {
  console.log('aula\tdisciplina\tmódulo\treferência\tconfirmação');
  for (const {group,lesson} of lessons) {
    console.log([lesson.key,group.section,group.title,lesson.hosted?'local ao deploy':lesson.video?'Drive':'ausente','reprodução não verificada'].join('\t'));
  }
} else console.log(JSON.stringify({
  modules:data.groups.length, lessons:lessons.length, driveReferences:videos.length,
  distinctDriveReferences:new Set(videos.map(({lesson})=>lesson.video)).size, hostedReferences:native.length,
  apostilas:Object.fromEntries(data.documents.map(group=>[group.area,group.items.length])),
  questions:questions.length, disciplineByLevel:distribution,
  authored:questions.filter(row=>/autoral/i.test(row.origem)).length,
  identifiedInBbf:questions.filter(row=>/identificada no bbf/i.test(row.origem)).length,
  itaReference:questions.filter(row=>metadata(row,index).reference==='ITA').length,
  exactTextDuplicates:questions.length-new Set(questions.map(row=>row.enunciado.trim().toLocaleLowerCase('pt-BR'))).size,
},null,2));
