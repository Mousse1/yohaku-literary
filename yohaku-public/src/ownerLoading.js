// List metadata only: bodies (including embedded attachments) are loaded on demand.
export const ownerColumns='id,author_id,title,pen_name,contributor_credit,section,genre,theme,parent_work_id,order_index,node_kind,status,owner_private,owner_unlisted,scheduled_publish_at,current_version,created_at,updated_at,work_references(*)';
export async function readResult(makeQuery){
  let result;
  for(let attempt=0;attempt<2;attempt++){
    try{result=await makeQuery()}catch(error){result={error}}
    if(!result.error)return result;
    const code=String(result.error.code||'');
    if(attempt || (code && !['57014','08006','08000'].includes(code)))break;
  }
  return result;
}
export async function loadOwnerIndex(client,userId){
  const rows=[];
  for(let start=0;;start+=200){
    const r=await readResult(()=>client.from('works').select(ownerColumns).eq('author_id',userId).order('id',{ascending:true}).range(start,start+199));
    if(r.error)return r;
    rows.push(...(r.data||[]));
    if((r.data||[]).length<200)return {data:rows};
  }
}
export async function loadOwnerDetail(client,userId,id){
  const r=await readResult(()=>client.from('works').select('*,work_references(*)').eq('author_id',userId).eq('id',id).single());
  if(r.error)throw r.error;
  if(!r.data)throw Error('作品を読み込めませんでした。');
  return r.data;
}
export function ownerLoadMessage(error,label){
  const code=String(error?.code||'');
  if(['42P01','42703','PGRST200','PGRST202','PGRST204','PGRST205'].includes(code))return `${label}の取得に必要なデータベース設定を確認してください（${code}）。`;
  return `${label}を読み込めませんでした。通信状態を確認して再読み込みしてください。${code?`（${code}）`:''}`;
}
