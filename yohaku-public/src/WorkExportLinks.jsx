import React from 'react'

// ダウンロード用URLはWorker側で匿名公開データを再確認して生成する。
// PDFにはブラウザの印刷／PDF保存を使い、日本語フォントを端末側で処理する。
export default function WorkExportLinks({workId}) {
  const base=`/export/works/${encodeURIComponent(workId)}`
  const url=new URL(`/works/${encodeURIComponent(workId)}`,window.location.origin).href
  return <details className="public-work-share">
    <summary>公開URL・ファイルを共有</summary>
    <div className="public-work-share-content">
      <input aria-label="公開URL" readOnly value={url} onFocus={e=>e.target.select()}/>
      <div className="public-work-share-links">
      <a href={url} target="_blank" rel="noopener noreferrer">公開ページを開く</a>
      <a href={`${base}/print`} target="_blank" rel="noopener noreferrer">PDFとして保存（印刷画面）</a>
      <a href={`${base}.txt`}>テキスト（.txt）を保存</a>
      <a href={`${base}.md`}>Markdown（.md）を保存</a>
      </div>
      <p>公開済みの下位作品も含み、冒頭に目次が付きます。PDF用画面・Markdownでは目次から各章へ移動できます（保存後は閲覧ソフトによります）。テキストの目次はクリック移動に対応していません。PDFは印刷画面で「PDFに保存」を選んでください。</p>
    </div>
  </details>
}
