/* 校园日用设备：洗衣机 / 吹风机 / 热水机 / 饮水机，支持二维码扫码与蓝牙连接启动，校园卡直接扣费 */
(function () {
  window.Pages = window.Pages || {};

  let data = null;        // /api/devices 返回
  let orders = null;      // 我的使用记录
  let tab = 'qr';         // qr | ble | records
  let typeFilter = '全部';
  let timer = null;

  const TYPE_ICON = { 洗衣机: '🧺', 吹风机: '💨', 热水机: '🚿', 饮水机: '💧' };

  function money(v) { return Number(v || 0).toFixed(2); }
  function pad2(n) { return String(n).padStart(2, '0'); }

  /* 与后端同规则的预估值，仅用于「使用中」实时显示，最终金额以服务端结算为准 */
  function estimate(dev, minutes) {
    if (!dev || !dev.price) return 0;
    if (dev.price.mode === 'time') {
      let fee = Math.max(Number(dev.price.min || 0), minutes * Number(dev.price.rate || 0));
      if (Number(dev.price.cap) > 0) fee = Math.min(fee, Number(dev.price.cap));
      return Math.round(fee * 100) / 100;
    }
    return Number(dev.price.amount || 0);
  }

  function elapsed(order) {
    const t = new Date(String(order.startAt || '').replace(/-/g, '/')).getTime();
    if (!t) return 0;
    return Math.max(0, Math.floor((Date.now() - t) / 1000));
  }

  function clockText(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return (h > 0 ? pad2(h) + ':' : '') + pad2(m) + ':' + pad2(s);
  }

  function deviceOf(id) {
    const list = (data && data.devices) || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  /* 真实可扫的设备二维码（qrcode-generator），失败时退回演示图形 */
  function realQr(text, px) {    const size = px || 168;
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize: Math.max(2, Math.round(size / (qr.getModuleCount() + 8))), margin: 4, scalable: true })
        .replace('<svg', '<svg class="dev-qr-svg" style="width:' + size + 'px;height:' + size + 'px"');
    } catch (e) {
      return qrSvg(text, size);
    }
  }

  window.realQr = realQr;

  function statusText(d) {
    if (d.status === '使用中') return '使用中';
    if (d.status === '维修中') return '维修中';
    if (d.status === '离线') return '离线';
    return '空闲';
  }

  function statusClass(d) {
    if (d.status === '使用中') return 'busy';
    if (d.status === '维修中') return 'repair';
    if (d.status === '离线') return 'offline';
    return 'idle';
  }

  /* ---------------------------------------------------------------- 各区块 */

  function cardBlock() {
    const card = data.card || {};
    const lost = card.status === '挂失';
    return '<section class="dev-card' + (lost ? ' is-lost' : '') + '">' +
      '<div class="dev-card-top">' +
      '  <span class="dev-card-brand">SHANHE · CAMPUS DEVICE</span>' +
      '  <span class="dev-card-status">' + (lost ? '卡已挂失' : '正常') + '</span>' +
      '</div>' +
      '<p class="dev-card-balance">¥ ' + money(card.balance) + '<small>校园卡余额</small></p>' +
      '<div class="dev-card-bottom">' +
      '  <span>' + esc(card.holder || '') + ' · ' + esc(card.cardNo || '') + '</span>' +
      '  <a href="#/nfc">充值 / 挂失</a>' +
      '</div>' +
      (lost ? '<p class="dev-card-tip">校园卡挂失期间，设备启动与扣费已暂停。</p>' : '') +
      '</section>';
  }

  function liveBlock(order) {
    const dev = deviceOf(order.deviceId);
    const sec = elapsed(order);
    const minutes = Math.max(1, Math.ceil(sec / 60));
    const fee = estimate(dev || { price: { mode: order.priceMode } }, minutes);
    return '<section class="dev-live" data-start="' + esc(order.startAt) + '" data-price="' + esc(JSON.stringify((dev && dev.price) || {})) + '">' +
      '<div class="dev-live-head"><i class="dev-pulse"></i><b>' + esc(order.deviceName) + '</b>' +
      '<span class="dev-live-tag">' + esc(order.modeText || '扫码启动') + '</span></div>' +
      '<p class="dev-live-meta">' + esc(order.place || '') + ' · 开始于 ' + esc(order.startText || '') + '</p>' +
      '<div class="dev-live-row">' +
      '  <div><strong id="dev-clock">' + clockText(sec) + '</strong><small>已用时长</small></div>' +
      '  <div><strong id="dev-fee">¥ ' + money(fee) + '</strong><small>当前预估</small></div>' +
      '</div>' +
      '<p class="dev-live-note">计费规则：' + esc(order.priceLabel || '') + '，结束后按实际使用时长从校园卡扣款</p>' +
      '<button class="btn btn-lg btn-danger" type="button" id="dev-stop">结束使用并扣费</button>' +
      '</section>';
  }

  function qrTab() {
    const list = ((data && data.devices) || []).filter((d) => d.status !== '离线');
    const chips = ['全部'].concat((data && data.types) || []).map((t) =>
      '<button type="button" class="chip dev-type-chip' + (t === typeFilter ? ' on' : '') + '" data-dev-type="' + esc(t) + '">' + esc(t) + '</button>').join('');
    const shown = list.filter((d) => typeFilter === '全部' || d.type === typeFilter);
    const tiles = shown.map((d) =>
      '<button type="button" class="dev-tile is-' + statusClass(d) + '" data-dev-open="' + esc(d.id) + '">' +
      '<span class="dev-tile-ico">' + (TYPE_ICON[d.type] || '🔌') + '</span>' +
      '<span class="dev-tile-name">' + esc(d.name) + '</span>' +
      '<span class="dev-tile-meta">' + esc(d.place) + '</span>' +
      '<span class="dev-tile-foot"><i class="dev-dot ' + statusClass(d) + '"></i>' + statusText(d) +
      '<em>' + esc(d.priceLabel) + '</em></span>' +
      '</button>').join('');
    const sample = ((data && data.devices) || []).slice(0, 3).map((d) =>
      '<button type="button" class="dev-code-chip" data-dev-code="' + esc(d.code) + '">' + esc(d.code) + '</button>').join('');
    return '<section class="panel dev-scan">' +
      '<div class="dev-qr-box">' +
      '  <div class="dev-qr-frame"><span></span><span></span><span></span><span></span>' +
      '    <div class="dev-qr-core">' + icon('nfc', 'dev-qr-icon') + '</div>' +
      '  </div>' +
      '  <p class="dev-qr-tip">对准设备机身上的二维码贴纸</p>' +
      '  <button type="button" class="btn btn-lg" id="dev-camera">打开摄像头扫码</button>' +
      '  <p class="tiny muted">手机端识别更稳；电脑端建议直接输入设备码</p>' +
      '</div>' +
      '<div class="dev-manual">' +
      '  <label for="dev-code">设备码（二维码下方编号）</label>' +
      '  <div class="dev-manual-row">' +
      '    <input class="input" id="dev-code" placeholder="例如 SHC-WM-0001" autocomplete="off">' +
      '    <button type="button" class="btn" id="dev-code-go">识别</button>' +
      '  </div>' +
      '  <div class="dev-code-chips">' + sample + '</div>' +
      '</div>' +
      '</section>' +
      '<div class="section"><h2>校内设备</h2><span class="small muted">共 ' + shown.length + ' 台</span></div>' +
      '<div class="dev-type-chips">' + chips + '</div>' +
      '<div class="dev-grid">' + (tiles || '<p class="empty">该类型暂无设备</p>') + '</div>';
  }

  function bleTab() {
    return '<section class="panel dev-ble">' +
      '<div class="dev-ble-head">' +
      '  <div><h2 style="margin:0">附近蓝牙设备</h2><p class="tiny muted">靠近机器 1 米内连接更快，连接后点开始即可使用</p></div>' +
      '  <button type="button" class="btn btn-sm btn-ghost" id="dev-ble-scan">扫描</button>' +
      '</div>' +
      '<div class="dev-ble-list" id="dev-ble-list"><p class="empty">点右上角「扫描」搜索身边的设备</p></div>' +
      '</section>' +
      '<section class="panel dev-help">' +
      '<h2>两种启动方式</h2>' +
      '<div class="dev-help-row"><i>📷</i><div><b>扫码启动</b><p>扫设备贴纸上的二维码，确认后机器启动，按使用时长为计费依据。</p></div></div>' +
      '<div class="dev-help-row"><i>📶</i><div><b>蓝牙连接</b><p>手机靠近设备后通过蓝牙握手，适合浴室、洗衣房等弱网环境。</p></div></div>' +
      '<p class="tiny muted">所有扣费均由服务端按设备计价规则计算，直接从校园卡余额扣除，余额不足时无法启动。</p>' +
      '</section>';
  }

  function recordsTab() {
    const list = orders || [];
    if (!list.length) return '<p class="empty">还没有设备使用记录，去扫一台机器试试</p>';
    const rows = list.map((o) => {
      const running = o.status === '进行中';
      return '<div class="dev-order">' +
        '<div class="dev-order-main"><b>' + esc(o.deviceName) + '</b>' +
        '<span class="dev-order-meta">' + esc(o.place || '') + ' · ' + esc(o.modeText || '') + ' · ' + esc(o.endText || o.startText || '') + '</span>' +
        (o.note ? '<span class="dev-order-note">' + esc(o.note) + '</span>' : '') + '</div>' +
        '<div class="dev-order-side">' +
        '<b>' + (running ? '—' : '¥ ' + money(o.amount)) + '</b>' +
        '<span class="dev-order-flag ' + (running ? 'running' : 'done') + '">' + (running ? '进行中' : o.status) + '</span>' +
        '</div></div>';
    }).join('');
    return '<div class="section"><h2>我的使用记录</h2><span class="small muted">共 ' + list.length + ' 条</span></div>' +
      '<div class="dev-orders">' + rows + '</div>';
  }

  /* ---------------------------------------------------------------- 动作 */

  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function tick() {
    const live = $('.dev-live');
    if (!live) return;
    const startText = live.dataset.start || '';
    const t = new Date(startText.replace(/-/g, '/')).getTime();
    if (!t) return;
    const sec = Math.max(0, Math.floor((Date.now() - t) / 1000));
    const clock = $('#dev-clock');
    if (clock) clock.textContent = clockText(sec);
    const feeEl = $('#dev-fee');
    if (feeEl) {
      let price = {};
      try { price = JSON.parse(live.dataset.price || '{}'); } catch (e) { price = {}; }
      const minutes = Math.max(1, Math.ceil(sec / 60));
      feeEl.textContent = '¥ ' + money(estimate({ price: price }, minutes));
    }
  }

  async function scanAndOpen(payload) {
    let res;
    try {
      res = await Api.post('/devices/scan', { payload: payload });
    } catch (e) {
      toast(e.message, 2800);
      return;
    }
    const dev = res.device;
    if (res.mine) {
      await App.refresh();
      toast('你还有设备在使用中：' + res.mine.deviceName, 2600);
      return;
    }
    if (!res.available) {
      toast('「' + dev.name + '」' + statusText(dev) + '，暂不可用', 2600);
      return;
    }
    await confirmStart(dev, 'qr');
  }

  async function confirmStart(dev, mode) {
    const card = (data && data.card) || {};
    const lost = card.status === '挂失';
    const body = '<div class="dev-confirm">' +
      '<div class="dev-confirm-ico">' + (TYPE_ICON[dev.type] || '🔌') + '</div>' +
      '<h4>' + esc(dev.name) + '</h4>' +
      '<p class="small muted">' + esc(dev.place) + ' · ' + esc(dev.brand || dev.type) + '</p>' +
      '<div class="kv-box" style="margin-top:10px">' +
      '<p><b>启动方式</b><span>' + (mode === 'ble' ? '蓝牙连接' : '二维码扫码') + '</span></p>' +
      '<p><b>计费规则</b><span>' + esc(dev.priceLabel) + '</span></p>' +
      '<p><b>校园卡余额</b><span>¥ ' + money(card.balance) + '</span></p>' +
      '<p><b>设备编号</b><span>' + esc(dev.code) + '</span></p>' +
      '</div>' +
      (lost ? '<p class="dev-warn">校园卡已挂失，无法启动设备</p>' : '') +
      '</div>';
    const go = await modal({
      title: '确认使用',
      body: body,
      actions: [{ label: '取消', value: null, ghost: true }, { label: '开始使用', value: 'go' }]
    });
    if (go !== 'go') return;
    try {
      await Api.post('/devices/start', { deviceId: dev.id, mode: mode });
      toast('已启动「' + dev.name + '」，用完记得结束', 2600);
      await App.refresh();
    } catch (e) {
      toast(e.message, 2800);
    }
  }

  function deviceDetail(dev) {
    const body = '<div class="dev-detail">' +
      '<div class="dev-detail-head"><span class="dev-detail-ico">' + (TYPE_ICON[dev.type] || '🔌') + '</span>' +
      '<div><h4>' + esc(dev.name) + '</h4><p class="tiny muted">' + esc(dev.place) + ' · ' + esc(dev.brand || '') + '</p></div></div>' +
      '<div class="kv-box">' +
      '<p><b>设备类型</b><span>' + esc(dev.type) + '</span></p>' +
      '<p><b>当前状态</b><span>' + statusText(dev) + '</span></p>' +
      '<p><b>计价标准</b><span>' + esc(dev.priceLabel) + '</span></p>' +
      '<p><b>累计使用</b><span>' + (dev.totalUses || 0) + ' 次 · ¥ ' + money(dev.revenue) + '</span></p>' +
      '<p><b>蓝牙编号</b><span>' + esc(dev.btId || '') + '</span></p>' +
      '</div>' +
      '<div class="dev-detail-qr"><p class="tiny muted">设备专属二维码（可打印张贴在机身）</p>' + realQr(dev.qrPayload || ('shanhe://device/' + dev.code), 140) +
      '<span class="dev-code-chip">' + esc(dev.code) + '</span></div>' +
      '</div>';
    const actions = [{ label: '关闭', value: null, ghost: true }];
    if (dev.status === '空闲') actions.unshift({ label: '扫码启动', value: 'start' });
    modal({ title: '设备详情', body: body, actions: actions }).then((v) => {
      if (v === 'start') confirmStart(dev, 'qr');
    });
  }

  function bleList() {
    const list = ((data && data.devices) || []).filter((d) => d.status === '空闲');
    list.sort((a, b) => {
      const ra = -35 - ((parseInt(String(a.id).replace(/\D/g, ''), 10) * 7) % 38);
      const rb = -35 - ((parseInt(String(b.id).replace(/\D/g, ''), 10) * 7) % 38);
      return rb - ra;
    });
    const top = list.slice(0, 6);
    if (!top.length) return '<p class="empty">附近没有可用设备</p>';
    return top.map((d) => {
      const rssi = -35 - ((parseInt(String(d.id).replace(/\D/g, ''), 10) * 7) % 38);
      const bars = rssi > -55 ? 3 : (rssi > -75 ? 2 : 1);
      return '<div class="dev-ble-item">' +
        '<span class="dev-ble-ico">' + (TYPE_ICON[d.type] || '🔌') + '</span>' +
        '<div class="dev-ble-info"><b>' + esc(d.name) + '</b>' +
        '<span class="tiny muted">' + esc(d.place) + ' · ' + rssi + ' dBm</span></div>' +
        '<span class="dev-ble-bars" data-bars="' + bars + '"><i></i><i></i><i></i></span>' +
        '<button type="button" class="btn btn-sm" data-dev-ble="' + esc(d.id) + '">连接</button>' +
        '</div>';
    }).join('');
  }

  async function openCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('当前环境无法调用摄像头，请使用下方设备码', 2600);
      return;
    }
    if (!('BarcodeDetector' in window)) {
      toast('该浏览器不支持网页扫码，请使用设备码或手机 App', 2800);
      return;
    }
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    } catch (e) {
      toast('无法打开摄像头：' + (e.message || '权限被拒绝'), 2600);
      return;
    }
    const body = '<div class="dev-camera"><video id="dev-video" autoplay playsinline muted></video>' +
      '<div class="dev-camera-frame"></div><p class="tiny muted">把设备二维码放进框内，识别后自动进入确认页</p></div>';
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    let stop = false;
    const loop = setInterval(async () => {
      const video = document.getElementById('dev-video');
      if (stop || !video || !document.body.contains(video)) {
        clearInterval(loop);
        if (stream) stream.getTracks().forEach((t) => t.stop());
        return;
      }
      try {
        const codes = await detector.detect(video);
        if (codes && codes.length) {
          stop = true;
          clearInterval(loop);
          stream.getTracks().forEach((t) => t.stop());
          const mask = $('#mask');
          if (mask) mask.hidden = true;
          scanAndOpen(codes[0].rawValue);
        }
      } catch (e) { /* 识别帧失败忽略 */ }
    }, 400);
    modal({ title: '扫描设备二维码', body: body, actions: [{ label: '取消', value: null, ghost: true }], onMount(box) {
      const video = box.querySelector('#dev-video');
      if (video) video.srcObject = stream;
    } }).then(() => {
      stop = true;
      clearInterval(loop);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    });
  }

  /* ---------------------------------------------------------------- 页面 */

  window.Pages.device = {
    title: '校园设备',
    back: true,
    async render() {
      data = await Api.get('/devices', false);
      if (tab === 'records') {
        try {
          orders = (await Api.get('/devices/orders?scope=mine', false)).list || [];
        } catch (e) {
          orders = [];
        }
      }
      stopTimer();
      const seg = [['qr', '扫码使用'], ['ble', '蓝牙连接'], ['records', '使用记录']].map(([k, label]) =>
        '<button type="button" class="dev-seg-btn' + (k === tab ? ' on' : '') + '" data-dev-tab="' + k + '">' + label + '</button>').join('');
      const active = data.mine;
      let body = '';
      if (active) body += liveBlock(active);
      if (tab === 'qr') body += qrTab();
      else if (tab === 'ble') body += bleTab();
      else body += recordsTab();
      return cardBlock() + '<div class="dev-seg">' + seg + '</div>' + body;
    },

    mounted() {
      if (data.mine) {
        stopTimer();
        timer = setInterval(tick, 1000);
        tick();
      }
      App.onLeave(stopTimer);

      $$('[data-dev-tab]').forEach((btn) => btn.addEventListener('click', async () => {
        tab = btn.dataset.devTab;
        orders = null;
        App.refresh();
      }));

      const stopBtn = $('#dev-stop');
      if (stopBtn) {
        stopBtn.addEventListener('click', async () => {
          const order = data.mine;
          if (!order) return;
          const sec = elapsed(order);
          const ok = await dialog({
            title: '结束使用',
            message: '「' + order.deviceName + '」已用 ' + clockText(sec) + '，结束后按实际使用时长从校园卡扣费。',
            confirm: '结束并扣费'
          });
          if (!ok) return;
          stopBtn.disabled = true;
          try {
            const res = await Api.post('/devices/stop', { orderId: order.id });
            stopTimer();
            toast('已结束，扣费 ¥' + money(res.order.amount) + '，余额 ¥' + money(res.balance), 3200);
            tab = 'records';
            orders = null;
            await App.refresh();
          } catch (e) {
            stopBtn.disabled = false;
            toast(e.message, 2800);
          }
        });
      }

      const cam = $('#dev-camera');
      if (cam) cam.addEventListener('click', openCamera);

      const codeGo = $('#dev-code-go');
      if (codeGo) {
        const submit = () => {
          const el = $('#dev-code');
          const v = (el && el.value || '').trim();
          if (!v) { toast('请输入设备码'); return; }
          scanAndOpen(v);
        };
        codeGo.addEventListener('click', submit);
        const input = $('#dev-code');
        if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      }

      $$('[data-dev-code]').forEach((b) => b.addEventListener('click', () => {
        const input = $('#dev-code');
        if (input) input.value = b.dataset.devCode;
        scanAndOpen(b.dataset.devCode);
      }));

      $$('[data-dev-type]').forEach((b) => b.addEventListener('click', () => {
        typeFilter = b.dataset.devType;
        App.refresh();
      }));

      $$('[data-dev-open]').forEach((b) => b.addEventListener('click', () => {
        const dev = deviceOf(b.dataset.devOpen);
        if (dev) deviceDetail(dev);
      }));

      const bleBtn = $('#dev-ble-scan');
      if (bleBtn) {
        bleBtn.addEventListener('click', () => {
          const box = $('#dev-ble-list');
          if (!box) return;
          bleBtn.disabled = true;
          box.innerHTML = '<div class="dev-ble-scanning"><i class="dev-pulse"></i>正在搜索附近的蓝牙设备…</div>';
          setTimeout(() => {
            box.innerHTML = bleList();
            bleBtn.disabled = false;
            $$('[data-dev-ble]', box).forEach((b) => b.addEventListener('click', async () => {
              b.disabled = true;
              b.textContent = '连接中';
              const dev = deviceOf(b.dataset.devBle);
              setTimeout(() => {
                b.textContent = '已连接';
                if (dev) confirmStart(dev, 'ble');
              }, 700);
            }));
          }, 1400);
        });
      }
    }
  };
})();
