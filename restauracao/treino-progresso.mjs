export const progressionOrigin = 'Questão autoral · progressão BBF';
const decimal = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:8,useGrouping:false});
const number = value => decimal.format(value);

const families = [
  ['centenas','Matemática do zero',1,1,n=>[
    `Uma escola recebeu ${n} caixas com 100 folhas cada e 35 folhas avulsas. Quantas folhas recebeu?`,
    100*n+35,[100*n,10*n+35,100*n+30,100*(n+1)],`Cada caixa acrescenta 100. O total é ${n} × 100 + 35 = ${100*n+35}.`,
    value=>Math.trunc(value/100)===n && value%100===35]],
  ['media-reposicao','Matemática básica',1,2,n=>[
    `A média de quatro tempos medidos é ${n+12} s. Por erro de digitação, um tempo de 9 s foi registrado como 5 s. Corrigindo esse registro, qual é a média?`,
    n+13,[n+11,n+12,n+14,n+16],`Some 4 s ao total e divida de novo por 4. A média cresce 1 s.`,
    value=>4*(value-(n+12))===9-5,'s']],
  ['linhas-fila','Combinatória',1,3,n=>[
    `Quantas maneiras existem de sentar ${n+4} pessoas em uma fila se duas pessoas específicas precisam estar nas extremidades?`,
    2*factorial(n+2),[factorial(n+2),2*factorial(n+1),factorial(n+3),factorial(n+4)],`Há duas ordens para as extremidades. Permute as ${n+2} pessoas restantes nas vagas centrais.`,
    value=>value/2===factorial(n+2)]],
  ['tarifa-faixas','Funções',1,4,n=>[
    `Um serviço cobra R$ ${n+2} por unidade até a quinta e R$ ${n+1} por unidade adicional. Qual é o valor para oito unidades?`,
    8*n+13,[8*n+8,8*n+16,5*n+10,8*n+10],`Divida o consumo nas duas faixas: 5 × ${n+2} + 3 × ${n+1} = ${8*n+13}.`,
    value=>value-5*(n+2)===3*(n+1)]],
  ['congruencias','Teoria dos números',1,5,n=>[
    `Qual é o menor inteiro positivo que dá resto 1 ao dividir por ${n+2} e resto 2 ao dividir por ${n+3}?`,
    (n+2)*(n+2)+1,[(n+2)*(n+1)+1,n+5,(n+3)**2+1,(n+2)**2+2],`Escreva x = 1 + ${n+2}k. Como ${n+2} ≡ −1 módulo ${n+3}, obtém-se k ≡ −1 módulo ${n+3}. O menor k não negativo é ${n+2}.`,
    value=>Array.from({length:value},(_,i)=>i+1).find(x=>x%(n+2)===1 && x%(n+3)===2)===value]],
  ['derivada-coincidente','Cálculo para o ITA',1,6,n=>[
    `A reta tangente ao gráfico de f(x) = x³ − ${3*n*n}x no ponto de abscissa ${n} reencontra a curva em uma segunda abscissa. Qual é essa abscissa?`,
    -2*n,[-n,0,2*n,n+1],`Nesse ponto a derivada zera. A equação f(x) = f(${n}) possui a raiz dupla x = ${n}. O coeficiente de x² é zero, então a soma das três raízes com multiplicidade é zero.`,
    value=>value!==n && value**3-3*n*n*value===-2*n**3]],
  ['escala-tempo','Pré-física',1,1,n=>[
    `Uma medição durou ${n} min e 45 s. Qual foi a duração em segundos?`,
    60*n+45,[100*n+45,60*n+15,60*n,45*n],`Cada minuto contém 60 s. Some os 45 s ao produto 60 × ${n}.`,
    value=>Math.floor(value/60)===n && value%60===45,'s']],
  ['cin-movimento','Cinemática',1,2,n=>[
    `Um corpo parte da posição ${n} m e mantém velocidade de 3 m/s durante 8 s. Qual é a posição final?`,
    n+24,[n+10,n+11,n+18,n+8],`Some o deslocamento, 3 × 8 = 24 m, à posição inicial.`,
    value=>(value-n)/8===3,'m']],
  ['associacao-simetrica','Eletrodinâmica',1,3,n=>[
    `Dois resistores idênticos de ${2*n} Ω em paralelo estão em série com outro de ${n+1} Ω. Qual é a resistência equivalente do conjunto?`,
    2*n+1,[n,3*n+1,n+1,5*n+1],`O paralelo de duas resistências iguais vale metade de uma delas. Some ${n} Ω à resistência em série.`,
    value=>1/(value-(n+1))===2/(2*n),'Ω']],
  ['subida-ciclista','Trabalho e energia',1,4,n=>[
    `Um ciclista e a bicicleta somam ${10*n+60} kg. Em um trecho sobem 5 m, mantendo o mesmo módulo de velocidade. A força de resistência realiza −200 J de trabalho. Qual é o trabalho realizado pela propulsão? Use g = 10 m/s².`,
    500*n+3200,[500*n+2800,500*n+3000,500*n+200,200],`A energia cinética não muda. A propulsão compensa o aumento da energia gravitacional e os 200 J dissipados.`,
    value=>value-200===(10*n+60)*50,'J']],
  ['carga-aproximacao','Eletrostática',1,5,n=>[
    `Uma carga puntiforme positiva produz potencial elétrico ${6*n} V a uma distância r, com referência no infinito. Uma segunda carga, idêntica, fica a 3r desse ponto. Qual é o potencial resultante no ponto?`,
    8*n,[4*n,6*n,12*n,18*n],`O potencial é escalar e inversamente proporcional à distância. Some ${6*n} V e um terço desse valor.`,
    value=>(value-6*n)*3===6*n,'V']],
  ['mola-perda','MHS',1,6,n=>[
    `Um oscilador horizontal de massa 1 kg parte do deslocamento máximo em direção ao equilíbrio. Na primeira passagem por x = ${n} cm, sua energia cinética é três vezes a potencial elástica instantânea. Qual era o deslocamento máximo? Despreze dissipação.`,
    2*n,[n,3*n,4*n,5*n],`Nesse ponto a energia total é quatro vezes a potencial. Como a energia potencial elástica é proporcional a x², a amplitude vale o dobro de ${n} cm.`,
    value=>value>0 && value**2===4*n*n,'cm']],
  ['atomos-neutros','Modelos atômicos',1,1,n=>[
    `Um átomo neutro tem ${n+10} prótons e ${n+13} nêutrons. Quantos elétrons ele tem?`,
    n+10,[n+13,2*n+23,n+3,n+11],`As cargas se cancelam quando o número de elétrons é igual ao número de prótons.`,
    value=>(n+10)-value===0]],
  ['solucao-estoque','Soluções e misturas',1,2,n=>[
    `Uma solução estoque contém ${2*n} mol/L de soluto. Retira-se uma alíquota de 100 mL e adiciona-se água até atingir volume final de 400 mL. Qual a concentração final?`,
    n/2,[n,2*n,4*n,n/4],`A alíquota contém ${number(.2*n)} mol. Divida essa quantidade por 0,400 L: \\( C = \\frac{n}{V} \\).`,
    value=>Math.abs(.4*value-.1*2*n)<1e-9,'mol/L']],
  ['sal-limite','Cálculo estequiométrico',1,3,n=>[
    `Na reação 2 A + B → 3 C, misturam-se ${2*n+1} mol de A e ${n+2} mol de B. Qual é a quantidade máxima de C formada?`,
    3*n+1.5,[3*n,3*n+3,3*n+6,2*n+1],`Compare as quantidades por coeficiente. A permite ${number(n+.5)} mol de avanço, menos do que B. Multiplique por 3 para obter C.`,
    value=>value/3===(2*n+1)/2 && value/3<=n+2,'mol']],
  ['isolamento-bebida','Termoquímica',1,4,n=>[
    `Num recipiente ideal, misturam-se ${n} copos de água a 20 °C e três vezes esse volume de água a 60 °C. Sem perdas térmicas e com densidade e calor específico constantes, qual a temperatura final?`,
    50,[30,35,40,45],`A água quente tem três quartos da massa. Faça a média ponderada: (20 + 3 × 60)/4.`,
    value=>n*(value-20)===3*n*(60-value),'°C']],
  ['pressao-parcial','Gases',1,5,n=>[
    `Um recipiente rígido contém ${n} mol de O₂ e ${3*n} mol de N₂ ideais, inicialmente à pressão total de 4 atm. Retira-se metade do N₂ sem alterar a temperatura. Qual será a pressão total?`,
    2.5,[1.5,2,3,3.5],`A pressão inicial por mol é 4/(${4*n}). Restam ${number(2.5*n)} mol no volume inicial. A nova pressão vale cinco oitavos da inicial.`,
    value=>value/4===(n+1.5*n)/(4*n),'atm']],
  ['equilibrio-raiz','Equilíbrio Químico',1,6,n=>[
    `Em um recipiente, o estado inicial de A(g) ⇌ 2B(g) tem [A] = ${2*n} mol/L e [B] = 0. No equilíbrio [B] = ${2*n} mol/L. Qual é o valor numérico de Kc nas unidades correspondentes?`,
    4*n,[n,2*n,3*n,8*n],`Para formar ${2*n} mol/L de B, consomem-se ${n} mol/L de A. Então Kc = [B]²/[A] = ${(2*n)**2}/${n}.`,
    value=>value*(2*n-(2*n)/2)===(2*n)**2]],
];
function factorial(n) {
  return Array.from({length:n},(_,i)=>i+1).reduce((product,value)=>product*value,1);
}

export function buildProgression(groups) {
  const modules = new Map(groups.map(group=>[group.title,group]));
  return families.flatMap(([slug,title,position,nivel,make]) => {
    const aula = modules.get(title)?.items.find(item=>Number(item.position)===position)?.key;
    if (!aula) throw Error('Vínculo ausente na progressão: '+title);
    return [2,3,4,5,6,7].map((n,i) => {
      const [enunciado,value,distractors,explicacao,verify,unit] = make(n);
      const options = [...distractors];
      const gabarito = (slug.length+i)%5;
      options.splice(gabarito,0,value);
      if (new Set(options.map(number)).size !== 5 || !verify(options[gabarito]) ||
          options.some((answer,index)=>index!==gabarito && verify(answer))) throw Error('Gabarito inválido: '+slug+' '+n);
      const alternativas = options.map(answer=>number(answer)+(unit?' '+unit:''));
      return {id:'progressao-'+slug+'-'+n,aula,enunciado,alternativas,gabarito,explicacao,nivel,origem:progressionOrigin};
    });
  });
}
