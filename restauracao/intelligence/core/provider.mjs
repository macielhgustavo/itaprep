const supported=new Set(['tutor','writing','explanation','open_question','error_pattern','plan_language']);

export function selectiveProvider(policy={},adapter=null) {
  return Object.freeze({
    enabled:Boolean(policy.consent&&adapter&&typeof adapter.request==='function'),
    async request(intent,body,limits={}) {
      if(!supported.has(intent)) throw Error('Solicitação não suportada.');
      if(!policy.consent||!adapter||typeof adapter.request!=='function') return {status:'unavailable',reason:'provider_disabled'};
      if(!Number.isInteger(limits.maxUnits)||limits.maxUnits<=0||typeof policy.validate!=='function') throw Error('Política incompleta.');
      const input={contentId:String(body?.contentId??'').slice(0,120),text:String(body?.text??'').slice(0,2000)};
      const candidate=await adapter.request({intent,input,maxUnits:limits.maxUnits});
      return policy.validate(intent,candidate)?{status:'review_required',candidate}:{status:'rejected'};
    },
  });
}
