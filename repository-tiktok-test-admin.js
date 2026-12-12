(() => {
  'use strict';

  const key = 'tk-test';
  const table = 'repository_tiktok_test_config';
  const fields = 'variant,domain_name,pixel_id,enabled';
  const defaultUrl = 'https://tunhong145-cmd.github.io/d-project-landing-tk-test/';
  const pixelPattern = /^[A-Z0-9]{10,30}$/;
  const versionPattern = /^[A-Z]$/;
  const domainPattern = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/;
  const settings = document.getElementById('settings-view');
  const legacyCard = document.getElementById('tiktok-pixel-list')?.closest('.settings-panel');
  if (!settings || !legacyCard || typeof client === 'undefined' || !client) return;
  if (document.getElementById('tk-test-c-settings')) return;

  const panel = document.createElement('section');
  panel.id = 'tk-test-c-settings';
  panel.className = 'panel settings-panel';
  panel.setAttribute('aria-labelledby', 'tk-test-title');
  panel.innerHTML = [
    '<h3 id="tk-test-title">TikTok Pixel · 測試倉庫</h3>',
    '<details class="repo-pixel-box" data-site="tk-test" id="tk-test-repo">',
    '<summary><strong>TK 測試倉庫</strong><span id="tk-test-domain-label" class="repo-pixel-domain">域名待定</span><span id="tk-test-version-count" class="notice">點擊展開</span></summary>',
    '<div class="repo-pixel-content">',
    '<p class="notice repo-pixel-manager-note">只顯示已登記的測試版本。每版的像素獨立，固定事件為 Lead。請不要使用正在投放的正式像素。</p>',
    '<label for="tk-test-domain">自訂網域標籤（可留空）</label>',
    '<input id="tk-test-domain" type="text" autocomplete="off" maxlength="253" spellcheck="false" placeholder="尚未設定自訂網域" disabled>',
    '<p class="notice">網域在 GitHub Pages 設定；這裡只更新後台標籤。</p>',
    '<div class="settings-actions"><button type="button" id="tk-test-domain-save" disabled>儲存域名標籤</button>',
    '<button type="button" id="tk-test-read" class="secondary">重新載入</button></div>',
    '<p id="tk-test-status" class="notice repo-pixel-status" role="status" aria-live="polite"></p>',
    '<div id="tk-test-version-list" class="pixel-version-grid"></div>',
    '</div></details>',
  ].join('');
  legacyCard.insertAdjacentElement('afterend', panel);

  const el = id => document.getElementById('tk-test-' + id);
  const repo = el('repo');
  const label = el('domain-label');
  const count = el('version-count');
  const domain = el('domain');
  const saveDomainButton = el('domain-save');
  const readButton = el('read');
  const status = el('status');
  const list = el('version-list');
  const cards = new Map();
  const rows = new Map();
  let loaded = false;
  let busy = false;
  let revision = 0;
  let hostname = '';

  const visible = () => !settings.hidden && !settings.classList.contains('hidden') && !settings.closest('[hidden]');
  const line = (node, message = '') => { node.textContent = message; };
  const current = message => line(status, message);
  const versionUrl = variant => new URL(variant === 'C' ? './' : variant.toLowerCase() + '/', hostname ? 'https://' + hostname + '/' : defaultUrl).href;

  function lock() {
    domain.disabled = saveDomainButton.disabled = busy || !loaded || !rows.has('C');
    readButton.disabled = busy;
    for (const card of cards.values()) card.pixel.disabled = card.enabled.disabled = card.save.disabled = busy || !loaded;
  }

  function setDomain(value) {
    hostname = typeof value === 'string' && value.length <= 253 && domainPattern.test(value) ? value : '';
    domain.value = hostname;
    line(label, hostname || '域名待定');
    for (const [variant, card] of cards.entries()) card.link.href = versionUrl(variant);
  }

  function render(data) {
    rows.clear();
    cards.clear();
    for (const row of data) rows.set(row.variant, row);
    line(count, loaded ? rows.size + ' 個版本 · 點擊展開' : '點擊展開');
    setDomain(rows.get('C')?.domain_name);
    list.innerHTML = [...rows.keys()].map(variant => [
      '<section class="pixel-version-card" data-variant="' + variant + '">',
      '<div class="pixel-version-head"><div><div class="pixel-version-title">' + variant + ' 版 TikTok Pixel</div>',
      '<div class="pixel-version-count">固定事件：Lead</div></div></div>',
      '<div class="pixel-list"><div class="pixel-row">',
      '<input id="tk-test-' + variant + '-pixel" type="text" autocomplete="off" maxlength="30" spellcheck="false" aria-label="' + variant + ' 版 TikTok Pixel ID" placeholder="輸入專用測試 Pixel ID" disabled>',
      '<label class="pixel-toggle"><input id="tk-test-' + variant + '-enabled" type="checkbox" disabled> 啟用</label>',
      '</div></div>',
      '<div class="repo-pixel-version-footer"><a id="tk-test-' + variant + '-link" target="_blank" rel="noopener noreferrer">開啟 ' + variant + ' 版測試頁</a>',
      '<button id="tk-test-' + variant + '-save" type="button" disabled>儲存此版本</button></div>',
      '<p id="tk-test-' + variant + '-status" class="notice repo-pixel-status" role="status" aria-live="polite"></p>',
      '</section>',
    ].join('')).join('');
    for (const [variant, row] of rows.entries()) {
      const card = Object.fromEntries(['pixel', 'enabled', 'link', 'save', 'status'].map(name => [name, el(variant + '-' + name)]));
      card.pixel.value = row.pixel_id;
      card.enabled.checked = row.enabled;
      card.link.href = versionUrl(variant);
      line(card.status, row.enabled ? '目前已啟用 Lead 測試事件。' : '目前未啟用，不會送出 TikTok 事件。');
      card.save.addEventListener('click', () => saveVersion(variant));
      cards.set(variant, card);
    }
    lock();
  }

  function validRows(data) {
    if (!Array.isArray(data)) return false;
    const seen = new Set();
    for (const row of data) {
      if (!row || typeof row.variant !== 'string' || !versionPattern.test(row.variant) || seen.has(row.variant)
        || typeof row.domain_name !== 'string' || typeof row.pixel_id !== 'string' || typeof row.enabled !== 'boolean'
        || (row.enabled || row.pixel_id) && !pixelPattern.test(row.pixel_id)) return false;
      seen.add(row.variant);
    }
    return true;
  }

  async function load() {
    if (busy) return;
    const request = ++revision;
    busy = true;
    lock();
    current('正在讀取 TK 測試倉庫設定…');
    try {
      const {data, error} = await client.from(table).select(fields).eq('site_id', key).order('variant', {ascending: true});
      if (request !== revision) return;
      if (error) throw error;
      if (!validRows(data)) throw Error('Unexpected configuration rows');
      loaded = true;
      render(data);
      current(data.length ? '' : '目前沒有已登記的測試版本。');
    } catch (error) {
      if (request !== revision) return;
      loaded = false;
      render([]);
      current(error?.code === 'PGRST205' || error?.code === '42P01'
        ? '待完成資料庫初始化：測試像素尚未啟用，其他系統設定不受影響。'
        : '無法讀取 TK 測試倉庫。請確認由主管理員登入，或按重新載入。');
    } finally {
      if (request === revision) {
        busy = false;
        lock();
      }
    }
  }

  async function saveRow(variant, next, target, done) {
    if (!loaded || !rows.has(variant) || busy) return;
    const request = ++revision;
    busy = true;
    lock();
    line(target, '正在儲存…');
    try {
      const {data, error} = await client.from(table).update(next).eq('site_id', key).eq('variant', variant).select(fields).single();
      if (request !== revision) return;
      if (error || !validRows([data]) || data.variant !== variant || Object.keys(next).some(field => next[field] !== data[field])) {
        throw Error('TK settings update could not be verified');
      }
      rows.set(variant, data);
      done(data);
    } catch (_) {
      if (request === revision) line(target, '未能確認儲存。請重新載入檢查實際設定，再重試。');
    } finally {
      if (request === revision) {
        busy = false;
        lock();
      }
    }
  }

  async function saveDomain() {
    if (!loaded || busy || !rows.has('C')) return;
    const domain_name = domain.value.trim().toLowerCase();
    if (domain_name && (domain_name.length > 253 || !domainPattern.test(domain_name))) {
      current('請填入純網域名稱，不要包含 https://、斜線或其他路徑。');
      domain.focus();
      return;
    }
    return saveRow('C', {domain_name}, status, row => {
      setDomain(row.domain_name);
      current('已儲存並讀回核對域名標籤；不會改動 GitHub 或像素。');
    });
  }

  async function saveVersion(variant) {
    const card = cards.get(variant);
    if (!loaded || busy || !card) return;
    const pixel_id = card.pixel.value.trim().toUpperCase();
    const enabled = card.enabled.checked;
    if ((enabled || pixel_id) && !pixelPattern.test(pixel_id)) {
      line(card.status, '請填入有效的 TikTok Pixel ID（10–30 位英文字母或數字）。');
      card.pixel.focus();
      return;
    }
    return saveRow(variant, {pixel_id, enabled}, card.status, row => {
      card.pixel.value = row.pixel_id;
      card.enabled.checked = row.enabled;
      line(card.status, row.enabled ? '已儲存並讀回核對；重新整理測試頁後生效。' : '已儲存；此版本的 TikTok 測試事件關閉。');
    });
  }

  readButton.addEventListener('click', load);
  saveDomainButton.addEventListener('click', saveDomain);
  repo.addEventListener('toggle', () => { if (repo.open && visible() && !loaded) load(); });
  new MutationObserver(() => { if (visible() && !loaded) load(); })
    .observe(settings, {attributes: true, attributeFilter: ['class', 'hidden']});
  client.auth.onAuthStateChange(event => {
    if (event !== 'SIGNED_OUT') return;
    revision += 1;
    busy = loaded = false;
    repo.open = false;
    render([]);
    current('');
  });
  if (visible()) load();
})();
