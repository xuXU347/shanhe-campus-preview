/* 在线预览（GitHub Pages）：把 /api 请求替换为构建时抓取的真实数据快照，只读演示 */
(function () {
  var FIX = window.__FIX || {};
  var ACCS = [['2040101009', '学生'], ['T2030001', '教师'], ['admin001', '管理员'], ['logi001', '后勤'], ['F2010001', '财务']];
  var qs = new URLSearchParams(location.search);
  var acc = qs.get('account');
  if (!acc) {
    location.replace('?autologin=1&account=2040101009#/home');
    return;
  }
  if (sessionStorage.getItem('__preview_acc') !== acc) {
    try { sessionStorage.clear(); } catch (e) {}
    sessionStorage.setItem('__preview_acc', acc);
  }
  var MAP = FIX[acc] || {};
  var ANY = {};
  for (var r in FIX) { for (var k in FIX[r]) { if (!(k in ANY)) ANY[k] = FIX[r][k]; } }

  var nativeFetch = window.fetch ? window.fetch.bind(window) : null;
  window.__PREVIEW_MODE = true;

  function norm(u) {
    var s = String(u);
    var i = s.indexOf('/api');
    return i >= 0 ? s.substring(i) : s;
  }
  function lookup(m, p, body, src) {
    if (m === 'GET') {
      if (src['GET ' + p]) return src['GET ' + p];
      var bare = p.split('?')[0];
      for (var k in src) { if (k.indexOf('GET ' + bare) === 0) return src[k]; }
    } else {
      if (src[m + ' ' + p + ' ' + body]) return src[m + ' ' + p + ' ' + body];
      var pre = m + ' ' + p + ' ';
      for (var k2 in src) { if (k2.indexOf(pre) === 0) return src[k2]; }
      for (var k3 in src) { if (k3.indexOf(m + ' ' + p) === 0) return src[k3]; }
    }
    return null;
  }

  window.fetch = function (input, init) {
    var raw = (typeof input === 'string') ? input : (input && input.url) || '';
    if (raw.indexOf('/api') < 0) { return nativeFetch ? nativeFetch(input, init) : Promise.reject(new Error('no fetch')); }
    var m = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var body = (init && init.body) || '';
    var p = norm(raw);
    var hit = lookup(m, p, body, MAP);
    if (hit == null) hit = lookup(m, p, body, ANY);
    if (hit == null) {
      if (window.console) console.info('[preview] 未收录接口', m, p);
      hit = JSON.stringify({ code: 1, message: '在线预览为只读演示，该操作未开放' });
    }
    return Promise.resolve(new Response(hit, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
  };

  var css = document.createElement('style');
  css.textContent = '#pv-bar{position:fixed;left:12px;bottom:12px;z-index:99999;display:flex;gap:6px;align-items:center;background:rgba(255,255,255,.94);border:1px solid rgba(28,143,196,.25);border-radius:999px;padding:5px 8px;box-shadow:0 6px 20px rgba(15,60,90,.14);font:12px/1 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}'
    + '#pv-bar b{color:#1C8FC4;font-weight:600;padding:0 4px}'
    + '#pv-bar a{text-decoration:none;color:#4a6572;padding:5px 9px;border-radius:999px;transition:.18s;white-space:nowrap}'
    + '#pv-bar a:hover{background:#eaf6fb;color:#1C8FC4}'
    + '#pv-bar a.on{background:#1C8FC4;color:#fff}'
    // 手机端：整体抬到底部导航（tabbar）上方，并收窄字号，避免遮挡「首页/通知/我的」等按钮
    + '@media (max-width:640px){'
    + '#pv-bar{left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 74px);gap:2px;padding:3px 6px;font-size:11px;box-shadow:0 4px 14px rgba(15,60,90,.16);cursor:pointer}'
    + '#pv-bar b{display:none}'
    + '#pv-bar a{padding:4px 7px}'
    + '#pv-bar.pv-min a:not(.on){display:none}'
    + '#pv-bar.pv-min a.on::after{content:" ▾"}'
    + '}';
  document.head.appendChild(css);

  // 图片增强：延迟解码 + 失败自动重试一次（GitHub Pages 偶尔掐断连接导致白图）
  function enhanceImg(el) {
    if (!el || el.tagName !== 'IMG') return;
    if (!el.getAttribute('decoding')) el.setAttribute('decoding', 'async');
    if (el.__pvHooked) return;
    el.__pvHooked = 1;
    el.addEventListener('error', function () {
      if (el.dataset.pvRetry) return;
      el.dataset.pvRetry = '1';
      var src = el.getAttribute('src');
      if (!src) return;
      setTimeout(function () { el.setAttribute('src', src); }, 600);
    });
  }
  function scanImgs(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.tagName === 'IMG') enhanceImg(root);
    var list = root.getElementsByTagName ? root.getElementsByTagName('img') : [];
    for (var i = 0; i < list.length; i++) enhanceImg(list[i]);
  }
  document.addEventListener('DOMContentLoaded', function () {
    scanImgs(document.body);
    try {
      new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes;
          for (var j = 0; j < added.length; j++) scanImgs(added[j]);
        }
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  });

  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.createElement('div');
    bar.id = 'pv-bar';
    var html = '<b>预览角色</b>';
    for (var i = 0; i < ACCS.length; i++) {
      html += '<a href="?autologin=1&account=' + ACCS[i][0] + '#/home" class="' + (ACCS[i][0] === acc ? 'on' : '') + '">' + ACCS[i][1] + '</a>';
    }
    bar.innerHTML = html;
    document.body.appendChild(bar);
    // 手机端默认收成一个小胶囊（只显示当前角色），点一下再展开，避免压住页面内容
    if (window.matchMedia && window.matchMedia('(max-width: 640px)').matches) {
      bar.className = 'pv-min';
      bar.addEventListener('click', function (e) {
        var t = e.target;
        var a = t && t.closest ? t.closest('a') : null;
        if (bar.className === 'pv-min') {
          e.preventDefault();
          bar.className = '';
        } else if (!a || a.className.indexOf('on') >= 0) {
          e.preventDefault();
          bar.className = 'pv-min';
        }
      });
    }
  });
})();