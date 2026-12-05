// An optional profile must never become a prerequisite for writing.
export async function profileAuthorName(client){
 try{
  const {data,error}=await client.rpc('get_my_profile')
  return !error&&typeof data?.author_name==='string'?data.author_name.trim():''
 }catch{return ''}
}
