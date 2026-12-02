export const expandedOrigin = 'Questão autoral · treino ampliado BBF';

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 5, useGrouping: false });
const f = value => decimal.format(value);
const superscript = value => String(value).replace(/[0-9-]/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹⁻'[digit === '-' ? 10 : Number(digit)]);
const choose2 = n => n * (n - 1) / 2;
const exercise = (prompt, answer, distractors, solution, unit = '') => ({ prompt, answer, distractors, solution, unit });
const variants = [2, 3, 4, 5, 6];

const mathematics = [
  ['maior-volume', 'Matemática do zero', 1, n => exercise(
    `Uma caixa contém ${2*n} garrafas de 750 mL e ${n} garrafas de 1,25 L. Quantos litros há no total?`,
    2.75*n, [1.25*n, 1.5*n, 2*n, 3*n], `Uma garrafa de 750 mL contém 0,75 L. Some 0,75 × ${2*n} a 1,25 × ${n} para obter ${f(2.75*n)} L.`, 'L')],
  ['metade-percentual', 'Matemática do zero', 1, n => exercise(
    `Uma equipe tem ${40*n} pessoas. Faltam 15% delas. Se metade das presentes usa camiseta azul, quantas camisetas azuis há entre as presentes?`,
    17*n, [20*n, 34*n, 14*n, 6*n], `Comparecem 85% da equipe, ou ${34*n} pessoas. Metade desse número é ${17*n}.`)],
  ['inequacao-modular', 'Matemática básica', 7, n => exercise(
    `Quantos inteiros x satisfazem |2x − ${2*n}| < ${2*n+1}?`,
    2*n+1, [2*n, 2*n+2, n+1, 4*n+1], `Divida por 2: |x − ${n}| < ${f(n+.5)}. Os inteiros possíveis vão de 0 a ${2*n}, inclusive.`)],
  ['fatoracao-diferenca-cubos', 'Matemática básica', 5, n => exercise(
    `Para x ≠ ${n}, simplifique (x³ − ${n**3})/(x − ${n}). Qual é o resultado em x = ${n+1}?`,
    3*n*n+3*n+1, [3*n*n, (n+1)**2, n*n+n+1, 3*n*n+n+1],
    `A diferença de cubos fatora como (x − ${n})(x² + ${n}x + ${n*n}). Após cancelar o primeiro fator, substitua x = ${n+1}.`)],
  ['inclusao-tres', 'Conjuntos', 4, n => exercise(
    `Três grupos têm ${8*n}, ${7*n} e ${6*n} membros. As interseções dos pares têm ${3*n}, ${2*n} e ${2*n} membros, incluindo os ${n} que estão nos três. Quantas pessoas distintas há na união?`,
    15*n, [14*n, 16*n, 13*n, 21*n], `Some os três totais, subtraia as três interseções de pares e some a interseção tripla: (21 − 7 + 1) × ${n}.`)],
  ['produto-com-restricao', 'Conjuntos', 1, n => exercise(
    `Em A = {1, …, ${n+2}} e B = {1, …, ${2*n+4}}, quantos pares (a, b) do produto A × B satisfazem b > a?`,
    (n+2)*(3*n+5)/2, [2*(n+2)**2, (n+2)*(3*n+7)/2, (n+2)*(n+1)/2, (n+2)**2],
    `Para cada a, há ${2*n+4} − a escolhas de b. Some as ${n+2} parcelas: ${n+2} × ${2*n+4} − ${n+2} × ${n+3}/2.`)],
  ['vertice-por-quadrado', 'Funções', 5, n => exercise(
    `Qual é o valor mínimo, para x real, de f(x) = x² − ${2*n}x + ${n*n+n+1}?`,
    n+1, [n, n*n+n+1, -(n+1), n+2], `Complete o quadrado: f(x) = (x − ${n})² + ${n+1}. O quadrado é zero em x = ${n}.`)],
  ['log-produto', 'Funções', 6, n => exercise(
    `Qual é a solução real de log₂(x − ${n}) + log₂(x + ${n}) = log₂(${2*n+1})?`,
    n+1, [n, n+2, 2*n+1, -(n+1)],
    `O domínio exige x > ${n}. Reúna os logaritmos: x² − ${n*n} = ${2*n+1}, então x² = ${(n+1)**2}. Só a raiz positiva pertence ao domínio.`)],
  ['resto-potencia', 'Teoria dos números', 5, n => {
    const exponent = 4*n+3;
    const divisor = 2*n+1;
    const remainder = Number(3n**BigInt(exponent)%BigInt(divisor));
    return exercise(`Qual é o resto da divisão de 3${superscript(exponent)} por ${divisor}?`, remainder,
      Array.from({ length: divisor }, (_, i) => i),
      `Como 3³ = 27 e 3⁴ = 81, reduza 27 × 81${superscript(n)} módulo ${divisor}, tomando o resto após cada multiplicação. O resto final é ${remainder}.`);
  }],
  ['sincronia-mmc', 'Teoria dos números', 1, n => exercise(
    `Três sinais piscam a cada ${4*n}, ${6*n} e ${9*n} segundos. Se piscam juntos agora, em quanto tempo voltarão a coincidir?`,
    36*n, [12*n, 18*n, 24*n, 54*n], `O menor múltiplo dos três períodos é ${n} vezes o MMC de 4, 6 e 9. Os fatores máximos exigidos são 2² e 3², dando ${36*n} s.`, 's')],
  ['area-dois-lados', 'Trigonometria', 2, n => exercise(
    `Dois lados de um triângulo medem ${2*n} cm e ${6*n} cm. O ângulo entre eles é 150°. Qual é a área?`,
    3*n*n, [6*n*n, 12*n*n, 1.5*n*n, 2*n*n], `Use A = ab sen(θ)/2. Como sen 150° = 1/2, a área é (${2*n} × ${6*n})/4.`, 'cm²')],
  ['periodo-angular', 'Trigonometria', 1, n => exercise(
    `Qual é o menor período positivo de f(x) = 4 cos(${n+2}x − π/3) + 2, em radianos?`,
    `2π/${n+2}`, [`π/${n+2}`, `${n+2}π`, `2π/${n+3}`, '2π'],
    `Em um período T, o argumento precisa avançar 2π. Então ${n+2}T = 2π. O deslocamento de fase e o termo constante não mudam o período.`)],
  ['pg-infinita', 'Sequências', 1, n => exercise(
    `Uma PG tem primeiro termo ${3*n} e razão 2/5. Quanto vale a soma dos infinitos termos?`,
    5*n, [6*n, 7*n, 3*n, 4*n], `Como a razão tem módulo menor que 1, a soma é a₁/(1 − q) = ${3*n}/(3/5) = ${5*n}.`)],
  ['interpolacao-pa', 'Sequências', 3, n => exercise(
    `Insira ${n} meios aritméticos entre 4 e ${3*n+7}. Qual é a soma apenas dos meios inseridos?`,
    n*(3*n+11)/2, [n*(3*n+7)/2, (n+2)*(3*n+11)/2, 3*n*n, n*(3*n+13)/2],
    `Na PA completa, cada par simétrico tem média [4 + ${3*n+7}]/2. A média dos ${n} termos internos é a mesma, portanto a soma é ${n} × ${f((3*n+11)/2)}.`)],
  ['diagonais-nao-vizinhas', 'Geometria Plana', 5, n => exercise(
    `Um polígono convexo tem ${n+5} vértices. Quantas diagonais ele tem?`,
    (n+5)*(n+2)/2, [choose2(n+5), (n+5)*(n+2), n+2, (n+4)*(n+1)/2],
    `De cada vértice saem ${n+2} diagonais, excluindo o próprio vértice e os dois vizinhos. Divida ${n+5} × ${n+2} por 2 para não contar os segmentos duas vezes.`)],
  ['homotetia-coroa', 'Geometria Plana', 11, n => exercise(
    `Entre duas circunferências concêntricas de raios ${n} cm e ${n+2} cm, qual é o coeficiente de π na área da coroa circular, em cm²?`,
    4*n+4, [4, 4*n, 2*n+2, 4*n+8], `A área é π[(${n+2})² − ${n}²]. Pela diferença de quadrados, o coeficiente é 2 × ${2*n+2}.`)],
  ['comissao-mista', 'Combinatória', 2, n => exercise(
    `Há ${n+2} estudantes de Matemática e ${n+3} de Física, sem sobreposição. Quantas comissões de três pessoas têm exatamente duas de Matemática e uma de Física?`,
    choose2(n+2)*(n+3), [(n+2)*(n+3), 2*choose2(n+2)*(n+3), choose2(n+3)*(n+2), choose2(n+2)],
    `Escolha duas pessoas de Matemática sem ordem, em C(${n+2}, 2) = ${choose2(n+2)} maneiras. Para cada par, há ${n+3} escolhas de Física.`)],
  ['binomio-quadratico', 'Combinatória', 1, n => exercise(
    `Qual é o coeficiente de x² na expansão de (1 + 3x)${superscript(n+3)}?`,
    9*choose2(n+3), [3*choose2(n+3), 18*(n+3), choose2(n+3), 9*choose2(n+4), 27*choose2(n+3)],
    `O termo em x² escolhe o fator 3x em dois dos ${n+3} parênteses. Seu coeficiente é 3² C(${n+3}, 2) = ${9*choose2(n+3)}.`)],
  ['probabilidade-complemento', 'Probabilidade', 1, n => exercise(
    `Um dado justo de ${2*n+4} faces, numeradas de 1 a ${2*n+4}, é lançado duas vezes. Qual é o numerador da probabilidade de sair pelo menos um 1 se o denominador for ${(2*n+4)**2}?`,
    4*n+7, [2*n+4, 4*n+8, 1, (2*n+3)**2], `Há ${(2*n+4)**2} pares equiprováveis e ${(2*n+3)**2} pares sem 1. A diferença é ${4*n+7}.`)],
  ['probabilidade-condicional-turma', 'Probabilidade', 1, n => exercise(
    `De ${8*n} alunos, ${3*n} participam do clube e ${n+1} participam do clube e da olimpíada. Sabendo que um aluno sorteado participa do clube, qual é a chance de também participar da olimpíada?`,
    `${n+1}/${3*n}`, [`${n+1}/${8*n}`, `${n}/${3*n}`, `${n+1}/${5*n}`, `${n+2}/${3*n}`],
    `O universo condicionado é o clube, com ${3*n} alunos. Desses, ${n+1} participam da olimpíada. Divida ${n+1} por ${3*n}.`)],
  ['transposta-produto', 'Matrizes', 1, n => exercise(
    `Se A tem linhas (${n}, 2) e (1, ${n+1}), qual é a entrada da linha 1, coluna 1 de AᵀA?`,
    n*n+1, [n*n+4, n*n, (n+1)**2+1, 2*n, (n+2)**2], `A entrada pedida é o produto escalar da primeira coluna de A com ela mesma: ${n}² + 1².`)],
  ['antissimetria', 'Matrizes', 2, n => exercise(
    `Uma matriz real A de ordem 3 é antissimétrica, isto é, Aᵀ = −A. Se A₁₂ = ${n+1} e A₂₃ = −${2*n+2}, quanto vale A₂₁ + A₃₂ + A₃₃?`,
    n+1, [-n-1, 0, 3*n+3, -3*n-3], `A₂₁ = −${n+1} e A₃₂ = ${2*n+2}. Uma entrada da diagonal coincide com seu oposto, então A₃₃ = 0.`)],
  ['det-operacoes', 'Determinantes', 4, n => exercise(
    `Uma matriz quadrada tem determinante ${n}. Trocam-se duas linhas e, em seguida, multiplica-se uma linha por 3. Qual é o determinante final?`,
    -3*n, [3*n, -n, n, -9*n], `A troca de duas linhas inverte o sinal. Escalar uma única linha por 3 escala todo o determinante por 3.`)],
  ['det-triangular', 'Determinantes', 3, n => exercise(
    `Calcule o determinante da matriz triangular com linhas (${n}, 1, 3), (0, −${n+1}, 2) e (0, 0, 4).`,
    -4*n*(n+1), [4*n*(n+1), -n*(n+1), -4*n*n, -4*(n+1)**2],
    `Em uma matriz triangular, o determinante é o produto da diagonal: ${n} × (−${n+1}) × 4.`)],
  ['sistema-com-parametro', 'Sistemas Lineares', 1, n => exercise(
    `Para qual valor de k o sistema ${n}x + 3y = ${n+6} e ${2*n}x + 6y = k tem infinitas soluções?`,
    2*(n+6), [n+6, n, 3*(n+6), 4*(n+6)], `Os coeficientes da segunda equação são o dobro dos coeficientes da primeira. Para representar a mesma reta, seu termo independente também precisa ser o dobro de ${n+6}.`)],
  ['sistema-interpretado', 'Sistemas Lineares', 1, n => exercise(
    `Uma loja vendeu ${5*n} bilhetes, alguns de R$ 6 e outros de R$ 10, arrecadando R$ ${38*n}. Quantos bilhetes de R$ 10 vendeu?`,
    2*n, [n, 3*n, 4*n, 5*n], `Se todos fossem de R$ 6, a receita seria ${30*n}. Cada bilhete de R$ 10 acrescenta R$ 4. O acréscimo total ${8*n} corresponde a ${2*n} bilhetes.`)],
  ['resto-de-polinomio', 'Polinômios', 7, n => exercise(
    `Qual é o resto da divisão de P(x) = 2x³ − 5x + ${n+1} por x + ${n}?`,
    -2*n**3+6*n+1, [2*n**3-4*n+1, -2*n**3-4*n+1, -2*n**3+5*n, 2*n**3+6*n+1],
    `O teorema do resto diz que o resto é P(−${n}). Avalie 2(−${n})³ − 5(−${n}) + ${n+1}.`)],
  ['girard-quadratica', 'Polinômios', 1, n => exercise(
    `Se α e β são as raízes de x² − ${2*n}x + ${n*n-1} = 0, quanto vale α² + β²?`,
    2*n*n+2, [2*n*n-2, 4*n*n, n*n-1, 2*n*n+4],
    `Pelas relações de Girard, α + β = ${2*n} e αβ = ${n*n-1}. Assim α² + β² = (α + β)² − 2αβ.`)],
  ['complexo-inverso', 'Números complexos', 2, n => exercise(
    `Qual é a parte imaginária de 1/(${n} + i)?`,
    `−1/${n*n+1}`, [`1/${n*n+1}`, `−1/${n*n-1}`, `−${n}/${n*n+1}`, `1/${n*n-1}`],
    `Multiplique numerador e denominador pelo conjugado ${n} − i. O denominador é ${n*n+1}, e o coeficiente de i no numerador é −1.`)],
  ['complexo-distancia', 'Números complexos', 3, n => exercise(
    `No plano complexo, qual é a distância entre z = ${n} + ${3*n}i e w = −${3*n} + ${6*n}i?`,
    5*n, [3*n, 4*n, 7*n, 9*n], `A diferença entre as coordenadas reais tem módulo ${4*n}, e a entre as imaginárias tem módulo ${3*n}. A distância é a hipotenusa, ${5*n}.`)],
  ['ponto-reta-distancia', 'Geometria Analítica', 8, n => exercise(
    `Qual é a distância de P = (${n}, −${n}) à reta 3x − 4y − ${2*n} = 0?`,
    n, [n/5, 2*n/5, 7*n/5, 5*n], `O módulo do numerador é |3 × ${n} − 4 × (−${n}) − ${2*n}| = ${5*n}. Divida por √(3² + 4²) = 5.`)],
  ['parabola-foco', 'Geometria Analítica', 14, n => exercise(
    `Qual é a ordenada do foco da parábola x² = ${8*n}y, cujo vértice é a origem?`,
    2*n, [n, 4*n, 8*n, -2*n], `Na forma x² = 4py, o foco é (0, p). Igualando 4p a ${8*n}, obtemos p = ${2*n}.`)],
  ['tronco-razao', 'Geometria Espacial', 3, n => exercise(
    `Um corte paralelo à base separa a ponta de um cone reto. A altura da ponta é 1/${n+2} da altura total. Qual é a fração do volume total que permanece no tronco?`,
    `${(n+2)**3-1}/${(n+2)**3}`, [`1/${(n+2)**3}`, `${n+1}/${n+2}`, `${(n+2)**2-1}/${(n+2)**2}`, `${(n+2)**3+1}/${(n+2)**3}`],
    `O volume da ponta escala pelo cubo da razão linear, ou 1/${(n+2)**3}. Retire essa fração do volume total.`)],
  ['esfera-em-cubo', 'Geometria Espacial', 4, n => exercise(
    `Uma esfera é inscrita num cubo de aresta ${2*n} cm, tocando as seis faces. Qual é o coeficiente de π no volume da esfera, arredondado a duas casas?`,
    Number((4*n**3/3).toFixed(2)), [Number((n**3/3).toFixed(2)), n**3, 4*n**3, Number((8*n**3/3).toFixed(2))],
    `O diâmetro da esfera é a aresta do cubo, logo o raio é ${n} cm. O coeficiente procurado é 4 × ${n}³/3.`, 'cm³')],
  ['limite-fatoracao', 'Cálculo para o ITA', 2, n => exercise(
    `Calcule o limite de (x³ − ${n**3})/(x − ${n}) quando x tende a ${n}.`,
    3*n*n, [n*n, 2*n*n, 3*n, 0, 4*n*n], `Para x ≠ ${n}, o quociente é x² + ${n}x + ${n*n}. Esse polinômio tende a ${3*n*n}.`)],
  ['derivada-quociente', 'Cálculo para o ITA', 3, n => exercise(
    `Se f(x) = (x² + ${n})/(x + 1), qual é o valor de f′(0)?`,
    -n, [n, 0, 2*n, 1-n], `No ponto 0, a derivada do numerador é 0 e a do denominador é 1. A regra do quociente dá [0 × 1 − ${n} × 1]/1² = −${n}.`)],
];

const physics = [
  ['produto-escalar', 'Pré-física', 4, n => exercise(
    `No plano cartesiano, A = (${n}, ${2*n}) e B = (3, −2). Quanto vale A · B?`,
    -n, [n, 3*n, -4*n, 7*n], `Multiplique as componentes correspondentes e some: 3 × ${n} + (−2) × ${2*n} = −${n}.`)],
  ['angulo-componente', 'Pré-física', 3, n => exercise(
    `Um vetor deslocamento de módulo ${4*n} m forma 60° com a direção horizontal positiva. Qual é sua componente horizontal?`,
    2*n, [n, 3*n, 4*n, 8*n], `A projeção horizontal é o produto do módulo por cos 60° = 1/2. Portanto vale ${2*n} m.`, 'm')],
  ['micro-milimetros', 'Análise dimensional', 1, n => exercise(
    `Uma película mede ${25*n} µm de espessura. Qual é essa espessura em milímetros?`,
    .025*n, [.25*n, .0025*n, 2.5*n, 25*n], `Um milímetro contém 1.000 micrômetros. Divida ${25*n} por 1.000.`, 'mm')],
  ['densidade-superficial', 'Análise dimensional', 2, n => exercise(
    `Uma folha uniforme tem massa ${4*n} g e área 200 cm². Qual é a massa por unidade de área no SI?`,
    .2*n, [.02*n, 2*n, .002*n, 20*n], `No SI, a massa vale ${f(.004*n)} kg, e a área é 200 × 10⁻⁴ = 0,020 m². Divida a massa pela área.`, 'kg/m²')],
  ['queda-horizontal', 'Cinemática', 1, n => exercise(
    `Uma esfera sai horizontalmente de uma mesa de 1,25 m de altura a ${2*n} m/s. Sem resistência do ar e com g = 10 m/s², a que distância horizontal da borda ela toca o chão?`,
    n, [n/2, 1.5*n, 2*n, 4*n], `A queda leva √(2 × 1,25/10) = 0,50 s. Na horizontal, a velocidade se mantém, e a distância vale ${2*n} × 0,50.`, 'm')],
  ['encontro-retilineo', 'Cinemática', 4, n => exercise(
    `Dois ciclistas estão separados por ${150*n} m e seguem em sentidos opostos na direção um do outro, com velocidades de 6 e 9 m/s. Em quanto tempo se encontram?`,
    10*n, [5*n, 15*n, 25*n, 50*n], `A separação diminui a 6 + 9 = 15 m/s. Divida ${150*n} m pela rapidez de aproximação.`, 's')],
  ['elevador-normal', 'Leis de Newton', 5, n => exercise(
    `Uma balança está no piso de um elevador que acelera 2 m/s² para cima. Uma pessoa de massa ${10*n} kg fica sobre a balança. Para g = 10 m/s², qual é a força normal?`,
    120*n, [80*n, 100*n, 20*n, 140*n], `Escolha para cima como positivo. N − mg = ma, logo N = ${10*n}(10 + 2).`, 'N')],
  ['atwood-ideal', 'Leis de Newton', 10, n => exercise(
    `Uma polia ideal liga massas suspensas de ${3*n} kg e ${2*n} kg. Use g = 10 m/s². Qual é a tração no fio durante o movimento?`,
    24*n, [20*n, 30*n, 12*n, 36*n], `A aceleração é a diferença das massas dividida pela soma, vezes g: 2 m/s². Para a massa menor, que sobe, T = ${2*n}(10 + 2).`, 'N')],
  ['centro-de-massa-linear', 'Estática', 2, n => exercise(
    `Uma massa de 2 kg está na origem de um eixo e outra, de 3 kg, em x = ${5*n} cm. Qual é a coordenada do centro de massa?`,
    3*n, [2*n, n, 4*n, 5*n], `A média ponderada das posições pelas massas é (2 × 0 + 3 × ${5*n})/5.`, 'cm')],
  ['apoios-barra', 'Estática', 5, n => exercise(
    `Uma barra horizontal de massa desprezível e comprimento 4 m tem apoio em cada ponta. Uma carga de ${100*n} N é aplicada para baixo a 1 m da ponta esquerda. Qual é a força vertical do apoio direito?`,
    25*n, [50*n, 75*n, 100*n, 20*n], `O torque sobre a ponta esquerda é ${100*n} × 1. O apoio direito atua a 4 m do mesmo eixo, então sua força é esse torque dividido por 4.`, 'N')],
  ['compressao-mola', 'Trabalho e energia', 3, n => exercise(
    `Um bloco desliza sem atrito a partir do repouso, perde altura de ${n} m e comprime uma mola de constante k = 400 N/m. A massa é 2 kg. Na compressão máxima, quanto vale x², usando g = 10 m/s²?`,
    n/10, [n/20, n/5, n/4, n], `Iguale a perda gravitacional à energia elástica: 2 × 10 × ${n} = 400x²/2. Assim x² = ${f(n/10)} m².`, 'm²')],
  ['trabalho-atrito', 'Trabalho e energia', 2, n => exercise(
    `Uma caixa percorre ${3*n} m em linha reta e sofre atrito cinético constante de 8 N, oposto ao deslocamento. Qual é o trabalho do atrito?`,
    -24*n, [24*n, -8*n, -16*n, -32*n], `O ângulo entre a força e o deslocamento é 180°, de cosseno −1. O trabalho é −8 × ${3*n}.`, 'J')],
  ['recuo-patins', 'Impulso e quantidade de movimento', 4, n => exercise(
    `Sobre uma pista sem atrito, duas pessoas inicialmente em repouso se empurram. Uma tem 60 kg e passa a ${n} m/s para a direita. Qual é a rapidez da outra, de 40 kg?`,
    1.5*n, [.5*n, n, 2*n, 2.5*n], `O momento horizontal total continua zero. Os momentos têm módulos iguais, então 40v = 60 × ${n}. A segunda pessoa move-se para a esquerda.`, 'm/s')],
  ['impulso-rebate', 'Impulso e quantidade de movimento', 4, n => exercise(
    `Uma bola de 0,40 kg chega a uma parede a ${3*n} m/s e retorna na mesma linha a ${2*n} m/s. Qual é o módulo do impulso recebido da parede?`,
    2*n, [.4*n, .8*n, 1.2*n, 5*n], `As velocidades têm sentidos opostos, então a variação de velocidade tem módulo ${3*n} + ${2*n}. Multiplique por 0,40 kg.`, 'N·s')],
  ['orbita-periodo', 'Gravitação', 7, n => exercise(
    `Para um satélite circular a uma distância r do centro do planeta, o período é ${n} h. Qual seria o período a 4r, em outra órbita circular no mesmo planeta?`,
    8*n, [2*n, 4*n, 16*n, 64*n], `Pela terceira lei de Kepler, T² é proporcional a r³. O período é multiplicado por 4^(3/2) = 8.`, 'h')],
  ['escape-com-g', 'Gravitação', 5, n => exercise(
    `Um planeta esférico tem raio de ${1000*n} km e aceleração gravitacional de 5 m/s² na superfície. Qual é o quadrado da velocidade de escape no SI, a partir da superfície?`,
    1e7*n, [5e6*n, 1e6*n, 2e7*n, 5e7*n], `A conservação da energia dá v² = 2GM/R = 2gR. Converta o raio para ${1e6*n} m e multiplique por 10.`, 'm²/s²')],
  ['mhs-velocidade-maxima', 'MHS', 3, n => exercise(
    `Um oscilador harmônico tem amplitude ${n} cm e frequência angular de 5 rad/s. Qual é sua velocidade máxima em cm/s?`,
    5*n, [n/5, n, 2*n, 25*n], `A velocidade tem amplitude ωA = 5 × ${n}. Ela atinge esse módulo ao passar pela posição de equilíbrio.`, 'cm/s')],
  ['mhs-energia-posicao', 'MHS', 4, n => exercise(
    `Em uma mola ideal, a energia mecânica total do oscilador é ${4*n} J. Qual é a energia cinética quando seu deslocamento tem módulo igual à metade da amplitude?`,
    3*n, [n, 2*n, 4*n, 0], `A energia potencial elástica escala com x². Em x = A/2, ela vale um quarto da energia total, restando três quartos como energia cinética.`, 'J')],
  ['pressao-manometrica', 'Hidrostática', 4, n => exercise(
    `Um ponto está ${n} m abaixo da superfície de um reservatório de água em repouso. Use densidade 1.000 kg/m³ e g = 10 m/s². Qual é a diferença entre a pressão nesse ponto e a da superfície?`,
    10*n, [n, 5*n, 20*n, 100*n], `Pela lei de Stevin, Δp = ρgh = 10.000 × ${n} Pa. Converta para kPa dividindo por 1.000.`, 'kPa')],
  ['fracao-submersa', 'Hidrostática', 1, n => exercise(
    `Um bloco de densidade média ${100*n} kg/m³ flutua em água de densidade 1.000 kg/m³. Qual porcentagem de seu volume fica submersa?`,
    10*n, [5*n, 8*n, 12*n, 15*n], `Em equilíbrio, o peso é igual ao empuxo. A fração submersa é ρ do bloco dividido por ρ da água, ou ${n}/10.`, '%')],
  ['torricelli-velocidade', 'Hidrodinâmica', 2, n => exercise(
    `Um reservatório aberto e largo tem um pequeno furo a ${f(n*n/20)} m abaixo da superfície do líquido. Use g = 10 m/s² e escoamento ideal. Qual é a rapidez de saída?`,
    n, [n/2, 2*n, 3*n, 4*n], `Pela relação de Torricelli, v = √(2gh). Como 2gh = ${n*n} m²/s², temos v = ${n} m/s.`, 'm/s')],
  ['bernoulli-diferenca', 'Hidrodinâmica', 1, n => exercise(
    `Água escoa horizontalmente por um tubo. A velocidade é ${n} m/s na seção larga e ${3*n} m/s na estreita. Use ρ = 1.000 kg/m³. Quanto a pressão na seção larga excede a da estreita, no modelo ideal?`,
    4*n*n, [2*n*n, 3*n*n, 8*n*n, 9*n*n], `À mesma altura, Bernoulli dá p₁ − p₂ = ρ(v₂² − v₁²)/2 = 4.000 × ${n}² Pa. Em kPa, o resultado é ${4*n*n}.`, 'kPa')],
  ['mistura-calorimetria', 'Termologia', 8, n => exercise(
    `Num recipiente ideal, misturam-se ${100*n} g de água a 20 °C com 300 g de água a 60 °C. Qual é a temperatura de equilíbrio, arredondada a duas casas decimais?`,
    Number(((20*n+180)/(n+3)).toFixed(2)), [20, 30, 50, 60], `Sem perda de calor e com a mesma capacidade térmica por grama, a temperatura é a média ponderada (20 × ${n} + 3 × 60)/(${n} + 3).`, '°C')],
  ['dilatacao-linear', 'Termologia', 3, n => exercise(
    `Uma barra mede ${n} m. Seu coeficiente de dilatação linear é 2,0 × 10⁻⁵ °C⁻¹. Quanto aumenta seu comprimento ao aquecer 50 °C?`,
    n, [.1*n, .5*n, 2*n, 10*n], `O acréscimo é L₀αΔT = ${n} × 2,0 × 10⁻⁵ × 50 m = ${f(.001*n)} m. Converta para milímetros.`, 'mm')],
  ['carnot-calor-descartado', 'Termodinâmica', 5, n => exercise(
    `Uma máquina de Carnot opera entre 600 K e 360 K. Em cada ciclo absorve ${100*n} J da fonte quente. Quanto calor rejeita à fonte fria?`,
    60*n, [40*n, 20*n, 80*n, 100*n], `Para o ciclo reversível, Qf/Qq = Tf/Tq = 360/600 = 0,60. Multiplique pela energia absorvida.`, 'J')],
  ['gas-isocorico', 'Termodinâmica', 1, n => exercise(
    `Um gás ideal num recipiente rígido tem pressão ${2*n} atm a 300 K. Com a mesma quantidade de gás, qual será a pressão a 450 K?`,
    3*n, [n, 1.5*n, 2*n, 4*n], `Com n de mols e V fixos, P/T é constante. Multiplique a pressão inicial por 450/300 = 1,5.`, 'atm')],
  ['corda-segundo-harmonico', 'Ondulatória', 7, n => exercise(
    `Uma corda fixa nas duas extremidades tem ${f(n/2)} m de comprimento. A rapidez de onda na corda vale 24 m/s. Qual é a frequência do segundo harmônico?`,
    48/n, [24/n, 72/n, 96/n, 12/n], `No segundo harmônico a corda contém um comprimento de onda completo. Logo λ = ${f(n/2)} m e f = 24/λ.`, 'Hz')],
  ['eco-profundidade', 'Ondulatória', 13, n => exercise(
    `Um sonar envia um pulso vertical e recebe o eco após ${f(.04*n)} s. Use velocidade do som na água de 1.500 m/s. A que profundidade está o obstáculo?`,
    30*n, [15*n, 60*n, 45*n, 90*n], `O pulso percorre duas vezes a profundidade. Portanto a distância é 1.500 × ${f(.04*n)}/2.`, 'm')],
  ['aumento-lente-real', 'Óptica', 5, n => exercise(
    `Uma lente delgada convergente de foco ${n} cm recebe um objeto real a ${f((n+2)*n/2)} cm. Qual é o aumento linear com sinal, na convenção usual?`,
    `−2/${n}`, [`2/${n}`, `−1/${n}`, `−2/${n+2}`, `−${n+2}/2`],
    `Da equação da lente, p′/p = f/(p − f). Aqui p − f = ${f(n*n/2)} cm. Com o sinal de inversão, o aumento é −2/${n}.`)],
  ['distancia-espelho-plano', 'Óptica', 9, n => exercise(
    `Um objeto se aproxima de um espelho plano fixo de ${4*n} m para ${n} m de distância. Em quanto diminui a separação entre o objeto e sua imagem?`,
    6*n, [3*n, 4*n, 7*n, 8*n], `A distância objeto–imagem é o dobro da distância objeto–espelho. Sua diminuição é 2 × (${4*n} − ${n}).`, 'm')],
  ['energia-capacitor', 'Eletrostática', 1, n => exercise(
    `Um capacitor de ${2*n} µF é carregado a 10 V. Qual é a energia nele armazenada, em microjoules?`,
    100*n, [20*n, 50*n, 200*n, 400*n], `Use U = CV²/2. Capacitância em µF e tensão em V produzem energia em µJ, portanto U = ${2*n} × 100/2.`, 'µJ')],
  ['coulomb-escala', 'Eletrostática', 5, n => exercise(
    `Duas cargas puntiformes se repelem com força de ${18*n} N. Sem mudar o meio, dobre uma das cargas e triplique a distância. Qual é a nova intensidade da força?`,
    4*n, [2*n, 6*n, 9*n, 12*n], `Pela lei de Coulomb, a força escala com o produto das cargas e com 1/r². O novo valor é ${18*n} × 2/9.`, 'N')],
  ['resistores-paralelos-iguais', 'Eletrodinâmica', 6, n => exercise(
    `Três resistores de ${6*n} Ω cada estão em paralelo. Qual é a resistência equivalente?`,
    2*n, [n, 3*n, 6*n, 18*n], `Para três resistências iguais em paralelo, R equivalente = R/3. Assim vale ${6*n}/3 = ${2*n} Ω.`, 'Ω')],
  ['energia-eletrica-kwh', 'Eletrodinâmica', 8, n => exercise(
    `Uma lâmpada ideal consome 120 W e fica ligada por ${5*n} h. Qual é o consumo de energia em kWh?`,
    .6*n, [.06*n, .12*n, 1.2*n, 6*n], `A potência equivale a 0,120 kW. Multiplicando por ${5*n} h, o consumo é ${f(.6*n)} kWh.`, 'kWh')],
  ['faraday-fluxo', 'Eletromagnetismo', 8, n => exercise(
    `O fluxo magnético através de cada espira de uma bobina de ${50*n} espiras diminui uniformemente 0,020 Wb em 0,10 s. Qual é o módulo da força eletromotriz induzida?`,
    10*n, [n, 2*n, 5*n, 20*n], `A lei de Faraday dá |ε| = N|ΔΦ|/Δt = ${50*n} × 0,020/0,10.`, 'V')],
  ['transformador-corrente', 'Eletromagnetismo', 2, n => exercise(
    `Um transformador ideal tem ${100*n} espiras no primário, ${20*n} no secundário e corrente eficaz de ${n} A no primário. Qual é a corrente eficaz no secundário?`,
    5*n, [n/5, n, 2*n, 10*n], `O secundário tem um quinto das espiras e um quinto da tensão. Para conservar a potência, sua corrente deve ser cinco vezes maior: ${5*n} A.`, 'A')],
  ['de-broglie-razao', 'Física moderna', 11, n => exercise(
    `Uma partícula tem comprimento de onda de De Broglie λ. Seu momento linear aumenta para ${n+1} vezes o valor inicial. Como fica o novo comprimento de onda?`,
    `λ/${n+1}`, [`${n+1}λ`, `λ/${n}`, `λ/${(n+1)**2}`, 'λ'],
    `O comprimento de onda é λ = h/p. Se o momento aumenta por um fator ${n+1}, o comprimento diminui pelo mesmo fator.`)],
  ['foton-frequencia', 'Física moderna', 6, n => exercise(
    `Um primeiro fóton tem energia ${n} eV. O comprimento de onda de um segundo fóton é quatro vezes o do primeiro. Qual é a energia do segundo?`,
    n/4, [n/2, n, 2*n, 4*n], `E = hc/λ. Ao quadruplicar o comprimento de onda, a energia cai a um quarto do valor inicial.`, 'eV')],
  ['integral-forca-linear', 'Aprofundamento Física', 1, n => exercise(
    `Uma força em newtons varia com a posição x, em metros, segundo F(x) = ${2*n}x. Quanto trabalho realiza de x = 0 a x = 3 m, no mesmo sentido do movimento?`,
    9*n, [3*n, 6*n, 12*n, 18*n], `O trabalho é a integral da força espacial. A integral de ${2*n}x é ${n}x², que varia de zero a ${9*n}.`, 'J')],
  ['alcance-angulo-maximo', 'Aprofundamento Física', 2, n => exercise(
    `Num lançamento sem resistência do ar, com rapidez inicial de ${10*n} m/s e chegada à mesma altura da saída, qual é o maior alcance horizontal para g = 10 m/s²?`,
    10*n*n, [5*n*n, 15*n*n, 20*n*n, 25*n*n], `O alcance vale v₀² sen(2θ)/g e é máximo para θ = 45°. Divida ${100*n*n} por 10.`, 'm')],
];

const organicCases = [
  ['CH₃CH₂CH₂COOH', 'Ácido carboxílico', 'A extremidade –C(=O)OH é o grupo carboxila.'],
  ['CH₃CH₂OCH₂CH₃', 'Éter', 'O oxigênio está ligado a dois grupos carbônicos, sem carbonila vizinha.'],
  ['CH₃CH₂CH₂CONH₂', 'Amida', 'O átomo de nitrogênio está ligado diretamente ao carbono da carbonila.'],
  ['CH₃CH₂CH₂NH₂', 'Amina', 'O –NH₂ ligado a carbono saturado, sem carbonila adjacente, caracteriza uma amina primária.'],
  ['CH₃CH(OH)CH₂CH₃', 'Álcool', 'A hidroxila –OH está ligada a um carbono saturado.'],
];

const isomerCases = [
  ['butan-1-ol e butan-2-ol', 'Posição', 'A hidroxila muda de posição na mesma cadeia linear.'],
  ['butano e 2-metilpropano', 'Cadeia', 'A fórmula C₄H₁₀ é a mesma, mas um esqueleto é linear e o outro é ramificado.'],
  ['propanal e propanona', 'Função', 'A fórmula C₃H₆O é comum a um aldeído e uma cetona.'],
  ['1-cloropropano e 2-cloropropano', 'Posição', 'O cloro ocupa posições diferentes na mesma cadeia de três carbonos.'],
  ['butanal e butan-2-ona', 'Função', 'A carbonila terminal pertence a um aldeído, e a carbonila interna pertence a uma cetona.'],
];

const chemistry = [
  ['bohr-energia-nivel', 'Modelos atômicos', 1, n => exercise(
    `Para um átomo de hidrogênio no modelo de Bohr, Eⱼ = −13,6/j² eV. Qual é a razão entre o módulo da energia no nível j = ${n} e o módulo da energia no estado fundamental?`,
    `1/${n*n}`, [`1/${n}`, `1/${n**3}`, String(n*n), '1'],
    `Dividir os módulos cancela o fator 13,6. Resta 1/${n}², pois o estado fundamental tem j = 1.`)],
  ['eletrons-ion', 'Modelos atômicos', 3, n => exercise(
    `Um átomo de número atômico ${2*n+10} transforma-se em cátion de carga 2+. Quantos elétrons há no cátion?`,
    2*n+8, [2*n+10, 2*n+12, 2*n+6, 2*n+7], `O átomo neutro tem ${2*n+10} elétrons. O cátion 2+ perdeu dois elétrons, portanto restam ${2*n+8}.`)],
  ['precipitacao-cloreto', 'Reações inorgânicas', 1, n => exercise(
    `Considere o modelo ideal em que todo Ag⁺ de ${10*n} mL de AgNO₃ 0,10 mol/L precipita como AgCl, com Cl⁻ em excesso. Quantos milimols de AgCl se formam?`,
    n, [n/10, n/2, 2*n, 10*n], `A equação iônica é Ag⁺ + Cl⁻ → AgCl(s). A quantidade de Ag⁺, em mmol, vale 0,10 × ${10*n} = ${n}. A proporção é um para um.`, 'mmol')],
  ['neutralizacao-protons', 'Reações inorgânicas', 2, n => exercise(
    `Para neutralizar completamente ${n} mmol de um ácido diprótico H₂A, quantos mmol de um hidróxido M(OH)₂ são necessários, assumindo que seus dois grupos OH⁻ reagem?`,
    n, [n/4, n/2, 2*n, 4*n], `Cada unidade de H₂A pode doar dois prótons e cada unidade de M(OH)₂ oferece duas hidroxilas. A razão entre as quantidades de ácido e base é 1:1.`, 'mmol')],
  ['limitante-agua', 'Cálculo estequiométrico', 7, n => exercise(
    `Em 2H₂ + O₂ → 2H₂O, misturam-se inicialmente ${3*n} mol de H₂ e ${n} mol de O₂. Após reação completa, quantos mols de H₂ sobram?`,
    n, [0, n/2, 2*n, 3*n], `O oxigênio é limitante. Seus ${n} mol consomem ${2*n} mol de H₂. Subtraia de ${3*n} mol para encontrar o excesso.`, 'mol')],
  ['pureza-media', 'Cálculo estequiométrico', 8, n => exercise(
    `Misturam-se ${10*n} g de um sólido com ${60+6*n}% de pureza e ${20*n} g do mesmo sólido com 45% de pureza. Qual é a pureza do total, em massa?`,
    50+2*n, [45, 50+n, 50+3*n, 60+6*n], `As massas estão na razão 1:2. A média ponderada dos percentuais é [${60+6*n} + 2 × 45]/3 = ${50+2*n}%.`, '%')],
  ['formula-empirica-oxido', 'Cálculo estequiométrico', 4, n => exercise(
    `A análise de um óxido de ferro encontra ${112*n} g de Fe e ${48*n} g de O. Use massas molares 56 e 16 g/mol. Qual é a fórmula empírica?`,
    'Fe₂O₃', ['FeO', 'FeO₂', 'Fe₃O₄', 'Fe₂O'], `As quantidades são ${2*n} mol de Fe e ${3*n} mol de O. Reduzindo a razão ao menor par inteiro, obtemos Fe:O = 2:3.`)],
  ['fracao-massica-solucao', 'Soluções e misturas', 1, n => exercise(
    `Uma solução aquosa de sacarose de massa total 100 g contém ${5*n} g de sacarose dissolvida. Qual é o percentual em massa de água?`,
    100-5*n, [5*n, 100-4*n, 100-6*n, 100-8*n], `A massa de água é a diferença 100 − ${5*n} g. Como a solução tem 100 g, o número em gramas coincide com o percentual.`, '%')],
  ['concentracao-mesmo-soluto', 'Soluções e misturas', 1, n => exercise(
    `Misturam-se ${10*n} mL de uma solução 0,20 mol/L e ${30*n} mL de outra solução ${f(.20+.10*n)} mol/L do mesmo soluto. Com volumes aditivos, qual é a concentração final?`,
    .20+.075*n, [.30+.05*n, .20+.10*n, .20, .20+.025*n, .20+.125*n], `Some os mols e divida pelo volume total. Os volumes estão na razão 1:3, então a média ponderada é (0,20 + 3 × ${f(.20+.10*n)})/4.`, 'mol/L')],
  ['coloide-classificacao', 'Colóides', 1, n => {
    const cases = [
      ['gelatina firme', 'Líquido em uma rede sólida', 'No gel, o fluido fica retido na rede que forma o meio contínuo.'],
      ['fumaça em que predominam partículas de fuligem suspensas', 'Sólido em gás', 'A fuligem constitui a fase sólida dispersa no ar.'],
      ['uma tinta com pigmentos sólidos dispersos num solvente líquido', 'Sólido em líquido', 'Os pigmentos são a fase dispersa, e o solvente é o meio contínuo.'],
      ['espuma de poliestireno solidificada', 'Gás em sólido', 'O gás ocupa células dispersas em uma matriz sólida.'],
      ['spray formado por gotículas líquidas suspensas no ar', 'Líquido em gás', 'O ar é o meio contínuo, e as gotículas constituem a fase dispersa.'],
    ];
    const [example, answer, solution] = cases[n-2];
    return exercise(`Qual par descreve a fase dispersa e o meio contínuo em ${example}?`, answer, cases.map(item => item[1]), solution);
  }],
  ['coloide-comportamento', 'Colóides', 1, n => {
    const cases = [
      ['Por que partículas coloidais, observadas ao microscópio, se movem de modo irregular?', 'Colisões térmicas do meio com as partículas.', 'Esse deslocamento irregular é o movimento browniano.'],
      ['Qual processo retém partículas de tamanho coloidal mesmo quando filtros de papel comuns não as retêm?', 'Ultrafiltração por membrana adequada.', 'Uma membrana com poros apropriados separa as partículas coloidais de moléculas ou íons menores.'],
      ['Em um coloide cujas partículas se repelem por ter cargas de mesmo sinal, o que tende a ocorrer se a repulsão for reduzida?', 'As partículas se agregam mais facilmente.', 'Com menor repulsão eletrostática, as partículas se aproximam e podem coagular.'],
      ['Como se chama o fenômeno em que partículas coloidais carregadas se deslocam sob um campo elétrico?', 'Eletroforese.', 'A força elétrica produz movimento dirigido das partículas com carga.'],
      ['Em uma dispersão coloidal estável, por que um poro muito maior que a partícula é inadequado para retê-la?', 'A partícula pode atravessar um poro muito maior que seu próprio tamanho.', 'Na separação por tamanho, o poro precisa ser suficientemente pequeno para reter a partícula.'],
    ];
    const [prompt, answer, solution] = cases[n-2];
    return exercise(prompt, answer, cases.filter((_, i) => i !== n-2).map(item => item[1]), solution);
  }],
  ['dalton-fracao-molar', 'Gases', 5, n => exercise(
    `Uma mistura ideal contém ${n} mol de He e 6 mol de Ne. A pressão total é ${n+6} atm. Qual é a pressão parcial do hélio?`,
    n, [n/2, n+1, n+6, 3*n+6], `A fração molar do He é ${n}/${n+6}. Pela lei de Dalton, multiplique essa fração pela pressão total ${n+6} atm.`, 'atm')],
  ['efusao-razao-massa', 'Gases', 6, n => exercise(
    `Em condições iguais, dois gases ideais A e B efundem pelo mesmo orifício. A efunde ${n} vezes mais rapidamente que B. Qual é a razão M_B/M_A entre suas massas molares?`,
    n*n, [n, 1/(n*n), 1/n, n*n+1], `Pela lei de Graham, a razão das taxas v_A/v_B é √(M_B/M_A). Elevando o fator ${n} ao quadrado, obtemos ${n*n}.`)],
  ['hess-intermediario', 'Termoquímica', 1, n => exercise(
    `Para as etapas A → B e A → C, as entalpias são −${40*n} kJ e −${60*n} kJ, respectivamente. Qual é a entalpia de B → C nas mesmas condições?`,
    -20*n, [20*n, -100*n, 100*n, -40*n], `Obtenha B → C somando B → A e A → C. A primeira etapa inverte o sinal original, então ΔH = ${40*n} − ${60*n} kJ.`, 'kJ')],
  ['entalpia-por-ligacoes', 'Termoquímica', 1, n => exercise(
    `Para uma reação hipotética, romper as ligações consome ${280*n} kJ e formar as ligações libera ${350*n} kJ na mesma escala. Qual é a entalpia líquida estimada?`,
    -70*n, [70*n, -630*n, 630*n, -350*n], `Romper ligações é endotérmico. Formar as novas é exotérmico. Some +${280*n} kJ e −${350*n} kJ.`, 'kJ')],
  ['quociente-direcao', 'Equilíbrio Químico', 6, n => {
    const answers = ['Para a formação de B.', 'Nenhum, pois Qc = Kc.', 'Para a formação de A.',
      'Nenhum, porque os gases têm concentrações iguais.', 'Não se pode saber sem a velocidade da reação.'];
    const index = Math.sign(n*n - 9) + 1;
    return exercise(`Para A(g) ⇌ 2B(g), Kc tem valor numérico 9. Num instante, [A] = 1 mol/L e [B] = ${n} mol/L. Em que sentido ocorre o deslocamento espontâneo até o equilíbrio?`,
      answers[index], answers, `O quociente é Qc = [B]²/[A] = ${n*n}. Comparando com Kc = 9, concluímos: ${answers[index].toLowerCase()}`);
  }],
  ['equilibrio-inverso', 'Equilíbrio Químico', 6, n => exercise(
    `Na mesma temperatura, uma reação escrita A ⇌ B tem constante de equilíbrio ${n}. Qual é a constante da reação 2B ⇌ 2A?`,
    `1/${n*n}`, [`1/${n}`, `${2*n+1}`, `${n*n}`, `1/${n**3}`],
    `Inverter a reação toma o recíproco da constante. Dobrar todos os coeficientes eleva a constante ao quadrado: (1/${n})².`)],
  ['ph-acido-forte-diluicao', 'Equilíbrio Químico', 7, n => exercise(
    `Uma solução de ácido forte monoprótico tem pH ${n-1}. Ela é diluída a um volume dez vezes maior. Despreze a autoionização da água e diferenças de atividade. Qual é o novo pH?`,
    n, [n-2, n-1, n+1, n+2], `Com a mesma quantidade de ácido, [H⁺] cai por um fator de 10. O logaritmo negativo da concentração aumenta em uma unidade.`)],
  ['ddp-eletrica', 'Eletroquímica', 1, n => exercise(
    `Uma pilha tem potenciais padrão de redução iguais a +0,${n+2}0 V para o cátodo e −0,30 V para o ânodo. Qual é a força eletromotriz padrão?`,
    (n+5)/10, [(n-1)/10, (n+2)/10, (n+8)/10, -(n+5)/10],
    `Subtraia o potencial de redução do ânodo do potencial de redução do cátodo. Como o primeiro é negativo, acrescente 0,30 V a +0,${n+2}0 V.`, 'V')],
  ['carga-prata-faraday', 'Eletroquímica', 6, n => exercise(
    `Na redução Ag⁺ + e⁻ → Ag, passam ${n} mmol de elétrons com rendimento de corrente de 100%. Qual massa de prata se deposita? Use M(Ag) = 108 g/mol.`,
    .108*n, [.054*n, .216*n, .0108*n, 1.08*n], `Cada mol de elétrons deposita um mol de Ag. Multiplique ${f(n/1000)} mol por 108 g/mol.`, 'g')],
  ['funcao-oxigenada-ou-nitrogenada', 'Funções orgânicas + nomenclatura', 4, n => {
    const [formula, answer, solution] = organicCases[n-2];
    return exercise(`Identifique a função orgânica principal em ${formula}.`, answer, organicCases.map(item => item[1]), solution);
  }],
  ['hidrocarboneto-alcino', 'Funções orgânicas + nomenclatura', 7, n => exercise(
    `Um hidrocarboneto acíclico tem ${n+1} átomos de carbono, uma única ligação tripla e nenhuma ligação dupla. Quantos átomos de hidrogênio há na molécula?`,
    2*n, [2*n+2, 2*n+4, 2*n+1, 2*n-2], `Um alcano acíclico com ${n+1} carbonos tem ${2*n+4} hidrogênios. Introduzir uma ligação tripla reduz esse total em quatro.`)],
  ['classificar-isomeria-constitucional', 'Isomeria', 1, n => {
    const [pair, answer, solution] = isomerCases[n-2];
    return exercise(`Qual é o tipo de isomeria constitucional entre ${pair}?`, answer, ['Posição','Cadeia','Função','Geométrica','Óptica'], solution);
  }],
  ['estereoisomeros-maximo', 'Isomeria', 3, n => exercise(
    `Uma molécula tem ${n} centros estereogênicos independentes e não apresenta simetria interna que identifique configurações diferentes. Quantos estereoisômeros configuracionais são possíveis por esses centros?`,
    2**n, [2**(n-1), 2**(n+1), 2**n-1, 2**n+2], `Cada centro admite duas configurações independentes. Sem redução por simetria, multiplique 2 por si mesmo ${n} vezes.`)],
];

function questionFrom(spec, lessonKey, familyId, variant) {
  const format = value => typeof value === 'number'
    ? f(value) + (spec.unit ? ' '+spec.unit : '')
    : value;
  const answer = format(spec.answer);
  const alternatives = [...new Set(spec.distractors.map(format))].filter(value => value !== answer).slice(0, 4);
  if (alternatives.length !== 4) throw Error('Alternativas insuficientes: ' + familyId + ' / ' + variant);
  const offset = Array.from(familyId).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const key = (offset + variant) % 5;
  alternatives.splice(key, 0, answer);
  return { id: 'treino-ampliado-' + familyId + '-' + variant, aula: lessonKey,
    enunciado: spec.prompt, alternativas: alternatives, gabarito: key,
    explicacao: spec.solution, origem: expandedOrigin };
}

export function buildExpandedPractice(groups) {
  const byTitle = new Map(groups.map(group => [group.title, group]));
  return [...mathematics, ...physics, ...chemistry].flatMap(([family, title, position, make]) => {
    const suffix = ':' + String(position).padStart(2, '0');
    const lesson = byTitle.get(title)?.items.find(item => item.key.endsWith(suffix));
    if (!lesson) throw Error('Aula de treino ausente: ' + title + suffix);
    return variants.map((variant, i) => questionFrom(make(variant), lesson.key, family, i + 1));
  });
}
