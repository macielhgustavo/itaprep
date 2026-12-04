function rational(n,d=1n) {
  if(!d) return null;
  if(d<0n) {n=-n;d=-d;}
  let a=n<0n?-n:n, b=d;
  while(b) [a,b]=[b,a%b];
  return {n:n/a,d:d/a};
}

export function parseNumber(input,{percent=false}={}) {
  if(typeof input!=='string'||input.length>40) return null;
  const value=input.trim().replace(/^−/,'-');
  const fraction=/^([+-]?\d{1,16})\s*\/\s*([+-]?\d{1,16})$/.exec(value);
  if(fraction) return rational(BigInt(fraction[1]),BigInt(fraction[2]));
  const scalar=/^([+-]?)(\d{1,16})(?:[.,](\d{1,12}))?(\s*%)?$/.exec(value);
  if(!scalar||scalar[4]&&!percent) return null;
  const part=scalar[3]||'';
  const sign=scalar[1]==='-'?-1n:1n;
  return rational(sign*BigInt(scalar[2]+part),10n**BigInt(part.length)*(scalar[4]?100n:1n));
}

const format=answer=>answer.d===1n?String(answer.n):answer.n+'/'+answer.d;
const equals=(a,b)=>a?.n===b.n&&a?.d===b.d;
const int=(min,max)=>(pick)=>pick(min,max);
const family=(id,skill,kind,unit,parameters,prompt,compute,verify,hint,solution)=>({id,skill:'guia:'+skill,kind,unit,
  level:kind==='transferencia'?4:2,version:1,parameters,prompt,compute,verify,hints:[hint],
  solution,limits:{format:'numeric',percent:unit==='',maximumInputCharacters:40}});
const numerical=(n,d=1)=>rational(BigInt(n),BigInt(d));

export const families=[
  family('afim-direta','afim','direta','R$',{a:int(2,9),b:int(2,22),x:int(1,4),w:int(2,6)},
    ({a,b,x,w})=>'Uma tabela de custos registra '+(a*x+b)+' reais em '+x+' horas e '+(a*(x+w)+b)+' reais em '+(x+w)+' horas. Qual é a parcela fixa?',
    p=>numerical(p.b),
    ({a,b,x,w},value)=>(BigInt(a*x+b)*value.d-value.n)*BigInt(x+w)===(BigInt(a*(x+w)+b)*value.d-value.n)*BigInt(x),
    'Encontre a variação da saída dividida pela variação da entrada. Volte de um ponto conhecido até a entrada zero.',
    (p,a)=>'A taxa entre os dois pontos é R$ '+p.a+' por hora. Subtraia o custo de '+p.x+' horas do primeiro total. A parcela fixa vale R$ '+format(a)+'.'),
  family('afim-transferencia','afim','transferencia','h',{a:int(2,7),b:int(2,15),d:int(1,4),t:int(2,9)},
    ({a,b,d,t})=>'Um plano custa '+b+' reais fixos mais '+(a+d)+' por hora. Outro custa '+(b+d*t)+' reais fixos mais '+a+' por hora. Em quantas horas os preços se igualam?',
    p=>numerical(p.t),
    ({a,b,d,t},value)=>BigInt(b)*value.d+BigInt(a+d)*value.n===BigInt(b+d*t)*value.d+BigInt(a)*value.n,
    'Iguale os dois preços. Pense em quanto da oferta com taxa inicial maior é compensado a cada hora.',
    (p,a)=>'O segundo plano começa R$ '+(p.d*p.t)+' acima e economiza R$ '+p.d+' a cada hora. O empate ocorre em '+format(a)+' h.'),
  family('quadratica-direta','quadratica','direta','',{a:int(1,6),h:int(1,9),k:int(-8,24)},
    ({a,h,k})=>'Qual é o valor mínimo de f(x)='+a+'(x−'+h+')² '+(k<0?'− '+(-k):'+ '+k)+', para x real?',
    p=>numerical(p.k),
    ({a,h,k},value)=>4n*BigInt(a)*value.n===BigInt(4*a*(a*h*h+k)-(-2*a*h)**2)*value.d,
    'Para a positivo, o termo ao quadrado só aumenta o valor quando se afasta de zero.',
    (p,a)=>'Em x='+p.h+', o quadrado vale zero. O valor mínimo é '+format(a)+'.'),
  family('quadratica-transferencia','quadratica','transferencia','',{u:int(1,9),w:int(1,7)},
    ({u,w})=>'Dois sensores têm referências '+u+' e '+(u+w)+'. A perda para uma leitura comum x é a soma dos quadrados das distâncias às duas referências. Qual leitura x minimiza a perda?',
    ({u,w})=>numerical(2*u+w,2),
    ({u,w},value)=>{const distance=value.n-BigInt(u)*value.d, other=value.n-BigInt(u+w)*value.d;
      return distance===-other;},
    'Compare o efeito de mover x um pouco para um lado: no mínimo, as duas distâncias são iguais.',
    (p,a)=>'Completando o quadrado da soma, o termo variável é duas vezes a distância ao ponto médio ao quadrado. O mínimo ocorre em x='+format(a)+'.'),
  family('mru-direta','velocidade','direta','m/s',{x:int(4,28),v:int(2,8),t:int(3,16)},
    ({x,v,t})=>'Um móvel vai da posição '+x+' m à posição '+(x+v*t)+' m em '+t+' segundos. Qual sua velocidade média algébrica?',
    p=>numerical(p.v),
    ({x,v,t},value)=>BigInt(x)*value.d+BigInt(t)*value.n===BigInt(x+v*t)*value.d,
    'A posição inicial precisa ser subtraída da posição final.',
    (p,a)=>'O deslocamento é '+p.v*p.t+' m em '+p.t+' s. A velocidade média é '+format(a)+' m/s.'),
  family('mru-transferencia','velocidade','transferencia','m/s',{a:int(2,15),b:int(2,16),v:int(2,10),rest:int(2,8)},
    ({a,b,v,rest})=>'Um carrinho avança a '+v+' m/s por '+a+' s, fica parado por '+rest+' s e segue no mesmo sentido a '+v+' m/s por '+b+' s. Qual sua velocidade média ao longo de todo o intervalo?',
    ({a,b,v,rest})=>numerical((a+b)*v,a+b+rest),
    ({a,b,v,rest},value)=>BigInt(a+rest+b)*value.n===BigInt(a*v+b*v)*value.d,
    'O tempo da parada entra no denominador, embora não acrescente deslocamento.',
    (p,a)=>'Some os deslocamentos dos dois trechos e divida pelo tempo dos três. A velocidade é '+format(a)+' m/s, em valor exato.'),
  family('esteq-direta','produtos','direta','g',{n:int(1,8)},
    ({n})=>'Na transformação ideal CaCO₃ → CaO + CO₂, use massas molares 100 g/mol e 44 g/mol para CaCO₃ e CO₂. Qual a massa de CO₂ obtida com '+(n*25)+' g de CaCO₃?',
    ({n})=>numerical(n*11),
    ({n},value)=>value.n*100n===BigInt(n*25*44)*value.d,
    'As quantidades de matéria são iguais em mol. A massa depende da massa molar.',
    (p,a)=>'A amostra tem '+format(numerical(p.n,4))+' mol. Cada mol de CO₂ pesa 44 g, então o produto tem '+format(a)+' g.'),
  family('esteq-transferencia','produtos','transferencia','g',{n:int(1,8)},
    ({n})=>'Considere a transformação ideal 2 KHCO₃ → K₂CO₃ + CO₂ + H₂O. Com massas molares de 100 e 44 g/mol para KHCO₃ e CO₂, qual a massa mínima de KHCO₃ para produzir '+(22*n)+' g de CO₂?',
    ({n})=>numerical(n*100),
    ({n},value)=>value.n*44n===value.d*BigInt(22*n*200),
    'Cada mol de CO₂ exige dois mols do reagente. Converta do produto ao reagente.',
    (p,a)=>'A massa-alvo equivale a '+format(numerical(p.n,2))+' mol de CO₂. São necessários '+p.n+' mol de KHCO₃, ou '+format(a)+' g.'),
];

const registry=new Map(families.map(row=>[row.id,row]));
export function exercise(id,seed) {
  const definition=registry.get(id);
  if(!definition||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff) throw Error('Exercício ou seed inválido.');
  let state=seed>>>0;
  const pick=(a,b)=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return a+Math.floor(state*(b-a+1)/4294967296);
  };
  const parameters=Object.fromEntries(Object.entries(definition.parameters).map(([name,choose])=>[name,choose(pick)]));
  const answer=definition.compute(parameters);
  if(!definition.verify(parameters,answer)) throw Error('O gabarito não passou na verificação independente.');
  return {id:'curr:'+id+':v'+definition.version+':'+seed,definition,parameters,answer,prompt:definition.prompt(parameters),solution:definition.solution(parameters,answer),formatted:format(answer)};
}

export function grade(item,input) {
  const value=parseNumber(input,item.definition.limits);
  if(!value) return {valid:false,correct:false};
  return {valid:true,correct:equals(value,item.answer)&&item.definition.verify(item.parameters,value)};
}

export function fingerprint(id,content) {
  const definition=registry.get(id);
  if(!definition||typeof content!=='string') return null;
  const prefix='curr:'+id+':v'+definition.version+':';
  const seed=content.slice(prefix.length);
  if(!content.startsWith(prefix)||!/^\d{1,10}$/.test(seed)||Number(seed)>0xffffffff) return null;
  return JSON.stringify(exercise(id,Number(seed)).parameters);
}

export function nextSeed(id,events,start) {
  const used=new Set(events.filter(row=>row.type==='question_answered'&&row.data.family===id).map(row=>fingerprint(id,row.content)));
  for(let offset=0;offset<96;offset++) {
    const seed=(start+Math.imul(offset,2654435761))>>>0;
    if(!used.has(JSON.stringify(exercise(id,seed).parameters))) return seed;
  }
  return start;
}
