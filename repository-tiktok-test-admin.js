(() => {
  'use strict';

  const key = 'tk-test';
  const table = 'repository_tiktok_test_config';
  const fields = 'domain_name,pixel_id,enabled';
  const defaultUrl = 'https://tunhong145-cmd.github.io/d-project-landing-tk-test/';
  const pixelPattern = /^[A-Z0-9]{10,30}$/;
  const domainPattern = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/;
  const settings = document.getElementById('settings-view');
  const legacyCard = document.getElementById('tiktok-pixel-list')?.closest('.settings-panel');
  if (!settings || !legacyCard || typeof client === 'undefined' || !client) return;
  if (document.getElementById('tk-test-c-settings')) return;

  const card = document.createElement('section');
  card.id = 'tk-test-c-settings';
  card.className = 'panel settings-panel';
  card.setAttribute('aria-labelledby', 'tk-test-c-title');
  card.innerHTML = [
    '<h3 id="tk-test-c-title">TK 測試倉庫 · C 版</h3>',
    '<p class="notice">只用於香檳弧光 C 版的測試送件。固定事件：Lead；不會新增正式訂單或更動其他倉庫。</p>',
    '<p class="notice">請使用專用測試 Pixel，不要填入正在投放的正式像素。</p>',
    '<label for="tk-test-c-domain">自訂網域標籤（可留空）</label>',
    '<input id="tk-test-c-domain" type="text" autocomplete="off" maxlength="253" spellcheck="false" placeholder="尚未設定自訂網域" disabled>',
    '<p class="notice">網域在 GitHub Pages 設定；這裡只更新後台標籤。</p>',
    '<label for="tk-test-c-pixel">TikTok Pixel ID</label>',
    '<input id="tk-test-c-pixel" type="text" autocomplete="off" maxlength="30" spellcheck="false" placeholder="輸入專用測試 Pixel ID" disabled>',
    '<label class="pixel-toggle"><input id="tk-test-c-enabled" type="checkbox" disabled> 啟用測試事件</label>',
    '<div class="settings-actions">',
    '<button id="tk-test-c-save" type="button" disabled>儲存 TK 測試倉庫</button>',
    '<button id="tk-test-c-read" type="button" class="secondary">重新載入</button>',
    '<a id="tk-test-c-link" target="_blank" rel="noopener noreferrer">開啟 C 版測試頁</a>',
    '</div>',
    '<p id="tk-test-c-status" class="notice setting-status" role="status" aria-live="polite"></p>',
  ].join('');
  legacyCard.insertAdjacentElement('afterend', card);

  const find = suffix => document.getElementById('tk-test-c-' + suffix);
  const domain = find('domain');
  const pixel = find('pixel');
  const enabled = find('enabled');
  const saveButton = find('save');
  const readButton = find('read');
  const link = find('link');
  const status = find('status');
  let loaded = false;
  let busy = false;
  let revision = 0;
  link.href = defaultUrl;

  const visible = () => !settings.hidden && !settings.classList.contains('hidden') && !settings.closest('[hidden]');
  const lock = () => {
    domain.disabled = pixel.disabled = enabled.disabled = saveButton.disabled = busy || !loaded;
    readButton.disabled = busy;
  };
  const withStatus = message => { status.textContent = message; };
  const show = row => {
    domain.value = row.domain_name || '';
    pixel.value = row.pixel_id || '';
    enabled.checked = row.enabled === true;
    link.href = domainPattern.test(domain.value) ? 'https://' + domain.value + '/' : defaultUrl;
  };

  async function load() {
    if (busy) return;
    const request = ++revision;
    busy = true;
    lock();
    withStatus('正在讀取 TK 測試倉庫設定…');
    try {
      const {data, error} = await client.from(table).select(fields).eq('site_id', key).eq('variant', 'C').single();
      if (request !== revision) return;
      if (error || !data) throw error || Error('TK settings read failed');
      show(data);
      loaded = true;
      withStatus(data.enabled ? '目前已啟用 Lead 測試事件。' : '目前未啟用，不會送出 TikTok 事件。');
    } catch (error) {
      if (request !== revision) return;
      loaded = false;
      show({});
      if (error?.code === 'PGRST205' || error?.code === '42P01') {
        withStatus('待完成資料庫初始化：測試像素尚未啟用，其他系統設定不受影響。');
      } else {
        withStatus('無法讀取 TK 測試倉庫。請確認由主管理員登入，或按重新載入。');
      }
    } finally {
      if (request === revision) {
        busy = false;
        lock();
      }
    }
  }

  async function save() {
    if (!loaded || busy) return;
    const next = {
      domain_name: domain.value.trim().toLowerCase(),
      pixel_id: pixel.value.trim().toUpperCase(),
      enabled: enabled.checked,
    };
    if (next.domain_name && (next.domain_name.length > 253 || !domainPattern.test(next.domain_name))) {
      withStatus('請填入純網域名稱，不要包含 https://、斜線或其他路徑。');
      domain.focus();
      return;
    }
    if ((next.enabled || next.pixel_id) && !pixelPattern.test(next.pixel_id)) {
      withStatus('請填入有效的 TikTok Pixel ID（10–30 位英文字母或數字）。');
      pixel.focus();
      return;
    }
    const request = ++revision;
    busy = true;
    lock();
    withStatus('正在儲存 TK 測試倉庫設定…');
    try {
      const {data, error} = await client.from(table).update(next).eq('site_id', key).eq('variant', 'C').select(fields).single();
      if (request !== revision) return;
      if (error || !data || Object.keys(next).some(field => next[field] !== data[field])) {
        throw Error('TK settings update could not be verified');
      }
      show(data);
      withStatus(data.enabled ? '已儲存並讀回核對；重新整理測試頁後生效。' : '已儲存；TikTok 測試事件維持關閉。');
    } catch (_) {
      if (request === revision) withStatus('未能確認儲存。請重新載入檢查實際設定，再重試。');
    } finally {
      if (request === revision) {
        busy = false;
        lock();
      }
    }
  }

  readButton.addEventListener('click', load);
  saveButton.addEventListener('click', save);
  new MutationObserver(() => { if (visible() && !loaded) load(); })
    .observe(settings, {attributes: true, attributeFilter: ['class', 'hidden']});
  client.auth.onAuthStateChange(event => {
    if (event !== 'SIGNED_OUT') return;
    revision += 1;
    busy = loaded = false;
    show({});
    withStatus('');
    lock();
  });
  if (visible()) load();
})();
