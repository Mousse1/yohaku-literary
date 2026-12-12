import React,{useEffect,useRef,useState} from 'react'
import {supabase,messageFor} from './client'
import {attachmentFields,joinAttachments} from './attachments'
import AttachmentEditor from './AttachmentEditor'
import RichBody from './RichBody'
import {WORK_STORAGE_LIMIT} from './contentLimits'
import {WorkClassification} from './ClassificationPicker'
import {packReference,unpackReference,validateReferenceNumbers} from './referenceAnnotations'
import {normalizeReferenceUrl} from './referenceUrl'

const readInvite=()=>new URLSearchParams(location.hash.split('?')[1]||'').get('invite')||''
export default function Collaboration({user,works=[],onLogin,onApply,initialWork,guardRef,onLeft}){
 const [items,setItems]=useState([]),[active,setActive]=useState(null),[draft,setDraft]=useState(null),[refs,setRefs]=useState([]),[version,setVersion]=useState(0),[members,setMembers]=useState([])
 const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[info,setInfo]=useState(''),[conflict,setConflict]=useState(false),[revoked,setRevoked]=useState(false)
 const [invite,setInvite]=useState(readInvite),[inviteUrl,setInviteUrl]=useState(''),[name,setName]=useState(''),[choice,setChoice]=useState(''),[preview,setPreview]=useState(false)
 const [projectRoot,setProjectRoot]=useState(null),[tree,setTree]=useState([])
 const [keepName,setKeepName]=useState(''),[successor,setSuccessor]=useState(''),[ownerName,setOwnerName]=useState('')
 const rootWorks=works.filter(w=>!w.parent_work_id)
 const lastInitial=useRef(null)
 const refresh=async()=>{const {data,error}=await supabase.rpc('list_collaborations');if(error)throw error;setItems(data||[])}
 const perform=async fn=>{setBusy(true);setError('');setInfo('');try{await fn()}catch(e){setError(messageFor(e))}finally{setBusy(false)}}
 useEffect(()=>{if(user)perform(refresh)},[user?.id])
 useEffect(()=>{const fn=()=>setInvite(readInvite());window.addEventListener('hashchange',fn);return()=>window.removeEventListener('hashchange',fn)},[])
 useEffect(()=>{const fn=e=>{if(dirty){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',fn);if(guardRef)guardRef.current=()=>!dirty||window.confirm('共有原稿に未保存の変更があります。移動しますか？');return()=>{window.removeEventListener('beforeunload',fn);if(guardRef)guardRef.current=null}},[dirty])
 const open=async id=>{
  if(dirty&&!window.confirm('未保存の変更を破棄して読み直しますか？必要な内容は先に「原稿を保存」で端末に保存してください。'))return
  const {data,error}=await supabase.rpc('open_collaboration',{p_work:id});if(error)throw error
  const result=await supabase.from('collaboration_members').select('*').eq('work_id',data.root_id);if(result.error)throw result.error
  const branch=await supabase.rpc('list_collaboration_tree',{p_root:data.root_id});if(branch.error)throw branch.error
  setProjectRoot(data.root_id);setTree(branch.data||[]);setKeepName('');setSuccessor('');const root=works.find(w=>w.id===data.root_id);setOwnerName((result.data?.find(m=>m.user_id===user.id)?.display_name||root?.contributor_credit||root?.pen_name||'').slice(0,80))
  setActive(id);setDraft({...data.snapshot,...attachmentFields(data.snapshot)});setRefs((data.refs||[]).map(unpackReference));setVersion(data.version);setMembers(result.data||[]);setDirty(false);setConflict(false);setRevoked(false);setInviteUrl('')
 }
 useEffect(()=>{if(user&&initialWork&&lastInitial.current!==initialWork.id){lastInitial.current=initialWork.id;perform(async()=>{const r=await supabase.rpc('start_collaboration',{p_work:initialWork.id});if(r.error)throw r.error;await refresh();await open(initialWork.id)})}},[initialWork?.id,user?.id])
 useEffect(()=>{if(!active||!user)return;let alive=true;const timer=setInterval(async()=>{const {data,error}=await supabase.from('collaboration_drafts').select('version').eq('work_id',active).maybeSingle();if(!alive)return;if(error)return;if(!data){setRevoked(true);return}if(data.version!==version)setConflict(true)},10000);return()=>{alive=false;clearInterval(timer)}},[active,version,user?.id])
 const update=(key,value)=>{setDraft(d=>({...d,[key]:value}));setDirty(true)}
 const payload=()=>({snapshot:{...draft,body:joinAttachments(draft.body,draft.attachments),attachments:undefined},refs:refs.map(r=>({title:packReference(r).title,relation:r.relation||'',url:normalizeReferenceUrl(r.url)}))})
 const save=async()=>{
  const data=payload();if(data.snapshot.body.length>WORK_STORAGE_LIMIT)throw Error('本文と添付を合わせて200万文字分以内にしてください。')
  if(!validateReferenceNumbers(refs))throw Error('注釈番号は重複しない正の整数にしてください。')
  const {data:next,error}=await supabase.rpc('save_collaboration',{p_work:active,p_version:version,p_snapshot:data.snapshot,p_refs:data.refs});if(error){if(error.message?.includes('先に保存'))setConflict(true);throw error}
  setVersion(next);setDirty(false);setConflict(false);setInfo('共有原稿を保存しました。');await refresh()
 }
 const download=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload(),null,2)],{type:'application/json'}));a.download='共同編集原稿.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 const owner=items.some(w=>w.work_id===projectRoot&&w.author_id===user.id)||rootWorks.some(w=>w.id===projectRoot)
 if(!user)return <main className="container page"><h1>共同編集</h1><p>招待への参加・共同編集にはログインが必要です。</p><button className="button primary" onClick={onLogin}>ログイン</button></main>
 return <main className="container page collaboration"><h1>共同編集</h1><p>招待した人と共有原稿を編集できます。公開・非公開や審査への提出は、所有者が内容を確認して行います。最上位の作品単位で招待し、その下位のファイル・本文も一緒に編集できます。</p>
 {error&&<p role="alert">{error}</p>}{info&&<p role="status">{info}</p>}
 {invite&&<section className="social-card"><h2>共同編集への招待</h2><label>共同編集で使う名前<input maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><button disabled={busy||!name.trim()} className="button primary" onClick={()=>perform(async()=>{const {data,error}=await supabase.rpc('accept_collaboration_invite',{p_token:invite,p_name:name});if(error)throw error;history.replaceState(null,'','/#collaborate');setInvite('');await refresh();await open(data)})}>招待を受けて参加する</button></section>}
 <section className="social-card"><label>最上位の作品から開始<select value={choice} onChange={e=>setChoice(e.target.value)}><option value="">最上位の作品を選択</option>{rootWorks.map(w=><option key={w.id} value={w.id}>{w.title||'無題'}</option>)}</select></label><button className="button light" disabled={busy||!choice} onClick={()=>perform(async()=>{const r=await supabase.rpc('start_collaboration',{p_work:choice});if(r.error)throw r.error;await refresh();await open(choice)})}>共有原稿を開く</button>
 <h2>参加中の共同編集</h2>{!items.length&&<p>共同編集中の原稿はありません。</p>}<div className="social-list">{items.map(item=><button className="button light" key={item.work_id} disabled={busy} onClick={()=>perform(()=>open(item.work_id))}>{item.title||'無題'}{item.author_id===user.id?'（所有者）':''}</button>)}</div></section>
 {draft&&<section className="social-card"><label>編集するファイル・本文<select aria-label="編集するファイル・本文" disabled={busy} value={active||''} onChange={e=>perform(()=>open(e.target.value))}>{tree.map(w=><option key={w.id} value={w.id}>{'　'.repeat(Math.min(w.depth||0,12))}{w.title||'無題'}</option>)}</select></label><button className="text-action" disabled={busy} onClick={()=>perform(async()=>{const r=await supabase.rpc('list_collaboration_tree',{p_root:projectRoot});if(r.error)throw r.error;setTree(r.data||[])})}>ファイル一覧を更新</button><h2>{draft.title||'共有原稿'}</h2><p>共有原稿 第{version}版 · {dirty?'未保存の変更あり':'保存済み'}。文字を同時に動かす方式ではなく、保存した変更を共有します。</p>
 {conflict&&<p role="alert">別の編集者が保存しました。必要な入力を端末へ保存してから、最新版を読み直してください。</p>}{revoked&&<p role="alert">共同編集の権限が解除されました。これ以上保存できません。</p>}
 <div className="social-actions"><button className="button light" disabled={busy} onClick={()=>perform(()=>open(active))}>最新版を読み直す</button><button className="button light" onClick={download}>原稿を保存（JSON）</button></div>
 {owner&&<details className="social-card"><summary>招待・共同編集者の管理</summary><button disabled={busy} className="button light" onClick={()=>perform(async()=>{const r=await supabase.rpc('create_collaboration_invite',{p_work:projectRoot});if(r.error)throw r.error;setInviteUrl(location.origin+'/#collaborate?invite='+r.data)})}>招待リンクを作る</button>{inviteUrl&&<><label>共同編集リンク（7日間有効・複数人が参加できます）<input readOnly value={inviteUrl} onFocus={e=>e.target.select()}/></label><p className="hint">このリンクで、最上位の作品と下位のすべてのファイル・本文を閲覧・編集できます。招待したい相手だけに送ってください。</p></>}
 <button className="button light" disabled={busy} onClick={()=>perform(async()=>{const r=await supabase.rpc('remove_collaborator',{p_work:projectRoot,p_user:null});if(r.error)throw r.error;setInviteUrl('');setInfo('未使用の招待リンクを無効にしました。')})}>招待リンクを無効にする</button>
 <button className="button light" disabled={busy||dirty} onClick={()=>perform(async()=>{if(!confirm('現在の共有原稿を、所有者が最後に保存した作品の内容で置き換えます。必要なら先にJSONを保存してください。置き換えますか？'))return;const r=await supabase.rpc('reset_collaboration',{p_work:active,p_version:version});if(r.error)throw r.error;await open(active);await refresh()})}>元の作品から共有原稿を作り直す</button>
 {members.filter(m=>m.user_id!==user.id).map(m=><p key={m.user_id}>{m.display_name} <button disabled={busy} className="text-action" onClick={()=>perform(async()=>{if(!confirm(m.display_name+'さんの編集権限を解除しますか？'))return;const r=await supabase.rpc('remove_collaborator',{p_work:projectRoot,p_user:m.user_id});if(r.error)throw r.error;setMembers(ms=>ms.filter(x=>x.user_id!==m.user_id));setInviteUrl('')})}>権限を解除</button></p>)}</details>}
 <details className="social-card"><summary>プロジェクトを降りる</summary><p>最上位の作品と下位のファイル・本文から退出します。保存済みの原稿は残り、退出後は編集できなくなります。</p>{dirty&&<p role="alert">未保存の変更があります。先に共有原稿を保存するか、JSONを保存してから最新版を読み直してください。</p>}
 {owner&&<><label>後任の所有者<select aria-label="後任の所有者" disabled={busy} value={successor} onChange={e=>setSuccessor(e.target.value)}><option value="">共同編集者を選択</option>{members.filter(m=>m.user_id!==user.id).map(m=><option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}</select></label>{!members.some(m=>m.user_id!==user.id)&&<p>先に後任となる人を共同編集へ招待してください。</p>}<p className="hint">後任に下位の作品も含む所有権を引き継ぎます。公開状態と原稿は維持され、古い招待リンクは無効になります。</p><label>作品に記載している自分の名前<input maxLength={80} value={ownerName} onChange={e=>setOwnerName(e.target.value)}/></label></>}
 {!owner&&<p>共同編集で使う名前：{members.find(m=>m.user_id===user.id)?.display_name}</p>}
 <label>退出後の作者名<select aria-label="退出後の作者名" disabled={busy} value={keepName} onChange={e=>setKeepName(e.target.value)}><option value="">名前の扱いを選択</option><option value="keep">名前を残す</option><option value="remove">名前を外す</option></select></label>
 <p className="hint">「残す」は作者名・入力／構成欄に名前を残し、未記載なら最上位の入力／構成欄に加えます。「外す」は同じ名前を現在の作者名・入力／構成欄と共有原稿から外します。複数名は「、」で区切ってください。本文・参考文献・過去の版・過去のメッセージは書き換えません。</p>
 <button className="button ghost-danger" disabled={busy||revoked||dirty||!keepName||(owner&&(!successor||!ownerName.trim()))} onClick={()=>perform(async()=>{if(!window.confirm('作品を残してプロジェクトを降ります。'+(owner?'選んだ後任へ所有権を引き継ぎます。':'')+(keepName==='keep'?'名前は残します。':'現在の作者名・入力／構成欄から自分の名前を外します。')+'続けますか？'))return;const r=await supabase.rpc('leave_collaboration',{p_work:projectRoot,p_keep_name:keepName==='keep',p_successor:owner?successor:null,p_owner_name:owner?ownerName.trim():null});if(r.error)throw r.error;setDirty(false);setDraft(null);setActive(null);setProjectRoot(null);setMembers([]);setTree([]);setInviteUrl('');await refresh();if(onLeft)await onLeft();setInfo('作品を残してプロジェクトを降りました。')})}>プロジェクトを降りる</button></details>
 <fieldset disabled={busy||revoked} className="collaboration-fields"><label>作品名<input maxLength={180} value={draft.title||''} onChange={e=>update('title',e.target.value)}/></label><div className="two-col">{active===projectRoot&&<label>原作者・筆名<input maxLength={80} value={draft.pen_name||''} onChange={e=>update('pen_name',e.target.value)}/></label>}{active===projectRoot&&<label>入力／構成<input maxLength={120} value={draft.contributor_credit||''} onChange={e=>update('contributor_credit',e.target.value)}/></label>}</div>
 {active===projectRoot&&<WorkClassification work={draft} user={user} onChange={patch=>{setDraft(d=>({...d,...patch}));setDirty(true)}}/>}<label>主題<input maxLength={200} value={draft.theme||''} onChange={e=>update('theme',e.target.value)}/></label><label>作品紹介<textarea maxLength={1000} value={draft.summary||''} onChange={e=>update('summary',e.target.value)}/></label>
 <label>本文<textarea className="body-editor" rows={20} maxLength={200000} value={draft.body||''} onChange={e=>update('body',e.target.value)}/></label><button type="button" className="button light" onClick={()=>setPreview(v=>!v)}>プレビュー{preview?'を閉じる':'を開く'}</button>{preview&&<RichBody source={draft.body||''}/>}
 <details><summary>思想・技法・知識の位置づけ</summary>{[['question','この作品が問うこと'],['inheritance','先行作品から継承するもの'],['novelty','新たに試みること']].map(([key,label])=><label key={key}>{label}<textarea maxLength={2000} value={draft[key]||''} onChange={e=>update(key,e.target.value)}/></label>)}</details>
 <h3>参考文献・添付資料</h3>{refs.map((r,i)=><div className="social-card" key={i}>{[['title','書名・資料名',290],['relation','関連の理由',200],['annotationNumber','注釈番号',6],['url','参考URL',1000]].map(([key,label,max])=><label key={key}>{label}<input maxLength={max} value={r[key]||''} onChange={e=>{setRefs(rs=>rs.map((v,j)=>i===j?{...v,[key]:e.target.value}:v));setDirty(true)}}/></label>)}<button type="button" className="text-action" onClick={()=>{setRefs(rs=>rs.filter((_,j)=>j!==i));setDirty(true)}}>文献を削除</button></div>)}<button type="button" className="button light" disabled={refs.length>=20} onClick={()=>{setRefs(rs=>[...rs,{title:'',relation:'',url:'',annotationNumber:''}]);setDirty(true)}}>参考文献を追加</button>
 <AttachmentEditor items={draft.attachments||[]} onAdd={value=>{if((draft.attachments||[]).length>=10)throw Error('添付は10件までです');update('attachments',[...(draft.attachments||[]),value])}} onChange={value=>update('attachments',value)}/>
 </fieldset><div className="social-actions"><button className="button primary" disabled={busy||revoked||conflict||!dirty} onClick={()=>perform(save)}>共有原稿を保存</button>{owner&&<button className="button light" disabled={busy||dirty||conflict} onClick={()=>perform(async()=>{const r=await supabase.rpc('prepare_collaboration_apply',{p_work:active,p_version:version});if(r.error)throw r.error;onApply(active,r.data)})}>所有者の編集画面へ反映</button>}</div></section>}
 </main>
}
