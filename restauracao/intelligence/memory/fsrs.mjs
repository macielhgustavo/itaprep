import { fsrs, createEmptyCard, Rating } from './vendor/fsrs-6.0.1.mjs';
import { dayMs, version } from '../core/config.mjs';

const grades={again:Rating.Again,hard:Rating.Hard,good:Rating.Good,easy:Rating.Easy};
const days=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const engineFor=retention=>fsrs({request_retention:validRetention(retention),maximum_interval:365,enable_fuzz:false,enable_short_term:true});
export const validRetention=value=>Number.isFinite(value)?Math.round(Math.max(.75,Math.min(.97,value))*100)/100:.9;

function unpack(card) {
  if(!card||card.algorithm!==version.memory) return null;
  const data=card.fsrs;
  if(!data||!Number.isFinite(data.due)||!Number.isFinite(data.last_review)||
    !Number.isFinite(data.stability)||data.stability<=0||!Number.isFinite(data.difficulty)||
    ![1,2,3].includes(data.state)||!Number.isInteger(data.reps)||data.reps<1) return null;
  return {...data,due:new Date(data.due),last_review:new Date(data.last_review)};
}

export function isFsrsCard(card) { return Boolean(unpack(card)); }

export function reviewCard(card,grade,at,retention=.9) {
  if(!Object.hasOwn(grades,grade)||!Number.isFinite(at)||at<0) throw Error('Avaliação de memória inválida.');
  const when=new Date(at);
  const older=unpack(card);
  if(older&&older.last_review>when) throw Error('A revisão é anterior ao último registro.');
  const engine=engineFor(retention);
  const input=older??createEmptyCard(when);
  const {card:next}=engine.next(input,when,grades[grade]);
  if(!Number.isFinite(+next.due)) throw Error('Não foi possível reagendar esta revisão.');
  return {
    algorithm:version.memory, retention:validRetention(retention), kind:card?.kind??'problem',
    due:days.format(next.due), dueAt:+next.due, last:days.format(when),
    interval:Math.max(1,Math.ceil((next.due-at)/dayMs)), repetitions:next.reps,
    lapses:next.lapses, ease:2.5, // Readable by legacy backups and the existing revision list.
    fsrs:{...next,due:+next.due,last_review:+next.last_review},
  };
}

export function recall(card,at) {
  const data=unpack(card);
  if(!data||at<+data.last_review) return null;
  return engineFor(card.retention).retrievability(data,new Date(at));
}

export function dueCard(card,at) {
  return isFsrsCard(card)&&Number.isFinite(card.dueAt)?card.dueAt<=at:card?.due<=days.format(new Date(at));
}
