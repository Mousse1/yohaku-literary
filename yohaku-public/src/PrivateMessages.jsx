import React,{useEffect,useRef,useState} from 'react'
import {supabase,messageFor,dateFmt} from './client'
export default function PrivateMessages({user,onLogin,targetWork,guardRef}){
 const [threads,setThreads]=useState([]),[active,setActive]=useState(null),[messages,setMessages]=useState([]),[blocks,setBlocks]=useState([]),[body,setBody]=useState(''),[name,setName]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[older,setOlder]=useState(true)
 const generation=useRef(0),loading=useRef(false)
 const peer=t=>t.user_a===user.id?t.user_b:t.user_a
 const peerName=t=>t.user_a===user.id?t.name_b:t.name_a
 const refresh=async()=>{const [ts,bs]=await Promise.all([supabase.from('private_threads').select('*').order('updated_at',{ascending:false}).limit(200),supabase.from('private_message_blocks').select('blocked')]);if(ts.error||bs.error)throw ts.error||bs.error;setThreads(ts.data||[]);setBlocks((bs.data||[]).map(b=>b.blocked));return ts.data||[]}
 const perform=async fn=>{if(loading.current)return;loading.current=true;setBusy(true);setError('');try{await fn()}catch(e){setError(messageFor(e))}finally{loading.current=false;setBusy(false)}}
 const loadMessages=async(id,before=null,initial=false)=>{
  const current=generation.current;let query=supabase.from('private_messages').select('id,thread_id,sender_id,body,created_at').eq('thread_id',id).order('id',{ascending:false}).limit(100);if(before)query=query.lt('id',before)
  const {data,error}=await query;if(error)throw error;if(current!==generation.current)return
  if(before||initial)setOlder((data||[]).length===100)
  setMessages(prev=>{const byId=new Map(prev.filter(m=>m.thread_id===id).map(m=>[m.id,m]));for(const m of data||[])byId.set(m.id,m);return [...byId.values()].sort((a,b)=>Number(a.id)-Number(b.id))})
 }
 useEffect(()=>{if(!user)return;perform(refresh);const timer=setInterval(()=>{if(document.hidden)return;refresh().catch(e=>setError(messageFor(e)))},15000);return()=>clearInterval(timer)},[user?.id])
 useEffect(()=>{if(!active)return;generation.current++;setMessages([]);setOlder(true);loadMessages(active.id,null,true).catch(e=>setError(messageFor(e)));const timer=setInterval(()=>{if(!document.hidden)loadMessages(active.id).catch(e=>setError(messageFor(e)))},5000);return()=>{generation.current++;clearInterval(timer)}},[active?.id])
 useEffect(()=>{const fn=e=>{if(body){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',fn);if(guardRef)guardRef.current=()=>!body||confirm('未送信のメッセージがあります。移動しますか？');return()=>{window.removeEventListener('beforeunload',fn);if(guardRef)guardRef.current=null}},[body])
 const choose=t=>{if(body&&!confirm('未送信の文章を破棄して別の会話を開きますか？'))return;setBody('');setActive(t)}
 if(!user)return <main className="container page"><h1>メッセージ</h1><p>プライベートチャットにはログインが必要です。</p><button className="button primary" onClick={onLogin}>ログイン</button></main>
 return <main className="container page private-messages"><h1>メッセージ</h1><p>会話は送信者と相手だけに表示されます。メールアドレスは相手に表示しません。</p>{error&&<p role="alert">{error}</p>}
 {targetWork&&targetWork.author_id!==user.id&&<section className="social-card"><h2>「{targetWork.title}」の投稿者へ</h2><p>{targetWork.pen_name}{targetWork.contributor_credit?' ／ 入力・構成：'+targetWork.contributor_credit:''}</p><label>相手に表示する名前<input maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><button className="button light" disabled={busy||!name.trim()} onClick={()=>perform(async()=>{const r=await supabase.rpc('contact_work_author',{p_work:targetWork.id,p_name:name});if(r.error)throw r.error;const list=await refresh();const thread=list.find(t=>t.id===r.data);if(thread)choose(thread)})}>会話を開く</button><p className="hint">送信先は、この作品を登録したアカウントです。</p></section>}
 <div className="message-layout"><aside className="social-card"><h2>会話一覧</h2><button className="text-action" disabled={busy} onClick={()=>perform(refresh)}>更新する</button>{!threads.length&&<p>まだ会話がありません。作品の「作者へメッセージ」から始められます。</p>}{threads.map(t=><button key={t.id} className={'thread-button '+(active?.id===t.id?'active':'')} onClick={()=>choose(t)}><strong>{peerName(t)}</strong><small>{t.work_title}</small><small>{dateFmt(t.updated_at)}</small></button>)}</aside>
 {active&&<section className="social-card conversation"><h2>{peerName(active)}</h2><button className="text-action" disabled={busy} onClick={()=>perform(async()=>{const blocked=blocks.includes(peer(active));if(!blocked&&!confirm('この相手とのメッセージ送受信を停止しますか？過去の会話は残ります。'))return;const r=await supabase.rpc('block_private_thread',{p_thread:active.id,p_block:!blocked});if(r.error)throw r.error;await refresh()})}>{blocks.includes(peer(active))?'ブロックを解除':'この相手をブロック'}</button>
 {older&&messages.length>0&&<button className="button light small" disabled={busy} onClick={()=>perform(()=>loadMessages(active.id,messages[0].id))}>以前のメッセージを読む</button>}
 <ol className="message-history" aria-label="メッセージ履歴" aria-live="polite">{messages.map(m=><li key={m.id} className={m.sender_id===user.id?'own':''}><small>{m.sender_id===user.id?'自分':peerName(active)} · {dateFmt(m.created_at)}</small><p>{m.body}</p></li>)}</ol>
 <form onSubmit={e=>{e.preventDefault();perform(async()=>{const r=await supabase.rpc('send_private_message',{p_thread:active.id,p_body:body});if(r.error)throw r.error;setBody('');await loadMessages(active.id);await refresh()})}}><label>メッセージ<textarea maxLength={4000} rows={5} disabled={busy||blocks.includes(peer(active))} value={body} onChange={e=>setBody(e.target.value)}/></label><button className="button primary" disabled={busy||!body.trim()||blocks.includes(peer(active))}>送信</button></form>
 </section>}</div></main>
}
