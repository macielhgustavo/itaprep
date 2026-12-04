import { esc } from '../../ui.mjs';

const control=(key,label,min,max,initial)=>({key,label,min,max,initial});
const graph=(domain,range,xLabel,yLabel,value)=>({domain,range,xLabel,yLabel,value});
export const labs={
  afim:{
    title:'Taxa e intercepto na reta', objective:'Preveja o que acontece com a reta quando a taxa muda e o valor inicial permanece fixo.',
    controls:[control('a','Taxa (a)',-4,4,2),control('b','Valor inicial (b)',-5,5,1)],
    plot:graph([-4,4],[-21,21],'x','f(x)',(x,{a,b})=>a*x+b),
    summary:({a,b})=>'f(0) = '+b+' e f(2) = '+(2*a+b)+'. A variação a cada unidade é '+a+'.',
  },
  quadratica:{
    title:'O deslocamento do vértice',objective:'Ajuste h e k separadamente e compare onde está o mínimo e quanto vale.',
    controls:[control('a','Abertura (a)',1,3,1),control('h','Posição do mínimo (h)',-3,3,1),control('k','Valor mínimo (k)',-4,4,2)],
    plot:graph([-6,6],[-4,24],'x','f(x)',(x,{a,h,k})=>a*(x-h)**2+k),
    summary:({a,h,k})=>'Mínimo de '+k+' em x = '+h+'. A uma unidade do mínimo, o valor é '+(k+a)+'.',
  },
  mru:{
    title:'Posição em função do tempo',objective:'Mude o sinal da velocidade e explique como ele altera a inclinação sem mudar a posição inicial.',
    controls:[control('x0','Posição inicial (m)',0,20,10),control('v','Velocidade (m/s)',-5,5,3)],
    plot:graph([0,10],[-50,70],'Tempo (s)','Posição (m)',(t,{x0,v})=>x0+v*t),
    summary:({x0,v})=>'Em 0 s: '+x0+' m. Em 10 s: '+(x0+10*v)+' m. Deslocamento: '+(10*v)+' m.',
  },
  esteq:{
    title:'Da massa de reagente à de CO₂',objective:'Dobre a massa de CaCO₃ e verifique o efeito sobre a quantidade de matéria e a massa de CO₂ em uma transformação ideal.',
    controls:[control('m','Massa de CaCO₃ (g)',0,250,50)],
    plot:graph([0,250],[0,110],'CaCO₃ (g)','CO₂ (g)',x=>x*44/100),
    bars:({m})=>[{label:'Reagente',value:m,max:250},{label:'CO₂ calculado',value:m*44/100,max:250}],
    summary:({m})=>br(m/100)+' mol de CaCO₃ correspondem a '+br(m/100)+' mol de CO₂, ou '+br(m*44/100)+' g.',
  },
};
const br=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format;
const frame={left:52,right:435,top:16,bottom:207};

export function labState(id,raw={}) {
  const lab=labs[id];
  if(!lab) throw Error('Laboratório indisponível.');
  const values=Object.fromEntries(lab.controls.map(row=>[row.key,typeof raw[row.key]==='number'&&Number.isFinite(raw[row.key])?
    Math.max(row.min,Math.min(row.max,Math.round(raw[row.key]))):row.initial]));
  const coordinates=Array.from({length:129},(_,i)=>{
    const x=lab.plot.domain[0]+i*(lab.plot.domain[1]-lab.plot.domain[0])/128;
    return [x,lab.plot.value(x,values)];
  });
  return {lab,values,coordinates,summary:lab.summary(values),bars:lab.bars?.(values)??[]};
}

function chart({lab,coordinates},id) {
  const {domain,range,xLabel,yLabel}=lab.plot;
  const x=value=>frame.left+(frame.right-frame.left)*(value-domain[0])/(domain[1]-domain[0]);
  const y=value=>frame.bottom-(frame.bottom-frame.top)*(value-range[0])/(range[1]-range[0]);
  const path=coordinates.map(([a,b],i)=>(i?'L':'M')+x(a).toFixed(2)+' '+y(b).toFixed(2)).join(' ');
  const ticks=(lo,hi)=>Array.from({length:5},(_,i)=>lo+(hi-lo)*i/4);
  const xp=x(Math.min(domain[1],Math.max(domain[0],0)));
  const yp=y(Math.min(range[1],Math.max(range[0],0)));
  return '<svg class="curr-plot" viewBox="0 0 455 250" role="img" aria-label="'+esc(lab.title+' · '+xLabel+' por '+yLabel)+'">'+
    '<defs><clipPath id="lab-'+esc(id)+'-clip"><rect x="52" y="16" width="383" height="191"/></clipPath></defs>'+
    ticks(...domain).map(t=>'<path class="grid-line" d="M '+x(t)+' 16 V 207"/><text x="'+x(t)+'" y="225" text-anchor="middle">'+br(t)+'</text>').join('')+
    ticks(...range).map(t=>'<path class="grid-line" d="M 52 '+y(t)+' H 435"/><text x="44" y="'+(y(t)+4)+'" text-anchor="end">'+br(t)+'</text>').join('')+
    '<path class="axis" d="M '+xp+' 16 V 207 M 52 '+yp+' H 435"/><path class="plot-line" clip-path="url(#lab-'+esc(id)+'-clip)" d="'+path+'"/>'+
    '<text x="435" y="244" text-anchor="end">'+esc(xLabel)+'</text><text x="52" y="10">'+esc(yLabel)+'</text></svg>';
}

export function renderPlot(id,raw) {
  const state=labState(id,raw);
  return chart(state,id)+state.bars.map(entry=>'<label class="curr-bar">'+esc(entry.label)+'<meter min="0" max="'+entry.max+'" value="'+entry.value+'">'+br(entry.value)+'</meter>'+br(entry.value)+' g</label>').join('');
}

export function renderLab(id) {
  const {lab,summary}=labState(id);
  return '<section class="curr-lab" data-curr-lab="'+esc(id)+'"><header><h3>'+esc(lab.title)+'</h3><p>'+esc(lab.objective)+'</p></header>'+
    '<div class="curr-visual"><div data-curr-plot>'+renderPlot(id)+'</div><div class="curr-controls">'+
    lab.controls.map(row=>'<label><span>'+esc(row.label)+' <output data-value="'+row.key+'">'+row.initial+'</output></span><input type="range" name="'+row.key+'" min="'+row.min+'" max="'+row.max+'" value="'+row.initial+'"></label>').join('')+
    '</div></div><p class="curr-lab-result" data-lab-result aria-live="polite">'+esc(summary)+'</p>'+
    '<button type="button" data-curr-observation="'+esc(id)+'">Registrar observação</button></section>';
}
