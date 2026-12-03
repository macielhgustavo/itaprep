import { esc, icon } from './ui.mjs';

const disciplines={
  'Matemática':['mat','sigma','#5271ff'],'Física':['fis','atom','#a78bfa'],
  'Química':['qui','flask','#10b981'],'Biologia':['bio','dna','#84cc16'],
  'História':['his','landmark','#d97706'],'Geografia':['geo','globe','#06b6d4'],
  'Português':['por','book','#f97366'],'Literatura':['lit','feather','#ec4899'],
  'Redação':['red','edit','#6366f1'],'Inglês':['ing','languages','#38bdf8'],
  'Filosofia':['fil','bulb','#c084fc'],'Sociologia':['soc','people','#b77958'],
};
export const discipline=subject=>disciplines[subject]??['ger','calendar','#a0a394'];
export const disciplineLabel=(subject,label=subject)=>'<span class="subject-tag" data-subject="'+discipline(subject)[0]+'">'+icon(discipline(subject)[1])+esc(label)+'</span>';
