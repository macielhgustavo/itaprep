const math='92daf0ba-2050-4066-9b90-cf0f45dc5bdd';
const motion='4383f7e8-2732-433d-822f-efb5b8428bf3';
const chemistry='be42a7b8-c1a9-48d6-bdb6-3a52d0043541';

const trail=(id,subject,name,skills)=>({id,subject,name,skills});
const skill=(id,name,lesson,concept,example,confirmed=[])=>({id:'guia:'+id,name,lesson,concept,example,confirmed});
export const trails=[
  trail('funcoes','Matemática','Proporcionalidade e funções',[
    skill('proporcao','Distinguir proporcionalidade direta de taxa fixa',math+':02',
      'Numa relação diretamente proporcional, dobrar a entrada dobra a saída e a razão saída/entrada é constante. Uma cobrança fixa acrescenta um termo que independe da entrada.',
      'Se c(q)=3q, então c(4)=12 e c(8)=24. Já c(q)=10+3q dá 22 e 34: há uma parcela fixa de R$ 10.'),
    skill('afim','Interpretar a taxa e o valor inicial de uma função afim',math+':02',
      'Em f(x)=ax+b, a é a variação de f por unidade de x e b é o valor em x=0. Em uma tabela, calcule a razão entre as variações e substitua um ponto para achar b.',
      'Se (2,18) e (5,30) pertencem à reta, a=(30−18)/(5−2)=4. Então b=18−4×2=10.'),
    skill('quadratica','Determinar o valor mínimo de uma função quadrática',math+':05',
      'Para a>0, a forma a(x−h)²+k é mínima em x=h, onde o termo ao quadrado vale zero. O mínimo é k.',
      'x²−8x+21 = (x−4)²+5. O mínimo é 5 e ocorre em x=4.',
      ['treino-ampliado-vertice-por-quadrado-1','treino-ampliado-vertice-por-quadrado-2','treino-ampliado-vertice-por-quadrado-3']),
  ]),
  trail('cinematica','Física','Cinemática',[
    skill('velocidade','Calcular velocidade média e converter unidades',motion+':04',
      'Velocidade média é deslocamento dividido pelo tempo total. Use h com km/h, ou s com m/s. Para converter de m/s a km/h, multiplique por 3,6.',
      'Um deslocamento de 72 km em 1 h resulta em 72 km/h, equivalentes a 20 m/s.',['bbf-recuperada-02-096']),
    skill('encontro','Calcular o encontro de dois móveis em MRU',motion+':04',
      'Quando dois móveis se aproximam em sentidos opostos na mesma reta, a distância entre eles diminui à taxa da soma dos módulos das velocidades.',
      'Separados por 240 m e aproximando-se a 5 m/s e 7 m/s, fecham 12 m por segundo. Encontram-se após 20 s.',
      ['treino-ampliado-encontro-retilineo-1','treino-ampliado-encontro-retilineo-2','treino-ampliado-encontro-retilineo-3']),
    skill('mruv','Calcular o deslocamento com aceleração constante',motion+':05',
      'O deslocamento no MRUV é Δx=v₀t+at²/2. Partindo do repouso, o primeiro termo vale zero. Mantenha a unidade de tempo compatível com a aceleração.',
      'A partir do repouso, com a=3 m/s² durante 4 s, o deslocamento é 3×4²/2=24 m.',
      ['treino-cinematica-1','treino-cinematica-2','treino-cinematica-3']),
  ]),
  trail('estequiometria','Química','Estequiometria',[
    skill('mols','Converter massa e quantidade de matéria',chemistry+':05',
      'A massa molar liga massa à quantidade de matéria: n=m/M. Ao dividir g por g/mol, o resultado fica em mol.',
      'Para 90 g de uma substância com massa molar de 30 g/mol, n=90/30=3 mol.'),
    skill('produtos','Usar coeficientes e massas molares para calcular o produto',chemistry+':01',
      'Da massa inicial, obtenha os mols do reagente. Use a razão dos coeficientes balanceados para achar mols do produto. Multiplique pela massa molar do produto se a pergunta pedir massa.',
      'Em CaCO₃ → CaO + CO₂, 50 g de CaCO₃ (100 g/mol) são 0,5 mol. Pela razão 1:1, formam 0,5 mol ou 22 g de CO₂ (44 g/mol).',
      ['treino-calculo-estequiometrico-1','treino-calculo-estequiometrico-2','treino-calculo-estequiometrico-3']),
    skill('limitante','Identificar o reagente limitante e calcular o excesso',chemistry+':07',
      'Divida os mols disponíveis de cada reagente por seu coeficiente. O menor quociente define quanto a reação pode avançar. O excesso é o que havia menos o que foi consumido.',
      'Em 2H₂+O₂→2H₂O, 5 mol de H₂ e 2 mol de O₂ dão quocientes 2,5 e 2. O₂ limita e sobra 5−2×2=1 mol de H₂.',
      ['treino-ampliado-limitante-agua-1','treino-ampliado-limitante-agua-2','treino-ampliado-limitante-agua-3']),
  ]),
];

const row=(id,key,prompt,options,answer,explanation)=>({
  id:'bbf-guia-'+id,key,enunciado:prompt,alternativas:options,gabarito:answer,explicacao:explanation,
  origem:'Autoral BBF · Estudo guiado',nivel:2,
});

const items=[
  row('proporcao-1','proporcao','Uma copiadora cobra R$ 0,20 por página e não cobra taxa inicial. Um estudante pagou R$ 7,00. Quantas páginas foram copiadas?',
    ['14','28','35','70'],2,'O total é diretamente proporcional ao número de páginas. Resolva 0,20n=7,00 para obter n=35.'),
  row('proporcao-2','proporcao','Uma receita para 4 pessoas usa 300 g de arroz. Mantendo a quantidade por pessoa, quanto arroz é preciso para 10 pessoas?',
    ['600 g','750 g','900 g','1.200 g'],1,'A quantidade por pessoa é 300/4=75 g. Para 10 pessoas, multiplique 75×10=750 g.'),
  row('afim-1','afim','Uma oficina cobra R$ 54 por um serviço de 2 horas e R$ 102 por um de 5 horas. O preço é uma taxa inicial mais um valor constante por hora. Qual é a taxa inicial?',
    ['R$ 16','R$ 32','R$ 38','R$ 22'],3,'A taxa horária é (102−54)/(5−2)=16. Em 2 h, 54=16×2+b, portanto b=22.'),
  row('afim-2','afim','Um reservatório tem 160 L no início e escoa 12 L por minuto a uma taxa constante. Nos primeiros dez minutos, qual função dá o volume em litros após t minutos?',
    ['V(t)=160−12t','V(t)=160+12t','V(t)=12−160t','V(t)=148−12t'],0,'O valor inicial é V(0)=160. O volume encolhe 12 L a cada minuto, então a taxa é −12 e V(t)=160−12t.'),
  row('velocidade-1','velocidade','Um ciclista avança 900 m em linha reta durante 3 minutos. Qual é o módulo de sua velocidade média em km/h?',
    ['5 km/h','10,8 km/h','18 km/h','30 km/h'],2,'3 min = 180 s. A velocidade média é 900/180=5 m/s. Multiplicando por 3,6, obtemos 18 km/h.'),
  row('velocidade-2','velocidade','Um ônibus percorre 15 km nos primeiros 20 minutos, para 5 minutos e percorre 10 km nos 25 minutos seguintes, no mesmo sentido. Qual é a velocidade média no intervalo inteiro?',
    ['25 km/h','30 km/h','33,3 km/h','50 km/h'],1,'O deslocamento total é 25 km e o intervalo inteiro é 50 min = 5/6 h, inclusive a parada. Logo, 25÷(5/6)=30 km/h.'),
  row('mols-1','mols','Uma amostra pura de NaCl contém 117 g. Adote massa molar 58,5 g/mol. Qual é a quantidade de matéria da amostra?',
    ['0,5 mol','1 mol','2 mol','4 mol'],2,'Divida a massa pela massa molar: 117 g/(58,5 g/mol)=2 mol.'),
  row('mols-2','mols','Dois frascos contêm, respectivamente, 36 g de água e 44 g de dióxido de carbono. Use 18 g/mol e 44 g/mol como massas molares. Qual contém mais moléculas?',
    ['A água, com o dobro','O gás, com o dobro','Os dois contêm quantidades iguais','O gás, com quatro vezes mais'],0,'A água contém 36/18=2 mol. O dióxido de carbono contém 44/44=1 mol. Como cada mol corresponde ao mesmo número de entidades, a água tem o dobro de moléculas.'),
];

export const curatedSkills=trails.flatMap(({id,subject,skills})=>skills.map(value=>({...value,subject,trail:id})));
const skillByKey=new Map(curatedSkills.map(value=>[value.id.slice(5),value]));
export const guidedQuestions=items.map(({key,...item})=>({...item,aula:skillByKey.get(key).lesson,skill:skillByKey.get(key).id}));
export const curatedBindings=new Map([
  ...curatedSkills.flatMap(({id,confirmed})=>confirmed.map(question=>[question,id])),
  ...guidedQuestions.map(item=>[item.id,item.skill]),
]);

// Keep numerical variants of one family from appearing as independent evidence.
export const curatedFamilies=new Map(curatedSkills.flatMap(({id,confirmed})=>
  confirmed.length>1?confirmed.map(question=>[question,id+'-variantes']):[]));
