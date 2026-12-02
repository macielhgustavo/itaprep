const origin = 'https://app.basicobemfeito.site';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function originalLink(value, prefix) {
  if (typeof value !== 'string' || !value.startsWith(prefix)) throw Error('Rota de origem inválida.');
  const url = new URL(value, origin);
  if (url.origin !== origin || !url.pathname.startsWith(prefix) || url.hash) throw Error('Rota de origem inválida.');
  return url.href;
}

export function driveLink(value) {
  try {
    const url = new URL(value);
    if (url.origin === 'https://drive.google.com' &&
        /^\/file\/d\/[a-zA-Z0-9_-]{8,}\/(preview|view)$/.test(url.pathname)) {
      return url.origin + url.pathname.replace(/\/view$/, '/preview');
    }
  } catch {}
  return null;
}

function hostedAsset(value,prefix,pattern) {
  if (typeof value!=='string' || !value.startsWith(prefix) || !pattern.test(value.slice(prefix.length))) return null;
  return value;
}

export const normalize = value => String(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
const required = (value, label, max = 500) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw Error('Campo inválido: ' + label);
  return value.trim();
};

export function buildCatalog(modules, lists, summaries = [], references = []) {
  if (!Array.isArray(modules) || !Array.isArray(lists) || !Array.isArray(summaries) || !Array.isArray(references)) {
    throw Error('O catálogo precisa dos arquivos JSON de módulos e aulas.');
  }
  const owners = new Map(lists);
  const media = new Map(references.map(row => [row.module + ':' + row.position, row]));
  const used = new Set();
  const lessonKeys = new Set();
  const groups = modules.map(row => {
    const title = required(row.title, 'módulo');
    const href = originalLink(row.path, '/aulas/');
    const id = new URL(href).searchParams.get('module');
    if (!uuid.test(id) || used.has(id)) throw Error('Módulo repetido ou sem ID: ' + title);
    used.add(id);
    const list = owners.get(title);
    if (!Array.isArray(list) || list.length !== row.count) throw Error('Contagem de aulas divergente: ' + title);
    const items = list.map(lesson => {
      const position = required(lesson.position, 'posição', 10);
      if (!/^\d{1,5}$/.test(position)) throw Error('Posição de aula inválida.');
      const key = id + ':' + position;
      if (lessonKeys.has(key)) throw Error('Posição repetida em ' + title);
      lessonKeys.add(key);
      const ref = media.get(title + ':' + position);
      return { key, position, title: required(lesson.title, 'aula'), duration: required(lesson.duration, 'duração exibida'),
        source: ref ? originalLink(ref.path, '/aulas/') : null,
        video: ref?.drive?.map(driveLink).find(Boolean) || null,
        hosted: hostedAsset(ref?.file,'/media/',/^[a-z0-9_-]+\.(mp4|webm)$/i),
        filename: typeof ref?.filename === 'string' ? ref.filename : null };
    });
    return { id, title, section: required(row.section, 'seção'), href, items };
  });
  const documents = summaries.map(row => ({
    area: required(row.area, 'área'), items: row.items.map(item => ({
      title: required(item.title, 'apostila'), href: originalLink(item.path, '/apostilas/'),
      hosted: hostedAsset(item.file,'/materials/',/^[a-z0-9_-]+\.pdf$/i),
    })),
  }));
  return { groups, documents };
}

export function checkedQuestions(input, keys) {
  if (input?.versao !== 1 || !Array.isArray(input.questoes)) throw Error('Use o formato do modelo de questões.');
  const seen = new Set();
  return input.questoes.map(row => {
    const id = required(row.id, 'ID da questão', 120);
    if (seen.has(id) || !keys.has(row.aula)) throw Error('ID repetido ou aula desconhecida na questão ' + id);
    seen.add(id);
    if (!Array.isArray(row.alternativas) || row.alternativas.length < 2 || row.alternativas.length > 6 ||
        !Number.isInteger(row.gabarito) || row.gabarito < 0 || row.gabarito >= row.alternativas.length) {
      throw Error('Alternativas ou gabarito inválido na questão ' + id);
    }
    return { id, aula: row.aula, enunciado: required(row.enunciado, 'enunciado', 12000),
      alternativas: row.alternativas.map(item => required(item, 'alternativa', 2500)),
      gabarito: row.gabarito, ...(Number.isInteger(row.nivel) && row.nivel >= 1 && row.nivel <= 6 ? {nivel:row.nivel} : {}), explicacao: typeof row.explicacao === 'string' ? row.explicacao.slice(0, 12000) : '',
      origem: typeof row.origem === 'string' ? row.origem.slice(0, 500) : '' };
  });
}
