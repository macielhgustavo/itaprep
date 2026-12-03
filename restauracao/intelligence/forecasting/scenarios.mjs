import { schedulePlan } from '../../calendar.mjs';
import { addDays, monday } from '../../study.mjs';
import { distributeGoal } from '../../planner.mjs';

export function simulateSchedules({study,progress,groups,questions,date,hours=[10,15,20]}) {
  const start=addDays(monday(date),7);
  const current=study.preferences;
  const enabled=current?.minutes?.some(Boolean)?current.minutes.map(Boolean):[true,true,true,true,true,false,false];
  const already=new Set([...Object.keys(study.completed??{}),...Object.keys(progress).filter(key=>progress[key])]);
  const remaining=groups.filter(group=>group.section!=='Bônus'&&(!current?.subjects?.length||current.subjects.includes(group.section))).flatMap(group=>group.items).filter(item=>!already.has(item.key)).length;
  return hours.map(h=>{
    let seq=0;
    const weekly=h*60;
    const startTimes=current?.startTimes??Array(7).fill(480);
    const minutes=distributeGoal(weekly,enabled).map((duration,i)=>Math.min(duration,1440-startTimes[i]));
    const preferences={goal:current?.goal??'Fundamentos',...current,weekly,minutes,startTimes};
    const plan=schedulePlan({study:{...study,preferences},progress,groups,questions,week:start,date,id:()=> 'scenario:'+h+':'+ ++seq});
    const lessons=new Set(plan.blocks.filter(task=>task.lesson).map(task=>task.lesson)).size;
    const reviews=plan.blocks.filter(task=>task.kind==='Revisão').length;
    return {hours:h,week:start,minutes:plan.total,pauses:plan.paused,lessons,reviews,remaining,weeks:lessons?Math.ceil(remaining/lessons):null};
  });
}
