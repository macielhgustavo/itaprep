import { curatedSkills, curatedBindings } from '../guided/trails.mjs';

export const revision='2.0.0';
export const officialENEM='https://www.gov.br/inep/pt-br/centrais-de-conteudo/acervo-linha-editorial/publicacoes-institucionais/avaliacoes-e-exames-da-educacao-basica/matrizes-de-referencia-enem/';
const outline=[
 ['mat','Matemática',[
   ['num','Números e operações','Fundamentos numéricos','aritmetica:Aritmética|proporcao:Razão e proporção|porcentagem:Porcentagem|financeira:Matemática financeira|conjuntos:Conjuntos'],
   ['alg','Álgebra','Modelos algébricos','algebra:Álgebra|equacoes:Equações|inequacoes:Inequações|funcoes:Funções|logaritmos:Logaritmos|exponenciais:Exponenciais|progressoes:Progressões|polinomios:Polinômios|complexos:Números complexos|calculo:Cálculo introdutório'],
   ['lin','Álgebra linear','Representação de sistemas','matrizes:Matrizes|determinantes:Determinantes|sistemas:Sistemas lineares'],
   ['geo','Geometria','Formas, medidas e coordenadas','plana:Geometria plana|espacial:Geometria espacial|analitica:Geometria analítica|vetores:Vetores|trigonometria:Trigonometria'],
   ['est','Dados e incerteza','Contagem e dados','combinatoria:Análise combinatória|probabilidade:Probabilidade|estatistica:Estatística'],
 ]],
 ['fis','Física',[
   ['med','Medidas','Medição e cálculo','grandezas:Grandezas e unidades'],
   ['mec','Mecânica','Movimento e interações','cinematica:Cinemática|dinamica:Dinâmica|estatica:Estática|energia:Trabalho e energia|impulso:Impulso e quantidade de movimento|gravitacao:Gravitação'],
   ['flu','Fluidos','Pressão e escoamento','hidrostatica:Hidrostática|hidrodinamica:Hidrodinâmica'],
   ['term','Física térmica','Calor e energia','termologia:Termologia|termodinamica:Termodinâmica'],
   ['ond','Ondas e luz','Propagação e percepção','ondulatoria:Ondulatória|acustica:Acústica|optica:Óptica'],
   ['ele','Eletricidade e magnetismo','Campos e circuitos','eletrostatica:Eletrostática|eletrodinamica:Eletrodinâmica|magnetismo:Magnetismo|eletromagnetismo:Eletromagnetismo'],
   ['mod','Física moderna','Matéria e radiação','moderna:Física moderna'],
 ]],
 ['qui','Química',[
   ['est','Estrutura da matéria','Átomos e moléculas','atomica:Estrutura atômica|periodica:Tabela periódica|ligacoes:Ligações químicas|geometria:Geometria molecular|intermoleculares:Interações intermoleculares'],
   ['tra','Transformações químicas','Reações e quantidades','inorganicas:Funções inorgânicas|reacoes:Reações químicas|estequiometria:Estequiometria|gases:Gases|solucoes:Soluções'],
   ['fisq','Físico-química','Energia e equilíbrio','termoquimica:Termoquímica|cinetica:Cinética química|equilibrio:Equilíbrio químico|ionico:Equilíbrio iônico|eletroquimica:Eletroquímica'],
   ['org','Química orgânica','Estrutura e reatividade','organica:Química orgânica|isomeria:Isomeria|reacoes-organicas:Reações orgânicas|polimeros:Polímeros'],
   ['amb','Química e sociedade','Radiação e ambiente','radioatividade:Radioatividade|ambiental:Química ambiental'],
 ]],
];

export const subjects=outline.map(([id,name,areas])=>({id,name,areas:areas.map(([area,label,unit,topics])=>({
  id:area,label,unit,topics:topics.split('|').map(entry=>entry.split(':')),
}))}));

const map={
  proporcao:['mat','num','proporcao','proporcionalidade',[],[]],
  afim:['mat','alg','funcoes','afins',['proporcao'],[]],
  quadratica:['mat','alg','funcoes','quadraticas',[],['afim']],
  velocidade:['fis','mec','cinematica','velocidade-media',[],[]],
  encontro:['fis','mec','cinematica','encontro',['velocidade'],[]],
  mruv:['fis','mec','cinematica','aceleracao',[],['velocidade']],
  mols:['qui','tra','estequiometria','quantidade-de-materia',[],[]],
  produtos:['qui','tra','estequiometria','massa-de-produto',['mols'],[]],
  limitante:['qui','tra','estequiometria','reagente-limitante',[],['produtos']],
};

const live={
  afim:'afim',quadratica:'quadratica',velocidade:'mru',produtos:'esteq',
};
const rule={minimumIndependentFamilies:2,minimumTransferFamilies:1,retentionDays:7};
export const microcompetencias=curatedSkills.map(skill=>{
  const key=skill.id.slice(5);
  const [subject,area,topic,subtopic,mandatory,recommended]=map[key];
  const lesson=live[key];
  return {id:skill.id,subject,area,topic,subtopic,name:skill.name,description:skill.concept,objectives:[skill.name],
    required:mandatory.map(x=>'guia:'+x),recommended:recommended.map(x=>'guia:'+x),related:[],
    abstraction:2,complexity:2,minutes:lesson?20:13,lessonRefs:[skill.lesson],examples:[skill.example],
    questionRefs:[...curatedBindings].filter(([,value])=>value===skill.id).map(([id])=>id),templateRefs:lesson?[lesson+'-direta',lesson+'-transferencia']:[],
    nativeRefs:lesson?[lesson]:[],labRefs:lesson?[lesson]:[],flashcards:[],criteria:{...rule},
    targets:['ENEM'],sources:[{kind:'editorial',label:'Curadoria BBF 1.1, validada no grafo 2.0'},{kind:'reference',label:'Matriz de referência do Inep',url:officialENEM}],
    editorial:'revisado',origin:'BBF',version:revision};
});

const block=(type,title,body)=>({type,title,body});
const native=(id,skill,title,intro,formula,worked,checkpoint,recap)=>({id,skill:'guia:'+skill,title,minutes:8,blocks:[
  block('concept','Ideia central',intro),block('formula','Relação matemática',formula),
  block('worked-example','Exemplo resolvido',worked),{type:'lab',id}, {type:'checkpoint',family:id+'-direta',title:checkpoint},
  block('summary','Para lembrar',recap),
]});
export const lessons=[
  native('afim','afim','Taxa de variação e valor inicial','A taxa de variação mede quanto a saída muda por unidade de entrada. A parte fixa define o valor inicial. A reta pode subir ou descer.','\\(f(x)=ax+b\\): \\(a\\) é a taxa e \\(b=f(0)\\).','Um orçamento sobe de R$ 30 para R$ 42 quando o tempo vai de 2 h para 5 h. A taxa é R$ 4 por hora. Subtraindo duas horas de R$ 30, a taxa fixa é R$ 22.','Encontre o valor inicial','Teste se o modelo reproduz dois pontos. Se a parte fixa for zero, a relação é diretamente proporcional.'),
  native('quadratica','quadratica','Valor mínimo de uma função quadrática','O quadrado de um número real é sempre não negativo. Na forma canônica, esse quadrado desaparece justamente no ponto de mínimo quando o fator externo é positivo.','\\(f(x)=a(x-h)^2+k\\), com \\(a>0\\): o mínimo é \\(k\\), no ponto \\(x=h\\).','Em \\(f(x)=2(x-3)^2+5\\), o mínimo vale 5 em x=3. Nos pontos a uma unidade de distância, o valor sobe para 7.','Determine o valor mínimo','A coordenada horizontal informa onde ocorre o mínimo. A coordenada vertical informa quanto vale.'),
  native('mru','velocidade','Velocidade constante e gráfico da posição','A inclinação do gráfico de posição por tempo é a velocidade algébrica. Se a inclinação vale zero, a posição permanece fixa. Para velocidade média, use o intervalo completo.','\\(x(t)=x_0+vt\\). No SI, posição em metros, tempo em segundos e velocidade em metros por segundo.','Uma posição vai de 10 m a 46 m após 12 s. A variação é 36 m e a velocidade vale 3 m/s.','Calcule a velocidade média','Divida a variação da posição pela variação do tempo. Evite usar a posição final como deslocamento quando a inicial não é zero.'),
  native('esteq','produtos','Do reagente à massa de produto','Primeiro transforme a massa de reagente em mol. A razão entre os coeficientes da equação balanceada indica quantos mols do produto se formam. Converta esse resultado em massa.','\\(n=m/M\\). Em CaCO₃ → CaO + CO₂, a relação molar entre reagente e CO₂ é 1:1.','Com 50 g de carbonato de cálcio (100 g/mol), há 0,5 mol de reagente. Formam-se 0,5 mol de CO₂, equivalentes a 22 g adotando 44 g/mol.','Encontre a massa de CO₂','Uma relação de 1:1 entre mols pode resultar em massas diferentes. As massas molares são necessárias para converter.'),
];
