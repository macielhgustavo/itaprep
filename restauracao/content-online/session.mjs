import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const COOKIE='__Host-bbf-content';
const AGE=12*60*60;
const digest=value=>createHash('sha256').update(value).digest();

export function makeSession(secret,clock=Date.now){
  const stamp=value=>createHmac('sha256',secret).update('bbf-content/session/v1\n'+value).digest('base64url');
  const attributes='; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=';
  return {
    authenticate:input=>typeof input==='string'&&input.length<=200&&timingSafeEqual(digest(secret),digest(input)),
    issue(){
      const value=Math.floor(clock()/1000)+AGE+'.'+randomBytes(18).toString('base64url');
      return COOKIE+'='+value+'.'+stamp(value)+attributes+AGE;
    },
    clear:()=>COOKIE+'='+attributes+0,
    active(request){
      const cookie=request.headers.get('cookie')??'';
      const token=cookie.split(/;\s*/).find(part=>part.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)??'';
      if(!/^\d{10,12}\.[a-zA-Z0-9_-]{24}\.[a-zA-Z0-9_-]{43}$/.test(token)) return false;
      const [expires,nonce,signature]=token.split('.');
      return Number(expires)>Math.floor(clock()/1000)&&timingSafeEqual(Buffer.from(signature),Buffer.from(stamp(expires+'.'+nonce)));
    },
  };
}
