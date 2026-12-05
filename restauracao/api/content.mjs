import { contentApi } from '../content-online/controller.mjs';
import { vercelStore } from '../content-online/vercel-store.mjs';

const token=process.env.BLOB_READ_WRITE_TOKEN;
const fetch=contentApi({store:token?vercelStore(token):null,secret:process.env.BBF_CONTENT_ACCESS_KEY});
export default {fetch};
