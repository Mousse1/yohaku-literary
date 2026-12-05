import React,{useEffect,useState} from 'react'
import {supabase,messageFor} from './client'

export default function ProfileSettings({user,onLogin,guardRef}){
 const [fields,setFields]=useState({author_name:'',biography:''})
 const [saved,setSaved]=useState(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[reload,setReload]=useState(0)
 const dirty=saved!==null&&(fields.author_name!==saved.author_name||fields.biography!==saved.biography)
 useEffect(()=>{
  if(!user)return;let alive=true;setLoading(true);setError('')
  supabase.rpc('get_my_profile').then(({data,error})=>{if(!alive)return;if(error){setError(messageFor(error));return}const value={author_name:data?.author_name||'',biography:data?.biography||''};setFields(value);setSaved(value)}).catch(e=>{if(alive)setError(messageFor(e))}).finally(()=>{if(alive)setLoading(false)})
  return()=>{alive=false}
 },[user?.id,reload])
 useEffect(()=>{
  const leave=e=>{if(dirty){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',leave)
  if(guardRef)guardRef.current=()=>!dirty||window.confirm('プロフィールに未保存の変更があります。移動しますか？')
  return()=>{window.removeEventListener('beforeunload',leave);if(guardRef)guardRef.current=null}
 },[dirty,guardRef])
 const update=(key,value)=>{setFields(f=>({...f,[key]:value}));setMessage('')}
 async function save(e){
  e.preventDefault();if(busy||saved===null)return;setBusy(true);setError('');setMessage('')
  try{const {data,error}=await supabase.rpc('save_my_profile',{p_author_name:fields.author_name,p_biography:fields.biography});if(error)throw error;const value={author_name:data.author_name,biography:data.biography};setFields(value);setSaved(value);setMessage('プロフィールを保存しました。これから作る最上位作品の作者名に使います。')}
  catch(e){setError(messageFor(e))}finally{setBusy(false)}
 }
 if(!user)return <main className="container page"><h1>プロフィール設定</h1><p>設定するにはログインしてください。プロフィールの登録は任意です。</p><button className="button primary" onClick={onLogin}>ログイン</button></main>
 return <main className="container page profile-settings"><div className="eyebrow">PROFILE</div><h1 className="serif page-title">プロフィール設定</h1><p>すべて任意です。未記入のままでも、今までどおり作品を投稿できます。</p>
 {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}{loading?<p role="status">プロフィールを読み込んでいます…</p>:saved===null?<button className="button light" onClick={()=>setReload(n=>n+1)}>読み直す</button>:
 <form className="social-card" onSubmit={save}><fieldset disabled={busy} className="collaboration-fields"><label>作者名（任意）<input aria-label="プロフィールの作者名" maxLength={80} value={fields.author_name} onChange={e=>update('author_name',e.target.value)} autoComplete="nickname"/></label><p className="hint">新しく作る最上位作品の作者名に初期入力します。作品ごとに「スピノザ」など別の名前へ変更できます。既存の作品の作者名は変更しません。</p>
 <label>自己紹介（任意）<textarea aria-label="自己紹介" rows={5} maxLength={1000} value={fields.biography} onChange={e=>update('biography',e.target.value)}/></label><p className="hint">プロフィール自体は自分だけが確認できます。作品に使った作者名は、その作品の公開範囲に従って表示されます。</p>
 <button type="submit" className="button primary" disabled={busy||!dirty}>{busy?'保存中…':'プロフィールを保存'}</button></fieldset></form>}
 </main>
}
