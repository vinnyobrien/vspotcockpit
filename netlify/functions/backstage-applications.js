import {requireAuth, json} from './_auth.js';
import {applications, applicationIdPattern, readApplication, photoLimit} from './_backstage-applications.js';

const publicOrigin = /^https:\/\/(?:thevspotnews\.com|www\.thevspotnews\.com|(?:deploy-preview-\d+--)?thevspotnews\.netlify\.app)$/;

export default async function (req) {
  if (req.method === 'POST') {
    const origin = req.headers.get('origin') || '';
    if (!publicOrigin.test(origin)) return json({error:'Submit from The V-Spot News application page.'},403);
    if (!req.headers.get('content-type')?.startsWith('multipart/form-data;')) return json({error:'Invalid application format.'},415);
    if (Number(req.headers.get('content-length')) > photoLimit + 65536) return json({error:'Choose a photo of 2 MB or less.'},413);
    let application;
    try {
      const form = await req.formData();
      if (form.get('bot-field')) return json({error:'Could not accept this application.'},400);
      application = await readApplication(form);
    } catch (issue) { return json({error:issue.message || 'Check the application fields.'},400); }
    try {
      await applications().setJSON(`records/${application.id}`, application, {onlyIfNew:true});
      if (req.headers.get('accept')?.includes('application/json')) return json({ok:true},201);
      return new Response(null,{status:303,headers:{location:'/guest/thanks/','cache-control':'no-store'}});
    } catch {
      return json({error:'The application could not be saved. Please try again.'},503);
    }
  }

  if (req.method !== 'GET') return json({error:'Method not allowed'},405);
  const denied = requireAuth(req,{allowOpen:false});
  if (denied) return denied;
  const query = new URL(req.url).searchParams;
  const id = query.get('photo');
  try {
    const store = applications();
    if (id) {
      if (!applicationIdPattern.test(id)) return json({error:'Invalid application.'},400);
      const item = await store.get(`records/${id}`,{type:'json'});
      if (!item?.photo) return json({error:'Photo unavailable.'},404);
      const extension = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[item.photo.type];
      return new Response(Buffer.from(item.photo.data,'base64'),{headers:{
        'content-type': item.photo.type, 'x-content-type-options':'nosniff',
        'content-disposition':`attachment; filename="application-photo.${extension}"`, 'cache-control':'no-store',
      }});
    }
    const items = [];
    for await (const page of store.list({prefix:'records/',paginate:true})) {
      const rows = await Promise.all(page.blobs.map(({key})=>store.get(key,{type:'json'})));
      for (const row of rows.filter(Boolean)) {
        const {photo,...details} = row;
        items.push({...details, hasPhoto:Boolean(photo)});
      }
    }
    return json({items:items.sort((a,b)=>b.receivedAt.localeCompare(a.receivedAt))});
  } catch {
    return json({error:'Could not load Backstage Pass applications.'},503);
  }
}

export const config = {rateLimit:{windowLimit:30,windowSize:60,aggregateBy:['ip','domain']}};
