/* 访问口令门禁（前端）：未通过口令不显示页面内容 */
(function () {
  var PASS_SHA = '53ae144109dbd76b5c24bb0fe7075222104b4a6ecb1a7de60cd2cb342d4b5b2a';
  try { if (sessionStorage.getItem('__pv_ok') === '1') return; } catch (e) { return; }
  document.documentElement.style.visibility = 'hidden';
  document.addEventListener('DOMContentLoaded', function () {
    document.documentElement.style.visibility = '';
    var wrap = document.createElement('div');
    wrap.id = 'pv-gate';
    wrap.innerHTML = '<div class="pv-card">'
      + '<div class="pv-logo">山</div>'
      + '<h3>山河校园 · 在线预览</h3>'
      + '<p>请输入访问口令</p>'
      + '<input id="pv-pass" type="password" autocomplete="current-password" placeholder="访问口令">'
      + '<button id="pv-go" type="button">进入预览</button>'
      + '<span id="pv-err"></span>'
      + '</div>';
    var css = document.createElement('style');
    css.textContent = '#pv-gate{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;'
      + 'background:radial-gradient(120% 120% at 20% 10%,#eaf7fb,#cfe9f2 60%,#b7dce9);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}'
      + '.pv-card{background:rgba(255,255,255,.92);border-radius:20px;padding:34px 36px 30px;width:320px;text-align:center;'
      + 'box-shadow:0 18px 50px rgba(16,72,102,.16)}'
      + '.pv-logo{width:56px;height:56px;border-radius:16px;margin:0 auto 14px;background:linear-gradient(135deg,#4fc3e8,#1C8FC4);'
      + 'color:#fff;font-size:26px;font-weight:700;line-height:56px}'
      + '.pv-card h3{margin:0 0 6px;font-size:17px;color:#123c50}'
      + '.pv-card p{margin:0 0 18px;font-size:13px;color:#6b8896}'
      + '#pv-pass{width:100%;box-sizing:border-box;padding:11px 14px;border:1px solid #cfe3ec;border-radius:10px;font-size:14px;outline:none}'
      + '#pv-pass:focus{border-color:#1C8FC4;box-shadow:0 0 0 3px rgba(28,143,196,.12)}'
      + '#pv-go{margin-top:14px;width:100%;padding:11px 0;border:0;border-radius:10px;background:#1C8FC4;color:#fff;font-size:14px;cursor:pointer}'
      + '#pv-go:hover{background:#1980b0}'
      + '#pv-err{display:block;margin-top:10px;color:#d9534f;font-size:12px;height:14px}';
    document.head.appendChild(css);
    document.body.appendChild(wrap);
    var input = document.getElementById('pv-pass');
    var err = document.getElementById('pv-err');
    input.focus();
    async function check() {
      var v = input.value.trim();
      if (!v) return;
      var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
      var hex = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      if (hex === PASS_SHA) {
        try { sessionStorage.setItem('__pv_ok', '1'); } catch (e) {}
        wrap.remove();
        if (location.search.indexOf('account=') < 0) location.replace('?autologin=1&account=2040101009#/home');
      } else {
        err.textContent = '口令不正确';
        input.select();
      }
    }
    document.getElementById('pv-go').addEventListener('click', check);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
  });
})();