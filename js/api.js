/* 接口请求层：统一走同源 /api，带内存缓存与错误兜底 */
window.Api = (function () {
  const cache = new Map();
  let offlineNotified = false;

  // 当前登录账号：身份以服务端会话为准，account 参数仅用于兼容旧后台筛选。
  function sessionUser() {
    try {
      return JSON.parse(sessionStorage.getItem('sh_user') || '{}');
    } catch (e) {
      return {};
    }
  }

  function currentAccount() {
    const u = sessionUser();
    return (u && u.account) || '';
  }

  function withAccount(path) {
    const acc = currentAccount();
    if (!acc) return path;
    return path + (path.indexOf('?') >= 0 ? '&' : '?') + 'account=' + encodeURIComponent(acc);
  }

  function authHeaders(extra) {
    const u = sessionUser();
    const headers = Object.assign({ 'Content-Type': 'application/json' }, extra || {});
    if (u && u.token) headers.Authorization = 'Bearer ' + u.token;
    if (u && u.csrfToken) headers['X-CSRF-Token'] = u.csrfToken;
    return headers;
  }

  async function request(path, options) {
    const opts = Object.assign({}, options || {});
    opts.headers = authHeaders(opts.headers);
    opts.credentials = 'same-origin';
    let res;
    try {
      res = await fetch('/api' + withAccount(path), opts);
    } catch (e) {
      if (!offlineNotified) {
        offlineNotified = true;
        if (window.toast) window.toast('未连接到本地服务，请启动服务端后再打开');
      }
      throw new Error('网络异常，请确认服务端已启动');
    }
    if (res.status === 401) {
      sessionStorage.removeItem('sh_user');
      if (!path.startsWith('/auth/') && window.location.hash !== '#/login') window.location.hash = '#/login';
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