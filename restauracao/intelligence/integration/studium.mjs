import { safeId } from '../core/config.mjs';

function idPart(value) {
  if(!safeId(value)) throw Error('Identidade de conteúdo inválida.');
  return encodeURIComponent(value);
}

export function bbfContentId(id, kind='question') {
  if(!['question','lesson','skill','template'].includes(kind)) throw Error('Tipo de conteúdo BBF inválido.');
  return 'bbf/'+kind+'/'+idPart(id);
}

// Project the reference only. A renderer and the original NativePack keep the canonical crop.
export function nativeReference(pack,questionKey) {
  if(pack?.version!==1||!Array.isArray(pack.documents)||!Array.isArray(pack.questions)) throw Error('NativePack incompatível.');
  const matches=pack.questions.filter(question=>question.questionKey===questionKey);
  if(matches.length!==1) throw Error('Questão NativePack ausente ou duplicada.');
  const question=matches[0];
  const document=pack.documents.find(row=>row.documentId===question.documentId);
  if(!document||document.providerId!==question.providerId||document.year!==question.year||
    !Number.isSafeInteger(question.year)||!['approved','published'].includes(question.status)) throw Error('Questão NativePack sem referência publicável.');
  return {
    id:'studium/native/'+idPart(question.providerId)+'/'+question.year+'/'+idPart(question.questionKey),
    providerId:question.providerId,documentId:question.documentId,questionKey:question.questionKey,year:question.year,
    editionId:question.editionId??document.editionId??null, phase:question.phase, requiresNativeRenderer:true,
  };
}
