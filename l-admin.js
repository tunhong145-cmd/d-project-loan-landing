(() => {
  'use strict';
  const endpoint = 'https://sfiflidnsrdotoidvcmh.supabase.co';
  const publicKey = 'sb_publishable_F9QbR2X9iJp62lf3aJnh8w_NXlYl3aD';
  const portal = 'https://holpq.online/l-admin.html';
  const storageKey = 'd-project-l-staff-session-v1';
  const pendingKey = storageKey + '-password-setup';
  const role = 'd_l_staff';
  const pageSize = 100;
  const dayMs = 86400000;
  const maxOffset = 1000000;
  const labels = Object.freeze({
    new: '新客戶', contacted: '已聯繫', line_added: '已加 LINE',
    approved: '已成交', rejected: '未成交', invalid: '無效'
  });
  const queues = Object.freeze({main: '直流', second: '二篩'});
  const sources = Object.freeze({FB: 'source-facebook', TikTok: 'source-tiktok'});
  const statusCounts = Object.freeze(['new','contacted','line_added','approved','invalid']);
  const countFields = Object.freeze(['total','main','second',...statusCounts]);
  const dateFormat = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit'});
  const timeFormat = new Intl.DateTimeFormat('zh-TW', {timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const numberFormat = new Intl.NumberFormat('zh-TW');
  const byId = id => document.getElementById(id);
  const login = byId('login-panel'), activation = byId('activation-panel'), workspace = byId('workspace');
  const loginMessage = byId('login-message'), loginSubmit = byId('login-submit');
  const detail = byId('detail'), details = byId('detail-items');
  const detailAttribution = byId('detail-attribution'), detailDevice = byId('detail-device');
  const orders = byId('orders'), listStatus = byId('list-status');
  const previous = byId('previous'), next = byId('next');
  const quickDates = [...document.querySelectorAll('[data-days]')];
  let client, activeUser = null, setupUser = null, page = 1, lastPage = 1, filters = null, request = null;

  function accessCallback() {
    const query = new URLSearchParams(location.search);
    const hash = new URLSearchParams(location.hash.slice(1));
    const keys = ['access_token','refresh_token','token_hash','code','type','error','error_description','error_code'];
    const recognized = keys.some(key => query.has(key) || hash.has(key));
    if (!recognized) return null;
    history.replaceState(null, '', location.pathname);
    if (location.origin + location.pathname !== portal) return {};
    if (query.has('error') || hash.has('error') || query.has('error_code') || hash.has('error_code')) return {};
    const hashType = hash.get('type');
    if (['invite','recovery'].includes(hashType) && hash.get('access_token') && hash.get('refresh_token') && !query.has('token_hash')) {
      return {tokens:{access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token')}};
    }
    const queryType = query.get('type');
    if (['invite','recovery'].includes(queryType) && query.get('token_hash') && !hash.has('access_token')) {
      return {otp:{type:queryType,token_hash:query.get('token_hash')}};
    }
    return {};
  }

  function ownedByStaff(session) {
    try {
      const encoded = session.access_token.split('.')[1].replaceAll('-','+').replaceAll('_','/');
      const claims = JSON.parse(atob(encoded));
      return claims.role === role && claims.sub === session.user.id ? session.user.id : null;
    } catch {
      return null;
    }
  }

  function message(text = '', note = false) {
    loginMessage.textContent = text;
    loginMessage.dataset.note = String(note);
  }

  function clearDetail() {
    if (detail.open) detail.close();
    details.replaceChildren();
    detailAttribution.replaceChildren();
    detailDevice.replaceChildren();
    byId('detail-device-section').hidden = true;
  }

  function clearOrders() {
    request?.abort();
    request = null;
    clearDetail();
    orders.replaceChildren();
    countFields.forEach(key => { byId(key + '-count').textContent = '—'; });
    listStatus.textContent = '';
    previous.disabled = next.disabled = true;
  }

  function showLogin(text = '', note = false) {
    activeUser = setupUser = null;
    workspace.hidden = true;
    activation.hidden = true;
    byId('sidebar-account').hidden = true;
    byId('section-nav').hidden = true;
    byId('signed-in-email').textContent = '';
    byId('new-password').value = byId('confirm-password').value = byId('login-password').value = '';
    page = lastPage = 1;
    byId('page-label').textContent = '第 1 頁';
    byId('query').value = byId('status').value = byId('queue').value = byId('source').value = '';
    filters = null;
    applyQuickDate('1');
    clearOrders();
    login.hidden = false;
    message(text, note);
  }

  async function signOutLocal() {
    try {
      await client.auth.signOut({scope:'local'});
    } catch {
      // Remove this portal's stored session even if the remote request fails.
    } finally {
      window.sessionStorage.removeItem(storageKey);
      window.sessionStorage.removeItem(pendingKey);
    }
  }

  function showActivation(subject) {
    clearOrders();
    activeUser = null;
    setupUser = subject;
    login.hidden = workspace.hidden = true;
    byId('sidebar-account').hidden = byId('section-nav').hidden = true;
    byId('activation-message').textContent = '';
    byId('new-password').value = byId('confirm-password').value = '';
    activation.hidden = false;
    byId('new-password').focus();
  }

  function showWorkspace(session) {
    activeUser = ownedByStaff(session);
    setupUser = null;
    if (!activeUser) {
      showLogin('此帳號未開通 L 版員工權限。');
      return;
    }
    login.hidden = activation.hidden = true;
    byId('signed-in-email').textContent = session.user.email || '';
    byId('sidebar-account').hidden = byId('section-nav').hidden = false;
    workspace.hidden = false;
    void applyFilters();
  }

  function taipeiMidnight(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
    return new Date(date + 'T00:00:00+08:00').getTime();
  }

  function applyQuickDate(value) {
    const today = taipeiMidnight(dateFormat.format(new Date()));
    const start = value === 'yesterday' ? today - dayMs : today - (Number(value) - 1) * dayMs;
    const end = value === 'yesterday' ? start : today;
    byId('date-from').value = dateFormat.format(new Date(start));
    byId('date-to').value = dateFormat.format(new Date(end));
    quickDates.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.days === value)));
  }

  function readFilters() {
    const from = taipeiMidnight(byId('date-from').value);
    const to = taipeiMidnight(byId('date-to').value) + dayMs;
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 366 * dayMs) {
      return null;
    }
    return {
      p_from: new Date(from).toISOString(), p_to: new Date(to).toISOString(),
      p_queue: byId('queue').value || null, p_status: byId('status').value || null,
      p_source: byId('source').value || null,
      p_query: byId('query').value.trim() || null
    };
  }

  const create = (tag, value = '', className = '') => {
    const node = document.createElement(tag);
    if (value !== '' && value != null) node.textContent = String(value);
    if (className) node.className = className;
    return node;
  };
  const valueOrDash = value => value == null || value === '' ? '—' : value;
  const statusName = status => Object.hasOwn(labels, status) ? labels[status] : valueOrDash(status);
  const displayTime = date => date && Number.isFinite(Date.parse(date)) ? timeFormat.format(new Date(date)) : '—';
  const stringField = value => typeof value === 'string' ? value.trim() : '';

  function adFields(row) {
    const value = row.attribution ?? {};
    return Object.fromEntries(['platform','domain','version','campaignId','adsetId','adName','adId','placement']
      .map(key => [key, stringField(value[key])]));
  }

  function detailPairs(parent, pairs, fallback = '未填') {
    for (const [label,value] of pairs) {
      const pair = create('div');
      const shown = value == null || value === '' ? fallback : value;
      pair.append(create('dt',label),create('dd',shown));
      parent.append(pair);
    }
  }

  function showDetail(row) {
    if (!activeUser) return;
    clearDetail();
    const attribution = adFields(row);
    const version = attribution.version || 'D項目L版本';
    byId('detail-heading').textContent = (row.full_name || '客戶') + '｜詳細資料';
    detailPairs(details, [
      ['提交時間',displayTime(row.created_at)], ['目前狀態',statusName(row.status)],
      ['案件類型',row.queue === 'second' ? 'X貸款' : '貸款'], ['所屬列表',queues[row.queue]], ['來源版本',version],
      ['姓名',row.full_name], ['電話',row.phone], ['年齡',row.age],
      ['需求金額',row.amount], ['是否為警示戶/告誡戶',row.bank_status],
      ['LINE 點擊',row.line_clicked === true ? '已點擊加入 LINE' : (row.line_clicked === false ? '尚未點擊' : null)],
      ['廣告來源',Object.hasOwn(sources,row.traffic_source) ? row.traffic_source : '未識別']
    ]);
    detailPairs(detailAttribution, [
      ['來源平台',attribution.platform], ['來源域名',attribution.domain], ['來源版本',version],
      ['廣告系列ID',attribution.campaignId], ['廣告組ID',attribution.adsetId],
      ['來源廣告',attribution.adName], ['廣告ID',attribution.adId], ['展示位置',attribution.placement]
    ], '未提供');
    const device = stringField(row.device_type), browser = stringField(row.browser_name);
    if (device || browser) {
      detailPairs(detailDevice, [['設備',device],['瀏覽器',browser]], '未提供');
      byId('detail-device-section').hidden = false;
    }
    detail.showModal();
    detail.querySelector('.detail-body').scrollTop = 0;
  }

  function renderOrders(items) {
    if (!items.length) {
      orders.append(create('li','沒有符合條件的 L 版訂單。','empty'));
      return;
    }
    const fragment = document.createDocumentFragment();
    items.forEach(row => {
      const item = create('li','','order-row');
      const body = create('div');
      const title = create('div','','order-name');
      title.append(create('strong',valueOrDash(row.full_name)),create('span',row.queue === 'second' ? 'X貸款' : '貸款','tag neutral'),create('span','L版','tag'),create('span','所屬：' + queues[row.queue],'tag neutral'),create('span',statusName(row.status),'tag neutral'));
      if (row.line_clicked === true) title.append(create('span','已點 LINE','tag line-tag'));
      if (Object.hasOwn(sources,row.traffic_source)) title.append(create('span',row.traffic_source,'tag ' + sources[row.traffic_source]));
      const meta = create('div','','order-meta');
      meta.append(create('span','年齡 ' + valueOrDash(row.age)),create('span','手機 ' + valueOrDash(row.phone)),create('span','需求金額 ' + valueOrDash(row.amount)),create('span','警示戶 ' + valueOrDash(row.bank_status)));
      const attribution = adFields(row);
      const ads = create('div','','order-attribution');
      for (const [label,value] of [['來源廣告',attribution.adName],['廣告ID',attribution.adId]]) {
        const pair = create('span','','attribution-item');
        pair.append(create('span',label,'attribution-label'),create('span',value || '未提供',value ? 'attribution-value' : 'attribution-missing'));
        ads.append(pair);
      }
      body.append(title,meta,ads,create('div',displayTime(row.created_at),'order-time'));
      const button = create('button','查看詳情','secondary');
      button.type = 'button';
      if (row.full_name) button.setAttribute('aria-label','查看 ' + row.full_name + ' 的訂單詳情');
      button.addEventListener('click', () => showDetail(row));
      item.append(body,button);
      fragment.append(item);
    });
    orders.append(fragment);
  }

  function validateResult(data) {
    const isCount = value => Number.isSafeInteger(value) && value >= 0;
    return data && isCount(data.total) && isCount(data.main) && isCount(data.second)
      && data.main + data.second === data.total && Array.isArray(data.items)
      && data.items.length <= pageSize && data.items.length <= data.total
      && (data.by_status == null || statusCounts.every(key => isCount(data.by_status[key]) && data.by_status[key] <= data.total))
      && data.items.every(row => row && Object.hasOwn(queues, row.queue));
  }

  async function loadOrders(targetPage) {
    if (!client || !activeUser || !filters) return;
    clearOrders();
    const controller = new AbortController();
    request = controller;
    listStatus.textContent = '正在讀取…';
    try {
      const {data,error} = await client.rpc('d_l_staff_orders_v2', {...filters,p_offset:(targetPage - 1) * pageSize}).abortSignal(controller.signal);
      if (request !== controller || !activeUser) return;
      if (error?.code === '42501' || error?.code === 'PGRST301' || error?.code === 'PGRST303') {
        await signOutLocal();
        showLogin('登入已失效，或此帳號未開通 L 版員工權限。');
        return;
      }
      if (error || !validateResult(data)) throw new Error('L order response failed validation');
      lastPage = Math.min(1 + Math.floor(maxOffset / pageSize), Math.max(1,Math.ceil(data.total / pageSize)));
      if (targetPage > lastPage) {
        await loadOrders(lastPage);
        return;
      }
      page = targetPage;
      renderOrders(data.items);
      for (const key of ['total','main','second']) byId(key + '-count').textContent = numberFormat.format(data[key]);
      for (const key of statusCounts) byId(key + '-count').textContent = data.by_status ? numberFormat.format(data.by_status[key]) : '—';
      listStatus.textContent = '共 ' + numberFormat.format(data.total) + ' 筆';
      byId('page-label').textContent = '第 ' + page + '／' + lastPage + ' 頁';
      previous.disabled = page <= 1;
      next.disabled = page >= lastPage;
    } catch {
      if (request === controller) listStatus.textContent = '讀取訂單失敗，請重新整理。';
    } finally {
      if (request === controller) request = null;
    }
  }

  async function applyFilters() {
    filters = readFilters();
    if (!filters) {
      clearOrders();
      listStatus.textContent = '請選擇有效的起訖日期，範圍最多 366 日。';
      return;
    }
    await loadOrders(1);
  }

  quickDates.forEach(button => button.addEventListener('click', () => {
    applyQuickDate(button.dataset.days);
    void applyFilters();
  }));
  ['date-from','date-to'].forEach(id => byId(id).addEventListener('change', () => {
    quickDates.forEach(button => button.setAttribute('aria-pressed','false'));
  }));
  byId('filters').addEventListener('submit', event => { event.preventDefault(); void applyFilters(); });
  byId('refresh').addEventListener('click', () => { if (filters) void loadOrders(page); else void applyFilters(); });
  previous.addEventListener('click', () => { if (page > 1) void loadOrders(page - 1); });
  next.addEventListener('click', () => { if (page < lastPage) void loadOrders(page + 1); });
  byId('close-detail').addEventListener('click', clearDetail);
  detail.addEventListener('close', () => { if (!detail.open) clearDetail(); });

  byId('login-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!client || loginSubmit.disabled) return;
    message();
    loginSubmit.disabled = true;
    const email = byId('login-email').value.trim().toLowerCase();
    const passwordField = byId('login-password');
    const password = passwordField.value;
    passwordField.value = '';
    try {
      const {data,error} = await client.auth.signInWithPassword({email,password});
      if (error || !data?.session) {
        message('登入失敗，請確認信箱和密碼。');
      } else if (!ownedByStaff(data.session)) {
        await signOutLocal();
        showLogin('此帳號未開通 L 版員工權限。');
      } else {
        const user = ownedByStaff(data.session);
        if (window.sessionStorage.getItem(pendingKey) === user) showActivation(user);
        else showWorkspace(data.session);
      }
    } catch {
      message('登入服務暫時無法連線，請稍後重試。');
    } finally {
      loginSubmit.disabled = false;
    }
  });

  byId('sign-out').addEventListener('click', async () => {
    loginSubmit.disabled = true;
    showLogin('正在登出…', true);
    await signOutLocal();
    message('已登出。', true);
    loginSubmit.disabled = false;
  });
  byId('activation-cancel').addEventListener('click', async () => {
    loginSubmit.disabled = true;
    showLogin('正在登出…', true);
    await signOutLocal();
    message('已取消密碼設定，請向管理員索取新的邀請連結。', true);
    loginSubmit.disabled = false;
  });
  byId('activation-form').addEventListener('submit', async event => {
    event.preventDefault();
    const submit = byId('activation-submit');
    const cancel = byId('activation-cancel');
    if (!client || !setupUser || submit.disabled) return;
    const newField = byId('new-password'), confirmField = byId('confirm-password');
    const password = newField.value;
    const notice = byId('activation-message');
    notice.textContent = '';
    if (!password || password !== confirmField.value) {
      notice.textContent = '請輸入兩次相同的新密碼。';
      return;
    }
    submit.disabled = cancel.disabled = true;
    try {
      const {data} = await client.auth.getSession();
      if (ownedByStaff(data?.session) !== setupUser) {
        await signOutLocal();
        showLogin('此連結已失效，請向管理員索取新的邀請連結。');
        return;
      }
      const {error} = await client.auth.updateUser({password});
      if (error) {
        notice.textContent = '無法設定密碼。請改用更長、未在其他地方使用的密碼，或聯繫管理員。';
        return;
      }
      await signOutLocal();
      showLogin('密碼已設定。請用新密碼登入。', true);
    } catch {
      notice.textContent = '密碼設定暫時無法連線，請稍後重試。';
    } finally {
      submit.disabled = cancel.disabled = false;
    }
  });

  async function init() {
    applyQuickDate('1');
    try {
      const callback = accessCallback();
      if (location.origin + location.pathname !== portal) throw new Error('Unknown L staff portal address');
      if (!window.supabase?.createClient) throw new Error('Supabase client unavailable');
      client = window.supabase.createClient(endpoint,publicKey,{
        auth:{storageKey,storage:window.sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce'},
        global:{fetch:(resource,options) => fetch(resource,{...options, cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'})}
      });
      client.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' && (activeUser || setupUser)) showLogin('請重新登入。');
        if (event === 'TOKEN_REFRESHED' && activeUser && ownedByStaff(session) !== activeUser) showLogin('此帳號的 L 版權限已變更，請重新登入。');
      });
      if (callback) {
        const {data,error} = callback.tokens ? await client.auth.setSession(callback.tokens)
          : callback.otp ? await client.auth.verifyOtp(callback.otp) : {data:null,error:true};
        const subject = !error && ownedByStaff(data?.session);
        if (subject) {
          window.sessionStorage.setItem(pendingKey,subject);
          showActivation(subject);
        } else {
          await signOutLocal();
          showLogin('此連結已失效或帳號尚未開通，請聯繫管理員。');
        }
      } else {
        const {data} = await client.auth.getSession();
        const subject = ownedByStaff(data?.session);
        if (subject && window.sessionStorage.getItem(pendingKey) === subject) showActivation(subject);
        else if (subject) showWorkspace(data.session);
        else {
          if (data?.session) await signOutLocal();
          message();
        }
      }
      loginSubmit.disabled = false;
    } catch {
      showLogin('登入服務目前無法使用，請重新整理或聯繫管理員。');
    }
  }
  void init();
})();
