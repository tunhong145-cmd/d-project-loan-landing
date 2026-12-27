/* FB settings only. Never mutates orders, shared LINE settings or numbering. */
(() => {
  'use strict';
  // Retired J settings remain stored; only live landing versions are displayed here.
  const versions = Object.freeze(['C','F','G','I','K','L']);
  const sites = [
    {id:'main',name:'主倉庫X',domain:'azimutha.top',versions},
    {id:'copy14',name:'複製倉庫十四',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy15',name:'複製倉庫十五',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy16',name:'複製倉庫十六',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy17',name:'複製倉庫十七',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy18',name:'複製倉庫十八',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy19',name:'複製倉庫十九',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy20',name:'複製倉庫二十',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy21',name:'複製倉庫二十一',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy22',name:'複製倉庫二十二',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy23',name:'複製倉庫二十三',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy24',name:'複製倉庫二十四',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy25',name:'複製倉庫二十五',domain:'tunhong145-cmd.github.io',pendingDomain:true,versions},
    {id:'copy26',name:'複製倉庫二十六',domain:'tunhong145-cmd.github.io',pendingDomain:true,staged:true,versions},
    {id:'copy27',name:'複製倉庫二十七',domain:'tunhong145-cmd.github.io',pendingDomain:true,staged:true,versions},
    {id:'copy28',name:'複製倉庫二十八',domain:'tunhong145-cmd.github.io',pendingDomain:true,staged:true,versions},
    {id:'copy29',name:'複製倉庫二十九',domain:'tunhong145-cmd.github.io',pendingDomain:true,staged:true,versions}
  ];
  const siteVariants = new Map(sites.map(site => [site.id,new Set(site.versions)]));
  const displayVersion = v => v === 'E' ? 'M' : v;
  const root = document.getElementById('repo-pixel-manager');
  let rows = new Map(), loading = null, loaded = false;
  let labelsReady = false;
  const labelNotice = document.createElement('p');
  labelNotice.className = 'notice';
  async function loadLabels() {
    labelsReady = false;
    try {
      const {data,error} = await client.rpc('get_repository_display_settings');
      if(error) throw error;
      if(!Array.isArray(data)||sites.some(s=>!s.staged&&!data.some(d=>d.site_id===s.id))) throw new Error('倉庫顯示資料不完整');
      for(const s of sites){const d=data.find(d=>d.site_id===s.id);if(!d){s.pendingSetup=true;continue;}s.name=d.name;s.domain=d.domain;s.revision=d.revision;if(['copy9','copy10','copy11','copy12','copy13','copy14','copy15','copy16','copy17','copy18','copy19','copy20','copy21','copy22','copy23','copy24','copy25','copy26','copy27','copy28','copy29'].includes(s.id))s.pendingDomain=d.domain==='tunhong145-cmd.github.io';}
      labelsReady = true;
      labelNotice.textContent = '';
    } catch(e) { labelNotice.textContent = '名稱／域名載入失敗，暫顯示原標籤；FB 設定仍可使用。請重新載入。'; }
  }
  const editor = document.createElement('dialog');
  editor.style.cssText='border:1px solid #d9e2ef;border-radius:18px;padding:24px;width:min(440px,calc(100% - 32px));box-sizing:border-box;color:#17406b';
  editor.innerHTML='<form><h3>編輯倉庫名稱／域名</h3><label>顯示名稱<input name="labelName" required maxlength="40" style="display:block;width:100%;box-sizing:border-box;margin:8px 0 16px"></label><label>對應域名<input name="labelDomain" required maxlength="253" placeholder="example.com" style="display:block;width:100%;box-sizing:border-box;margin:8px 0 16px"></label><p class="notice">僅更新後台顯示，不會修改 GitHub Pages 或 DNS。請先完成網站域名設定。像素、LINE、訂單與分流均不變。</p><p data-label-status role="status"></p><div style="display:flex;gap:12px;justify-content:flex-end"><button type="button" class="secondary" data-label-cancel>取消</button><button type="submit">儲存名稱／域名</button></div></form>';
  document.body.append(editor);
  let editingSite = null, labelBusy = false;
  editor.querySelector('[data-label-cancel]').onclick=()=>editor.close();
  editor.addEventListener('cancel',e=>{if(labelBusy)e.preventDefault();});
  editor.querySelector('form').addEventListener('submit',async e=>{
    e.preventDefault(); if(labelBusy||!editingSite)return;
    const form=e.currentTarget, status=editor.querySelector('[data-label-status]');
    const name=form.elements.labelName.value.trim();
    let domain=form.elements.labelDomain.value.trim().toLowerCase();
    domain=domain.replace(/^https?:\/\//,'').replace(/\/$/,'');
    if(!name||name.length>40||domain.length>253||!domain.split('.').every(x=>x.length<=63)||!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain)){
      status.textContent='請填寫名稱與有效域名，不要包含路徑、參數或連接埠。';return;
    }
    labelBusy=true;status.textContent='儲存中…';form.querySelectorAll('button,input').forEach(x=>x.disabled=true);
    try {
      const {data,error}=await client.rpc('save_repository_display_settings',{p_site_id:editingSite.id,p_name:name,p_domain:domain,p_revision:editingSite.revision});
      if(error)throw error;
      editingSite.name=data.name;editingSite.domain=data.domain;editingSite.revision=data.revision;if(['copy9','copy10','copy11','copy12','copy13','copy14','copy15','copy16','copy17','copy18','copy19','copy20','copy21','copy22','copy23','copy24','copy25','copy26','copy27','copy28','copy29'].includes(editingSite.id))editingSite.pendingDomain=data.domain==='tunhong145-cmd.github.io';
      render();labelNotice.textContent='名稱／域名已儲存。其他電腦重新整理後即可看到。';editor.close();
    } catch(error){status.textContent='儲存失敗：'+error.message+'。關閉後可重新載入設定再試。';}
    finally{labelBusy=false;form.querySelectorAll('button,input').forEach(x=>x.disabled=false);}
  });
  const esc = text => String(text ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key = (site,variant) => site + ':' + variant;
  const style = document.createElement('style');
  style.textContent = `.repo-pixel-box{border:1px solid var(--border,#d9e2ef);border-radius:16px;margin:16px 0;background:#fff;overflow:hidden}.repo-pixel-box>summary{padding:18px;cursor:pointer;background:#f1f6fc;display:flex;gap:12px;align-items:center;flex-wrap:wrap}.repo-pixel-box>summary strong{font-size:18px;color:#17406b}.repo-pixel-domain{font-size:16px;font-weight:700;color:#2563a5;overflow-wrap:anywhere}.repo-pixel-content{padding:16px}.repo-pixel-content .pixel-version-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:14px}.repo-pixel-status{min-height:20px;margin:8px 0 0;font-size:13px}.repo-pixel-warning{padding:12px;border-radius:10px;background:#fff8e7;color:#715216;overflow-wrap:anywhere}.repo-pixel-version-footer{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px}.repo-pixel-manager-note{line-height:1.7}.repo-pixel-content input[type=text]{min-width:0}.repo-pixel-content .pixel-row{grid-template-columns:minmax(100px,1fr) auto auto}`;
  document.head.append(style);
  function warning() {
    const locations = new Map();
    rows.forEach(r=>r.draft.filter(p=>p.enabled&&p.id.trim()).forEach(p=>{
      const entries=locations.get(p.id.trim())||[];entries.push(r.site_id+'/'+displayVersion(r.variant));locations.set(p.id.trim(),entries);
    }));
    const duplicates=[...locations].filter(([,places])=>places.length>1);
    const box=root.querySelector('[data-duplicates]');
    if(box) box.textContent=duplicates.length ? '跨站／跨版本共用提醒：'+duplicates.map(([id,places])=>id+'（'+places.join('、')+'）').join('；')+'。相同 ID 仍會接收這些位置的事件。' : '目前沒有跨站／跨版本重複的啟用 FB Pixel。';
  }
  function render() {
    const open = new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.site));
    root.innerHTML='<p class="notice repo-pixel-manager-note">先選倉庫與域名，再編輯版本。每個版本最多 5 個 FB Pixel；空白表示停用，不會回退到其他倉庫。下方每張卡片獨立儲存，不修改 LINE 或訂單。域名僅供辨識，網站使用固定倉庫編號讀取設定。</p><div class="repo-pixel-warning" data-duplicates></div>'+sites.map(site=>`<details class="repo-pixel-box" data-site="${site.id}" ${open.has(site.id)||(!open.size&&site.id==='main')?'open':''}><summary><strong>${esc(site.name)}</strong><span class="repo-pixel-domain">${esc(site.domain)}</span>${site.pendingSetup?'<span class="notice">待啟用設定</span>':site.pendingDomain?'<span class="notice">自訂域名待綁定</span>':''}<span class="notice">${site.versions.length} 個版本 · 點擊展開</span></summary><div class="repo-pixel-content"><div class="pixel-version-grid">${site.versions.map(v=>{
      const pageBase=site.domain+(['copy9','copy10','copy11','copy12','copy13','copy14','copy15','copy16','copy17','copy18','copy19','copy20','copy21','copy22','copy23','copy24','copy25','copy26','copy27','copy28','copy29'].includes(site.id)&&site.pendingDomain?'/d-project-landing-'+site.id:'');
      if(site.pendingSetup) return `<div class="pixel-version-card"><strong>${v}版</strong><div class="repo-pixel-domain">${esc(pageBase)}${v==='C'?'/':'/'+v.toLowerCase()+'/'}</div><p class="notice">資料庫設定待啟用，完成後請重新載入。</p></div>`;
      const r=rows.get(key(site.id,v));if(!r)return '<p class="notice error">缺少 '+v+' 版設定，請重新載入。</p>';
      return `<section class="pixel-version-card" data-key="${key(site.id,v)}"><div class="pixel-version-head"><div><div class="pixel-version-title">${displayVersion(v)}版 FB Pixel</div><div class="pixel-version-count">${esc(pageBase)}${v==='C'?'/':'/'+displayVersion(v).toLowerCase()+'/'} · ${r.draft.length}/5</div></div><button type="button" class="secondary" data-action="add" ${r.busy||r.draft.length>=5?'disabled':''}>新增</button></div><div class="pixel-list">${r.draft.map((p,i)=>`<div class="pixel-row"><input type="text" inputmode="numeric" value="${esc(p.id)}" data-index="${i}" data-field="id" aria-label="${site.domain} ${displayVersion(v)}版 Pixel ${i+1}" ${r.busy?'disabled':''}><label class="pixel-toggle"><input type="checkbox" data-index="${i}" data-field="enabled" ${p.enabled?'checked':''} ${r.busy?'disabled':''}>啟用</label><button type="button" class="danger" data-action="remove" data-index="${i}" ${r.busy?'disabled':''}>刪除</button></div>`).join('')||'<p class="notice">目前未配置 FB Pixel，此版本不回傳 FB 事件。</p>'}</div><div class="repo-pixel-version-footer"><span class="notice">只影響本倉庫 ${displayVersion(v)}版</span><button type="button" data-action="save" ${r.busy?'disabled':''}>${r.busy?'儲存中…':'儲存此版本'}</button></div><p class="repo-pixel-status ${r.error?'error':'notice'}" role="status">${esc(r.message||'')}</p></section>`;
    }).join('')}</div></div></details>`).join('')+'<button type="button" class="secondary" data-action="reload">重新載入全部倉庫的 FB 設定</button>';
    warning();
    root.prepend(labelNotice);
    for(const box of root.querySelectorAll('details[data-site]')){
      const site=sites.find(s=>s.id===box.dataset.site);
      const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent='編輯名稱／域名';button.disabled=!labelsReady || !!site.pendingSetup;
      button.onclick=e=>{e.preventDefault();e.stopPropagation();editingSite=site;editor.querySelector('[name=labelName]').value=site.name;editor.querySelector('[name=labelDomain]').value=site.domain;editor.querySelector('[data-label-status]').textContent='';editor.showModal();};
      box.querySelector('summary').append(button);
    }
  }
  async function load() {
    if(loading)return loading;
    loading=(async()=>{
      const {data,error}=await client.from('repository_fb_pixels').select('site_id,variant,pixel_ids,updated_at').order('site_id').order('variant');
      if(error)throw error;
      const next=new Map();
      for(const r of data||[])if(siteVariants.get(r.site_id)?.has(r.variant))next.set(key(r.site_id,r.variant),{...r,draft:r.pixel_ids.map(p=>({id:p.id,enabled:p.enabled!==false}))});
      // A new repository may be online before its settings transaction has completed.
      for(const site of sites) if(site.staged) site.pendingSetup=site.versions.some(v=>!next.has(key(site.id,v)));
      if(sites.some(s=>!s.staged&&s.versions.some(v=>v!=='L'&&!next.has(key(s.id,v)))))throw new Error('倉庫設定不完整，未開放儲存。');
      await loadLabels();rows=next;loaded=true;render();
    })().catch(e=>{root.innerHTML='<p class="notice error">FB 設定載入失敗：'+esc(e.message)+'</p><button type="button" data-action="reload">重試</button>';throw e;}).finally(()=>{loading=null;});
    return loading;
  }
  function changed(r){return JSON.stringify(r.draft)!==JSON.stringify(r.pixel_ids);}
  root.addEventListener('input',e=>{
    const card=e.target.closest('[data-key]'), field=e.target.dataset.field;if(!card||!field)return;
    const r=rows.get(card.dataset.key),p=r?.draft[Number(e.target.dataset.index)];if(!p||r.busy)return;
    p[field]=field==='enabled'?e.target.checked:e.target.value;r.message='尚未儲存';
    card.querySelector('[role=status]').textContent='尚未儲存';warning();
  });
  root.addEventListener('click',async e=>{
    const button=e.target.closest('[data-action]');if(!button)return;
    const action=button.dataset.action,card=button.closest('[data-key]'),r=card&&rows.get(card.dataset.key);
    if(action==='reload'){
      if([...rows.values()].some(x=>x.busy))return;
      if([...rows.values()].some(changed)&&!confirm('重新載入將放棄尚未儲存的 FB 修改，確定繼續？'))return;
      loaded=false;await load().catch(()=>{});return;
    }
    if(!r||r.busy)return;
    if(action==='add'){if(r.draft.length<5)r.draft.push({id:'',enabled:true});r.message='尚未儲存';render();return;}
    if(action==='remove'){r.draft.splice(Number(button.dataset.index),1);r.message='尚未儲存';render();return;}
    if(action!=='save')return;
    const pixels=r.draft.map(p=>({id:p.id.trim(),enabled:!!p.enabled})).filter(p=>p.id);
    if(pixels.length>5||pixels.some(p=>!/^\d{8,20}$/.test(p.id))||new Set(pixels.map(p=>p.id)).size!==pixels.length){r.error=true;r.message='請填寫 8–20 位數字，同一版本不得重複，最多 5 個。';render();return;}
    const site=sites.find(s=>s.id===r.site_id);
    if(!confirm(`只儲存 ${site.name} ${site.domain} 的 ${displayVersion(r.variant)}版 FB Pixel（${pixels.length} 個）。${pixels.length?'':'此版本將停止回傳 FB 事件。'}其他設定不變，確定？`))return;
    r.busy=true;r.error=false;r.message='儲存中…';render();
    try{
      const {data,error}=await client.from('repository_fb_pixels').update({pixel_ids:pixels,updated_at:new Date().toISOString()}).eq('site_id',r.site_id).eq('variant',r.variant).eq('updated_at',r.updated_at).select('pixel_ids,updated_at');
      if(error)throw error;if(!data?.length)throw new Error('此版本已被其他人修改或沒有寫入權限，請重新載入後再儲存。');
      r.pixel_ids=data[0].pixel_ids;r.updated_at=data[0].updated_at;r.draft=r.pixel_ids.map(p=>({...p}));r.message='已儲存。客戶重新開啟／重新整理頁面後生效。';
    }catch(error){r.error=true;r.message='儲存失敗：'+error.message;}finally{r.busy=false;render();}
  });
  window.RepositoryPixelsAdmin={show(){if(!loaded)load().catch(()=>{});}};
})();
