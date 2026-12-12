import {collaborationProject} from './collaborationProject'
import {rememberedExpanded,rememberExpansion} from './ownerExpansion.js'
import UnlistedShare from './UnlistedShare.jsx'
import PublicationSchedule from './PublicationSchedule.jsx'
import WorkTitle from './WorkTitle.jsx'
import ReviewMark from './ReviewMark.jsx'
import {authorLabel} from './workLabels.js'
import React, { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, FolderTree, FileText, Plus, Clock, FileClock, Link as LinkIcon } from 'lucide-react'
import { categoryOf, displayGenre } from './client'
import WorkExportLinks from './WorkExportLinks'
import { organizeOwnerWorks, childSortOptions, moveSiblingIds } from './ownerLibrary.js'

const statusText = { draft:'下書き', pending:'審査待ち', published:'審査済み公開', open:'自由公開', rejected:'差し戻し', hidden:'非公開' }
const actionText = { hide:'公開停止', delete:'削除' }
const publicStatus = status => ['published','open'].includes(status)
const updatedFmt = date => date ? new Date(date).toLocaleString('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}) : ''

export default function MyWorkLibrary({
  works = [], revisions = [], requests = [], busy = false, userId = null,
  collaborationProjects=[], onLeaveProject, onScheduleSaved, onVisibility, onPublishBranch, onRead, onCreateChild, onEdit, onDelete, onRevise, onRequest, onCancelRequest, onReorderChildren,
}) {
  // Start everyone on saved manual order once; later explicit choices persist.
  const sortPrefKey=`yohaku:owner-child-sort:v7_7_1:${userId||'guest'}`
  const [childSort,setChildSort] = useState(() => {
    try {
      const preferred=localStorage.getItem(sortPrefKey)
      if (childSortOptions.some(x=>x.value===preferred)) return preferred
    } catch {}
    return 'manual'
  })
  useEffect(()=>{ try {localStorage.setItem(sortPrefKey,childSort)} catch {} },[sortPrefKey,childSort])
  const roots = useMemo(() => organizeOwnerWorks(works,{childSort}), [works,childSort])
  const [reordering,setReordering] = useState(false)
  const [reorderError,setReorderError] = useState('')
  const [expandedIds, setExpandedIds] = useState(() => rememberedExpanded(userId))
  const revisionByWork = useMemo(() => new Map(revisions.map(revision => [revision.work_id, revision])), [revisions])
  const requestsByWork = useMemo(() => {
    const map = new Map()
    for (const request of requests) {
      const all = map.get(request.work_id) || []
      all.push(request)
      map.set(request.work_id, all)
    }
    return map
  }, [requests])
  const toggle = id => setExpandedIds(current => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    rememberExpansion(userId,[id],next.has(id))
    return next
  })
  const setAllCollapsed = close => {
    if (close) { rememberExpansion(userId,works.map(w=>w.id),false);setExpandedIds(new Set()); return }
    const ids = new Set()
    function collect(node) {
      if (node.children.length) ids.add(node.work.id)
      node.children.forEach(collect)
    }
    roots.forEach(collect)
    rememberExpansion(userId,[...ids],true)
    setExpandedIds(ids)
  }
  async function moveChild(siblings,index,delta) {
    const ids=moveSiblingIds(siblings,index,delta)
    if (!ids || !onReorderChildren || reordering) return
    setReordering(true);setReorderError('')
    try { await onReorderChildren(siblings[index].work.parent_work_id,ids) }
    catch (error) { setReorderError(error?.message||'並び順を保存できませんでした。') }
    finally { setReordering(false) }
  }
  function renderNode(node, siblings=[], index=-1) {
    const w = node.work
    const isGroup = w.node_kind === 'collection'
    const hasChildren = node.children.length > 0
    const expanded = expandedIds.has(w.id)
    const visible=publicStatus(w.status) && !w.owner_private && !node.privateParent
    const revision = revisionByWork.get(w.id)
    const workRequests = requestsByWork.get(w.id) || []
    const activeRequest = workRequests.find(request => request.status === 'pending')
    const rejectedRequest = workRequests.find(request => request.status === 'rejected')
    return <li key={w.id} className={'owner-tree-node' + (isGroup ? ' is-group' : '')}>
      <div className={'owner-work-row' + (isGroup ? ' owner-group-row' : '')}>
        <div className="owner-work-heading">
          {hasChildren
            ? <button type="button" className="owner-toggle" aria-label={`${w.title}の下位作品を${expanded ? '閉じる' : '開く'}`} aria-expanded={expanded} onClick={() => toggle(w.id)}>{expanded ? <ChevronDown size={17}/> : <ChevronRight size={17}/>}</button>
            : <span className="owner-toggle-spacer" aria-hidden="true"/>}
          {isGroup ? <FolderTree size={18} className="owner-work-type-icon" aria-hidden="true"/> : <FileText size={17} className="owner-work-type-icon" aria-hidden="true"/>}
          <button className="owner-work-title" onClick={() => onRead(visible?w:{...w,owner_private:true})} title={node.path}><WorkTitle>{w.title?.trim()||'無題の下書き'}</WorkTitle></button>
          <ReviewMark work={w}/>{publicStatus(w.status)&&!visible&&<span className="status">{w.owner_unlisted?'限定公開':node.privateParent?'上位が非公開':'非公開'}</span>}{(!publicStatus(w.status)||(isGroup&&visible))&&<span className="status">{publicStatus(w.status)?'公開':statusText[w.status] || w.status}</span>}
          {isGroup&&<span className="owner-mini-tag">グループ</span>}
          {hasChildren&&<span className="owner-child-count">下位 {node.descendantCount} 件</span>}
          {!node.depth&&<span className="owner-mini-tag">最上位</span>}
          {node.depth>0&&childSort==='manual'&&<span className="owner-order-buttons">
            <button type="button" className="owner-order-button" disabled={reordering||busy||index<=0} onClick={()=>moveChild(siblings,index,-1)} aria-label={`${w.title}を一つ上へ移動`} title="上へ移動">↑</button>
            <button type="button" className="owner-order-button" disabled={reordering||busy||index>=siblings.length-1} onClick={()=>moveChild(siblings,index,1)} aria-label={`${w.title}を一つ下へ移動`} title="下へ移動">↓</button>
          </span>}
        </div>
        {hasChildren&&!expanded&&node.latestWork?.id!==w.id&&<div className="owner-latest-child">最近編集：<button className="text-action" type="button" onClick={()=>node.latestWork.status==='published'?onRevise(node.latestWork):['draft','pending','rejected','open'].includes(node.latestWork.status)?onEdit(node.latestWork):onRead(node.latestWork)}>{node.latestWork.title?.trim()||'無題の下書き'}</button></div>}
        <div className="owner-work-details">
          {!w.parent_work_id&&<span>{authorLabel(w)}：{w.pen_name}</span>}{!w.parent_work_id&&w.contributor_credit&&<span>入力／構成：{w.contributor_credit}</span>}
          {!w.parent_work_id&&<span>{categoryOf(w)}{displayGenre(w.genre)!=='未選択'&&' / '+displayGenre(w.genre)}</span>}
          <span>最終更新：{updatedFmt(w.updated_at||w.created_at)}</span>
          {w.current_version>0&&<span>第{w.current_version}版</span>}
          {node.missingParent&&<span className="owner-missing">上位作品がこの一覧にありません</span>}
        </div>
        {revision&&<p className="owner-notice"><FileClock size={14}/> 改訂案：{statusText[revision.status]||revision.status}{revision.review_note&&` — ${revision.review_note}`}</p>}
        {activeRequest&&<p className="owner-notice"><Clock size={14}/> {actionText[activeRequest.action]}申請：審査待ち <button className="text-action" disabled={busy} onClick={()=>onCancelRequest(activeRequest)}>取り消す</button></p>}
        {!activeRequest&&rejectedRequest&&<p className="owner-notice">{actionText[rejectedRequest.action]}申請は却下されました。{rejectedRequest.review_note}</p>}
        {['open','published','pending'].includes(w.status)&&<PublicationSchedule key={w.id+':'+(w.scheduled_publish_at||'')} work={w} disabled={busy} onSaved={onScheduleSaved}/>}
        {publicStatus(w.status)&&<UnlistedShare work={w} disabled={busy} onSaved={onScheduleSaved}/>}
        {visible&&<WorkExportLinks workId={w.id}/>}
        <div className="owner-work-actions">
          <button className="text-action" onClick={() => onRead(visible?w:{...w,owner_private:true})}>読む・履歴</button>
          <button className="text-action" onClick={() => onCreateChild(w,'collection')}><FolderTree size={14}/> 下位グループ</button>
          <button className="text-action" onClick={() => onCreateChild(w,'work')}><Plus size={14}/> 本文を追加</button>
          {publicStatus(w.status)&&<button className="text-action" disabled={busy || (node.privateParent && w.owner_private)} onClick={()=>onVisibility(w,Boolean(w.owner_private))}>{w.owner_private?'一般公開にする':'非公開にする'}</button>}
          {w.owner_unlisted&&<button className="text-action" disabled={busy} onClick={()=>onVisibility(w,false)}>非公開にする</button>}
          {isGroup&&hasChildren&&publicStatus(w.status)&&<button type="button" className="text-action" disabled={busy} onClick={()=>onPublishBranch(w)}>下位にも公開を適用</button>}
          {['draft','pending','rejected','open'].includes(w.status)&&<>
            <button className="text-action" onClick={()=>onEdit(w)}>編集</button>
            <button className="text-action dangerous" disabled={busy} onClick={()=>collaborationProject(w,works,collaborationProjects)?onLeaveProject(collaborationProject(w,works,collaborationProjects)):onDelete(w)}>{collaborationProject(w,works,collaborationProjects)?'プロジェクトを降りる':'削除'}</button>
          </>}
          {w.status==='published'&&<>
            <button className="text-action" onClick={()=>onRevise(w)}>{revision?'改訂案を編集':'改訂版を書く'}</button>
            {!activeRequest&&<>
  
              <button className="text-action dangerous" disabled={busy} onClick={()=>collaborationProject(w,works,collaborationProjects)?onLeaveProject(collaborationProject(w,works,collaborationProjects)):onRequest(w,'delete')}>{collaborationProject(w,works,collaborationProjects)?'プロジェクトを降りる':'削除を申請'}</button>
            </>}
          </>}
          {w.status==='hidden'&&!activeRequest&&<button className="text-action dangerous" disabled={busy} onClick={()=>collaborationProject(w,works,collaborationProjects)?onLeaveProject(collaborationProject(w,works,collaborationProjects)):onRequest(w,'delete')}>{collaborationProject(w,works,collaborationProjects)?'プロジェクトを降りる':'削除を申請'}</button>}
        </div>
      </div>
      {hasChildren&&expanded&&<ul className="owner-tree-children">{node.children.map((child,i)=>renderNode(child,node.children,i))}</ul>}
    </li>
  }
  return <section className="owner-library" aria-label="自分の作品の階層一覧">
    <div className="owner-library-tools">
      <div className="owner-library-sort-info">
        <label className="owner-child-sort-label" htmlFor="owner-child-sort">グループ内の並び順
          <select id="owner-child-sort" value={childSort} onChange={e=>setChildSort(e.target.value)}>
            {childSortOptions.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        {reorderError&&<p className="owner-sort-error" role="alert">{reorderError}</p>}
      </div>
      <div className="owner-library-tool-buttons">
        <button className="button light small" onClick={()=>setAllCollapsed(false)}>すべて展開</button>
        <button className="button light small" onClick={()=>setAllCollapsed(true)}>すべて折りたたむ</button>
      </div>
    </div>
    <ul className="owner-tree-root">{roots.map((node,i)=>renderNode(node,roots,i))}</ul>
  </section>
}
