import { createEngine } from '../core/engine.mjs';
import { nextActions } from '../recommendations/next.mjs';

export function rankModules({groups,questions,study,date,metadataFor}) {
  const now=Date.parse(date+'T23:59:59Z');
  const {graph,assessment}=createEngine({groups,questions,study,metadataFor,now});
  const actions=nextActions({graph,questions,study,assessment,metadataFor,date,limit:graph.nodes.length});
  const modules=new Map(groups.map(group=>[group.id,group]));
  const sorted=new Map();
  for(const action of actions) {
    const group=modules.get(action.group);
    if(!group||sorted.has(group.id)) continue;
    sorted.set(group.id,{...action,group,action:action.type==='theory'?'Retomar teoria':action.type==='review'?'Revisar erros':action.type==='diagnostic'?'Diagnóstico':'Consolidar'});
  }
  return [...sorted.values()];
}
