import { buildGraph } from '../knowledge/graph.mjs';
import { assess } from '../mastery/model.mjs';

const cached=new WeakMap();

export function createEngine({groups,questions,study,metadataFor,now}) {
  let record=cached.get(questions);
  if(record?.groups!==groups) {
    record={groups,graph:buildGraph(groups,questions,metadataFor)};
    cached.set(questions,record);
  }
  const assessment=assess(record.graph,questions,study,metadataFor,now);
  return {graph:record.graph,assessment};
}
