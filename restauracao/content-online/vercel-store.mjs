import { BlobError, BlobNotFoundError, BlobPreconditionFailedError, completeMultipartUpload, createMultipartUpload, get, put } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';

const registry='content-engine-v2/index.json';

export function vercelStore(token){
  const options={access:'private',token};
  return {
    async load(){
      // Conditional writes require the stored object's ETag, not the compressed response's ETag.
      const result=await get(registry,{...options,useCache:false,headers:{'Accept-Encoding':'identity'}});
      return result?{records:(await new Response(result.stream).json()).records,etag:result.blob.etag}:{records:[],etag:null};
    },
    async save(records,etag){
      try {
        await put(registry,JSON.stringify({version:1,records}),{...options,contentType:'application/json',
          allowOverwrite:Boolean(etag),...(etag?{ifMatch:etag}:{})});
        return true;
      } catch (error) {
        if(error instanceof BlobPreconditionFailedError || (!etag&&error instanceof BlobError&&/already exists/i.test(error.message))) return false;
        throw error;
      }
    },
    async initiate(row){
      return createMultipartUpload(row.path,{...options,contentType:row.mime,addRandomSuffix:false,cacheControlMaxAge:60});
    },
    grant(row){
      return generateClientTokenFromReadWriteToken({token,pathname:row.path,allowedContentTypes:[row.mime],
        maximumSizeInBytes:row.size,addRandomSuffix:false,allowOverwrite:false,validUntil:Date.now()+20*60_000});
    },
    async complete(row){
      try {
        await completeMultipartUpload(row.path,row.parts,{...options,key:row.upload.key,uploadId:row.upload.uploadId,
          contentType:row.mime,addRandomSuffix:false,allowOverwrite:false,cacheControlMaxAge:60});
      } catch(error){
        const blob=await get(row.path,{...options,useCache:false,headers:{Range:'bytes=0-0'}});
        if(!blob) throw error;
        await blob.stream.cancel();
      }
    },
    async read(row,range){
      try {
        const blob=await get(row.path,{...options,useCache:false,headers:range?{Range:'bytes='+range.start+'-'+range.end}:undefined});
        return blob&&{stream:blob.stream,headers:blob.headers};
      } catch(error){if(error instanceof BlobNotFoundError) return null;throw error;}
    },
  };
}
