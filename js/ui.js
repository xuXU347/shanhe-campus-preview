/* 通用 UI 小工具：转义、提示、对话框、图标 */
(function () {
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  window.esc = function (value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[&<>"']/g, (c) => ESC[c]);
  };

  window.$ = (sel, root) => (root || document).querySelector(sel);
  window.$$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  let toastTimer = null;
  window.toast = function (message, ms) {
    const box = $('#toast');
    if (!box) return;
    box.textContent = message;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), ms || 2000);
  };

  window.dialog = function (options) {
    const mask = $('#mask');
    const box = $('#dialog');
    const opts = Object.assign({ title: '', message: '', confirm: '确定', cancel: '取消', single: false }, options || {});
    return new Promise((resolve) => {
      box.innerHTML =
        '<h3>' + esc(opts.title) + '</h3>' +
        '<p>' + esc(opts.message) + '</p>' +
        '<div class="actions">' +
        (opts.single ? '' : '<button class="btn btn-gray" data-v="0" type="button">' + esc(opts.cancel) + '</button>') +
        '<button class="btn" data-v="1" type="button">' + esc(opts.confirm) + '</button>' +
        '</div>';
      mask.hidden = false;
      const close = (val) => {
        mask.hidden = true;
        resolve(val);
      };
      box.querySelectorAll('[data-v]').forEach((btn) => {
        btn.addEventListener('click', () => close(btn.dataset.v === '1'));
      });
      mask.onclick = (e) => {
        if (e.target === mask) close(false);
      };
    });
  };

  window.icon = function (name, cls) {
    return '<img src="assets/icons/' + name + '.png" alt=""' + (cls ? ' class="' + cls + '"' : '') + ' loading="lazy">';
  };

  /* 富内容弹层：body 支持 HTML，actions 为按钮组 */
  window.modal = function (options) {
    const mask = $('#mask');
    const box = $('#dialog');
    const opts = Object.assign({
      title: '',
      body: '',
      actions: [{ label: '关闭', value: 'close', ghost: true }]
    }, options || {});
    return new Promise((resolve) => {
      const acts = opts.actions.map((a, i) =>
        '<button class="btn' + (a.ghost ? ' btn-gray' : '') + '" data-mv="' + i + '" type="button">' + esc(a.label) + '</button>').join('');
      box.className = 'dialog dialog-lg';
      box.innerHTML = '<h3>' + esc(opts.title) + '</h3>' +
        '<div class="dlg-body">' + opts.body + '</div>' +
        '<div class="actions">' + acts + '</div>';
      mask.hidden = false;
      const close = (val) => {
        mask.hidden = true;
        box.className = 'dialog';
        box.innerHTML = '';
        resolve(val);
      };
      box.querySelectorAll('[data-mv]').forEach((btn) => {
        btn.addEventListener('click', () => close(opts.actions[Number(btn.dataset.mv)].value));
      });
      mask.onclick = (e) => {
        if (e.target === mask) close(null);
      };
      if (typeof opts.onMount === 'function') opts.onMount(box, close);
    });
  };

  /* 演示用二维码图形：按内容生成稳定的伪 QR 图形（不可扫码，仅作界面演示） */
  window.qrSvg = function (text, px) {
    const N = 25;
    let seed = 7;
    const str = String(text || 'shanhe');
    for (let i = 0; i < str.length; i++) seed = (seed * 131 + str.charCodeAt(i)) % 2147483647;
    const bit = (x, y) => {
      let h = (x * 73856093) ^ (y * 19349663) ^ seed;
      h = (h * 2654435761) % 2147483647;
      return ((h >>> 3) & 1) === 1;
    };
    const boxes = [[0, 0], [N - 7, 0], [0, N - 7]];
    let cells = '';
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        let on;
        let inFinder = false;
        for (let b = 0; b < boxes.length; b++) {
          const dx = x - boxes[b][0];
          const dy = y - boxes[b][1];
          if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) {
            const ring = Math.min(dx, dy, 6 - dx, 6 - dy);
            on = ring === 0 || ring >= 2;
            inFinder = true;
            break;
          }
        }
        if (!inFinder) {
          if (y === 6 && x > 7 && x < N - 8) on = x % 2 === 0;
          else if (x === 6 && y > 7 && y < N - 8) on = y % 2 === 0;
          else on = bit(x, y);
        }
        if (on) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
      }
    }
    const size = px || 168;
    return '<svg class="qr-svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + N + ' ' + N + '" shape-rendering="crispEdges" role="img" aria-label="演示用付款二维码">' +
      '<rect width="' + N + '" height="' + N + '" fill="#fff"/><g fill="#12222a">' + cells + '</g></svg>';
  };

  window.formatClock = function (date) {
    const d = date || new Date();
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + '  ' +
      p(d.getHours()) + ' : ' + p(d.getMinutes()) + ' : ' + p(d.getSeconds());
  };

  window.weekdayCN = function (date) {
    return ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][(date || new Date()).getDay()];
  };

  window.debounce = function (fn, wait) {
    let timer = null;
    return function () {
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(null, args), wait || 200);
    };
  };
})();