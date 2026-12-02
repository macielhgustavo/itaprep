// Each family contains a solved problem and controlled parameter variants.
const decimal = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4,useGrouping:false});
const f = n => decimal.format(n);
const ids = name => name.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
const choose2 = n => n*(n-1)/2;
const numeric = (prompt,answer,distractors,solution,unit='') => ({prompt,answer,distractors,solution,unit});
const conceptual = (prompt,answer,distractors,solution) => ({prompt,answer,distractors,solution});
const sequence = Array.from({length:10},(_,i)=>i+2);
const lessonTopic = {
  'Matemática básica':/produtos notáveis/i, 'Conjuntos':/conjuntos.*conceitos/i,
  'Teoria dos números':/MMC e MDC/i, 'Trigonometria':/Lei dos cossenos/i,
  'Sequências':/termo geral e PA/i, 'Combinatória':/combinações/i,
  'Números complexos':/forma algébrica/i, 'Cinemática':/MRUV/i,
  'Leis de Newton':/leis de newton.*(?:atrito|aplicações)/i,
  'Gravitação':/gravitação.*campo|gravitação universal/i,
  'MHS':/frequência|movimento harmônico/i, 'Termologia':/calorimetria/i,
  'Termodinâmica':/primeira lei|1[ªa] lei/i, 'Óptica':/lentes/i,
  'Eletrostática':/campo elétrico/i, 'Eletrodinâmica':/lei de ohm|associação de resistores/i,
  'Eletromagnetismo':/força magnética/i, 'Física moderna':/fotoelétrico/i,
  'Gases':/transformações gasosas/i, 'Isomeria':/isomeria constitucional/i,
};

const math = [
  ['Matemática do zero', n=>numeric(
    'Uma turma tem '+(5*n)+' alunos. Se 3/5 comparecerem ao primeiro encontro e '+n+' deles saírem mais cedo, quantos ficam até o fim?',
    2*n,[n,3*n,4*n,5*n],'Comparecem (3/5)·'+(5*n)+' = '+3*n+'. Depois saem '+n+', restando '+2*n+'.')],
  ['Matemática básica', n=>numeric(
    'Se x é real, não nulo e x + 1/x = '+n+', quanto vale x² + 1/x²?',
    n*n-2,[n*n,n*n+2,(n-1)**2,(n+1)**2],'Ao elevar ao quadrado, o termo cruzado vale 2. Subtraindo 2 de '+(n*n)+', encontramos '+(n*n-2)+'.')],
  ['Conjuntos', n=>numeric(
    'Em um grupo, '+4*n+' alunos estudam Física, '+5*n+' estudam Matemática e '+n+' estudam as duas. Quantos estudam exatamente uma dessas matérias?',
    7*n,[6*n,8*n,9*n,3*n],'Cada aluno da interseção aparece duas vezes na soma. Retirando as duas ocorrências, temos '+4*n+' + '+5*n+' − 2·'+n+' = '+7*n+'.')],
  ['Funções', n=>numeric(
    'Para f(x) = 2x + '+n+' e g(x) = x² − '+(n*n)+', qual é a soma das raízes de g(f(x)) = 0?',
    -n,[n,0,-2*n,-n/2],'Precisamos de f(x) = ±'+n+'. As raízes são 0 e −'+n+', cuja soma é −'+n+'.')],
  ['Teoria dos números', n=>numeric(
    'Considere os números '+(6*n)+' e '+(10*n)+'. Por qual inteiro positivo se deve dividir o primeiro para obter, como quociente, o MDC dos dois?',
    3,[2,5,n,2*n],'O MDC de 6·'+n+' e 10·'+n+' é 2·'+n+'. O divisor que produz esse quociente no primeiro número é (6·'+n+')/(2·'+n+') = 3.')],
  ['Trigonometria', n=>numeric(
    'Dois lados medem '+(3*n)+' cm e '+(4*n)+' cm e formam um ângulo de 60°. Qual é o quadrado, em cm², do lado oposto?',
    13*n*n,[25*n*n,37*n*n,7*n*n,19*n*n],'Pela lei dos cossenos, o quadrado é (9 + 16 − 2·3·4·cos 60°)·'+n+'² = 13·'+n+'².')],
  ['Sequências', n=>numeric(
    'Uma progressão aritmética tem primeiro termo '+n+' e razão 3. Quanto vale a soma dos '+(2*n)+' primeiros termos?',
    n*(8*n-3),[n*(8*n+3),2*n*n,n*(5*n-3),n*(8*n-6)],'O último termo é '+n+' + ('+2*n+' − 1)·3 = '+(7*n-3)+'. A soma é o número de pares vezes a soma dos extremos: '+n+'·('+8*n+' − 3).')],
  ['Geometria Plana', n=>numeric(
    'Dois triângulos semelhantes têm lados correspondentes de '+n+' cm e '+(3*n)+' cm. A área do menor é '+(2*n*n)+' cm². Quanto mede a área do maior?',
    18*n*n,[6*n*n,9*n*n,12*n*n,27*n*n],'O fator linear é 3. O fator de área é 3² = 9. Portanto a área maior mede '+18*n*n+' cm².','cm²')],
  ['Combinatória', n=>numeric(
    'Um laboratório tem '+(n+5)+' estudantes. Quantas comissões de duas pessoas podem ser formadas se dois estudantes específicos nunca podem participar juntos?',
    choose2(n+5)-1,[choose2(n+5),choose2(n+3),choose2(n+5)-2,2*choose2(n+5)-1],
    'Há C('+(n+5)+',2) = '+choose2(n+5)+' pares. Exclua apenas o par formado pelos dois estudantes proibidos de atuar juntos.')],
  ['Probabilidade', n=>numeric(
    'Uma caixa tem '+(3*n)+' bolas azuis e '+(2*n)+' vermelhas. Sorteiam-se duas sem reposição. Qual é a probabilidade de ambas serem azuis, em porcentagem?',
    100*(3*n/(5*n))*((3*n-1)/(5*n-1)),[36,60,100*((3*n-1)/(5*n-1))**2,40],
    'Multiplique a chance de azul no primeiro sorteio, 3/5, pela chance condicional no segundo, '+(3*n-1)+'/'+(5*n-1)+'. Converta o produto em porcentagem.','%')],
  ['Matrizes', n=>numeric(
    'Para A = ['+n+', 1; 0, '+(n+1)+'], qual é o elemento da primeira linha e segunda coluna de A²?',
    2*n+1,[n*n,n+1,2*n,(n+1)**2],'O produto escalar da primeira linha com a segunda coluna é '+n+'·1 + 1·'+(n+1)+' = '+(2*n+1)+'.')],
  ['Determinantes', n=>numeric(
    'Encontre det(A) para A = ['+n+', 2; 3, '+(n+1)+'].',
    n*(n+1)-6,[n*(n+1)+6,n*n-6,(n+1)**2-6,6-n*(n+1)],'O determinante de ordem 2 é o produto da diagonal principal menos o da secundária: '+n+'·'+(n+1)+' − 2·3.')],
  ['Sistemas Lineares', n=>numeric(
    'Em um sistema real, x + y = '+(3*n+2)+' e 2x − y = '+(3*n+1)+'. Qual é o valor de x?',
    2*n+1,[n,2*n,n+1,3*n+1],'Somando as equações, 3x = '+(6*n+3)+'. Logo x = '+(2*n+1)+'.')],
  ['Polinômios', n=>numeric(
    'Se x = '+n+' é raiz de P(x) = x³ − '+(n-1)+'x² + k, quanto vale k?',
    -n*n,[n*n,-n,1-n*n,n**3],'Substituindo a raiz, '+n+'³ − '+(n-1)+'·'+n+'² + k = '+n+'² + k = 0. Logo k = −'+n+'².')],
  ['Números complexos', n=>numeric(
    'Considere z = '+n+' + i. Qual é a parte imaginária de z²?',
    2*n,[n,2*n+1,n*n,n*n-1],'Expanda o quadrado: z² = '+(n*n-1)+' + '+2*n+'i. A parte imaginária é '+2*n+'.')],
  ['Geometria Analítica', n=>numeric(
    'Os pontos A = (0, '+n+') e B = ('+2*n+', 0) definem uma reta. Qual é a ordenada da reta quando x = '+n+'?',
    n/2,[n,0,2*n,-n/2],'O ponto de abscissa '+n+' fica no meio do segmento AB. Sua ordenada é a média das ordenadas dos extremos, '+n+'/2.')],
  ['Geometria Espacial', n=>numeric(
    'Uma pirâmide tem base quadrada de lado '+(2*n)+' cm e altura '+(3*n)+' cm. Qual é o volume?',
    4*n**3,[2*n**3,6*n**3,8*n**3,12*n**3],'A área da base é 4·'+n+'² e a altura é 3·'+n+'. Divida o produto por 3 para obter 4·'+n+'³.','cm³')],
  ['Cálculo para o ITA', n=>numeric(
    'Para f(x) = x³ − '+(2*n)+'x, determine a inclinação da reta tangente ao gráfico em x = '+n+'.',
    3*n*n-2*n,[3*n*n, n*n-2*n, 3*n*n-2, n**3-2*n*n],'A inclinação é f′('+n+'). Como f′(x) = 3x² − '+2*n+', substitua x = '+n+'.')],
];

const physics = [
  ['Pré-física', n=>numeric('Um deslocamento de '+(3*n)+' m para leste é seguido por outro de '+(4*n)+' m para norte. Qual é o módulo do deslocamento resultante?',5*n,[n,3*n,4*n,7*n],'Os vetores são perpendiculares. A hipotenusa do triângulo de catetos 3·'+n+' e 4·'+n+' é 5·'+n+'.','m')],
  ['Análise dimensional', n=>numeric('Uma substância ocupa '+n+' cm³ e tem massa '+(3*n)+' g. Qual é sua densidade no SI?',3000,[3,30,300,30000],'A densidade é 3 g/cm³. A conversão multiplica o valor numérico por 10³.','kg/m³')],
  ['Cinemática', n=>numeric('Um móvel parte do repouso com aceleração constante de 2 m/s² por '+n+' s. Que distância percorre nesse intervalo?',n*n,[2*n*n,n,2*n,4*n*n],'Para velocidade inicial nula, Δs = at²/2. Como a = 2 m/s², o número em metros é '+n+'².','m')],
  ['Leis de Newton', n=>numeric('Uma caixa de massa '+n+' kg recebe uma força horizontal de '+(8*n)+' N. O atrito constante vale '+(3*n)+' N e tem sentido contrário. Qual é a aceleração?',5,[3,8,11,5*n],'A resultante é '+5*n+' N. Dividindo por '+n+' kg, a aceleração é 5 m/s².','m/s²')],
  ['Estática', n=>numeric('Em uma barra leve em equilíbrio, uma força de '+(10*n)+' N atua perpendicularmente a 30 cm do pivô. Qual força perpendicular, a 50 cm no lado oposto, equilibra seu torque?',6*n,[4*n,5*n,8*n,10*n],'Iguale os torques: F·0,50 = '+10*n+'·0,30. Logo F = '+6*n+' N.','N')],
  ['Trabalho e energia', n=>numeric('Um corpo de '+n+' kg parte do repouso e recebe trabalho resultante de '+(8*n)+' J. Qual é sua velocidade final?',4,[2,8,16,4*n],'Pelo teorema da energia cinética, '+8*n+' J = ('+n+' kg)v²/2. Assim v² = 16 m²/s².','m/s')],
  ['Impulso e quantidade de movimento', n=>numeric('Uma força horizontal média de '+(3*n)+' N atua durante 2 s sobre uma massa de '+n+' kg em repouso. Qual é a velocidade final?',6,[1.5,2,3,6*n],'O impulso vale '+(6*n)+' N·s. Ele iguala a variação da quantidade de movimento '+n+'·v.','m/s')],
  ['Gravitação', n=>numeric('Na superfície de um planeta, g = '+(4*n)+' m/s². Qual é a intensidade de g, fora do planeta, à distância de dois raios do seu centro?',n,[n/2,2*n,4*n,8*n],'A aceleração gravitacional externa varia como 1/r². Dobrar a distância ao centro divide g por 4.','m/s²')],
  ['MHS', n=>numeric('Um oscilador ideal tem frequência de '+n+' Hz e amplitude de 2 cm. Quantas oscilações completas executa em 5 s?',5*n,[2*n,3*n,n,10*n],'A frequência mede oscilações por segundo. O total em 5 s é f·t = '+5*n+'.')],
  ['Hidrostática', n=>numeric('Um objeto desloca '+n+' litros de água. Para ρ = 1.000 kg/m³ e g = 10 m/s², qual é o empuxo?',10*n,[n,100*n,1000*n,5*n],'Cada litro corresponde a 0,001 m³ e desloca 1 kg de água. O empuxo é o peso de '+n+' kg de água.','N')],
  ['Hidrodinâmica', n=>numeric('Em um duto com líquido incompressível, a área da primeira seção é tripla da segunda. Na primeira, a velocidade é '+n+' m/s. Qual a velocidade na segunda?',3*n,[n/3,n,2*n,9*n],'A vazão A·v é constante. Reduzir a área a um terço exige velocidade três vezes maior.','m/s')],
  ['Termologia', n=>numeric('Um corpo de capacidade térmica '+(10*n)+' J/°C recebe '+(50*n)+' J. Sem mudança de fase ou perdas, quanto aumenta sua temperatura?',5,[0.2,10,25,50],'Pela relação Q = C·ΔT, divida '+50*n+' J por '+10*n+' J/°C.','°C')],
  ['Termodinâmica', n=>numeric('Um gás recebe '+(9*n)+' J e realiza trabalho de '+(4*n)+' J. Qual é sua variação de energia interna?',5*n,[4*n,9*n,13*n,-5*n],'Com trabalho realizado pelo gás, ΔU = Q − W = '+9*n+' − '+4*n+'.','J')],
  ['Ondulatória', n=>numeric('Uma onda periódica de frequência '+(5*n)+' Hz tem comprimento de onda 0,40 m. Qual é sua velocidade de propagação?',2*n,[n,4*n,5*n,12.5*n],'Use v = λf. O produto de 0,40 m por '+5*n+' Hz é '+2*n+' m/s.','m/s')],
  ['Óptica', n=>numeric('Uma lente convergente tem distância focal de '+n+' cm. Um objeto está a '+(3*n)+' cm dela. Qual é a distância da imagem real à lente?',1.5*n,[n/2,n,2*n,3*n],'Da equação 1/f = 1/p + 1/p′, resulta 1/p′ = (1 − 1/3)/f. Portanto p′ = 3f/2.','cm')],
  ['Eletrostática', n=>numeric('Uma carga positiva de '+n+' μC sofre força elétrica de '+(3*n)+' mN. Qual é o módulo do campo elétrico local?',3000,[3,30,300,30000],'E = F/q, e 1 mN dividido por 1 μC vale 1.000 N/C. Logo E = 3.000 N/C.','N/C')],
  ['Eletrodinâmica', n=>numeric('Resistores de '+(2*n)+' Ω e '+(3*n)+' Ω estão em série e ligados a uma fonte ideal de '+(15*n)+' V. Qual é a corrente?',3,[1,2,5,7],'Em série, a resistência total é '+5*n+' Ω. A corrente é a tensão dividida por essa resistência.','A')],
  ['Eletromagnetismo', n=>numeric('Um fio reto perpendicular a um campo de 0,50 T tem '+n+' m imersos e conduz 4 A. Qual é a força magnética sobre o trecho?',2*n,[n/2,n,4*n,8*n],'Para fio perpendicular, F = BiL. O produto 0,50·4·'+n+' vale '+2*n+' N.','N')],
  ['Física moderna', n=>numeric('Um fóton incidente tem energia '+(n+3)+' eV e a função trabalho do metal é 3 eV. Qual é a energia cinética máxima do elétron ejetado?',n,[n+3,n+6,3,n/2],'Pela equação do efeito fotoelétrico, Kmáx = Efóton − φ. Subtraia 3 eV da energia incidente.','eV')],
  ['Aprofundamento Física', n=>numeric('Um corpo de massa '+(2*n)+' kg e velocidade 3 m/s adere a outro corpo idêntico em repouso. Quanto de energia cinética se perde?',4.5*n,[2.25*n,9*n,13.5*n,18*n],'A conservação do momento dá velocidade final de 1,5 m/s. As energias antes e depois são '+9*n+' J e '+f(4.5*n)+' J. A diferença é '+f(4.5*n)+' J.','J')],
];

const chemistry = [
  ['Modelos atômicos', n=>numeric('Um átomo tem número atômico '+(n+8)+' e número de massa '+(2*n+18)+'. Quantos nêutrons há no núcleo?',n+10,[n+8,n+9,2*n+18,3*n+26],'O número de nêutrons é A − Z = '+(2*n+18)+' − '+(n+8)+'.')],
  ['Reações inorgânicas', n=>numeric('Quantos mililitros de solução 0,10 mol/L de NaOH neutralizam '+(10*n)+' mL de H₂SO₄ 0,10 mol/L em uma reação completa?',20*n,[5*n,10*n,30*n,40*n],'A razão é 2 mol de NaOH por mol de H₂SO₄. Com concentrações iguais, o volume da base deve ser o dobro.','mL')],
  ['Cálculo estequiométrico', n=>numeric('Na decomposição CaCO₃ → CaO + CO₂, qual é a massa de CO₂ produzida a partir de '+(10*n)+' g de CaCO₃ puro? Use massas molares 100 e 44 g/mol, respectivamente.',4.4*n,[2.2*n,5.6*n,8.8*n,10*n],'A reação é 1:1 em mol. Multiplique a massa inicial por 44/100.','g')],
  ['Soluções e misturas', n=>numeric('Dilui-se '+(10*n)+' mL de uma solução a 0,60 mol/L até '+(30*n)+' mL. Qual é a nova concentração?',0.2,[0.06,0.15,0.3,1.8],'A quantidade de soluto permanece constante e o volume triplica. Logo a concentração final é 0,60/3.','mol/L')],
  ['Gases', n=>numeric('Uma amostra de gás ideal ocupa '+n+' L a temperatura constante e pressão de 6 atm. Se o volume for aumentado para '+(3*n)+' L, qual será a pressão?',2,[0.5,3,6,18],'P₁V₁ = P₂V₂ para temperatura constante. Triplicar o volume divide a pressão por três.','atm')],
  ['Termoquímica', n=>numeric('Uma reação libera '+(12*n)+' kJ ao produzir '+(2*n)+' mol do produto. Qual é a variação de entalpia por mol produzido?',-6,[-12,-3,6,12],'A liberação de calor indica ΔH negativo. Divida −'+(12*n)+' kJ por '+(2*n)+' mol.','kJ/mol')],
  ['Equilíbrio Químico', n=>numeric('Em uma mistura ideal em equilíbrio para A(g) ⇌ B(g), as concentrações são [A] = '+n+' mmol/L e [B] = '+(3*n)+' mmol/L. Qual é o valor numérico de Kc?',3,[1/3,1,6,9],'A expressão é [B]/[A]. Como ambas as concentrações estão na mesma unidade, a razão é três.')],
  ['Eletroquímica', n=>numeric('Passam '+n+' mol de elétrons por uma célula que deposita Cu de acordo com Cu²⁺ + 2e⁻ → Cu. Quantos mols de cobre são depositados?',n/2,[n,2*n,n/4,4*n],'A semi-reação usa dois mols de elétrons por mol de cobre. Portanto n(Cu) = '+n+'/2.','mol')],
];

const chemistryConcepts = [
  ['Colóides', [
    ['Um feixe de luz fica visível ao atravessar uma dispersão de gotículas no ar. Qual fenômeno favorece distingui-la de uma solução verdadeira?', 'Efeito Tyndall',['Efeito fotoelétrico','Eletrólise','Efeito Joule','Osmose inversa'],'As partículas dispersas espalham a luz e tornam o caminho do feixe visível.'],
    ['Qual descrição é compatível com uma emulsão?', 'Gotículas de um líquido dispersas em outro líquido',['Um gás dissolvido em outro gás','Cristais grandes sedimentados em água','Íons isolados dissolvidos em água','Um sólido fundido sem fase dispersa'],'Uma emulsão possui um líquido disperso em outro.'],
    ['Uma espuma líquida é formada por quais fases?', 'Gás disperso em líquido',['Líquido disperso em gás','Sólido disperso em gás','Sólido dissolvido em líquido','Líquido disperso em sólido'],'Bolhas gasosas constituem a fase dispersa e o líquido é o meio contínuo.'],
  ]],
  ['Funções orgânicas + nomenclatura', [
    ['Qual função orgânica aparece em CH₃CH₂CHO?', 'Aldeído',['Cetona','Éter','Álcool','Éster'],'O grupo carbonila da extremidade está ligado a um hidrogênio, formando –CHO.'],
    ['Qual é a função do composto CH₃COCH₃?', 'Cetona',['Ácido carboxílico','Aldeído','Amina','Amida'],'O carbono da carbonila está ligado a dois carbonos.'],
    ['O composto CH₃COOCH₂CH₃ tem qual função?', 'Éster',['Éter','Cetona','Álcool','Aldeído'],'A estrutura contém R–C(=O)–O–R′, característica de éster.'],
  ]],
  ['Isomeria', [
    ['Etanol e metoximetano têm fórmula molecular C₂H₆O. Como se classifica a isomeria entre eles?', 'Constitucional de função',['Geométrica','Óptica','Conformacional','Isotópica'],'O etanol é um álcool e o metoximetano é um éter, com conectividades diferentes.'],
    ['Para a dupla ligação do but-2-eno, quais isômeros geométricos são possíveis?', 'cis e trans',['Apenas cis','Apenas trans','Quatro enantiômeros','Nenhum'],'Cada carbono da dupla ligação está ligado a um H e um grupo metil. Há duas posições relativas distintas.'],
    ['Qual composto abaixo tem um carbono ligado a quatro grupos diferentes?', 'Butan-2-ol',['Propan-2-ol','Etanol','Metanol','Propanona'],'O carbono 2 do butan-2-ol liga-se aos grupos OH, H, metil e etil.'],
  ]],
];

function optionsFor(spec, index) {
  const format=value=>typeof value==='number'?f(value)+(spec.unit?' '+spec.unit:''):value;
  const correct=format(spec.answer);
  const distinct=[...new Set(spec.distractors.map(format))].filter(answer=>answer!==correct);
  if (typeof spec.answer==='number') {
    for (let step=1;distinct.length<4;step++) {
      const candidate=format(spec.answer+step*(Math.abs(spec.answer)>100?10:1));
      if (candidate!==correct&&!distinct.includes(candidate)) distinct.push(candidate);
    }
  }
  const choices=distinct.slice(0,4);
  const key=(index*3+Math.floor(index/3))%5;
  choices.splice(key,0,correct);
  if (choices.length!==5||new Set(choices).size!==5) throw Error('Alternativas duplicadas: '+spec.prompt);
  return {alternativas:choices,gabarito:key};
}

export function buildPractice(groups) {
  const byTitle=new Map(groups.map(group=>[group.title,group]));
  function create(title,spec,index) {
    const group=byTitle.get(title);
    if (!group?.items?.length) throw Error('Módulo de treino ausente: '+title);
    const topic=lessonTopic[title];
    const lesson=topic?group.items.find(item=>topic.test(item.title))||group.items[0]:group.items[0];
    return {id:'treino-'+ids(title)+'-'+(index+1),aula:lesson.key,
      enunciado:spec.prompt,...optionsFor(spec,index),explicacao:spec.solution,
      origem:'Questão autoral · treino BBF'};
  }
  return [...math,...physics,...chemistry].flatMap(([title,make])=>sequence.map((n,i)=>create(title,make(n),i)))
    .concat(chemistryConcepts.flatMap(([title,items])=>items.map((params,i)=>create(title,conceptual(...params),i))));
}
