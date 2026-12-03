import { version } from '../core/config.mjs';

const integer=(min,max,random)=>min+Math.floor(random()*(max-min+1));
const money=x=>String(x).replace('.',',');
const signed=x=>x<0?'− '+Math.abs(x):'+ '+x;
const choice=(value,error,detail='')=>({value,error,detail});
const row=(prompt,answer,wrong,solution,units='')=>({prompt,answer,wrong,solution,units});
const definition=(id,skill,subject,level,params,hints,concept,make,verify)=>({id,skill,subject,level,params,hints,concept,make,verify,version:version.templates});

export const templates=[
  definition('coeficientes','m:coef','Matemática',1,{a:[2,9],h:[2,8],k:[2,14]},
    ['A forma canônica pode ser expandida por um produto notável.','Separe o termo linear do termo constante.','(x−h)² = x²−2hx+h².','O termo linear de a(x−h)² começa com a(−2h)x.'],
    'O coeficiente linear multiplica x. O termo k altera somente a constante.',
    ({a,h,k})=>row('Na forma expandida de f(x) = '+a+'(x − '+h+')² + '+k+', qual é o coeficiente de x?',-2*a*h,
      [choice(2*a*h,'sinal','O termo misto inclui o sinal negativo de −h.'),choice(-a*h,'produto_notavel','O produto misto aparece duas vezes.'),choice(-2*h,'distribuicao','Distribua também o fator a.')],
      'Expanda o quadrado e multiplique o termo −2hx por a. Isso dá −2 × '+a+' × '+h+' = '+(-2*a*h)+'.'),
    ({a,h,k},v)=>(a*(1-h)**2+k)-(a*(-1-h)**2+k)===2*v),
  definition('vertice','m:quadratica','Matemática',3,{a:[2,7],h:[2,9],k:[2,12]},
    ['O vértice fica no eixo de simetria da parábola.','Encontre a abscissa onde o quadrado completo é zero.','Use xᵥ = −b/(2a).','Depois de encontrar xᵥ, calcule f(xᵥ) na expressão expandida.'],
    'Na forma a(x−h)²+k, o vértice é (h,k). O sinal dentro do parêntese indica deslocamento horizontal.',
    ({a,h,k})=>row('Determine o vértice da parábola f(x) = '+a+'x² '+signed(-2*a*h)+'x '+signed(a*h*h+k)+'.',h+'; '+k,
      [choice(-h+'; '+k,'sinal','O eixo é x = −b/(2a), com −b positivo aqui.'),choice(h+'; '+(a*h*h+k),'termo_constante','O termo constante é f(0), não f(xᵥ).'),choice(2*h+'; '+k,'eixo','O denominador da abscissa é 2a.')],
      'Como b = '+(-2*a*h)+', xᵥ = −b/(2a) = '+h+'. Substituindo x = '+h+', f(xᵥ) = '+k+'.'),
    ({a,h,k},v)=>{const [x,y]=String(v).split(';').map(Number);return 2*a*x-2*a*h===0&&a*x*x-2*a*h*x+a*h*h+k===y;}),
  definition('mru-posicao','m:mru','Física',2,{x:[2,30],speed:[2,15],t:[2,10]},
    ['No MRU, a velocidade é constante.','Calcule o deslocamento e some à posição inicial.','x = x₀ + vt.','O produto vt está em metros, pois a velocidade está em m/s e o tempo em s.'],
    'Posição e deslocamento são grandezas distintas e compartilham a unidade metro.',
    ({x,speed,t})=>row('Um móvel parte da posição '+x+' m e se desloca a '+speed+' m/s no sentido positivo. Qual é a posição após '+t+' s?',x+speed*t,
      [choice(speed*t,'referencial','Esse valor é apenas o deslocamento.'),choice(x-speed*t,'sinal','A velocidade fornecida está no sentido positivo.'),choice(x+2*speed*t,'tempo','Use o intervalo fornecido uma única vez.')],
      'O deslocamento é '+speed+' × '+t+' m. Some a posição inicial de '+x+' m para obter '+(x+speed*t)+' m.','m'),
    ({x,speed,t},v)=>t>0&&(v-x)/t===speed),
  definition('mru-encontro','m:mru','Física',4,{speed:[3,12],other:[2,9],t:[3,10]},
    ['No encontro, os móveis ocupam a mesma posição.','No sentido de aproximação, as velocidades contribuem para fechar a distância.','d = (v₁ + v₂)t.','Divida a distância inicial pela velocidade relativa, com unidades compatíveis.'],
    'O tempo de encontro usa a taxa com que a separação diminui.',
    ({speed,other,t})=>row('Dois móveis separados por '+((speed+other)*t)+' m se movem um em direção ao outro em linha reta, a '+speed+' m/s e '+other+' m/s. Em quanto tempo se encontram?',t,
      [choice(t*2,'velocidade_relativa','Para a aproximação, some os módulos das duas velocidades.'),choice(t+speed,'unidade','Somar segundos e m/s não produz um tempo.'),choice(t-1,'divisao','Confira multiplicando seu tempo pela soma das velocidades.')],
      'A separação cai '+(speed+other)+' m a cada segundo. Logo, t = '+((speed+other)*t)+' ÷ '+(speed+other)+' = '+t+' s.','s'),
    ({speed,other,t},v)=>v>=0&&speed*v+other*v===(speed+other)*t),
  definition('massa-molar','m:mol','Química',2,{molar:[2,18],n:[2,12]},
    ['Quantidade de matéria é medida em mol.','Use a massa molar como fator de conversão.','m = nM.','Multiplique mol por g/mol para obter gramas.'],
    'A massa molar relaciona massa e mol. As unidades determinam qual operação é adequada.',
    ({molar,n})=>row('Uma substância tem massa molar de '+molar+' g/mol. Qual é a massa de '+n+' mol dessa substância?',molar*n,
      [choice(molar+n,'unidade','Somar as duas grandezas não cancela a unidade mol.'),choice(molar*(n-1),'quantidade','A amostra tem '+n+' mol completos.'),choice(molar*(n+2),'proporcao','Use exatamente a quantidade indicada no enunciado.')],
      'm = nM = '+n+' mol × '+molar+' g/mol = '+(molar*n)+' g.','g'),
    ({molar,n},v)=>molar>0&&v/molar===n),
  definition('conversao-mol','m:mol','Química',3,{molar:[6,24],n:[2,15]},
    ['A massa de um mol é a massa molar.','Descubra quantas vezes a massa molar cabe na massa total.','n = m/M.','Divida gramas por gramas por mol.'],
    'Encontrar a quantidade de matéria é inverter a relação m = nM, respeitando as unidades.',
    ({molar,n})=>row('Uma amostra de '+(molar*n)+' g tem massa molar de '+molar+' g/mol. Quantos mols contém a amostra?',n,
      [choice(n+1,'divisao','Reconstrua a massa multiplicando sua resposta por M.'),choice(molar*n,'unidade','A massa em gramas não é a quantidade em mol.'),choice(n-1,'divisao','Verifique se o produto n×M reproduz a massa.')],
      'n = '+(molar*n)+' g ÷ '+molar+' g/mol = '+n+' mol.','mol'),
    ({molar,n},v)=>v*molar===molar*n),
];

function rng(seed) {
  let n=Number(seed)>>>0;
  return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/2**32;};
}

export function generate(templateId,seed) {
  const template=templates.find(item=>item.id===templateId);
  if(!template||!Number.isSafeInteger(seed)||seed<0||seed>4294967295) throw Error('Template ou seed inválido.');
  const random=rng(seed);
  for(let retry=0;retry<20;retry++) {
    const params=Object.fromEntries(Object.entries(template.params).map(([name,[lo,hi]])=>[name,integer(lo,hi,random)]));
    const result=template.make(params);
    const choices=[choice(result.answer,null),...result.wrong];
    if(new Set(choices.map(item=>String(item.value))).size!==choices.length) continue;
    if(choices.filter(item=>template.verify(params,item.value)).length!==1||!template.verify(params,result.answer)) continue;
    for(let i=choices.length-1;i>0;i--) { const j=integer(0,i,random); [choices[i],choices[j]]=[choices[j],choices[i]]; }
    return {id:'gen:'+template.id+':v'+template.version+':'+seed,family:template.id,skill:template.skill,subject:template.subject,nivel:template.level,
      enunciado:result.prompt,alternativas:choices.map(item=>money(item.value)+(result.units?' '+result.units:'')),gabarito:choices.findIndex(item=>item.error===null),
      explicacao:result.solution,concept:template.concept,hints:template.hints,
      errors:choices.map(({error,detail})=>({error,detail})),params,seed,choices:choices.map(item=>item.value),origem:'Autoral · prática procedural'};
  }
  throw Error('Não foi possível gerar alternativas distintas.');
}

export function similarSeed(seed,step=1) { return (Number(seed)+Math.imul(2654435761,step))>>>0; }
