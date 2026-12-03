import { mergeEvents } from './events.mjs';

export function pendingEnvelope(study,acknowledged=[],revision=0,limit=200) {
  const committed=new Set(acknowledged);
  return {format:'bbf.learning-events',version:1,expectedRevision:revision,events:mergeEvents(study.events).filter(row=>!committed.has(row.id)).slice(0,limit)};
}

export function reconcileEvents(study,remote) {
  if(remote?.format!=='bbf.learning-events'||remote.version!==1||!Number.isSafeInteger(remote.revision)||remote.revision<0||!Array.isArray(remote.events)) throw Error('Envelope de sincronização incompatível.');
  const events=mergeEvents(study.events,remote.events);
  const acknowledged=mergeEvents(remote.events).map(row=>row.id);
  return {study:{...study,events},revision:remote.revision,acknowledged};
}
