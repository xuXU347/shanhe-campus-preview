/* 接口请求层：统一走同源 /api，带内存缓存与错误兜底 */
window.Api = (function () {
  const cache = new Map();
  let offlineNotified = false;

  // 当前登录账号：所有请求都带上它，后端据此区分各自的校园卡、审批单等数据
  function currentAccount() {
    try {
      const u = JSON.parse(sessionStorage.getItem('sh_user') || '{}');
      return (u && u.account) || '';
    } catch (e) {
      return '';
    }
  }

  function withAccount(path) {
    const acc = currentAccount();
    if (!acc) return path;
    return path + (path.indexOf('?') >= 0 ? '&' : '?') + 'account=' + encodeURIComponent(acc);
  }

  async function request(path, options) {
    let res;
    try {
      res = await fetch('/api' + withAccount(path), Object.assign({ headers: { 'Content-Type': 'application/json' } }, options));
    } catch (e) {
      if (!offlineNotified) {
        offlineNotified = true;
        if (window.toast) window.toast('未连接到本地服务，请用 run.bat 启动后再打开');
      }
      throw new Error('网络异常，请确认 Java 服务已启动');
    }
    const text = await res.text();
    let payload;
    try {
      payload = JSON.parse(text);
    } catch (e) {
      throw new Error('服务返回内容无法解析');
    }
    if (!res.ok || payload.code !== 0) {
      throw new Error(payload.message || '请求失败');
    }
    return payload.data;
  }

  function cacheKey(path) {
    return currentAccount() + '|' + path;
  }

  return {
    async get(path, useCache = true) {
      const key = cacheKey(path);
      if (useCache && cache.has(key)) return cache.get(key);
      const data = await request(path, { method: 'GET' });
      if (useCache) cache.set(key, data);
      return data;
    },
    async post(path, body) {
      const data = await request(path, { method: 'POST', body: JSON.stringify(body || {}) });
      cache.clear();
      return data;
    },
    invalidate() { cache.clear(); }
  };
})();