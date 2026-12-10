/* 山大帮子页面：失物招领 / 跑腿 / 新生咨询 / 活动报名 / 故障报修 / 心理咨询 */
(function () {
  window.Pages = window.Pages || {};

  /* ------------------------------------------------------------------ 失物招领 */
  let lostFormOpen = false;

  // 跑腿：当前登录人信息与校园卡余额（render 时刷新，mounted 里读取）
  let myAcc = '';
  let myRole = '学生';
  let cardBalance = '—';

  window.Pages.lostfound = {
    title: '失物招领',
    back: true,
    async render() {
      const list = await Api.get('/lostfound');
      const items = list.map((l) =>
        '<article class="lost-item">' +
        '  <img src="' + esc(l.image) + '" alt="' + esc(l.name) + '" loading="lazy">' +
        '  <div style="min-width:0">' +
        '    <h3>' + esc(l.name) + '</h3>' +
        '    <p class="kv"><b>遗失地点：</b>' + esc(l.place) + '<br>' +
        '    <b>遗失时间：</b>' + esc(l.time) + '<br>' +
        '    <b>外貌描述：</b>' + esc(l.desc) + '<br>' +
        '    <b>联系人：</b>' + esc(l.contact) + '</p>' +
        '  </div>' +
        '</article>').join('');

      const form = lostFormOpen
        ? '<div style="padding:12px;background:#F7FBFC;border-bottom:1px solid #E7F0F2">' +
          '  <div class="field" style="padding:0"><input class="input" id="lf-name" placeholder="物品名称"></div>' +
          '  <div class="field" style="padding:0"><input class="input" id="lf-place" placeholder="遗失地点"></div>' +
          '  <div class="field" style="padding:0"><input class="input" id="lf-contact" placeholder="联系方式"></div>' +
          '  <div class="field" style="padding:0"><textarea class="textarea" id="lf-desc" placeholder="外貌描述，例如颜色、特征、内含物品等"></textarea></div>' +
          '  <div style="display:flex;gap:10px;justify-content:flex-end">' +
          '    <button class="btn btn-gray btn-sm" type="button" id="lf-cancel">取消</button>' +
          '    <button class="btn btn-sm" type="button" id="lf-submit">发布</button>' +
          '  </div>' +
          '</div>'
        : '';

      return '' +
        '<div class="errand-head" style="justify-content:space-between">' +
        '  <span class="small muted">共 ' + list.length + ' 条失物信息</span>' +
        '  <button class="btn btn-sm" type="button" id="lf-open">我要发布</button>' +
        '</div>' +
        form +
        '<div class="lost-list">' + (items || '<p class="empty">暂无失物信息</p>') + '</div>';
    },

    mounted() {
      const open = $('#lf-open');
      open && open.addEventListener('click', () => { lostFormOpen = !lostFormOpen; App.refresh(); });
      const cancel = $('#lf-cancel');
      cancel && cancel.addEventListener('click', () => { lostFormOpen = false; App.refresh(); });
      const submit = $('#lf-submit');
      submit && submit.addEventListener('click', async () => {
        const name = $('#lf-name').value.trim();
        if (!name) { toast('请填写物品名称'); return; }
        try {
          await Api.post('/lostfound', {
            name: name,
            place: $('#lf-place').value.trim() || '未填写',
            contact: $('#lf-contact').value.trim() || '未留联系方式',
            desc: $('#lf-desc').value.trim() || '暂无描述'
          });
          lostFormOpen = false;
          toast('发布成功');
          App.refresh();
        } catch (e) {
          toast(e.message);
        }
      });
    }
  };

  /* ------------------------------------------------------------------ 山河跑腿 */
  let errandFormOpen = false;

  window.Pages.errand = {
    title: '山河跑腿',
    back: true,
    async render() {
      const list = await Api.get('/errands');
      const me = (App.state.user && App.state.user.name) || '';
      myAcc = (App.state.user && App.state.user.account) || '';
      myRole = (App.state.user && App.state.user.role) || '学生';
      const canTake = myRole === '学生' || myRole === '教师';
      cardBalance = '—';
      try {
        const card = await Api.get('/nfc');
        if (card && card.balance != null) cardBalance = Number(card.balance).toFixed(2);
      } catch (e) { /* 读取失败时仅隐藏金额提示 */ }
      const badge = (s) => '<span class="er-status ' +
        (s === '待接单' ? 'wait' : s === '配送中' ? 'doing' : s === '已取消' ? 'cancel' : 'done') + '">' + esc(s || '待接单') + '</span>';

      const items = list.map((e) => {
        const status = e.status || (e.accepted ? '配送中' : '待接单');
        let op;
        if (status === '待接单') {
          const self = myAcc && myAcc === e.publisherAccount;
          op = (canTake && !self)
            ? '<button class="btn btn-sm right" style="margin-left:auto" type="button" data-accept="' + esc(e.id) + '">接取订单</button>'
            : '<span class="tiny muted right" style="margin-left:auto">' + (self ? '自己发布的订单' : '仅学生、教师可接单') + '</span>';
        } else if (status === '配送中') {
          op = e.rider === me
            ? '<button class="btn btn-sm right" style="margin-left:auto" type="button" data-deliver="' + esc(e.id) + '">确认送达</button>'
            : '<span class="btn btn-sm btn-gray right" style="margin-left:auto">配送中</span>';
        } else if (status === '已取消') {
          op = '<span class="btn btn-sm btn-gray right" style="margin-left:auto">已取消</span>';
        } else {
          op = '<span class="btn btn-sm btn-gray right" style="margin-left:auto">已送达</span>';
        }
        return '<article class="errand">' +
          '  <div class="top" style="display:flex;align-items:baseline;gap:10px">' +
          '    <h3>' + esc(e.title) + '</h3>' + badge(status) +
          '    <span class="price right">¥ ' + esc(e.price) + '</span>' +
          '  </div>' +
          '  <p class="desc">' + esc(e.desc) + '</p>' +
          '  <div class="foot">' +
          '    <span class="pub">' + esc(e.publisher) + ' · ' + esc(e.time || '') + '</span>' +
          (e.rider ? '<span class="tiny muted">接单人 ' + esc(e.rider) + '</span>' : '') +
          op +
          '  </div>' +
          '</article>';
      }).join('');

      const form = errandFormOpen
        ? '<div style="padding:12px;background:#F7FBFC;border-bottom:1px solid #E7F0F2">' +
          '  <div class="field" style="padding:0"><input class="input" id="er-title" placeholder="任务标题，例如：拿快递"></div>' +
          '  <div class="field" style="padding:0"><input class="input" id="er-price" placeholder="酬金（元），只能填写数字" inputmode="decimal" autocomplete="off"></div>' +
          '  <p class="tiny muted" id="er-balance" style="margin:-4px 0 8px">校园卡可用余额：¥' + esc(cardBalance) + '</p>' +
          '  <div class="field" style="padding:0"><textarea class="textarea" id="er-desc" placeholder="任务说明：地点、时间、要求等"></textarea></div>' +
          '  <div style="display:flex;gap:10px;justify-content:flex-end">' +
          '    <button class="btn btn-gray btn-sm" type="button" id="er-cancel">取消</button>' +
          '    <button class="btn btn-sm" type="button" id="er-submit">发布任务</button>' +
          '  </div>' +
          '</div>'
        : '';

      return '' +
        '<div class="errand-head">' +
        '  <button class="btn btn-sm" type="button" id="er-open">发布任务 ↗</button>' +
        '  <button class="btn btn-sm btn-ghost" type="button" id="er-mine">订单管理 / 接取的订单</button>' +
        '</div>' +
        form +
        '<div class="errand-list">' + (items || '<p class="empty">暂无跑腿任务</p>') + '</div>';
    },

    mounted() {
      const open = $('#er-open');
      open && open.addEventListener('click', () => { errandFormOpen = !errandFormOpen; App.refresh(); });
      const cancel = $('#er-cancel');
      cancel && cancel.addEventListener('click', () => { errandFormOpen = false; App.refresh(); });
      const mine = $('#er-mine');
      mine && mine.addEventListener('click', () => App.go('#/errandBoard'));

      $$('[data-accept]').forEach((btn) => btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await Api.post('/errands/' + btn.dataset.accept + '/accept', {
            rider: (App.state.user && App.state.user.name) || '我',
            account: myAcc,
            role: myRole
          });
          toast('接取成功，可在「订单管理」里确认送达');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      $$('[data-deliver]').forEach((btn) => btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await Api.post('/errands/' + btn.dataset.deliver + '/deliver', {});
          toast('订单已送达，酬金已自动发放至校园卡');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      const priceInput = $('#er-price');
      priceInput && priceInput.addEventListener('input', () => {
        // 只允许数字与一个小数点，最多两位小数
        let v = priceInput.value.replace(/[^\d.]/g, '');
        const i = v.indexOf('.');
        if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '');
        const m = v.match(/^(\d*)(?:\.(\d{0,2}))?/);
        priceInput.value = m ? (m[1] || '') + (v.indexOf('.') >= 0 ? '.' + (m[2] || '') : '') : '';
        const tip = $('#er-balance');
        if (tip) {
          const n = parseFloat(priceInput.value);
          const bal = parseFloat(String(cardBalance));
          const over = !Number.isNaN(n) && !Number.isNaN(bal) && n > bal;
          tip.textContent = over
            ? '余额不足以支付酬金（校园卡可用 ¥' + bal.toFixed(2) + '）'
            : '校园卡可用余额：¥' + (Number.isNaN(bal) ? '—' : bal.toFixed(2));
          tip.style.color = over ? '#E05B5B' : '';
        }
      });

      const submit = $('#er-submit');
      submit && submit.addEventListener('click', async () => {
        const title = $('#er-title').value.trim();
        if (!title) { toast('请填写任务标题'); return; }
        const priceText = $('#er-price').value.trim();
        if (!/^\d+(\.\d{1,2})?$/.test(priceText) || Number(priceText) <= 0) {
          toast('酬金只能填写数字，且需大于 0');
          return;
        }
        const bal = parseFloat(String(cardBalance));
        if (!Number.isNaN(bal) && Number(priceText) > bal) {
          toast('余额不足以支付酬金（校园卡可用 ¥' + bal.toFixed(2) + '）');
          return;
        }
        try {
          const data = await Api.post('/errands', {
            title: title,
            price: priceText,
            desc: $('#er-desc').value.trim() || '暂无说明',
            publisher: (App.state.user && App.state.user.name) || '我',
            account: myAcc,
            role: myRole
          });
          errandFormOpen = false;
          toast('任务发布成功，酬金 ¥' + (data.price || '') + ' 已从校园卡扣除托管');
          App.refresh();
        } catch (e) {
          toast(e.message);
        }
      });
    }
  };

  /* ------------------------------------------------------------------ 新生咨询 */
  window.Pages.freshman = {
    title: '新生咨询',
    back: true,
    async render() {
      const faqs = await Api.get('/faqs');
      const cards = [
        { name: '校规', note: '学生手册与行为规范' },
        { name: '报道流程图及位置', note: '报到流程 / 校园地图' },
        { name: '下载专区', note: '表格与材料下载' }
      ].map((c) =>
        '<a class="big-card" href="javascript:;" data-card="' + esc(c.name) + '">' + esc(c.name) + '</a>').join('');

      const items = faqs.map((f) =>
        '<article class="faq-item">' +
        '  <div class="top"><h3>' + esc(f.title) + '</h3><span class="date">' + esc(f.date) + '</span></div>' +
        '  <p>' + esc(f.question) + '</p>' +
        (f.reply ? '<div class="reply">' + esc(f.reply) + '</div>' : '') +
        '</article>').join('');

      return '' +
        '<div class="big-cards">' + cards + '</div>' +
        '<div style="padding:6px 12px 12px">' +
        '  <textarea class="textarea" id="faq-input" placeholder="请输入咨询问题" style="min-height:96px"></textarea>' +
        '  <div style="margin-top:10px"><button class="btn btn-sm" type="button" id="faq-submit">提交提问</button></div>' +
        '</div>' +
        '<div class="section"><h2>常见问题</h2><span class="small muted">共 ' + faqs.length + ' 条</span></div>' +
        '<div class="faq-list">' + items + '</div>';
    },

    mounted() {
      $$('[data-card]').forEach((a) => a.addEventListener('click', () => toast(a.dataset.card + '：演示内容暂未接入')));
      $('#faq-submit').addEventListener('click', async () => {
        const question = $('#faq-input').value.trim();
        if (!question) { toast('请先输入咨询问题'); return; }
        try {
          await Api.post('/faqs', { title: question.slice(0, 12), question: question });
          toast('提问已提交，辅导员将尽快回复');
          App.refresh();
        } catch (e) {
          toast(e.message);
        }
      });
    }
  };

  /* ------------------------------------------------------------------ 活动报名 */
  window.Pages.activity = {
    title: '活动报名',
    back: true,
    async render() {
      const list = await Api.get('/activities');
      const rows = list.map((a) =>
        '<article class="activity-row">' +
        '  <div class="txt">' +
        '    <h3>' + esc(a.title) + '</h3>' +
        '    <p class="meta">' + esc(a.place) + '<br>' + esc(a.organizer) + '<br>' +
        esc(a.date) + ' · 已报名 ' + esc(a.joinedCount) + ' 人</p>' +
        '  </div>' +
        '  <button class="btn btn-sm' + (a.joined ? ' btn-gray' : '') + '" type="button" data-join="' + esc(a.id) + '">' +
        (a.joined ? '已报名' : '报名参加') + '</button>' +
        '</article>').join('');

      return '<div class="activity-rows" style="padding:10px 12px">' + rows + '</div>';
    },

    mounted() {
      $$('[data-join]').forEach((btn) => btn.addEventListener('click', async () => {
        try {
          const item = await Api.post('/activities/' + btn.dataset.join + '/join');
          toast(item.joined ? '报名成功' : '已取消报名');
          App.refresh();
        } catch (e) {
          toast(e.message);
        }
      }));
    }
  };

  /* ------------------------------------------------------------------ 故障报修 */
  window.Pages.repair = {
    title: '校园设施报修',
    back: true,
    async render() {
      const list = await Api.get('/repairs');

      const items = list.map((r) =>
        '<article class="repair-item">' +
        '  <div class="top"><h3>' + esc(r.title) + '</h3><span class="time">' + esc(r.time) + '</span></div>' +
        '  <p>' + esc(r.desc) + '</p>' +
        '  <p class="tiny" style="opacity:.7;margin-top:3px">状态：' + esc(r.status) + '</p>' +
        '</article>').join('');

      return '' +
        '<div class="repair-form">' +
        '  <textarea class="textarea" id="repair-input" placeholder="请写明报修地点，几号楼、第几层、报修物品。"></textarea>' +
        '  <div class="repair-actions">' +
        '    <button type="button" data-act="locate">定位 ⌖</button>' +
        '    <button type="button" data-act="photo">拍照 ◉</button>' +
        '    <button type="button" data-act="video">拍视频 ⬆</button>' +
        '  </div>' +
        '</div>' +
        '<div style="display:flex;justify-content:center;padding:0 0 14px">' +
        '  <button class="btn" style="min-width:150px" type="button" id="repair-submit">确定提交</button>' +
        '</div>' +
        '<div class="repair-list">' +
        '  <h3 class="section-title">历史报修</h3>' +
        items +
        '</div>';
    },

    mounted() {
      const input = $('#repair-input');
      const acts = { locate: '已定位：实训楼 4 楼', photo: '已添加 1 张现场照片（演示）', video: '已录制 6 秒视频（演示）' };
      $$('.repair-actions button').forEach((b) => b.addEventListener('click', () => {
        const act = b.dataset.act;
        if (act === 'locate') {
          input.value = (input.value || '') + (input.value ? '\n' : '') + '报修地点：实训楼4楼东侧';
        }
        toast(acts[act]);
      }));

      $('#repair-submit').addEventListener('click', async () => {
        const content = input.value.trim();
        if (!content) { toast('请填写报修内容'); input.focus(); return; }
        const firstLine = content.split('\n')[0];
        try {
          await Api.post('/repairs', { title: firstLine.slice(0, 10) || '综合报修', content: content });
          toast('报修已提交，后勤将在 24 小时内响应');
          App.refresh();
        } catch (e) {
          toast(e.message);
        }
      });
    }
  };

  /* ------------------------------------------------------------------ 心理咨询 */
  let counselTab = 'booking';
  let counselAgreed = false;

  window.Pages.counsel = {
    title: '心理咨询中心',
    back: true,
    async render() {
      const data = await Api.get('/counsel');
      const nav = data.tabs.map((t) =>
        '<button type="button" class="' + (t.key === counselTab ? 'on' : '') + '" data-tab="' + t.key + '">' + esc(t.name) + '</button>').join('');

      const paragraphs = data.notice.map((p) => '<p>' + esc(p) + '</p>').join('');
      const teachers = (data.teachers || []).map((t) =>
        '<div class="teacher"><h3>' + esc(t.name) + ' · ' + esc(t.title) + '</h3>' +
        '<p>擅长：' + esc(t.field) + ' · 从业 ' + esc(t.years) + ' 年</p></div>').join('');

      let content = '';
      if (counselTab === 'booking') {
        content = '<h2>' + esc(data.noticeTitle) + '</h2>' + paragraphs +
          '<div class="counsel-actions">' +
          '<button class="btn btn-sm" type="button" id="agree-btn">同意</button>' +
          '<button class="btn btn-sm btn-ghost" type="button" id="disagree-btn">不同意</button>' +
          '</div>' +
          (counselAgreed ? '<h2 style="margin-top:10px">可预约咨询师</h2>' + teachers +
            '<div style="text-align:center;margin-top:10px"><button class="btn btn-sm" type="button" id="book-btn">预约下次咨询</button></div>' : '');
      } else if (counselTab === 'records') {
        content = '<h2>预约咨询记录</h2>' +
          '<p>暂无预约记录。完成《咨询须知》确认后即可预约咨询师。</p>' +
          '<div class="teacher"><h3>上一次面询</h3><p>2040-11-18 15:00 · 林老师 · 已完成</p></div>';
      } else if (counselTab === 'survey') {
        content = '<h2>心理普查</h2><p>本学期心理普查开放时间为 2040年11月1日 - 12月20日，包含 90 项症状自评量表（SCL-90）与大学生人格问卷（UPI）。</p>' +
          '<div style="text-align:center;padding:10px 0"><button class="btn btn-sm" type="button" id="survey-btn">开始普查</button></div>';
      } else if (counselTab === 'selftest') {
        content = '<h2>心理自测</h2>' +
          ['焦虑自评量表（SAS）', '抑郁自评量表（SDS）', '大学生压力感知量表', '睡眠质量指数量表（PSQI）']
            .map((n) => '<div class="teacher"><h3>' + n + '</h3><p>约 5-10 分钟 · 结果仅本人可见</p></div>').join('');
      } else if (counselTab === 'evaluation') {
        content = '<h2>我的评测记录</h2><p>暂无评测记录，完成自测后可在此查看历史结果。</p>';
      } else {
        content = '<h2>自由心理测试</h2><p>自由选择主题进行匿名心理测试，测试结果不记录个人身份信息，仅用于自我了解。</p>' +
          '<div class="teacher"><h3>情绪温度计</h3><p>12 题 · 了解近一周的情绪状态</p></div>' +
          '<div class="teacher"><h3>人际关系小测</h3><p>16 题 · 了解你的社交风格</p></div>';
      }

      return '<div class="counsel"><div class="counsel-nav">' + nav + '</div><div class="counsel-main">' + content + '</div></div>';
    },

    mounted() {
      $$('.counsel-nav button').forEach((b) => b.addEventListener('click', () => {
        counselTab = b.dataset.tab;
        App.refresh();
      }));

      const agree = $('#agree-btn');
      agree && agree.addEventListener('click', () => {
        counselAgreed = true;
        toast('已确认咨询须知');
        App.refresh();
      });
      const disagree = $('#disagree-btn');
      disagree && disagree.addEventListener('click', async () => {
        const ok = await dialog({ title: '暂不同意', message: '如不同意咨询须知，本次将不进入预约流程。你可以稍后再来查看。', confirm: '知道了', single: true });
        if (ok) toast('已取消');
      });
      const book = $('#book-btn');
      book && book.addEventListener('click', () => toast('预约已提交，咨询师将在 1 个工作日内联系你'));
      const survey = $('#survey-btn');
      survey && survey.addEventListener('click', () => toast('普查问卷：演示功能'));
    }
  };
})();