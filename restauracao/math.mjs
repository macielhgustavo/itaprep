import { esc } from './ui.mjs';

const glyph = { times:'×', cdot:'·', pi:'π', theta:'θ', le:'≤', ge:'≥', neq:'≠', pm:'±', infty:'∞', Delta:'Δ', alpha:'α', beta:'β' };

function mathNodes(source) {
  const tokens = source.match(/\\[A-Za-z]+|\d+(?:[.,]\d+)?|[^\s]/gu) ?? [];
  let offset = 0;
  function atom(depth) {
    if (depth > 12) throw Error('Expressão aninhada.');
    const token = tokens[offset++];
    if (!token || token === '}' || token === '^' || token === '_') throw Error('Expressão incompleta.');
    if (token === '{') {
      const contents = [];
      while (tokens[offset] !== '}') contents.push(term(depth+1));
      offset++;
      return '<mrow>'+contents.join('')+'</mrow>';
    }
    if (token === '\\frac') return '<mfrac>'+atom(depth+1)+atom(depth+1)+'</mfrac>';
    if (token === '\\sqrt') return '<msqrt>'+atom(depth+1)+'</msqrt>';
    const symbol = Object.hasOwn(glyph,token.slice(1)) && token[0] === '\\' ? glyph[token.slice(1)] : token;
    const tag = /^\d/.test(symbol) ? 'mn' : /^\p{L}$/u.test(symbol) ? 'mi' : 'mo';
    return '<'+tag+'>'+esc(symbol)+'</'+tag+'>';
  }
  function term(depth) {
    const body = atom(depth);
    const op = tokens[offset];
    if (op !== '^' && op !== '_') return body;
    offset++;
    const tag = op === '^' ? 'msup' : 'msub';
    return '<'+tag+'>'+body+atom(depth+1)+'</'+tag+'>';
  }
  const result = [];
  while (offset < tokens.length) result.push(term(0));
  return result.join('');
}

export function mathText(value) {
  const pieces = String(value ?? '').split(/(\\\([^\n]{1,240}?\\\))/g);
  return pieces.map((piece,index) => {
    if (index%2 === 0) return esc(piece);
    try { return '<math xmlns="http://www.w3.org/1998/Math/MathML">'+mathNodes(piece.slice(2,-2))+'</math>'; }
    catch { return esc(piece); }
  }).join('');
}
