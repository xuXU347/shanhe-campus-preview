/* 山河校园 · 在线网课（视频播放 / 直播课堂）
 * 依赖：window.App / Api / toast / esc / $ / $$，由 app.js 暴露
 * 路由：#/onlineCourseWatch/<courseId>/<chapterIndex>  #/onlineLive/<courseId>
 */
(function () {
  'use strict';

  const VIDEO_FALLBACK = 'media/flower.mp4';

  function me() {
    return (App.state.user || {}).account || '';
  }

  function fmt(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ------------------------------------------------------------ 视频播放页 */
  window.Pages.onlineCourseWatch = {
    title: '课程学习',
    back: true,
    parent: '/onlineCourse',
    async render(params) {
      const id = params.id || '';
      const data = await Api.get('/onlineCourses/' + encodeURIComponent(id) + '?account=' + encodeURIComponent(me()), false);
      if (!data || !data.id) return '<p class="empty">课程不存在或已下线</p>';
      const chapters = data.chapters || [];
      if (!chapters.length) return '<p class="empty">该课程还没有上传章节</p>';
      const done = data.doneChapters || [];
      const start = Number.isFinite(Number(params.ch)) ? Math.max(0, Math.min(chapters.length - 1, Number(params.ch))) : Math.max(0, Math.min(chapters.length - 1, Number(data.lastChapter || 0)));
      this.course = data;
      const rows = chapters.map((ch, i) => {
        const ok = done.indexOf(i) >= 0;
        return '<button class="ow-ch' + (i === start ? ' on' : '') + (ok ? ' done' : '') + '" type="button" data-ow-ch="' + i + '">' +
          '<span class="oc-idx">' + (i + 1) + '</span>' +
          '<span class="ow-ch-t">' + esc(ch.title || ('第' + (i + 1) + '讲')) + '</span>' +
          '<span class="tiny muted">' + esc(ch.minutes || 0) + '′</span>' +
          '<span class="oc-flag">' + (ok ? '已学' : '') + '</span></button>';
      }).join('');

      return '<section class="ow">' +
        '<div class="ow-head"><div><h2>' + esc(data.name || '') + '</h2>' +
        '<span class="small muted">' + esc(data.teacher || '') + ' · ' + esc(data.college || '公共课教学部') + ' · 共 ' + chapters.length + ' 讲</span></div>' +
        '<span class="status ' + (data.myFinished ? 'paid' : 'wait') + '">' + (data.myFinished ? '已结课' : '进度 ' + (data.myProgress || 0) + '%') + '</span></div>' +
        '<div class="ow-body">' +
          '<div class="ow-main">' +
            '<div class="ow-player"><video id="ow-video" controls playsinline preload="metadata" poster="assets/logo.png"></video>' +
              '<div class="ow-vbar"><span id="ow-now" class="small"></span>' +
              '<label class="ow-rate">倍速<select id="ow-rate"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label></div>' +
            '</div>' +
            '<div class="ow-ops">' +
              '<button class="btn btn-sm btn-ghost" type="button" id="ow-prev">上一讲</button>' +
              '<button class="btn btn-sm" type="button" id="ow-next">下一讲</button>' +
              '<span class="tiny muted" id="ow-tip">边看边记进度，单讲看完自动标记“已学”</span>' +
            '</div>' +
          '</div>' +
          '<aside class="ow-side"><div class="ow-side-h"><b>章节目录</b><span class="tiny muted">' + done.length + '/' + chapters.length + ' 已学</span></div>' +
            '<div class="ow-chs">' + rows + '</div></aside>' +
        '</div></section>';
    },

    mounted(params) {
      const self = this;
      const course = this.course;
      const chapters = course.chapters || [];
      const video = $('#ow-video');
      const nowEl = $('#ow-now');
      if (!video || !chapters.length) return;

      let idx = Number.isFinite(Number(params.ch)) ? Math.max(0, Math.min(chapters.length - 1, Number(params.ch))) : Math.max(0, Math.min(chapters.length - 1, Number(course.lastChapter || 0)));
      let lastSent = 0;
      let marked = {};

      function srcOf(i) {
        return chapters[i].videoUrl || course.videoUrl || VIDEO_FALLBACK;
      }
      function paint() {
        const ch = chapters[idx] || {};
        if (nowEl) nowEl.textContent = '第 ' + (idx + 1) + ' 讲 · ' + (ch.title || '');
        $$('.ow-ch').forEach((b, i) => b.classList.toggle('on', i === idx));
        const next = $('#ow-next');
        if (next) next.disabled = idx >= chapters.length - 1;
        const prev = $('#ow-prev');
        if (prev) prev.disabled = idx <= 0;
      }
      function load(i, resume) {
        idx = Math.max(0, Math.min(chapters.length - 1, i));
        video.src = srcOf(idx);
        video.load();
        const parts = course.parts || [];
        const at = Number(parts[idx] || 0);
        if (resume && at > 1) {
          video.addEventListener('loadedmetadata', function once() {
            video.removeEventListener('loadedmetadata', once);
            try { video.currentTime = Math.min(at, Math.max(0, (video.duration || at) - 1)); } catch (e) { /* ignore */ }
          });
        }
        paint();
        history.replaceState(null, '', '#/onlineCourseWatch/' + encodeURIComponent(params.id) + '/' + idx);
      }
      async function save(ended) {
        const dur = Math.floor(video.duration || 0);
        const cur = Math.floor(video.currentTime || 0);
        if (!dur) return;
        if (!ended && cur - lastSent < 12) return;
        lastSent = cur;
        try {
          const r = await Api.post('/onlineCourses/' + encodeURIComponent(params.id) + '/watch', {
            account: me(), chapter: idx, seconds: ended ? dur : cur, duration: dur, ended: !!ended
          }, false);
          const tip = $('#ow-tip');
          if (tip) tip.textContent = '已保存：第 ' + (idx + 1) + ' 讲 · 课程进度 ' + (r.progress || 0) + '%';
          if (r.finished && !marked.finished) {
            marked.finished = true;
            toast('本门网课已学完，' + (r.credits || 0) + ' 学分已记录');
          }
        } catch (e) { /* 静默，避免打断观看 */ }
      }
      function markDone(i) {
        if (marked['c' + i]) return;
        marked['c' + i] = true;
        const btn = $$('.ow-ch')[i];
        if (btn) btn.classList.add('done');
        const flag = btn && btn.querySelector('.oc-flag');
        if (flag) flag.textContent = '已学';
      }

      load(idx, true);

      video.addEventListener('timeupdate', () => { save(false); });
      video.addEventListener('ended', () => {
        markDone(idx);
        save(true);
        if (idx < chapters.length - 1) {
          setTimeout(() => load(idx + 1, false), 900);
        }
      });
      video.addEventListener('pause', () => { save(false); });

      const rate = $('#ow-rate');
      if (rate) rate.addEventListener('change', () => { video.playbackRate = Number(rate.value) || 1; });

      $$('.ow-ch').forEach((btn) => btn.addEventListener('click', () => load(Number(btn.dataset.owCh), true)));
      const prev = $('#ow-prev');
      if (prev) prev.addEventListener('click', () => load(idx - 1, true));
      const next = $('#ow-next');
      if (next) next.addEventListener('click', () => load(idx + 1, false));

      App.onLeave(() => {
        try { save(false); } catch (e) { /* ignore */ }
        try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) { /* ignore */ }
      });
      paint();
    }
  };

  /* ------------------------------------------------------------ 直播课堂页 */
  window.Pages.onlineLive = {
    title: '直播课堂',
    back: true,
    parent: '/onlineCourse',
    async render(params) {
      const id = params.id || '';
      const data = await Api.get('/onlineCourses/' + encodeURIComponent(id) + '?account=' + encodeURIComponent(me()), false);
      if (!data || !data.id) return '<p class="empty">课程不存在或已下线</p>';
      this.course = data;
      const live = data.live || {};
      const on = live.status === '直播中';
      const host = !!data.isMine;
      const chapters = data.chapters || [];
      const stream = data.videoUrl || (chapters[0] && chapters[0].videoUrl) || VIDEO_FALLBACK;
      return '<section class="lv">' +
        '<div class="lv-top"><span class="lv-badge ' + (on ? 'on' : '') + '">' + (on ? '● LIVE 直播中' : '未开播') + '</span>' +
          (host ? '<span class="lv-hostchip">我的直播间</span>' : '') +
          '<b class="lv-title">' + esc(live.title || data.name || '直播课堂') + '</b></div>' +
        '<div class="lv-sub"><span>主讲：' + esc(live.teacher || data.teacher || '') + '</span>' +
          '<span>' + (live.startAt ? esc(live.startAt) : '时间待定') + '</span>' +
          '<span id="lv-online">在线 —</span>' +
          '<span id="lv-clock">' + (on ? '已播 —' : '') + '</span></div>' +
        (host
          ? '<div class="lv-host"><b>主播控制台</b><span class="tiny muted" id="lv-host-state">' +
              (on ? '你正在直播，学生端已可见' : '当前未开播，点击右侧按钮开始直播') + '</span>' +
              '<span class="lv-host-ops">' +
              '<button class="btn btn-sm' + (on ? ' btn-ghost' : '') + '" type="button" id="lv-host-toggle">' + (on ? '结束直播' : '开始直播') + '</button>' +
              '</span></div>'
          : '') +
        '<div class="lv-stage"><video id="lv-video" playsinline ' + (on ? 'autoplay' : '') + ' loop muted src="' + esc(stream) + '"></video>' +
          '<div class="lv-tools"><button class="btn btn-sm btn-ghost" type="button" id="lv-sound">开启声音</button>' +
            (host ? '' : '<button class="btn btn-sm btn-ghost" type="button" id="lv-hand">举手提问</button>' +
              '<button class="btn btn-sm" type="button" id="lv-signin">签到</button>') +
            '</div>' +
          (on ? '' : '<div class="lv-mask" id="lv-mask"><b>' + (live.status === '预告' ? '直播预告' : '直播未开始') + '</b><span class="small">' +
            (host ? '点击上方「开始直播」，学生端即可进入课堂' : esc(live.title || '教师开播后可进入直播课堂')) + '</span></div>') +
        '</div>' +
        '<div class="lv-chat"><div class="lv-chat-h"><b>课堂互动</b>' +
          '<span class="tiny muted" id="lv-hands">' + (host ? '举手 0 人' : '消息每 4 秒自动刷新') + '</span></div>' +
          '<div class="lv-msgs" id="lv-msgs"><p class="empty">正在连接课堂…</p></div>' +
          '<div class="lv-input"><input id="lv-text" type="text" maxlength="120" placeholder="' +
            (host ? '以主讲身份发言，与全班同学互动' : '向老师提问，或和同学讨论') + '">' +
            '<button class="btn btn-sm" type="button" id="lv-send">发送</button></div></div>' +
        '</section>';
    },

    mounted(params) {
      const id = params.id || '';
      const self = this;
      const video = $('#lv-video');
      const box = $('#lv-msgs');
      const onlineEl = $('#lv-online');
      const clockEl = $('#lv-clock');
      const hostState = $('#lv-host-state');
      const hostToggle = $('#lv-host-toggle');
      const mask = $('#lv-mask');
      let timer = null;
      let liveOn = !!(self.course && self.course.live && self.course.live.status === '直播中');

      function paintLiveUI(on) {
        liveOn = on;
        const badge = $('.lv-badge');
        if (badge) {
          badge.classList.toggle('on', on);
          badge.textContent = on ? '● LIVE 直播中' : '未开播';
        }
        if (hostToggle) {
          hostToggle.textContent = on ? '结束直播' : '开始直播';
          hostToggle.classList.toggle('btn-ghost', on);
        }
        if (hostState) hostState.textContent = on ? '你正在直播，学生端已可见' : '当前未开播，点击右侧按钮开始直播';
        if (mask) {
          mask.style.display = on ? 'none' : '';
          const b = mask.querySelector('b');
          if (b) b.textContent = on ? '' : '直播未开始';
        }
        if (video) {
          if (on) { video.play().catch(() => {}); }
          else { try { video.pause(); } catch (e) { /* ignore */ } }
        }
      }

      async function pull() {
        try {
          const r = await Api.get('/onlineCourses/' + encodeURIComponent(id) + '/livechat', false);
          const list = r.list || [];
          if (onlineEl) onlineEl.textContent = '在线 ' + (r.online || 1) + ' 人';
          const st = r.live && r.live.status;
          if (clockEl) clockEl.textContent = st === '直播中' ? '已播 ' + (r.liveMinutes || 0) + ' 分钟' : '';
          if (hostToggle && st && (st === '直播中') !== liveOn) paintLiveUI(st === '直播中');
          if (hostState && st) {
            hostState.textContent = st === '直播中'
              ? '你正在直播 · 已播 ' + (r.liveMinutes || 0) + ' 分钟 · 在线 ' + (r.online || 1) + ' 人'
              : '当前未开播，点击右侧按钮开始直播';
          }
          const hands = list.filter((m) => m.type === 'hand');
          const handsEl = $('#lv-hands');
          if (handsEl) {
            handsEl.textContent = r.isHost
              ? (hands.length ? '举手 ' + new Set(hands.map((m) => m.account)).size + ' 人：' + Array.from(new Set(hands.map((m) => m.name))).slice(-5).join('、') : '暂时没人举手')
              : '消息每 4 秒自动刷新';
          }
          if (!box) return;
          if (!list.length) {
            box.innerHTML = '<p class="empty">还没有同学发言，来提第一个问题</p>';
            return;
          }
          const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
          box.innerHTML = list.map((m) => {
            const tag = m.type === 'signin' ? '<i class="lv-tag">签到</i>' : m.type === 'hand' ? '<i class="lv-tag hand">举手</i>' : '';
            const hostTag = m.host ? '<i class="lv-tag host">主讲</i>' : '';
            return '<div class="lv-msg' + (m.account === me() ? ' me' : '') + '"><b>' + esc(m.name || '同学') + '</b>' + hostTag + tag +
              '<p>' + esc(m.text || '') + '</p><span class="tiny muted">' + esc(m.at || '') + '</span></div>';
          }).join('');
          if (nearBottom) box.scrollTop = box.scrollHeight;
        } catch (e) { /* 保持静默，下轮再试 */ }
      }

      async function send(type, text) {
        try {
          await Api.post('/onlineCourses/' + encodeURIComponent(id) + '/livechat', { account: me(), type: type || 'chat', text: text || '' }, false);
          await pull();
        } catch (e) { toast(e.message); }
      }

      if (hostToggle) hostToggle.addEventListener('click', async () => {
        hostToggle.disabled = true;
        try {
          const action = liveOn ? 'end' : 'start';
          const r = await Api.post('/onlineCourses/' + encodeURIComponent(id) + '/live', {
            action: action,
            title: (self.course && self.course.live && self.course.live.title) || ((self.course && self.course.name) || '直播课堂')
          });
          paintLiveUI(action === 'start');
          toast(r.message || '操作成功');
          await pull();
        } catch (e) { toast(e.message); }
        finally { hostToggle.disabled = false; }
      });

      pull();
      timer = setInterval(pull, 4000);

      const sendBtn = $('#lv-send');
      const input = $('#lv-text');
      if (sendBtn && input) {
        const doSend = () => {
          const v = (input.value || '').trim();
          if (!v) return;
          input.value = '';
          send('chat', v);
        };
        sendBtn.addEventListener('click', doSend);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSend(); });
      }
      const hand = $('#lv-hand');
      if (hand) hand.addEventListener('click', () => { send('hand'); toast('已举手，老师端会看到'); });
      const signin = $('#lv-signin');
      if (signin) signin.addEventListener('click', () => { send('signin'); toast('签到成功'); });
      const sound = $('#lv-sound');
      if (sound && video) sound.addEventListener('click', () => {
        video.muted = !video.muted;
        if (!video.muted) { video.play().catch(() => {}); sound.textContent = '关闭声音'; } else sound.textContent = '开启声音';
      });

      App.onLeave(() => { if (timer) clearInterval(timer); });
    }
  };
})();

