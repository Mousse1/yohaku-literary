/* Paged.js is bundled locally: no manuscript is sent to an external service. */
(async () => {
  const source = document.getElementById('print-source');
  const output = document.getElementById('print-pages');
  const button = document.getElementById('print-button');
  const status = document.getElementById('pagination-status');
  const position = document.getElementById('page-number-position');
  if (!source || !output) return;
  try {
    if(window.yohakuPrintReady)await window.yohakuPrintReady;
    if(source.querySelector('template[data-print-markdown]'))throw Error('本文の整形処理を読み込めませんでした。');
  } catch(error) {
    status.textContent='本文を準備できませんでした。再読み込みしてください。';
    document.documentElement.dataset.pagination='error';console.error(error);return;
  }

  const displayStyle = document.createElement('style');
  displayStyle.setAttribute('data-pagedjs-ignore', '');
  displayStyle.textContent = `
    #print-pages .pagedjs_page{background:white;margin:12px auto;box-shadow:0 6px 40px #0002}
    .controls{z-index:10}
    .toc-items a.toc-page-number[data-print-toc-page]::after{content:attr(data-print-toc-page)!important}
    html:not([data-page-number-position="bottom-right"]) .pagedjs_margin-bottom-right .pagedjs_margin-content{visibility:hidden}
    html[data-page-number-position="bottom-right"] .pagedjs_margin-bottom-center .pagedjs_margin-content,
    html[data-page-number-position="none"] .pagedjs_margin-bottom-center .pagedjs_margin-content{visibility:hidden}
    @media print{
      html,body{background:white}#print-pages .pagedjs_page{margin:0;box-shadow:none}
      .controls,noscript{display:none}#print-source[hidden]{display:none}
      @page{size:A4;margin:0;@bottom-center{content:none}@bottom-right{content:none}}
    }`;
  const standardNumberStyle=document.createElement('style');
  standardNumberStyle.setAttribute('data-pagedjs-ignore','');
  const updatePosition = () => {
    document.documentElement.dataset.pageNumberPosition = position.value;
    standardNumberStyle.textContent=`@media print{@page{@bottom-center{content:${position.value==='bottom-center'?'counter(page)':'none'}}@bottom-right{content:${position.value==='bottom-right'?'counter(page)':'none'}}}}`;
  };
  position.addEventListener('change', updatePosition);
  updatePosition();
  const settings = ['print-break-mode','print-font-size','print-density','print-reference-position','print-toc-numbers'].map(id=>document.getElementById(id));
  const tocControl=document.getElementById('print-toc');
  if(tocControl)settings.push(tocControl);
  const withToc=()=>tocControl?.value!=='hide';
  function omitToc(content){
    const toc=content.querySelector('.export-toc');
    if(!toc)return;
    const header=content.querySelector('.export-record.is-root .export-record-header');
    if(!header)throw Error('作品の見出しがありません');
    // A standalone manuscript already has its own title. A collection does not.
    if(!header.querySelector('h1'))header.prepend(toc.querySelector('h1'));
    header.querySelector('h1').after(toc.querySelector('.credits'));
    toc.remove();
  }
  let previewer=null, running=false, requested=false;
  const fallbackStyle=document.createElement('style');
  fallbackStyle.setAttribute('data-pagedjs-ignore','');
  const fallbackButton=document.createElement('button');
  fallbackButton.type='button';fallbackButton.textContent='全文を標準方式で印刷';
  button.after(fallbackButton);
  let standardOnly=false;
  // Keep a detached original: each new layout starts from the complete manuscript.
  source.remove();
  function cleanPreview() {
    if(previewer){previewer.chunker.destroy();previewer.polisher.destroy();previewer=null;}
    output.replaceChildren();fallbackStyle.remove();standardNumberStyle.remove();
  }
  function showStandard(content,reason) {
    cleanPreview();
    standardOnly=true;
    fallbackButton.textContent=withToc()?'目次のページ番号付きに戻す':'通常のページ分割に戻す';
    // Native browser pagination receives the complete source, never incomplete page fragments.
    content.querySelectorAll('.toc-page-number').forEach(link=>link.classList.remove('toc-page-number'));
    output.append(content);
    fallbackStyle.textContent=layoutCss()+`
      #print-pages .sheet{max-width:210mm;padding:19mm 18mm;margin:12px auto}
      .toc-items a::after{content:none!important}
      .print-markdown table,.print-markdown tbody{break-inside:auto}
      .print-markdown tr{break-inside:auto}
      #print-pages .sheet,.body-section,.print-markdown{height:auto;max-height:none;overflow:visible}
      @media print{.controls,noscript{display:none!important}html,body{background:white}
        #print-pages .sheet{max-width:none;margin:0;padding:0;box-shadow:none}
        @page{size:A4;margin:19mm 18mm;@bottom-right{content:none}}
      }`;
    // displayStyle's zero page margins belong only to pre-paginated output.
    displayStyle.remove();document.head.append(fallbackStyle,standardNumberStyle);
    document.documentElement.dataset.pagination='standard';
    status.textContent=reason+' 全文を標準方式で印刷できます。'+(withToc()?'この方式では目次のページ番号は省略します。':'');
    button.disabled=false;
  }
  fallbackButton.addEventListener('click',()=>{standardOnly=!standardOnly;fallbackButton.textContent=standardOnly?'目次のページ番号付きに戻す':'全文を標準方式で印刷';paginate();});
  function layoutCss() {
    const [modeControl,sizeControl,densityControl]=settings;
    const mode=modeControl.value;
    const size=[9,10,11,12,14,16].includes(Number(sizeControl.value))?Number(sizeControl.value):12;
    const density={compact:[1.25,.15,'-.02em'],standard:[1.45,.35,'.012em'],relaxed:[1.9,.8,'.02em']}[densityControl.value]||[1.45,.35,'.012em'];
    return document.getElementById('export-style').textContent.replaceAll('break-before:page','break-before:auto') + `
      .sheet{max-width:none;margin:0;padding:0;box-shadow:none;background:white;font-size:${size}pt}
      .export-record.print-page-start{break-before:page}
      .export-record.is-root,.export-record.is-heading-only+.export-record{break-before:auto}
      .export-record .print-markdown{font-size:${size}pt;line-height:${density[0]};letter-spacing:${density[2]}}
      .export-record .print-markdown p{margin:0 0 ${density[1]}em;line-height:inherit}
      .export-record .print-markdown li{margin:${density[1]/2}em 0}
      .print-markdown table.print-table-row{margin:0;break-inside:avoid}
      .print-markdown table.print-table-first{margin-top:10pt}
      .print-markdown table.print-table-last{margin-bottom:10pt}
      .export-record.print-fragment{break-before:auto;margin-top:0}
      .print-retry-start{break-before:page!important}
      .export-record .print-markdown h1{font-size:1.5em}.export-record .print-markdown h2{font-size:1.33em}.export-record .print-markdown h3{font-size:1.17em}
      .export-record .print-markdown h4,.export-record .print-markdown h5,.export-record .print-markdown h6{font-size:1em}
      ${[3,4,5,6,7,8].map(n=>'.export-record .print-markdown p.body-paragraph-gap-'+n+'{margin-bottom:'+n/2+'em}').join('')}
      @page{size:A4;margin:19mm 18mm;
        @bottom-center{content:counter(page);font-family:system-ui,sans-serif;font-size:10pt;color:#65645e}
        @bottom-right{content:counter(page);font-family:system-ui,sans-serif;font-size:10pt;color:#65645e}
      }`;
  }
  function placeReferences(content) {
    const position=settings[3].value;
    if(position==='item')return;
    const records=[...content.querySelectorAll('.export-record')];
    const groups=new Map();
    for(const record of records){
      const references=[...record.querySelectorAll(':scope > .export-references, :scope > .attachment-print-links')];
      if(!references.length)continue;
      const key=position==='end'?'end':record.dataset.printFile;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(...references);
      references.forEach(reference=>reference.remove());
      // Once its bibliography is relocated, an empty folder should stay with its text.
      if(!record.querySelector('.body-section,.meta-section,.attachment-print-links'))record.classList.add('is-heading-only');
    }
    for(const [key,references] of groups){
      const section=document.createElement('section');
      section.className='reference-collection';
      const heading=references.some(reference=>reference.classList.contains('attachment-print-links'))?'参考文献・関連作品・添付資料':'参考文献・関連作品';
      const title=document.createElement('h2');title.textContent=heading;section.append(title);
      for(const reference of references){
        reference.querySelector('h3').textContent=reference.dataset.referenceTitle+(reference.classList.contains('attachment-print-links')?' — 添付資料':'');
        section.append(reference);
      }
      if(position==='end'){
        section.id='yohaku-collected-references';content.append(section);
        const li=document.createElement('li');const link=document.createElement('a');
        link.className='toc-page-number';link.href='#'+section.id;link.textContent=heading;li.append(link);
        content.querySelector('.toc-items').append(li);
      }else{
        const last=records.filter(record=>record.dataset.printFile===key).at(-1);
        // Keep the bibliography inside its last record, before the next file begins.
        last.append(section);
        last.classList.remove('is-heading-only');
      }
    }
  }
  function numberToc(plan) {
    const pages=[...output.querySelectorAll('.pagedjs_page')];
    for(const link of plan.querySelectorAll('.toc-items a')){
      const id=link.getAttribute('href')?.slice(1);
      if(!id)continue;
      const target=plan.querySelector('#'+CSS.escape(id));
      const heading=target?.closest('.export-record-header')?.querySelector('h1,h2,h3')||target?.querySelector('h1,h2,h3')||target;
      const marker=heading?.dataset.printCheck;
      const rendered=marker?[...output.querySelectorAll('[data-print-check="'+marker+'"]')].find(node=>node.textContent.trim()):output.querySelector('#'+CSS.escape(id));
      const page=rendered?.closest('.pagedjs_page');
      if(!page)throw Error('目次の開始位置を確認できませんでした。');
      // Empty anchors can stay on a previous page when a heading moves. Attach
      // the link destination and its printed number to the visible heading.
      const anchor=output.querySelector('#'+CSS.escape(id));
      if(anchor&&anchor!==rendered&&!anchor.contains(rendered))rendered.prepend(anchor);
      for(const printed of output.querySelectorAll('.toc-items a')){
        if(printed.getAttribute('href')==='#'+id&&printed.classList.contains('toc-page-number'))printed.dataset.printTocPage=String(pages.indexOf(page)+1);
      }
    }
  }
  async function paginate() {
    requested=true;
    if(running)return;
    running=true;
    button.disabled=true;
    fallbackButton.disabled=true;
    for(const control of settings)control.disabled=true;
    try {
      await document.fonts.ready;
      while(requested){
        requested=false;
        document.documentElement.dataset.pagination='loading';
        status.textContent=withToc()?'設定に合わせてページと目次を計算しています…':'ページを計算しています…';
        cleanPreview();
        const content=source.cloneNode(true);
        content.removeAttribute('id');
        placeReferences(content);
        if(!withToc())omitToc(content);
        else if(settings[4].value==='body'){
          content.querySelectorAll('.toc-items li[data-toc-kind="file"] a').forEach(link=>link.classList.remove('toc-page-number'));
        }
        const mode=settings[0].value;
        const records=[...content.querySelectorAll('.export-record')];
        records.forEach((record,index)=>record.classList.toggle('print-page-start',index>0 &&
          !records[index-1].classList.contains('is-heading-only') &&
          (mode==='item'||mode==='file'&&record.classList.contains('file-start'))));
        const complete=content.cloneNode(true);
        // Give each table row its own breakable unit; keep every cell intact.
        content.querySelectorAll('.print-markdown table').forEach(table=>{
          const rows=[...table.rows];const fragment=document.createDocumentFragment();
          rows.forEach((row,index)=>{const part=table.cloneNode(false);if(index)part.removeAttribute('id');part.classList.add('print-table-row');if(index===0)part.classList.add('print-table-first');if(index===rows.length-1)part.classList.add('print-table-last');const body=document.createElement('tbody');body.append(row.cloneNode(true));part.append(body);fragment.append(part)});
          table.replaceWith(fragment);
        });
        content.querySelectorAll('.export-record').forEach(record=>{
          const pieces=[];
          for(const child of [...record.children]){
            const markdown=child.matches('.body-section')?child.querySelector(':scope > .print-markdown'):null;
            if(!markdown){pieces.push(child);continue;}
            for(const block of [...markdown.childNodes]){
              if(block.nodeType===3&&!block.textContent.trim())continue;
              const section=child.cloneNode(false),body=markdown.cloneNode(false);
              body.append(block);section.append(body);pieces.push(section);
            }
          }
          const fragment=document.createDocumentFragment();
          pieces.forEach((piece,index)=>{const section=record.cloneNode(false);if(index){section.removeAttribute('id');section.classList.remove('print-page-start','file-start');section.classList.add('print-fragment')}section.append(piece);fragment.append(section)});
          record.replaceWith(fragment);
        });
        if(standardOnly||!window.PagedModule?.Previewer||!window.YohakuPrintIntegrity){showStandard(complete,'標準のページ分割を使用しています。');return;}
        // Decode images and wait for fonts again after Markdown rendering, before measuring.
        await Promise.all([...content.querySelectorAll('img')].map(img=>img.decode?.().catch(()=>{})));
        const expected=window.YohakuPrintIntegrity.mark(content);
        try {
          const plan=content.cloneNode(true);let missing=[];
          for(let attempt=0;attempt<6;attempt++){
            if(attempt){cleanPreview();status.textContent='本文の欠落を防ぐため改ページ位置を調整しています… '+attempt;}
            previewer=new PagedModule.Previewer();
            await previewer.preview(plan.cloneNode(true),[{[window.location.href]:layoutCss()}],output);
            missing=window.YohakuPrintIntegrity.check(expected,output);
            if(!missing.length)break;
            let changed=false;
            for(const id of new Set(missing)){
              const node=plan.querySelector('[data-print-check="'+id+'"]');
              const unit=node?.closest('.export-record')||node;
              if(unit&&!unit.classList.contains('print-retry-start')){unit.classList.add('print-retry-start');changed=true;}
            }
            if(!changed)break;
          }
          if(missing.length){console.warn('Print content verification failed',missing.length);showStandard(complete,'ページ分割で欠落やはみ出しを検出したため、元の全文に切り替えました。');return;}
          if(withToc())numberToc(plan);
        }catch(error){console.error(error);showStandard(complete,'ページ分割が完了しなかったため、元の全文に切り替えました。');return;}
        document.head.appendChild(displayStyle);
      }
      document.documentElement.dataset.pagination='ready';
      status.textContent=(withToc()?'目次の右側に開始ページを表示しました。':'目次なしで印刷できます。')+'A4・倍率100%で保存してください。';
      button.disabled=false;
    } catch(error) {
      document.documentElement.dataset.pagination='error';
      status.textContent='ページを計算できませんでした。設定を変更するか、ページを再読み込みしてください。';
      console.error('Print pagination failed',error);
    } finally {
      running=false;
      fallbackButton.disabled=false;
      for(const control of settings)control.disabled=false;
      settings[4].disabled=!withToc();
      settings[4].closest('label').hidden=!withToc();
    }
  }
  for(const control of settings)control.addEventListener('change',paginate);
  await paginate();
})();
