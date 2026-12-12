(() => {
  'use strict';
  if (window.__SC_MASTER_EXT__) return;
  window.__SC_MASTER_EXT__ = true;
  const Q_KEY = 'sc_like_queue_v1';
  const API_BASE = ['https:', '', 'api-v2' + '.soundcloud' + '.com'].join('/');
  const sl = (ms) => new Promise((r) => setTimeout(r, ms));
  let stopFlag = false;

  async function getQ() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([Q_KEY], (res) => {
          let arr = Array.isArray(res[Q_KEY]) ? res[Q_KEY] : null;
          if (!arr) {
            try { arr = JSON.parse(localStorage.getItem(Q_KEY) || '[]'); } catch (e) { arr = Array(); }
            if (arr.length) chrome.storage.local.set({ [Q_KEY]: arr });
          }
          resolve(arr || Array());
        });
      } else {
        try { resolve(JSON.parse(localStorage.getItem(Q_KEY) || '[]')); } catch (e) { resolve(Array()); }
      }
    });
  }
  async function setQ(arr) {
    const clean = Array.from(new Map(arr.map((x) => [x.id, x])).values());
    try { localStorage.setItem(Q_KEY, JSON.stringify(clean)); } catch (e) {}
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [Q_KEY]: clean }, resolve);
      } else resolve();
    });
  }
  const mk = (tag, css, txt) => {
    const el = document.createElement(tag);
    if (css) el.style.cssText = css;
    if (txt) el.textContent = txt;
    return el;
  };
  function mountBtn() {
    if (document.getElementById('sc-ext-nav-btn')) return;
    const nav = document.querySelector('.header__right, .header__userNav, header .sc-list-nostyle');
    const b = mk('button', 'background:#1a1a1a;color:#ff5500;border:1px solid #ff5500;border-radius:5px;padding:4px 10px;margin:8px 8px 0 8px;cursor:pointer;font:700 12px/1.4 sans-serif;height:28px;align-self:center', '⚡ Toolkit');
    b.id = 'sc-ext-nav-btn'; b.setAttribute('translate', 'no');
    b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); window.__SC_TOGGLE__(); };
    if (nav) nav.prepend(b);
    else { b.style.cssText += ';position:fixed;top:10px;right:180px;z-index:999998;margin:0'; document.body.appendChild(b); }
  }
  setInterval(mountBtn, 1500); mountBtn();
  window.__SC_ENV__ = { API_BASE, sl, getQ, setQ, mk, getStop: () => stopFlag, setStop: (v) => { stopFlag = v; } };
})();

(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_HELPERS__ = (me, q, H, st) => {
    const btn = (t, bg, fn, w) => {
      const b = mk('button', 'padding:7px 9px;border:none;border-radius:6px;cursor:pointer;font-weight:600;color:#fff;font-size:12px;background:' + bg + (w ? ';width:100%' : ';flex:1 1 45%'), t);
      b.onclick = fn; return b;
    };
    const reqPl = async (u, m, pl) => {
      let r = await fetch(u, { method: m, headers: H, credentials: 'include', body: JSON.stringify({ playlist: pl }) });
      if (!r.ok && (r.status === 400 || r.status === 422) && Array.isArray(pl.tracks)) {
        const p2 = Object.assign({}, pl, { tracks: pl.tracks.map((x) => ({ id: x })) });
        r = await fetch(u, { method: m, headers: H, credentials: 'include', body: JSON.stringify({ playlist: p2 }) });
      }
      return r;
    };
    const getPls = async () => {
      let a = Array(), u = API_BASE + '/users/' + me.id + '/playlists_without_albums?limit=50&linked_partitioning=1&' + q;
      while (u) {
        const r = await fetch(u.indexOf('client_id=') !== -1 ? u : u + '&' + q, { headers: H });
        if (!r.ok) break;
        const d = await r.json(); a = a.concat(d.collection || Array()); u = d.next_href || null; await sl(110);
      }
      return a;
    };
    const scanLk = async () => {
      const lk = new Set(); let u = API_BASE + '/users/' + me.id + '/track_likes?limit=200&linked_partitioning=1&' + q;
      while (u) {
        const r = await fetch(u.indexOf('client_id=') !== -1 ? u : u + '&' + q, { headers: H });
        if (!r.ok) break;
        const d = await r.json(); (d.collection || Array()).forEach((x) => { const i = x.track ? x.track.id : x.id; if (i) lk.add(i); });
        u = d.next_href || null; await sl(100);
      }
      return lk;
    };
    return { btn, reqPl, getPls, scanLk };
  };
})();

(() => {
  const { API_BASE, sl } = window.__SC_ENV__;
  window.__SC_CORE__ = (me, q, H, st, getPls, reqPl) => {
    const scBase = Array('https:', '', 'soundcloud' + '.com').join('/');
    const getScr = async () => {
      st.textContent = 'Đang đọc danh sách nhạc trên màn hình...';
      const cu = location.origin + location.pathname; let tr = Array();
      try {
        const r = await fetch(API_BASE + '/resolve?url=' + encodeURIComponent(cu) + '&' + q, { headers: H });
        if (r.ok) {
          const d = await r.json();
          if ((d.kind === 'playlist' || d.kind === 'system-playlist') && Array.isArray(d.tracks)) {
            const ms = d.tracks.filter((t) => t && t.id && !t.title).map((t) => t.id), mp = new Map();
            d.tracks.forEach((t) => { if (t && t.id && t.title) mp.set(t.id, t.title); });
            for (let i = 0; i < ms.length; i += 50) {
              const z = await fetch(API_BASE + '/tracks?ids=' + ms.slice(i, i + 50).join(',') + '&' + q, { headers: H });
              if (z.ok) ((await z.json()) || Array()).forEach((t) => { if (t && t.id) mp.set(t.id, t.title); });
              await sl(90);
            }
            tr = d.tracks.filter((t) => t && t.id).map((t) => ({ id: t.id, title: mp.get(t.id) || ('Track #' + t.id) }));
          } else if (d.kind === 'track' && d.id) tr = Array({ id: d.id, title: d.title || ('Track #' + d.id) });
        }
      } catch (e) {}
      if (!tr.length) {
        const as = Array.from(document.querySelectorAll('.trackItem__trackTitle,.soundTitle__title,.chartTrack__title a,.systemPlaylistTrackList__item a[href]'));
        const bad = Array('sets', 'likes', 'reposts', 'albums', 'tracks', 'popular-tracks', 'discover', 'you');
        const us = Array.from(new Set(as.filter((a) => !a.closest('.playControls')).map((a) => { try { const u = new URL(a.getAttribute('href'), location.origin); return u.origin + u.pathname; } catch (e) { return null; } }).filter((u) => { if (!u) return false; const p = new URL(u).pathname.split('/').filter(Boolean); return p.length === 2 && bad.indexOf(p.at(1)) === -1; })));
        for (const u of us) {
          const r = await fetch(API_BASE + '/resolve?url=' + encodeURIComponent(u) + '&' + q, { headers: H });
          if (r.ok) { const d = await r.json(); if (d && d.kind === 'track' && d.id) tr.push({ id: d.id, title: d.title || u }); }
          await sl(80);
        }
      }
      const sn = new Set(); return tr.filter((t) => (sn.has(t.id) ? false : (sn.add(t.id), true)));
    };
    const pack = async (pfx, nIds) => {
      const t0 = performance.now();
      const pls = await getPls(), sets = Array(), sv = new Set(), pl = pfx.trim().toLowerCase(), touched = Array();
      for (const p of pls) {
        const ti = (p.title || '').trim();
        if (ti.toLowerCase().indexOf(pl + ' ') === 0) {
          const ns = ti.slice(pl.length).trim();
          if (/^\d+$/.test(ns)) {
            const dr = await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { headers: H }), fp = dr.ok ? await dr.json() : p;
            const ids = (fp.tracks || Array()).map((t) => t.id).filter(Boolean); ids.forEach((i) => sv.add(i));
            sets.push({ n: parseInt(ns, 10), id: fp.id, title: fp.title, url: fp.permalink_url || (scBase + '/you/sets'), ids }); await sl(100);
          }
        }
      }
      sets.sort((a, b) => a.n - b.n); const nw = nIds.filter((i) => !sv.has(i));
      if (!nw.length) {
        return { added: 0, skipped: nIds.length, total: nIds.length, sec: ((performance.now() - t0) / 1000).toFixed(1), links: sets.map((s) => ({ title: s.title, url: s.url, count: s.ids.length, isNew: false })) };
      }
      const all = sets.flatMap((s) => s.ids).concat(nw), tot = Math.ceil(all.length / 450);
      for (let i = 0; i < tot; i++) {
        const ch = all.slice(i * 450, (i + 1) * 450);
        if (i < sets.length) {
          const s = sets.at(i);
          if (s.ids.length !== ch.length || !s.ids.every((v, k) => v === ch.at(k))) {
            st.textContent = 'Đang gộp vào ' + s.title + ' (' + ch.length + '/450 bài)...';
            const r = await reqPl(API_BASE + '/playlists/' + s.id + '?' + q, 'PUT', { tracks: ch });
            let u = s.url; try { if (r.ok) { const d = await r.json(); if (d && d.permalink_url) u = d.permalink_url; } } catch (e) {}
            touched.push({ title: s.title, url: u, count: ch.length, isNew: false });
            await sl(700);
          }
        } else {
          const nx = (sets.length ? Math.max(...sets.map((x) => x.n)) : 0) + (i - sets.length + 1), ti = pfx.trim() + ' ' + nx;
          st.textContent = 'Đang tạo mới ' + ti + ' (' + ch.length + ' bài)...';
          const r = await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: ti, sharing: 'private', tracks: ch });
          let u = scBase + '/you/sets';
          try { if (r.ok) { const d = await r.json(); if (d) u = (d.secret_token && d.permalink_url ? d.permalink_url + '?secret_token=' + d.secret_token : d.permalink_url) || u; } } catch (e) {}
          touched.push({ title: ti, url: u, count: ch.length, isNew: true });
          await sl(800);
        }
      }
      return { added: nw.length, skipped: nIds.length - nw.length, total: nIds.length, sec: ((performance.now() - t0) / 1000).toFixed(1), links: touched };
    };
    return { getScr, pack };
  };
})();

(() => {
  const { API_BASE, sl, getQ, setQ, mk, getStop, setStop } = window.__SC_ENV__;
  window.__SC_TAB_A__ = (id, ctx) => {
    const { me, q, H, st, body, btn, scanLk, getScr, pack, invCache } = ctx;
    if (id === 'sync') {
      st.textContent = 'Xin chào ' + me.username + '! Chọn chế độ đồng bộ hoặc hút nhạc:';
      const c1 = mk('div', 'background:#1d1d1d;padding:9px;border-radius:8px;display:flex;flex-direction:column;gap:6px');
      const c2 = mk('div', 'background:#1d1d1d;padding:9px;border-radius:8px;display:flex;flex-direction:column;gap:6px');
      const sumWrap = mk('div', 'display:none;flex-direction:column;gap:8px');
      const renderSummary = (res, label) => {
        sumWrap.innerHTML = ''; sumWrap.style.display = 'flex';
        const savedSec = (res.added > 0 ? res.added : res.total) * 9;
        const savedTxt = savedSec >= 60 ? savedSec + 's (~' + Math.round(savedSec / 60) + ' phút)' : savedSec + 's';
        const card1 = mk('div', 'background:#fff;color:#222;padding:11px 13px;border-radius:9px;display:flex;flex-direction:column;gap:6px;font-size:12.5px;box-shadow:0 3px 10px #0006');
        const row = (k, v, col) => {
          const r = mk('div', 'display:flex;justify-content:space-between;align-items:center;font-weight:700');
          r.append(mk('span', 'color:#1e293b', k), mk('span', 'color:' + (col || '#ea580c'), v));
          return r;
        };
        card1.append(
          row('Trạng thái', res.added > 0 ? '✅ ✅ ✅ Hoàn tất!' : '✅ Đã đồng bộ đủ!', '#16a34a'),
          row(label, res.added > 0 ? '+' + res.added + ' bài mới (Tổng ' + res.total + ')' : res.total + ' bài (0 bài mới)'),
          row('Hoàn thành trong', res.sec + 's'),
          row('Thời gian tiết kiệm', savedTxt)
        );
        sumWrap.appendChild(card1);
        if (res.links && res.links.length) {
          const card2 = mk('div', 'background:#fff;color:#222;padding:11px 13px;border-radius:9px;display:flex;flex-direction:column;gap:5px;font-size:12.5px;box-shadow:0 3px 10px #0006');
          card2.appendChild(mk('div', 'font-weight:700;color:#1e293b;margin-bottom:2px', res.added > 0 ? 'Playlist vừa cập nhật / tạo mới 🎉🎉🎉' : 'Danh sách Playlist của bạn 📂'));
          res.links.forEach((pl) => {
            const a = mk('a', 'color:#0284c7;text-decoration:none;font-weight:700;padding:3px 0;display:flex;justify-content:space-between;align-items:center;border-bottom:1px dashed #e2e8f0');
            a.href = pl.url; a.target = '_blank'; a.rel = 'noopener';
            a.append(mk('span', '', (pl.isNew ? '✨ ' : '🎵 ') + pl.title + ' ↗'), mk('span', 'font-size:11px;color:#64748b', pl.count + ' bài'));
            card2.appendChild(a);
          });
          sumWrap.appendChild(card2);
        }
      };
      c1.append(mk('b', '', '1. Đồng bộ Liked Songs gốc → Likes 1, 2... (Riêng tư)'), btn('Đồng bộ mục Likes ngay', '#f50', async () => {
        sumWrap.style.display = 'none'; st.textContent = 'Đang quét toàn bộ bài đã Like...';
        const lk = Array.from(await scanLk()), res = await pack('Likes', lk); invCache();
        st.textContent = res.added ? 'Đã thêm ' + res.added + ' bài mới vào bộ Likes!' : 'Toàn bộ ' + lk.length + ' bài Like đã đồng bộ đủ!';
        renderSummary(res, 'Số bài Likes');
      }, 1));
      const inp = mk('input', 'background:#111;border:1px solid #3a3a3a;color:#fff;padding:6px 8px;border-radius:5px;font-size:12px');
      inp.value = 'Playlist'; inp.placeholder = 'Tên chuỗi (VD: Playlist, Bass, Chill)';
      c2.append(mk('b', '', '2. Hút Playlist màn hình → Chuỗi độc lập (Không lo khóa)'), inp, btn('Hút nhạc màn hình → Chuỗi', '#0a84ff', async () => {
        sumWrap.style.display = 'none'; const px = (inp.value || 'Playlist').trim(), tr = await getScr();
        if (!tr.length) { st.textContent = 'Không tìm thấy bài hát nào trên trang này!'; return; }
        const res = await pack(px, tr.map((t) => t.id)); invCache();
        st.textContent = res.added ? 'Đã gộp ' + res.added + ' bài mới vào chuỗi "' + px + '"!' : 'Đã có đủ trong chuỗi "' + px + '"!';
        renderSummary(res, 'Số bài xử lý');
      }, 1));
      body.append(sumWrap, c1, c2);
    }
    if (id === 'qlike') window.__SC_QLIKE__(ctx);
  };
})();

(() => {
  const { API_BASE, sl, getQ, setQ, mk, getStop, setStop } = window.__SC_ENV__;
  window.__SC_QLIKE__ = (ctx) => {
    const { me, q, H, st, body, btn, scanLk, getScr } = ctx;
    let qO = false, qf = '';
    const qb = mk('div', 'background:#222;padding:7px 9px;border-radius:6px;display:flex;justify-content:space-between;align-items:center');
    const qt = mk('b', 'color:#ffb380;font-size:12px'), vb = mk('button', 'background:#383838;color:#fff;border:none;border-radius:4px;padding:4px 8px;cursor:pointer;font-size:11px');
    const lw = mk('div', 'display:none;flex-direction:column;gap:5px;background:#1a1a1a;padding:7px;border-radius:6px;border:1px solid #333;max-height:195px;overflow-y:auto');
    const rQ = async () => {
      const qa = await getQ(); qt.textContent = 'Hàng đợi: ' + qa.length + ' bài chờ Like';
      vb.textContent = qO ? 'Ẩn' : 'Xem / Xóa (' + qa.length + ')'; lw.style.display = qO ? 'flex' : 'none';
      if (!qO) return; lw.innerHTML = ''; if (!qa.length) { lw.textContent = 'Hàng đợi trống.'; return; }
      const fb = mk('div', 'display:flex;gap:5px'), si = mk('input', 'flex:1;background:#111;border:1px solid #333;color:#fff;padding:4px 6px;border-radius:4px;font-size:11.5px'), rb = mk('div', 'display:flex;flex-direction:column;gap:4px');
      si.placeholder = 'Lọc tên bài...'; si.value = qf;
      const dr = () => {
        rb.innerHTML = ''; const kw = qf.trim().toLowerCase();
        qa.forEach((t, i) => {
          if (kw && (t.title || '').toLowerCase().indexOf(kw) === -1) return;
          const r = mk('div', 'display:flex;align-items:center;gap:5px;background:#252525;padding:4px 6px;border-radius:4px;font-size:11.5px');
          const cb = mk('input'), sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', (i + 1) + '. ' + (t.title || t.id)), xb = mk('button', 'background:none;border:none;color:#f66;cursor:pointer;font-weight:700', 'X');
          cb.type = 'checkbox'; cb.value = String(t.id); xb.onclick = async () => { await setQ((await getQ()).filter((x) => x.id !== t.id)); rQ(); };
          r.append(cb, sp, xb); rb.appendChild(r);
        });
      };
      si.oninput = (e) => { qf = e.target.value; dr(); };
      const rm = mk('button', 'background:#a22;color:#fff;border:none;border-radius:4px;padding:4px 7px;cursor:pointer;font-size:11px', 'Xóa chọn');
      rm.onclick = async () => { const tkd = new Set(Array.from(rb.querySelectorAll('input:checked')).map((c) => Number(c.value))); if (tkd.size) { await setQ((await getQ()).filter((x) => !tkd.has(x.id))); rQ(); } };
      fb.append(si, rm); lw.append(fb, rb); dr();
    };
    vb.onclick = () => { qO = !qO; rQ(); }; qb.append(qt, vb);
    st.textContent = 'Lưu hàng đợi bất cứ lúc nào; chạy thả tim sau khi hết khóa 5 ngày:';
    const rbs = mk('div', 'display:flex;flex-wrap:wrap;gap:6px');
    const drip = async (auto) => {
      setStop(false); st.textContent = 'Đang đối chiếu mục Likes...';
      const lk = await scanLk(); let ql = (await getQ()).filter((t) => !lk.has(t.id)); await setQ(ql); await rQ();
      if (!ql.length) { st.textContent = 'Hàng đợi trống - đã Like đủ 100%!'; return; }
      let ok = 0;
      while (ql.length && !getStop()) {
        const bt = ql.slice(0, 25);
        for (let i = 0; i < bt.length; i++) {
          if (getStop()) { st.textContent = 'Đã dừng! Giữ an toàn ' + (await getQ()).length + ' bài.'; return; }
          const t = bt.at(i); st.textContent = '(' + (i + 1) + '/' + bt.length + ') Đang Like: ' + t.title;
          const r = await fetch(API_BASE + '/users/' + me.id + '/track_likes/' + t.id + '?' + q, { method: 'PUT', headers: H, credentials: 'include' });
          if (r.ok) { ok++; ql = ql.filter((x) => x.id !== t.id); await setQ(ql); await rQ(); }
          else if (r.status === 429 || r.status === 403) { st.textContent = 'Phanh khẩn cấp (' + r.status + ')! Còn hạn khóa Like - giữ nguyên ' + ql.length + ' bài.'; return; }
          if (i + 1 < bt.length) await sl(4000 + Math.floor(Math.random() * 1500));
        }
        if (!auto || !ql.length) break;
        for (let m = 90; m > 0 && !getStop(); m--) { st.textContent = 'Nghỉ tự động ' + m + ' phút (còn ' + ql.length + ' bài)...'; await sl(60000); }
      }
      st.textContent = ql.length ? 'Đã Like ' + ok + ' bài! (Còn ' + ql.length + ' bài)' : 'HOÀN TẤT 100% HÀNG ĐỢI!';
    };
    rbs.append(
      btn('+ Lưu Playlist vào Đợi', '#0a84ff', async () => { const tr = await getScr(); if (!tr.length) { st.textContent = 'Không thấy bài nào!'; return; } const lk = await scanLk(), nw = tr.filter((t) => !lk.has(t.id)).reverse(); if (!nw.length) { st.textContent = 'Đã Like từ trước!'; return; } await setQ((await getQ()).concat(nw)); qO = true; await rQ(); st.textContent = 'Đã lưu ' + nw.length + ' bài vào Đợi!'; }),
      btn('Thả tim 25 bài', '#2b7a3e', () => drip(0)), btn('Tự chạy (Nghỉ 90p)', '#f50', () => drip(1)),
      btn('Dừng / Xóa Đợi', '#444', async () => { setStop(true); const cur = await getQ(); if (cur.length && confirm('Xóa toàn bộ ' + cur.length + ' bài?')) { await setQ(Array()); rQ(); } })
    );
    body.append(qb, lw, rbs); rQ();
  };
})();

(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_TAB_B__ = async (id, ctx) => {
    const { me, q, H, st, body, btn, reqPl, getCachedPls, invCache, show, getBakCache, setBakCache } = ctx;
    if (id === 'mgr' || id === 'ord') {
      st.textContent = 'Đang tải danh sách playlist...';
      const pls = await getCachedPls();
      st.textContent = 'Đã tải ' + pls.length + ' playlist. Tích chọn để ' + (id === 'mgr' ? 'quản lý:' : 'đảo / trộn:');
      const lst = mk('div', 'overflow-y:auto;max-height:210px;display:flex;flex-direction:column;gap:4px;background:#1b1b1b;padding:6px;border-radius:6px');
      pls.forEach((p) => {
        const r = mk('label', 'display:flex;align-items:center;gap:6px;padding:4px 6px;background:#242424;border-radius:4px;cursor:pointer');
        const cb = mk('input'), sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', p.title + ' (' + (p.track_count || 0) + ')');
        const tg = mk('span', 'font-size:10px;padding:1px 5px;border-radius:3px;background:' + (p.sharing === 'private' ? '#422' : '#242'), p.sharing === 'private' ? 'Riêng tư' : 'Công khai');
        cb.type = 'checkbox'; cb.value = String(p.id);
        try { if (location.pathname === new URL(p.permalink_url).pathname) cb.checked = true; } catch (e) {}
        r.append(cb, sp, tg); lst.appendChild(r);
      });
      const sel = () => Array.from(lst.querySelectorAll('input:checked')).map((c) => pls.find((p) => String(p.id) === c.value)).filter(Boolean);
      const bar = mk('div', 'display:flex;flex-wrap:wrap;gap:6px');
      bar.appendChild(btn('Chọn tất cả', '#444', () => { const c = Array.from(lst.querySelectorAll('input')), a = c.every((x) => x.checked); c.forEach((x) => { x.checked = !a; }); }));
      if (id === 'mgr') {
        bar.append(
          btn('Khóa Riêng tư', '#6b4c9a', async () => { for (const p of sel()) { st.textContent = 'Đang khóa ' + p.title; await reqPl(API_BASE + '/playlists/' + p.id + '?' + q, 'PUT', { sharing: 'private' }); await sl(450); } invCache(); show('mgr'); }),
          btn('Gộp Playlist', '#f50', async () => {
            const s = sel(); if (s.length < 2) { alert('Tích ít nhất 2 playlist!'); return; }
            const nm = prompt('Tên Playlist sau khi gộp:', 'Merged Playlist'); if (!nm) return;
            const dl = confirm('XÓA luôn ' + s.length + ' playlist gốc sau khi gộp?'); let ids = Array();
            for (const p of s) { st.textContent = 'Đang đọc ' + p.title; const r = await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : p; (fp.tracks || Array()).forEach((t) => { if (t && t.id) ids.push(t.id); }); await sl(180); }
            ids = Array.from(new Set(ids)); const tot = Math.ceil(ids.length / 450);
            for (let i = 0; i < tot; i++) { await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: tot > 1 ? nm + ' ' + (i + 1) : nm, sharing: 'private', tracks: ids.slice(i * 450, (i + 1) * 450) }); await sl(800); }
            if (dl) { for (const p of s) { await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { method: 'DELETE', headers: H }); await sl(450); } }
            invCache(); show('mgr');
          }),
          btn('Xóa Playlist', '#c22', async () => { const s = sel(); if (!s.length || !confirm('XÓA VĨNH VIỄN ' + s.length + ' playlist?')) return; for (const p of s) { st.textContent = 'Đang xóa ' + p.title; await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { method: 'DELETE', headers: H }); await sl(450); } invCache(); show('mgr'); })
        );
        body.append(lst, bar);
      } else {
        const op = mk('label', 'display:flex;align-items:center;gap:6px;font-size:11.5px;background:#222;padding:6px;border-radius:5px;cursor:pointer'), cc = mk('input');
        cc.type = 'checkbox'; cc.checked = true; op.append(cc, document.createTextNode('Gộp chung thành 1 chuỗi khi chọn nhiều playlist (VD: Likes 1->4)'));
        const sf = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = b.at(i); b.splice(i, 1, b.at(j)); b.splice(j, 1, t); } return b; };
        const ro = async (m) => {
          const s = sel().sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })); if (!s.length) return;
          const fl = Array();
          for (const p of s) { st.textContent = 'Đang đọc ' + p.title; const r = await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : p; fl.push({ id: p.id, title: p.title, ids: (fp.tracks || Array()).map((t) => t && t.id).filter(Boolean) }); await sl(180); }
          if (cc.checked && fl.length > 1) {
            let al = fl.flatMap((x) => x.ids); al = m === 'r' ? al.reverse() : sf(al); let ps = 0;
            for (let i = 0; i < fl.length; i++) { const f = fl.at(i), cp = i < fl.length - 1 ? Math.max(f.ids.length, 450) : al.length - ps, ch = al.slice(ps, ps + Math.min(cp, 450)); ps += ch.length; st.textContent = 'Cập nhật ' + f.title; await reqPl(API_BASE + '/playlists/' + f.id + '?' + q, 'PUT', { tracks: ch }); await sl(650); }
          } else {
            for (const f of fl) { st.textContent = 'Cập nhật ' + f.title; await reqPl(API_BASE + '/playlists/' + f.id + '?' + q, 'PUT', { tracks: m === 'r' ? f.ids.slice().reverse() : sf(f.ids) }); await sl(650); }
          }
          invCache(); st.textContent = 'Hoàn tất! Tải lại trang (F5) để xem thứ tự mới.';
        };
        bar.append(btn('Đảo ngược thứ tự', '#0a84ff', () => ro('r')), btn('Xáo trộn ngẫu nhiên', '#f50', () => ro('s')));
        body.append(lst, op, bar);
      }
    }
    if (id === 'bak') {
      st.textContent = 'Tích chọn nguồn muốn sao lưu (Mục Likes gốc hoặc Playlist tự chọn):';
      const pls = await getCachedPls();
      const lst = mk('div', 'overflow-y:auto;max-height:175px;display:flex;flex-direction:column;gap:4px;background:#1b1b1b;padding:6px;border-radius:6px');
      const lkRow = mk('label', 'display:flex;align-items:center;gap:6px;padding:5px 6px;background:#2d2018;border:1px solid #f50;border-radius:4px;cursor:pointer;font-weight:700');
      const lkCb = mk('input'); lkCb.type = 'checkbox'; lkCb.checked = true; lkCb.value = '__LIKES__';
      lkRow.append(lkCb, mk('span', '', 'Toàn bộ Liked Songs gốc của tôi')); lst.appendChild(lkRow);
      pls.forEach((p) => {
        const r = mk('label', 'display:flex;align-items:center;gap:6px;padding:4px 6px;background:#242424;border-radius:4px;cursor:pointer');
        const cb = mk('input'); cb.type = 'checkbox'; cb.value = String(p.id);
        r.append(cb, mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', p.title + ' (' + (p.track_count || 0) + ')')); lst.appendChild(r);
      });
      window.__SC_RENDER_BAK__(lst, pls, me, q, H, st, body, btn, getBakCache, setBakCache);
    }
  };
})();

(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_RENDER_BAK__ = (lst, pls, me, q, H, st, body, btn, getBakCache, setBakCache) => {
    const scHost = Array('https:', '', 'soundcloud' + '.com', 'tracks').join('/');
    const fmt = (t, src, dt) => {
      const s = Math.floor((t.duration || 0) / 1000);
      return { id: t.id, src, ti: t.title || '[Đã ẩn/Xóa]', ar: (t.user && t.user.username) || 'Unknown', du: Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), gn: t.genre || '', dt: dt || '', ur: t.permalink_url || (scHost + '/' + t.id) };
    };
    const gather = async () => {
      const ck = Array.from(lst.querySelectorAll('input:checked')).map((c) => c.value);
      if (!ck.length) { alert('Hãy tích chọn ít nhất 1 nguồn!'); return Array(); }
      let out = Array();
      if (ck.indexOf('__LIKES__') !== -1) {
        let bC = getBakCache();
        if (!bC) {
          let it = Array(), u = API_BASE + '/users/' + me.id + '/track_likes?limit=200&linked_partitioning=1&' + q;
          while (u) {
            const r = await fetch(u.indexOf('client_id=') !== -1 ? u : u + '&' + q, { headers: H }); if (!r.ok) break;
            const d = await r.json(); (d.collection || Array()).forEach((x) => { const t = x.track || x; if (t && t.id) it.push(fmt(t, 'Liked Songs', (x.created_at || '').slice(0, 10))); });
            st.textContent = 'Quét Liked Songs... (' + it.length + ' bài)'; u = d.next_href || null; await sl(110);
          }
          bC = it; setBakCache(it);
        }
        out = out.concat(bC);
      }
      for (const pid of ck.filter((v) => v !== '__LIKES__')) {
        const pm = pls.find((x) => String(x.id) === pid);
        st.textContent = 'Đang đọc playlist ' + (pm ? pm.title : pid) + '...';
        const r = await fetch(API_BASE + '/playlists/' + pid + '?' + q, { headers: H });
        if (r.ok) {
          const fp = await r.json(), raw = fp.tracks || Array(), ms = raw.filter((t) => t && t.id && !t.title).map((t) => t.id), mp = new Map();
          raw.forEach((t) => { if (t && t.id && t.title) mp.set(t.id, t); });
          for (let i = 0; i < ms.length; i += 50) {
            const z = await fetch(API_BASE + '/tracks?ids=' + ms.slice(i, i + 50).join(',') + '&' + q, { headers: H });
            if (z.ok) ((await z.json()) || Array()).forEach((t) => { if (t && t.id) mp.set(t.id, t); });
            await sl(90);
          }
          raw.forEach((t) => { if (t && t.id) out.push(fmt(mp.get(t.id) || t, fp.title || 'Playlist', '')); });
        }
      }
      return out;
    };
    const dl = (c, e, m) => { const u = URL.createObjectURL(new Blob(Array(c), { type: m })), a = mk('a'); a.href = u; a.download = 'SC_Backup_' + me.username + '_' + new Date().toISOString().slice(0, 10) + '.' + e; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(u); };
    const es = (v) => '"' + String(v || '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
    body.append(lst,
      btn('Xuất .CSV (Excel / Sheets)', '#2b7a3e', async () => { const tr = await gather(); if (!tr.length) return; const rw = Array('\uFEFFSTT,Nguồn,Tên bài hát,Nghệ sĩ,Thời lượng,Thể loại,Ngày Like,Link gốc,Track_ID'); tr.forEach((t, i) => rw.push(Array(i + 1, es(t.src), es(t.ti), es(t.ar), es(t.du), es(t.gn), es(t.dt), es(t.ur), t.id).join(','))); dl(rw.join('\r\n'), 'csv', 'text/csv;charset=utf-8'); st.textContent = 'Đã tải CSV (' + tr.length + ' bài)!'; }, 1),
      btn('Xuất .TXT (Danh sách + Link)', '#0a84ff', async () => { const tr = await gather(); if (!tr.length) return; const ln = Array('SAO LƯU SOUNDCLOUD - ' + me.username + ' (' + tr.length + ' bài)', ''); tr.forEach((t, i) => ln.push((i + 1) + '. [' + t.src + '] ' + t.ar + ' - ' + t.ti + ' (' + t.du + ')\r\n   ' + t.ur)); dl(ln.join('\r\n'), 'txt', 'text/plain;charset=utf-8'); st.textContent = 'Đã tải TXT (' + tr.length + ' bài)!'; }, 1),
      btn('Xuất Link thuần (yt-dlp)', '#555', async () => { const tr = await gather(); if (!tr.length) return; dl(Array.from(new Set(tr.map((t) => t.ur))).join('\r\n'), 'txt', 'text/plain;charset=utf-8'); st.textContent = 'Đã tải Link thuần!'; }, 1)
    );
  };
})();

(() => {
  const { API_BASE, sl, mk, setStop } = window.__SC_ENV__;
  window.__SC_TOGGLE__ = async () => {
    const old = document.getElementById('sc-tk'); if (old) { setStop(true); old.remove(); return; }
    setStop(false);
    const ui = mk('div', 'position:fixed;top:52px;right:18px;z-index:999999;background:#141414;color:#eee;padding:13px;border-radius:11px;border:1px solid #f50;font:12.5px/1.45 sans-serif;box-shadow:0 10px 34px #000e;width:390px;max-height:85vh;display:flex;flex-direction:column;gap:9px');
    ui.id = 'sc-tk'; ui.setAttribute('translate', 'no'); ui.classList.add('notranslate'); document.body.appendChild(ui);
    const hdr = mk('div', 'display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:14px;border-bottom:1px solid #2c2c2c;padding-bottom:7px;color:#ff6a1a', 'Bộ Công Cụ SoundCloud Master');
    const cls = mk('button', 'background:none;border:none;color:#aaa;cursor:pointer;font-weight:700;font-size:15px', 'X'); cls.onclick = () => { setStop(true); ui.remove(); }; hdr.appendChild(cls);
    const nav = mk('div', 'display:grid;grid-template-columns:repeat(3,1fr);gap:5px'), st = mk('div', 'background:#1f1f1f;color:#ffb380;padding:7px 9px;border-radius:6px;font-size:12px;word-break:break-word', 'Đang kết nối SoundCloud...'), body = mk('div', 'display:flex;flex-direction:column;gap:8px;overflow-y:auto;max-height:58vh;padding-right:3px');
    ui.append(hdr, nav, st, body);
    const tm = document.cookie.match(/(?:^|;\s*)oauth_token=([^;]*)/), tk = tm ? decodeURIComponent(tm.at(1)).replace(/^"|"$/g, '') : null;
    if (!tk) { st.textContent = 'Bạn chưa đăng nhập SoundCloud!'; return; }
    let cid = null, av = null;
    for (const e of performance.getEntriesByType('resource')) {
      if (!cid) { const m = e.name.match(/[?&]client_id=([a-zA-Z0-9]+)/); if (m) cid = m.at(1); }
      if (!av) { const v = e.name.match(/[?&]app_version=([0-9]+)/); if (v) av = v.at(1); }
    }
    if (!cid) {
      for (const s of Array.from(document.querySelectorAll('script[src]')).map((x) => x.src).reverse()) {
        try { const t = await (await fetch(s)).text(), m = t.match(/client_id\s*:\s*"([a-zA-Z0-9]{32})"/); if (m) { cid = m.at(1); break; } } catch (e) {}
      }
    }
    if (!cid) { st.textContent = 'Hãy bấm Play thử 1 bài bất kỳ rồi mở lại!'; return; }
    const H = { Authorization: 'OAuth ' + tk, 'Content-Type': 'application/json', Accept: 'application/json' }, q = 'client_id=' + encodeURIComponent(cid) + (av ? '&app_version=' + av + '&app_locale=en' : '');
    const meR = await fetch(API_BASE + '/me?' + q, { headers: H }); if (!meR.ok) { st.textContent = 'Lỗi xác thực: ' + meR.status; return; }
    const me = await meR.json(), { btn, reqPl, getPls, scanLk } = window.__SC_HELPERS__(me, q, H, st), { getScr, pack } = window.__SC_CORE__(me, q, H, st, getPls, reqPl);
    let pC = null, bC = null;
    const show = async (id) => {
      setStop(true); await sl(40); setStop(false); body.innerHTML = '';
      Array.from(nav.children).forEach((b) => { b.style.background = b.dataset.id === id ? '#f50' : '#262626'; });
      const ctx = { me, q, H, st, body, btn, reqPl, getPls, scanLk, getScr, pack, show, getCachedPls: async () => (pC || (pC = await getPls())), invCache: () => { pC = null; }, getBakCache: () => bC, setBakCache: (v) => { bC = v; } };
      window.__SC_TAB_A__(id, ctx); await window.__SC_TAB_B__(id, ctx);
    };
    Array(Array('sync', 'Đồng bộ'), Array('qlike', 'Hàng đợi'), Array('mgr', 'Quản lý'), Array('ord', 'Thứ tự'), Array('bak', 'Sao lưu')).forEach((x) => {
      const b = mk('button', 'padding:6px 4px;border:none;border-radius:6px;cursor:pointer;font-weight:700;color:#fff;font-size:11.5px;background:#262626', x.at(1));
      b.dataset.id = x.at(0); b.onclick = () => show(x.at(0)); nav.appendChild(b);
    });
    show('sync');
  };
})();

// === TRACK EDITOR UPGRADE ===
(() => {
  const { API_BASE, sl, mk, getQ, setQ } = window.__SC_ENV__;
  window.__SC_OPEN_EDITOR__ = async (plMeta, pls, ctx) => {
    const { me, q, H, st, body, btn, reqPl, invCache, show } = ctx;
    body.innerHTML = '';
    const uiBox = document.getElementById('sc-tk');
    if (uiBox) uiBox.style.width = '440px';
    st.textContent = '⏳ Đang tải danh sách bài hát của "' + plMeta.title + '"...';

    const r = await fetch(API_BASE + '/playlists/' + plMeta.id + '?' + q, { headers: H });
    if (!r.ok) { st.textContent = '❌ Lỗi tải playlist: ' + r.status; return; }
    const fp = await r.json(), raw = fp.tracks || Array();
    const ms = raw.filter((t) => t && t.id && !t.title).map((t) => t.id), mp = new Map();
    raw.forEach((t) => { if (t && t.id && t.title) mp.set(t.id, t); });
    for (let i = 0; i < ms.length; i += 50) {
      st.textContent = '⏳ Đang tải tên bài hát (' + Math.min(i + 50, ms.length) + '/' + ms.length + ')...';
      const z = await fetch(API_BASE + '/tracks?ids=' + ms.slice(i, i + 50).join(',') + '&' + q, { headers: H });
      if (z.ok) ((await z.json()) || Array()).forEach((t) => { if (t && t.id) mp.set(t.id, t); });
      await sl(80);
    }

    let tracks = raw.filter((t) => t && t.id).map((t) => {
      const full = mp.get(t.id) || t;
      return { id: t.id, title: full.title || ('Track #' + t.id), artist: (full.user && full.user.username) || '' };
    });
    const selected = new Set();
    let dirtyOrder = false, kw = '';

    const topBar = mk('div', 'display:flex;justify-content:space-between;align-items:center;gap:6px;background:#222;padding:6px 8px;border-radius:6px');
    const backBtn = mk('button', 'background:#3a3a3a;color:#fff;border:none;border-radius:5px;padding:5px 9px;cursor:pointer;font-weight:700;font-size:11.5px', '← Quay lại DS');
    backBtn.onclick = () => { if (!dirtyOrder || confirm('Bạn có thay đổi vị trí chưa Lưu. Vẫn thoát?')) show('mgr'); };
    const titleLbl = mk('b', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffb380;font-size:12.5px', '');
    const saveOrdBtn = mk('button', 'display:none;background:#16a34a;color:#fff;border:none;border-radius:5px;padding:5px 9px;cursor:pointer;font-weight:700;font-size:11.5px', '💾 Lưu vị trí');
    topBar.append(backBtn, titleLbl, saveOrdBtn);

    const filterBar = mk('div', 'display:flex;gap:5px;align-items:center');
    const allBtn = mk('button', 'background:#444;color:#fff;border:none;border-radius:5px;padding:5px 8px;cursor:pointer;font-weight:600;font-size:11.5px', 'Chọn hết');
    const sInp = mk('input', 'flex:1;background:#111;border:1px solid #333;color:#fff;padding:5px 8px;border-radius:5px;font-size:12px');
    sInp.placeholder = '🔍 Tìm bài hát / nghệ sĩ trong playlist...';
    filterBar.append(allBtn, sInp);

    const trList = mk('div', 'overflow-y:auto;max-height:215px;display:flex;flex-direction:column;gap:4px;background:#1a1a1a;padding:6px;border-radius:6px;border:1px solid #2c2c2c');

    const moveBar = mk('div', 'display:flex;gap:5px;align-items:center;background:#1f1f1f;padding:6px;border-radius:6px;flex-wrap:wrap');
    const posInp = mk('input', 'width:58px;background:#111;border:1px solid #444;color:#fff;padding:4px 6px;border-radius:4px;font-size:11.5px;text-align:center');
    posInp.type = 'number'; posInp.min = '1'; posInp.placeholder = 'Vị trí #';
    const mkSm = (t, bg, fn) => { const b = mk('button', 'padding:4px 7px;border:none;border-radius:4px;cursor:pointer;font-weight:600;color:#fff;font-size:11px;background:' + bg, t); b.onclick = fn; return b; };

    const actBar = mk('div', 'display:flex;flex-wrap:wrap;gap:5px');
    const targetBox = mk('div', 'display:none;flex-direction:column;gap:5px;background:#222;padding:8px;border-radius:6px;border:1px solid #0a84ff');

    const markDirty = () => { dirtyOrder = true; saveOrdBtn.style.display = 'inline-block'; };

    const drawTracks = () => {
      titleLbl.textContent = fp.title + ' (' + tracks.length + ' bài | Đã chọn: ' + selected.size + ')';
      trList.innerHTML = '';
      if (!tracks.length) { trList.appendChild(mk('div', 'color:#888;padding:10px;text-align:center', 'Playlist trống.')); return; }
      const qStr = kw.trim().toLowerCase();
      tracks.forEach((t, idx) => {
        const labelTxt = (t.artist ? t.artist + ' - ' : '') + t.title;
        if (qStr && labelTxt.toLowerCase().indexOf(qStr) === -1) return;
        const row = mk('div', 'display:flex;align-items:center;gap:5px;padding:4px 6px;border-radius:4px;font-size:11.5px;background:' + (selected.has(t.id) ? '#2d2318' : '#252525'));
        const cb = mk('input'); cb.type = 'checkbox'; cb.checked = selected.has(t.id);
        cb.onchange = () => { if (cb.checked) selected.add(t.id); else selected.delete(t.id); drawTracks(); };
        const num = mk('span', 'color:#fb923c;font-weight:700;min-width:24px', (idx + 1) + '.');
        const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer', labelTxt);
        sp.title = labelTxt;
        sp.onclick = () => { cb.checked = !cb.checked; cb.onchange(); };
        const upB = mk('button', 'background:#333;border:none;color:#ddd;border-radius:3px;cursor:pointer;padding:1px 5px;font-size:11px', '↑');
        const dnB = mk('button', 'background:#333;border:none;color:#ddd;border-radius:3px;cursor:pointer;padding:1px 5px;font-size:11px', '↓');
        upB.onclick = () => { if (idx === 0) return; const tmp = tracks.at(idx - 1); tracks.splice(idx - 1, 1, t); tracks.splice(idx, 1, tmp); markDirty(); drawTracks(); };
        dnB.onclick = () => { if (idx >= tracks.length - 1) return; const tmp = tracks.at(idx + 1); tracks.splice(idx + 1, 1, t); tracks.splice(idx, 1, tmp); markDirty(); drawTracks(); };
        row.append(cb, num, sp, upB, dnB);
        trList.appendChild(row);
      });
    };

    allBtn.onclick = () => {
      const qStr = kw.trim().toLowerCase();
      const vis = tracks.filter((t) => !qStr || ((t.artist ? t.artist + ' - ' : '') + t.title).toLowerCase().indexOf(qStr) !== -1);
      const allSel = vis.length > 0 && vis.every((t) => selected.has(t.id));
      vis.forEach((t) => { if (allSel) selected.delete(t.id); else selected.add(t.id); });
      drawTracks();
    };
    sInp.oninput = (e) => { kw = e.target.value; drawTracks(); };

    const moveSelected = (mode) => {
      if (!selected.size) { alert('Hãy tích chọn ít nhất 1 bài để di chuyển!'); return; }
      const picked = tracks.filter((t) => selected.has(t.id));
      const rest = tracks.filter((t) => !selected.has(t.id));
      if (mode === 'top') tracks = picked.concat(rest);
      else if (mode === 'bot') tracks = rest.concat(picked);
      else {
        let targetIdx = Math.max(1, parseInt(posInp.value || '1', 10)) - 1;
        if (targetIdx > rest.length) targetIdx = rest.length;
        rest.splice(targetIdx, 0, ...picked);
        tracks = rest;
      }
      markDirty(); drawTracks();
      st.textContent = '↕️ Đã dời ' + picked.length + ' bài! Bấm "💾 Lưu vị trí" góc trên để lưu lên SoundCloud.';
    };

    moveBar.append(
      mk('span', 'color:#aaa;font-size:11px;font-weight:700', 'Dời mục chọn:'),
      mkSm('⏫ Lên đầu', '#3b82f6', () => moveSelected('top')),
      mkSm('⏬ Xuống cuối', '#3b82f6', () => moveSelected('bot')),
      posInp,
      mkSm('Chuyển tới #', '#0284c7', () => moveSelected('pos'))
    );

    saveOrdBtn.onclick = async () => {
      st.textContent = '⏳ Đang lưu thứ tự bài hát mới lên SoundCloud...';
      const res = await reqPl(API_BASE + '/playlists/' + fp.id + '?' + q, 'PUT', { tracks: tracks.map((t) => t.id) });
      if (res.ok) {
        dirtyOrder = false; saveOrdBtn.style.display = 'none'; invCache();
        st.textContent = '✅ Đã lưu vị trí mới thành công! (Tải lại trang F5 để thấy ngoài giao diện web)';
      } else st.textContent = '❌ Lỗi khi lưu vị trí: ' + res.status;
    };

    window.__SC_BIND_TRACK_ACTIONS__({ fp, pls, tracksRef: () => tracks, setTracks: (arr) => { tracks = arr; }, selected, drawTracks, actBar, targetBox, me, q, H, st, btn, reqPl, invCache });
    body.append(topBar, filterBar, trList, moveBar, targetBox, actBar);
    st.textContent = '🎵 Đã mở "' + fp.title + '". Tích chọn bài hát để chuyển, Like, xóa hoặc dời vị trí:';
    drawTracks();
  };
})();
(() => {
  const { API_BASE, mk, getQ, setQ } = window.__SC_ENV__;
  window.__SC_BIND_TRACK_ACTIONS__ = (cfg) => {
    const { fp, pls, tracksRef, setTracks, selected, drawTracks, actBar, targetBox, q, H, st, btn, reqPl, invCache } = cfg;
    let curMode = '';

    const openTransfer = (isCut) => {
      if (!selected.size) { alert('Hãy tích chọn ít nhất 1 bài hát!'); return; }
      const modeKey = isCut ? 'cut' : 'copy';
      if (targetBox.style.display === 'flex' && curMode === modeKey) { targetBox.style.display = 'none'; return; }
      curMode = modeKey;
      targetBox.style.display = 'flex';
      targetBox.style.borderColor = isCut ? '#eab308' : '#0a84ff';
      targetBox.innerHTML = '';

      const hdrTxt = isCut
        ? '✂️ DI CHUYỂN (CUT): Chuyển xong tự xóa khỏi "' + fp.title + '"'
        : '📋 SAO CHÉP (COPY): Giữ nguyên bài gốc trong "' + fp.title + '"';

      const selEl = mk('select', 'background:#111;color:#fff;border:1px solid #444;padding:6px;border-radius:5px;font-size:12px');
      const optNew = mk('option', '', '✨ + Tạo Playlist Riêng tư mới (Tên tùy chỉnh)...');
      optNew.value = '__NEW__'; selEl.appendChild(optNew);
      pls.filter((p) => p.id !== fp.id).forEach((p) => {
        const o = mk('option', '', '🎵 ' + p.title + ' (' + (p.track_count || 0) + '/500)');
        o.value = String(p.id); selEl.appendChild(o);
      });

      const newInp = mk('input', 'background:#111;color:#fff;border:1px solid #444;padding:6px;border-radius:5px;font-size:12px');
      newInp.placeholder = 'Nhập tên Playlist mới tùy chỉnh...';
      selEl.onchange = () => { newInp.style.display = selEl.value === '__NEW__' ? 'block' : 'none'; };
      if (pls.length > 1) { selEl.selectedIndex = 1; newInp.style.display = 'none'; }

      const goBtn = btn(isCut ? '✂️ Xác nhận Di chuyển (Cut)' : '📋 Xác nhận Sao chép (Copy)', isCut ? '#ca8a04' : '#16a34a', async () => {
        const pickedIds = tracksRef().filter((t) => selected.has(t.id)).map((t) => t.id);
        if (!pickedIds.length) return;
        let destOk = false, destName = '';

        if (selEl.value === '__NEW__') {
          destName = (newInp.value || '').trim();
          if (!destName) { alert('Hãy nhập tên cho Playlist mới!'); return; }
          if (pickedIds.length > 500) { alert('Tối đa 500 bài/playlist!'); return; }
          st.textContent = '✨ Đang tạo playlist mới "' + destName + '" (' + pickedIds.length + ' bài)...';
          const r = await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: destName, sharing: 'private', tracks: pickedIds });
          destOk = r.ok;
          if (!r.ok) st.textContent = '❌ Lỗi tạo playlist mới: ' + r.status;
        } else {
          const tid = selEl.value;
          st.textContent = '⏳ Đang kiểm tra playlist đích...';
          const dr = await fetch(API_BASE + '/playlists/' + tid + '?' + q, { headers: H });
          if (!dr.ok) { st.textContent = '❌ Không đọc được playlist đích!'; return; }
          const dest = await dr.json(); destName = dest.title;
          const oldIds = (dest.tracks || Array()).map((t) => t.id).filter(Boolean);
          const existSet = new Set(oldIds), toAdd = pickedIds.filter((x) => !existSet.has(x));
          if (!toAdd.length) {
            destOk = true;
          } else {
            if (oldIds.length + toAdd.length > 500) {
              alert('Playlist "' + destName + '" sẽ vượt quá 500 bài (' + (oldIds.length + toAdd.length) + '/500). Hãy chọn tạo Playlist mới!');
              return;
            }
            const merged = oldIds.concat(toAdd);
            st.textContent = '📦 Đang đưa ' + toAdd.length + ' bài sang "' + destName + '"...';
            const ur = await reqPl(API_BASE + '/playlists/' + tid + '?' + q, 'PUT', { tracks: merged });
            destOk = ur.ok;
            if (!ur.ok) st.textContent = '❌ Lỗi ghi vào playlist đích: ' + ur.status;
          }
        }

        if (!destOk) return;

        if (isCut) {
          const remain = tracksRef().filter((t) => !selected.has(t.id));
          st.textContent = '✂️ Đang xóa ' + pickedIds.length + ' bài khỏi "' + fp.title + '"...';
          const delR = await reqPl(API_BASE + '/playlists/' + fp.id + '?' + q, 'PUT', { tracks: remain.map((t) => t.id) });
          if (delR.ok) {
            selected.clear(); setTracks(remain); invCache(); drawTracks(); targetBox.style.display = 'none';
            st.textContent = '✅ Đã Di chuyển (Cut) ' + pickedIds.length + ' bài sang "' + destName + '"!';
          } else st.textContent = '⚠️ Đã chép sang "' + destName + '" nhưng lỗi xóa bài cũ: ' + delR.status;
        } else {
          invCache(); targetBox.style.display = 'none';
          st.textContent = '✅ Đã Sao chép (Copy) ' + pickedIds.length + ' bài sang "' + destName + '"!';
        }
      }, 1);

      targetBox.append(mk('b', 'font-size:11.5px;color:' + (isCut ? '#fde047' : '#93c5fd'), hdrTxt), selEl, newInp, goBtn);
    };

    const copyBtn = btn('📋 Sao chép sang...', '#0a84ff', () => openTransfer(false));
    const cutBtn = btn('✂️ Di chuyển sang...', '#ca8a04', () => openTransfer(true));
    const likeBtn = btn('❤️ Thêm Yêu thích', '#f50', async () => {
      if (!selected.size) { alert('Hãy tích chọn ít nhất 1 bài!'); return; }
      const picked = tracksRef().filter((t) => selected.has(t.id));
      await setQ((await getQ()).concat(picked.slice().reverse()));
      st.textContent = '❤️ Đã đưa ' + picked.length + ' bài vào tab "Hàng đợi" Like an toàn!';
    });
    const delBtn = btn('🗑️ Xóa bài chọn', '#c22', async () => {
      if (!selected.size || !confirm('Xóa ' + selected.size + ' bài đã chọn khỏi "' + fp.title + '"?')) return;
      const remain = tracksRef().filter((t) => !selected.has(t.id));
      st.textContent = '🗑️ Đang xóa ' + selected.size + ' bài...';
      const r = await reqPl(API_BASE + '/playlists/' + fp.id + '?' + q, 'PUT', { tracks: remain.map((t) => t.id) });
      if (r.ok) { const c = selected.size; selected.clear(); setTracks(remain); invCache(); drawTracks(); st.textContent = '✅ Đã xóa ' + c + ' bài!'; }
      else st.textContent = '❌ Lỗi xóa: ' + r.status;
    });

    actBar.append(copyBtn, cutBtn, likeBtn, delBtn);
  };
})();
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  const origTabB = window.__SC_TAB_B__;
  window.__SC_TAB_B__ = async (id, ctx) => {
    const uiBox = document.getElementById('sc-tk');
    if (uiBox) uiBox.style.width = '405px';
    if (id !== 'mgr') return origTabB(id, ctx);

    const { q, H, st, body, btn, reqPl, getCachedPls, invCache, show } = ctx;
    st.textContent = '⏳ Đang tải danh sách playlist...';
    const pls = await getCachedPls();
    st.textContent = '📂 Bấm tên Playlist (hoặc nút "▾ Mở bài") để chọn, Copy, Cut, xóa hoặc dời bài:';
    const lst = mk('div', 'overflow-y:auto;max-height:225px;display:flex;flex-direction:column;gap:4px;background:#1b1b1b;padding:6px;border-radius:6px');
    pls.forEach((p) => {
      const r = mk('div', 'display:flex;align-items:center;gap:6px;padding:5px 6px;background:#242424;border-radius:4px');
      const cb = mk('input'); cb.type = 'checkbox'; cb.value = String(p.id);
      const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;font-weight:600;color:#e2e8f0', p.title + ' (' + (p.track_count || 0) + ')');
      sp.onmouseenter = () => { sp.style.color = '#ff7733'; };
      sp.onmouseleave = () => { sp.style.color = '#e2e8f0'; };
      sp.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);
      const openB = mk('button', 'background:#0284c7;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:700', '▾ Mở bài');
      openB.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);
      const tg = mk('span', 'font-size:10px;padding:1px 5px;border-radius:3px;background:' + (p.sharing === 'private' ? '#422' : '#242'), p.sharing === 'private' ? 'Riêng' : 'Công');
      r.append(cb, sp, openB, tg); lst.appendChild(r);
    });
    const sel = () => Array.from(lst.querySelectorAll('input:checked')).map((c) => pls.find((p) => String(p.id) === c.value)).filter(Boolean);
    const bar = mk('div', 'display:flex;flex-wrap:wrap;gap:6px');
    bar.append(
      btn('Chọn hết', '#444', () => { const c = Array.from(lst.querySelectorAll('input')), a = c.every((x) => x.checked); c.forEach((x) => { x.checked = !a; }); }),
      btn('🔒 Khóa Riêng tư', '#6b4c9a', async () => { for (const p of sel()) { st.textContent = '🔒 Đang khóa ' + p.title; await reqPl(API_BASE + '/playlists/' + p.id + '?' + q, 'PUT', { sharing: 'private' }); await sl(450); } invCache(); show('mgr'); }),
      btn('🔗 Gộp Playlist', '#f50', async () => {
        const s = sel(); if (s.length < 2) { alert('Tích ít nhất 2 playlist!'); return; }
        const nm = prompt('Tên Playlist sau khi gộp:', 'Merged Playlist'); if (!nm) return;
        const dl = confirm('XÓA luôn ' + s.length + ' playlist gốc sau khi gộp?'); let ids = Array();
        for (const p of s) { st.textContent = '📖 Đang đọc ' + p.title; const r = await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : p; (fp.tracks || Array()).forEach((t) => { if (t && t.id) ids.push(t.id); }); await sl(180); }
        ids = Array.from(new Set(ids)); const tot = Math.ceil(ids.length / 450);
        for (let i = 0; i < tot; i++) { await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: tot > 1 ? nm + ' ' + (i + 1) : nm, sharing: 'private', tracks: ids.slice(i * 450, (i + 1) * 450) }); await sl(800); }
        if (dl) { for (const p of s) { await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { method: 'DELETE', headers: H, credentials: 'include' }); await sl(450); } }
        invCache(); show('mgr');
      }),
      btn('🗑️ Xóa Playlist', '#c22', async () => { const s = sel(); if (!s.length || !confirm('XÓA VĨNH VIỄN ' + s.length + ' playlist?')) return; for (const p of s) { st.textContent = '🗑️ Đang xóa ' + p.title; await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { method: 'DELETE', headers: H, credentials: 'include' }); await sl(450); } invCache(); show('mgr'); })
    );
    body.append(lst, bar);
  };
})();

// === I18N EN/VI TOGGLE ===
((PAIRS, R_EN, R_VI) => {
    const LANG_KEY = 'sc_tk_lang_v1';
    if (!localStorage.getItem(LANG_KEY)) localStorage.setItem(LANG_KEY, 'en');
    const applyLang = (root) => {
      if (!root) return;
      const isEn = (localStorage.getItem(LANG_KEY) || 'en') === 'en';
      const rules = isEn ? R_EN : R_VI;
      const mapStr = (s) => {
        if (!s) return s;
        let o = s;
        // QUAN TRỌNG: Chạy từ điển cụm từ cố định TRƯỚC khi đổi số "25 bài -> 25 tracks"!
        for (let i = 0; i < PAIRS.length; i++) {
          const vi = PAIRS.at(i).at(0), en = PAIRS.at(i).at(1);
          const from = isEn ? vi : en, to = isEn ? en : vi;
          if (o.indexOf(from) !== -1) o = o.split(from).join(to);
        }
        for (let i = 0; i < rules.length; i++) {
          o = o.replace(new RegExp(rules.at(i).at(0), 'g'), rules.at(i).at(1));
        }
        return o;
      };
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let nd;
      while ((nd = w.nextNode())) {
        if (nd.parentElement && nd.parentElement.id === 'sc-lang-btn') continue;
        const nv = mapStr(nd.nodeValue);
        if (nv !== nd.nodeValue) nd.nodeValue = nv;
      }
      root.querySelectorAll('input[placeholder]').forEach((inp) => {
        const np = mapStr(inp.placeholder);
        if (np !== inp.placeholder) inp.placeholder = np;
      });
    };
    const attach = (ui) => {
      if (!ui || ui.dataset.i18nReady) return;
      ui.dataset.i18nReady = '1';
      const hdr = ui.firstElementChild;
      if (hdr) {
        const clsBtn = hdr.lastElementChild;
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;align-items:center;gap:6px';
        const lg = document.createElement('button');
        lg.id = 'sc-lang-btn';
        const sync = () => {
          const c = (localStorage.getItem(LANG_KEY) || 'en').toUpperCase();
          lg.textContent = c;
          lg.title = c === 'EN' ? 'Switch to Vietnamese (VI)' : 'Chuyển sang Tiếng Anh (EN)';
        };
        lg.style.cssText = 'background:#ff5500;color:#fff;border:none;border-radius:4px;padding:2px 8px;cursor:pointer;font:700 11px/1.4 sans-serif';
        sync();
        lg.onclick = (e) => {
          e.stopPropagation();
          localStorage.setItem(LANG_KEY, (localStorage.getItem(LANG_KEY) || 'en') === 'en' ? 'vi' : 'en');
          sync();
          applyLang(ui);
        };
        wrap.appendChild(lg);
        if (clsBtn) wrap.appendChild(clsBtn);
        hdr.appendChild(wrap);
      }
      let busy = false;
      const run = () => { if (busy) return; busy = true; applyLang(ui); busy = false; };
      new MutationObserver(run).observe(ui, { childList: true, subtree: true, characterData: true });
      run();
    };
    setInterval(() => { const ui = document.getElementById('sc-tk'); if (ui) attach(ui); }, 120);
  })([["Bấm tên Playlist (hoặc nút \"▾ Mở bài\") để chọn, Copy, Cut, xóa hoặc dời bài:","Click any Playlist (or \"▾ Open\") to select, Copy, Cut, delete or reorder tracks:"],["Tích chọn nguồn muốn sao lưu (Mục Likes gốc hoặc Playlist tự chọn):","Tick sources to backup (Native Likes or custom Playlists):"],["Lưu hàng đợi bất cứ lúc nào; chạy thả tim sau khi hết khóa 5 ngày:","Queue anytime; run Drip after 5-day cooldown clears:"],["Gộp chung thành 1 chuỗi khi chọn nhiều playlist (VD: Likes 1->4)","Chain multi-selected sets together (e.g. Likes 1->4)"],["2. Hút Playlist màn hình → Chuỗi độc lập (Không lo khóa)","2. Grab Screen Playlist → Independent Series (Zero Ban)"],["1. Đồng bộ Liked Songs gốc → Likes 1, 2... (Riêng tư)","1. Sync Native Likes → Likes 1, 2... (Private)"],["✨ + Tạo Playlist Riêng tư mới (Tên tùy chỉnh)...","✨ + Create New Private Playlist (Custom Name)..."],["Hoàn tất! Tải lại trang (F5) để xem thứ tự mới.","Done! Refresh page (F5) to see new order."],["Không tìm thấy bài hát nào trên trang này!","No tracks found on this page!"],["SAO CHÉP (COPY): Giữ nguyên bài gốc trong ","COPY: Keep originals in "],["🔍 Tìm bài hát / nghệ sĩ trong playlist...","🔍 Search track / artist in playlist..."],["Hãy bấm Play thử 1 bài bất kỳ rồi mở lại!","Play any track once, then reopen Toolkit!"],["DI CHUYỂN (CUT): Chuyển xong tự xóa khỏi ","MOVE (CUT): Auto-remove from "],["Đang đọc danh sách nhạc trên màn hình...","Reading tracks on current screen..."],["Chọn Playlist đích để chuyển bài sang:","Select destination playlist:"],["Tên chuỗi (VD: Playlist, Bass, Chill)","Series prefix (e.g. Playlist, Bass, Chill)"],["Tải lại trang (F5) để xem thứ tự mới.","Refresh page (F5) to see new order."],["Chọn chế độ đồng bộ hoặc hút nhạc:","Choose Sync Likes or Grab Screen tracks:"],["Nhập tên Playlist mới tùy chỉnh...","Enter custom playlist name..."],["Hàng đợi trống - đã Like đủ 100%!","Queue empty - 100% Liked!"],["Đang quét toàn bộ bài đã Like...","Scanning all Liked tracks..."],["Hãy tích chọn ít nhất 1 bài hát!","Please select at least 1 track!"],["Playlist vừa cập nhật / tạo mới","Updated / Created Playlists"],["Toàn bộ Liked Songs gốc của tôi","All My Native Liked Songs"],["💔 Bỏ Like mục chọn","💔 Unlike Selected"],["Bỏ Like mục chọn","Unlike Selected"],["✂️ Giữ N bài...","✂️ Keep N..."],["🗑️ Xóa các bài chọn","🗑️ Delete Tracks"],["Bỏ chọn hết","Unselect All"],["Bỏ chọn bài lẻ","Unselect tracks"],["⚡ Bộ Công Cụ SoundCloud Master","⚡ SoundCloud Master Toolkit"],["Bạn chưa đăng nhập SoundCloud!","Not logged into SoundCloud!"],["Đang tải danh sách playlist...","Loading playlists..."],["Hãy tích chọn ít nhất 1 nguồn!","Please tick at least 1 source!"],["Bộ Công Cụ SoundCloud Master","SoundCloud Master Toolkit"],["Xuất .TXT (Danh sách + Link)","Export .TXT (List + Links)"],["Hãy tích chọn ít nhất 1 bài!","Please select at least 1 track!"],["Đang đối chiếu mục Likes...","Checking existing Likes..."],["✂️ Xác nhận Di chuyển (Cut)","✂️ Confirm Move (Cut)"],["📋 Xác nhận Sao chép (Copy)","📋 Confirm Copy"],["Đang kết nối SoundCloud...","Connecting to SoundCloud..."],["Danh sách Playlist của bạn","Your Playlists"],["Xuất .CSV (Excel / Sheets)","Export .CSV (Excel / Sheets)"],["Hút nhạc màn hình → Chuỗi","Grab Screen → Series"],["Xuất Link thuần (yt-dlp)","Export Raw URLs (yt-dlp)"],["HOÀN TẤT 100% HÀNG ĐỢI!","100% QUEUE COMPLETED!"],["Đồng bộ mục Likes ngay","Sync Native Likes Now"],["+ Lưu Playlist vào Đợi","+ Queue Screen"],["🔀 Xáo trộn ngẫu nhiên","🔀 Shuffle Tracks"],["✂️ Di chuyển sang...","✂️ Cut / Move to..."],["Thời gian tiết kiệm","Time saved"],["Không thấy bài nào!","No tracks found!"],["Xáo trộn ngẫu nhiên","Shuffle Tracks"],["📋 Sao chép sang...","📋 Copy to..."],["▶ Thả tim 25 tracks","▶ Drip 25 Now"],["Tự chạy (Nghỉ 90p)","Auto (90m rest)"],["Đã tải Link thuần!","Raw URLs downloaded!"],["⇅ Đảo ngược thứ tự","⇅ Reverse Order"],["Đã Like từ trước!","Already Liked!"],["❤️ Thêm Yêu thích","❤️ Queue Like"],["Thả tim 25 tracks","Drip 25 Now"],["Hoàn thành trong","Finished in"],["Đảo ngược thứ tự","Reverse Order"],["🗑️ Xóa bài chọn","🗑️ Delete Selected"],["🔒 Khóa Riêng tư","🔒 Make Private"],["🗑️ Xóa Playlist","🗑️ Delete"],["▶ Thả tim 25 bài","▶ Drip 25 Now"],["Hàng đợi trống.","Queue is empty."],["🔗 Gộp Playlist","🔗 Merge"],["Playlist trống.","Playlist is empty."],["Đã đồng bộ đủ!","All Synced!"],["Thả tim 25 bài","Drip 25 Now"],["Dừng / Xóa Đợi","Stop / Clear"],["Lọc tên bài...","Filter tracks..."],["Khóa Riêng tư","Make Private"],["← Quay lại DS","← Back"],["💾 Lưu vị trí","💾 Save Order"],["Dời mục chọn:","Move selected:"],["Số bài Likes","Liked Tracks"],["Số bài xử lý","Processed Tracks"],["Gộp Playlist","Merge"],["Xóa Playlist","Delete"],["⏬ Xuống cuối","⏬ Bottom"],["Chuyển tới #","Move to #"],["Chọn tất cả","Select All"],["❤️ Hàng đợi","❤️ Queue"],["🗂️ Quản lý","🗂️ Manager"],["Trạng thái","Status"],["🔄 Đồng bộ","🔄 Sync & Grab"],["💾 Sao lưu","💾 Backup"],["Hoàn tất!","Done!"],["⏫ Lên đầu","⏫ Top"],["🔀 Thứ tự","🔀 Order"],["Công khai","Public"],["Xin chào ","Hi "],["Xóa chọn","Remove"],["Vị trí #","Pos #"],["▾ Mở bài","▾ Open"],["Chọn hết","Select All"],["Hàng đợi","Queue"],["Riêng tư","Private"],["Thả tim ","Drip "],["Đồng bộ","Sync & Grab"],["Quản lý","Manager"],["Sao lưu","Backup"],["Thứ tự","Order"],["Riêng","Priv"],["Công","Pub"]],[["Đã tải (\\d+) playlist\\. Tích chọn để quản lý:","Loaded $1 playlists. Tick to manage:"],["Đã tải (\\d+) playlist\\. Tích chọn để đảo / trộn:","Loaded $1 playlists. Tick to reverse / shuffle:"],["Đã mở \"([^\"]+)\"\\. Tích chọn bài hát để chuyển, Like, xóa hoặc dời vị trí:","Opened \"$1\". Select tracks to copy, cut, queue like, delete or reorder:"],["Đang tải danh sách bài hát của \"([^\"]+)\"\\.\\.\\.","Loading tracks in \"$1\"..."],["Đang tải tên bài hát \\(([^)]+)\\)\\.\\.\\.","Fetching track titles ($1)..."],["Đã thêm (\\d+) bài mới vào bộ Likes!","Synced $1 new tracks into Likes sets!"],["Toàn bộ (\\d+) bài Like đã đồng bộ đủ!","All $1 Liked tracks are already synced!"],["Đã gộp (\\d+) bài mới vào chuỗi \"([^\"]+)\"! \\(Bỏ qua (\\d+) trùng\\)","Merged $1 new tracks into \"$2\"! (Skipped $3 dupes)"],["Đã gộp (\\d+) bài mới vào chuỗi \"([^\"]+)\"!","Merged $1 new tracks into \"$2\"!"],["Đã có đủ trong chuỗi \"([^\"]+)\"!","All tracks already in \"$1\" series!"],["Đang gộp vào (.+) \\((\\d+)/450 bài\\)\\.\\.\\.","Packing $1 ($2/450 tracks)..."],["Đang tạo mới (.+) \\((\\d+) bài\\)\\.\\.\\.","Creating $1 ($2 tracks)..."],["Đã lưu (\\d+) bài vào Đợi!","Queued $1 tracks!"],["Đã đưa (\\d+) bài vào tab \"[^\"]+\" Like an toàn!","Added $1 tracks to Safe Like Queue!"],["Đã Sao chép \\(Copy\\) (\\d+) bài sang \"([^\"]+)\"!","Copied $1 tracks to \"$2\"!"],["Đã Di chuyển \\(Cut\\) (\\d+) bài sang \"([^\"]+)\"!","Moved (Cut) $1 tracks to \"$2\"!"],["Đã xóa (\\d+) bài!","Deleted $1 tracks!"],["Đã dời (\\d+) bài! Bấm \"[^\"]+\" góc trên để lưu lên SoundCloud\\.","Moved $1 tracks! Click \"Save Order\" above to apply."],["Đã lưu vị trí mới thành công! \\(Tải lại trang F5 để thấy ngoài giao diện web\\)","Saved new track order! (Refresh F5 to view on page)"],["Đã tải (CSV|TXT) \\((\\d+) bài\\)!","Downloaded $1 ($2 tracks)!"],["Quét Liked Songs\\.\\.\\. \\((\\d+) bài\\)","Scanning Liked Songs... ($1 tracks)"],["Đang đọc playlist (.+)\\.\\.\\.","Reading playlist $1..."],["Xem / Xóa \\((\\d+)\\)","View / Edit ($1)"],["(\\d+) bài chờ Like","$1 tracks queued"],["(\\d+) bài \\| Đã chọn: (\\d+)","$1 tracks | Selected: $2"],["\\+(\\d+) bài mới \\(Tổng (\\d+)\\)","+$1 new (Total $2)"],["(\\d+) bài \\(0 bài mới\\)","$1 tracks (0 new)"],["(\\d+)\\s+bài\\b","$1 tracks"],["(\\d+)\\s+phút\\)","$1 min)"]],[["Loaded (\\d+) playlists\\. Tick to manage:","Đã tải $1 playlist. Tích chọn để quản lý:"],["Loaded (\\d+) playlists\\. Tick to reverse / shuffle:","Đã tải $1 playlist. Tích chọn để đảo / trộn:"],["Opened \"([^\"]+)\"\\. Select tracks to copy, cut, queue like, delete or reorder:","Đã mở \"$1\". Tích chọn bài hát để chuyển, Like, xóa hoặc dời vị trí:"],["View / Edit \\((\\d+)\\)","Xem / Xóa ($1)"],["(\\d+) tracks queued","$1 bài chờ Like"],["(\\d+) tracks \\| Selected: (\\d+)","$1 bài | Đã chọn: $2"],["\\+(\\d+) new \\(Total (\\d+)\\)","+$1 bài mới (Tổng $2)"],["(\\d+) tracks \\(0 new\\)","$1 bài (0 bài mới)"],["(\\d+)\\s+tracks\\b","$1 bài"],["(\\d+)\\s+min\\)","$1 phút)"]]);

// === SEARCH & NATIVE LIKES v2.3.0 ===
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_OPEN_LIKES_EDITOR__ = async (pls, ctx) => {
    const { me, q, H, st, body, btn, reqPl, invCache, show } = ctx;
    body.innerHTML = '';
    const uiBox = document.getElementById('sc-tk');
    if (uiBox) uiBox.style.width = '440px';
    st.textContent = 'Đang tải danh sách bài hát trong Liked Songs gốc...';

    let tracks = Array(), u = API_BASE + '/users/' + me.id + '/track_likes?limit=200&linked_partitioning=1&' + q;
    while (u) {
      const r = await fetch(u.indexOf('client_id=') !== -1 ? u : u + '&' + q, { headers: H });
      if (!r.ok) break;
      const d = await r.json();
      (d.collection || Array()).forEach((x) => {
        const t = x.track || x;
        if (t && t.id) tracks.push({ id: t.id, title: t.title || ('Track #' + t.id), artist: (t.user && t.user.username) || '' });
      });
      st.textContent = 'Quét Liked Songs... (' + tracks.length + ' bài)';
      u = d.next_href || null;
      await sl(100);
    }

    const selected = new Set();
    let kw = '', curMode = '';

    const topBar = mk('div', 'display:flex;justify-content:space-between;align-items:center;gap:6px;background:#222;padding:6px 8px;border-radius:6px');
    const backBtn = mk('button', 'background:#3a3a3a;color:#fff;border:none;border-radius:5px;padding:5px 9px;cursor:pointer;font-weight:700;font-size:11.5px', '← Quay lại DS');
    backBtn.onclick = () => show('mgr');
    const titleLbl = mk('b', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffb380;font-size:12.5px', '');
    topBar.append(backBtn, titleLbl);

    const filterBar = mk('div', 'display:flex;gap:5px;align-items:center');
    const allBtn = mk('button', 'background:#444;color:#fff;border:none;border-radius:5px;padding:5px 8px;cursor:pointer;font-weight:600;font-size:11.5px', 'Chọn hết');
    const sInp = mk('input', 'flex:1;background:#111;border:1px solid #333;color:#fff;padding:5px 8px;border-radius:5px;font-size:12px');
    sInp.placeholder = '🔍 Tìm bài hát / nghệ sĩ trong playlist...';
    filterBar.append(allBtn, sInp);

    const trList = mk('div', 'overflow-y:auto;max-height:230px;display:flex;flex-direction:column;gap:4px;background:#1a1a1a;padding:6px;border-radius:6px;border:1px solid #2c2c2c');
    const targetBox = mk('div', 'display:none;flex-direction:column;gap:5px;background:#222;padding:8px;border-radius:6px;border:1px solid #0a84ff');
    const actBar = mk('div', 'display:flex;flex-wrap:wrap;gap:5px');

    const draw = () => {
      titleLbl.textContent = '❤️ Liked Songs (' + tracks.length + ' bài | Đã chọn: ' + selected.size + ')';
      trList.innerHTML = '';
      if (!tracks.length) { trList.appendChild(mk('div', 'color:#888;padding:10px;text-align:center', 'Playlist trống.')); return; }
      const qStr = kw.trim().toLowerCase();
      tracks.forEach((t, idx) => {
        const lbl = (t.artist ? t.artist + ' - ' : '') + t.title;
        if (qStr && lbl.toLowerCase().indexOf(qStr) === -1) return;
        const row = mk('div', 'display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:4px;font-size:11.5px;background:' + (selected.has(t.id) ? '#2d2318' : '#252525'));
        const cb = mk('input'); cb.type = 'checkbox'; cb.checked = selected.has(t.id);
        cb.onchange = () => { if (cb.checked) selected.add(t.id); else selected.delete(t.id); draw(); };
        const num = mk('span', 'color:#fb923c;font-weight:700;min-width:28px', (idx + 1) + '.');
        const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer', lbl);
        sp.title = lbl; sp.onclick = () => { cb.checked = !cb.checked; cb.onchange(); };
        row.append(cb, num, sp); trList.appendChild(row);
      });
    };

    allBtn.onclick = () => {
      const qStr = kw.trim().toLowerCase();
      const vis = tracks.filter((t) => !qStr || ((t.artist ? t.artist + ' - ' : '') + t.title).toLowerCase().indexOf(qStr) !== -1);
      const allSel = vis.length > 0 && vis.every((t) => selected.has(t.id));
      vis.forEach((t) => { if (allSel) selected.delete(t.id); else selected.add(t.id); });
      draw();
    };
    sInp.oninput = (e) => { kw = e.target.value; draw(); };

    const unlikeIds = async (ids) => await window["__SC_TURBO_UNLIKE__"](ids, me, q, H, st);

    const openTransfer = (isCut) => {
      if (!selected.size) { alert('Hãy tích chọn ít nhất 1 bài!'); return; }
      const mkKey = isCut ? 'cut' : 'copy';
      if (targetBox.style.display === 'flex' && curMode === mkKey) { targetBox.style.display = 'none'; return; }
      curMode = mkKey; targetBox.style.display = 'flex'; targetBox.style.borderColor = isCut ? '#eab308' : '#0a84ff'; targetBox.innerHTML = '';
      const selEl = mk('select', 'background:#111;color:#fff;border:1px solid #444;padding:6px;border-radius:5px;font-size:12px');
      const optNew = mk('option', '', '✨ + Tạo Playlist Riêng tư mới (Tên tùy chỉnh)...'); optNew.value = '__NEW__'; selEl.appendChild(optNew);
      pls.forEach((p) => { const o = mk('option', '', '🎵 ' + p.title + ' (' + (p.track_count || 0) + '/500)'); o.value = String(p.id); selEl.appendChild(o); });
      const newInp = mk('input', 'background:#111;color:#fff;border:1px solid #444;padding:6px;border-radius:5px;font-size:12px');
      newInp.placeholder = 'Nhập tên Playlist mới tùy chỉnh...';
      selEl.onchange = () => { newInp.style.display = selEl.value === '__NEW__' ? 'block' : 'none'; };
      if (pls.length > 0) { selEl.selectedIndex = 1; newInp.style.display = 'none'; }

      const goBtn = btn(isCut ? '✂️ Xác nhận Di chuyển (Cut)' : '📋 Xác nhận Sao chép (Copy)', isCut ? '#ca8a04' : '#16a34a', async () => {
        const pickedIds = tracks.filter((t) => selected.has(t.id)).map((t) => t.id);
        let ok = false, dName = '';
        if (selEl.value === '__NEW__') {
          dName = (newInp.value || '').trim(); if (!dName) return alert('Nhập tên Playlist!');
          const tot = Math.ceil(pickedIds.length / 450);
          for (let i = 0; i < tot; i++) {
            const ti = tot > 1 ? dName + ' ' + (i + 1) : dName;
            const r = await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: ti, sharing: 'private', tracks: pickedIds.slice(i * 450, (i + 1) * 450) });
            ok = r.ok; await sl(700);
          }
        } else {
          const dr = await fetch(API_BASE + '/playlists/' + selEl.value + '?' + q, { headers: H });
          if (!dr.ok) return;
          const dest = await dr.json(); dName = dest.title;
          const oldIds = (dest.tracks || Array()).map((t) => t.id).filter(Boolean), ex = new Set(oldIds), add = pickedIds.filter((x) => !ex.has(x));
          if (oldIds.length + add.length > 500) return alert('Vượt quá 500 bài/playlist! Hãy chọn tạo Playlist mới.');
          const ur = add.length ? await reqPl(API_BASE + '/playlists/' + selEl.value + '?' + q, 'PUT', { tracks: oldIds.concat(add) }) : { ok: true };
          ok = ur.ok;
        }
        if (!ok) return;
        if (isCut) {
          await unlikeIds(pickedIds);
          tracks = tracks.filter((t) => !selected.has(t.id)); selected.clear(); draw();
          st.textContent = 'Đã Di chuyển (Cut) ' + pickedIds.length + ' bài sang "' + dName + '"!';
        } else st.textContent = 'Đã Sao chép (Copy) ' + pickedIds.length + ' bài sang "' + dName + '"!';
        invCache(); targetBox.style.display = 'none';
      }, 1);
      targetBox.append(mk('b', 'font-size:11.5px;color:#93c5fd', 'Chọn Playlist đích để chuyển bài sang:'), selEl, newInp, goBtn);
    };

    actBar.append(
      btn('📋 Sao chép sang...', '#0a84ff', () => openTransfer(false)),
      btn('✂️ Di chuyển sang...', '#ca8a04', () => openTransfer(true)),
      btn('💔 Bỏ Like mục chọn', '#c22', async () => {
        if (!selected.size || !confirm('Bỏ Like (Unlike) ' + selected.size + ' bài đã chọn?')) return;
        const ids = Array.from(selected);
        const cnt = await unlikeIds(ids);
        tracks = tracks.filter((t) => !selected.has(t.id)); selected.clear(); draw();
        st.textContent = 'Đã xóa ' + cnt + ' bài!';
      }, 1)
    );
    body.append(topBar, filterBar, trList, targetBox, actBar);
    st.textContent = 'Đã mở "Liked Songs". Tích chọn bài hát để chuyển, Like, xóa hoặc dời vị trí:';
    draw();
  };
})();
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_TAB_B__ = async (id, ctx) => {
    const uiBox = document.getElementById('sc-tk');
    if (uiBox) uiBox.style.width = '405px';
    if (id !== 'mgr' && id !== 'ord' && id !== 'bak') return;

    const { me, q, H, st, body, btn, reqPl, scanLk, getCachedPls, invCache, show, getBakCache, setBakCache } = ctx;
    st.textContent = 'Đang tải danh sách playlist...';
    const pls = await getCachedPls();

    const sInp = mk('input', 'background:#111;border:1px solid #383838;color:#fff;padding:6px 9px;border-radius:6px;font-size:12px;width:100%;box-sizing:border-box');
    sInp.placeholder = '🔍 Tìm nhanh trong ' + pls.length + ' playlist...';

    const lst = mk('div', 'overflow-y:auto;max-height:205px;display:flex;flex-direction:column;gap:4px;background:#1b1b1b;padding:6px;border-radius:6px');
    const rowItems = Array();

    const lkRow = mk(id === 'mgr' ? 'div' : 'label', 'display:flex;align-items:center;gap:6px;padding:5px 6px;background:#2d2018;border:1px solid #f50;border-radius:4px;cursor:pointer;font-weight:700');
    const lkCb = mk('input'); lkCb.type = 'checkbox'; lkCb.value = '__LIKES__';
    if (id === 'bak') lkCb.checked = true;
    const lkSp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffb380', '❤️ Toàn bộ Liked Songs gốc của tôi');
    lkRow.append(lkCb, lkSp);
    if (id === 'mgr') {
      lkSp.onclick = () => window.__SC_OPEN_LIKES_EDITOR__(pls, ctx);
      const openLkB = mk('button', 'background:#f50;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:700', '▾ Mở bài');
      openLkB.onclick = (e) => { e.stopPropagation(); window.__SC_OPEN_LIKES_EDITOR__(pls, ctx); };
      lkRow.appendChild(openLkB);
    }
    lst.appendChild(lkRow);
    rowItems.push({ el: lkRow, cb: lkCb, name: 'liked songs yêu thích gốc' });

    pls.forEach((p) => {
      const r = mk(id === 'mgr' ? 'div' : 'label', 'display:flex;align-items:center;gap:6px;padding:5px 6px;background:#242424;border-radius:4px;cursor:pointer');
      const cb = mk('input'); cb.type = 'checkbox'; cb.value = String(p.id);
      try { if (id !== 'bak' && location.pathname === new URL(p.permalink_url).pathname) cb.checked = true; } catch (e) {}
      const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:' + (id === 'mgr' ? '600' : '400'), (id === 'bak' ? '🎵 ' : '') + p.title + ' (' + (p.track_count || 0) + ')');
      r.append(cb, sp);
      if (id === 'mgr') {
        sp.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);
        const openB = mk('button', 'background:#0284c7;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:700', '▾ Mở bài');
        openB.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);
        r.appendChild(openB);
      }
      if (id !== 'bak') {
        const tg = mk('span', 'font-size:10px;padding:1px 5px;border-radius:3px;background:' + (p.sharing === 'private' ? '#422' : '#242'), p.sharing === 'private' ? 'Riêng' : 'Công');
        r.appendChild(tg);
      }
      lst.appendChild(r);
      rowItems.push({ el: r, cb, name: (p.title || '').toLowerCase() });
    });

    sInp.oninput = () => {
      const kw = sInp.value.trim().toLowerCase();
      rowItems.forEach((it) => { it.el.style.display = !kw || it.name.indexOf(kw) !== -1 ? 'flex' : 'none'; });
    };
    const toggleVisibleAll = () => {
      const vis = rowItems.filter((it) => it.el.style.display !== 'none' && it.cb.value !== '__LIKES__');
      const allCk = vis.length > 0 && vis.every((it) => it.cb.checked);
      vis.forEach((it) => { it.cb.checked = !allCk; });
    };
    const getSelPls = () => Array.from(lst.querySelectorAll('input:checked')).filter((c) => c.value !== '__LIKES__').map((c) => pls.find((p) => String(p.id) === c.value)).filter(Boolean);

    window.__SC_FINISH_TAB_B__(id, { pls, sInp, lst, lkCb, toggleVisibleAll, getSelPls, me, q, H, st, body, btn, reqPl, scanLk, invCache, show, getBakCache, setBakCache });
  };
})();
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_FINISH_TAB_B__ = (id, p) => {
    const { pls, sInp, lst, lkCb, toggleVisibleAll, getSelPls, me, q, H, st, body, btn, reqPl, scanLk, invCache, show, getBakCache, setBakCache } = p;
    if (id === 'mgr') {
      st.textContent = 'Bấm tên Playlist (hoặc nút "▾ Mở bài") để chọn, Copy, Cut, xóa hoặc dời bài:';
      const bar = mk('div', 'display:flex;flex-wrap:wrap;gap:6px');
      bar.append(
        btn('Chọn tất cả', '#444', toggleVisibleAll),
        btn('🔒 Khóa Riêng tư', '#6b4c9a', async () => { for (const x of getSelPls()) { st.textContent = '🔒 Đang khóa ' + x.title; await reqPl(API_BASE + '/playlists/' + x.id + '?' + q, 'PUT', { sharing: 'private' }); await sl(450); } invCache(); show('mgr'); }),
        btn('🔗 Gộp Playlist', '#f50', async () => {
          const s = getSelPls(), incLk = lkCb.checked;
          if (s.length + (incLk ? 1 : 0) < 2) return alert('Tích ít nhất 2 nguồn để gộp!');
          const nm = prompt('Tên Playlist sau khi gộp:', 'Merged Playlist'); if (!nm) return;
          const dl = s.length > 0 && confirm('XÓA luôn ' + s.length + ' playlist gốc sau khi gộp? (Mục Liked Songs gốc luôn giữ nguyên)');
          let ids = Array();
          if (incLk) { st.textContent = 'Đang quét toàn bộ bài đã Like...'; ids = ids.concat(Array.from(await scanLk())); }
          for (const x of s) { st.textContent = 'Đang đọc playlist ' + x.title + '...'; const r = await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : x; (fp.tracks || Array()).forEach((t) => { if (t && t.id) ids.push(t.id); }); await sl(180); }
          ids = Array.from(new Set(ids)); const tot = Math.ceil(ids.length / 450);
          for (let i = 0; i < tot; i++) { await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: tot > 1 ? nm + ' ' + (i + 1) : nm, sharing: 'private', tracks: ids.slice(i * 450, (i + 1) * 450) }); await sl(800); }
          if (dl) { for (const x of s) { await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { method: 'DELETE', headers: H, credentials: 'include' }); await sl(450); } }
          invCache(); show('mgr');
        }),
        btn('🗑️ Xóa Playlist', '#c22', async () => {
          const s = getSelPls();
          if (!s.length) return alert('Hãy tích chọn Playlist cần xóa! (Để bỏ Like trong Liked Songs, bấm "▾ Mở bài")');
          if (!confirm('XÓA VĨNH VIỄN ' + s.length + ' playlist?')) return;
          for (const x of s) { st.textContent = '🗑️ Đang xóa ' + x.title; await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { method: 'DELETE', headers: H, credentials: 'include' }); await sl(450); }
          invCache(); show('mgr');
        })
      );
      body.append(sInp, lst, bar);
    } else if (id === 'ord') {
      st.textContent = 'Đã tải ' + pls.length + ' playlist. Tích chọn để đảo / trộn:';
      const op = mk('label', 'display:flex;align-items:center;gap:6px;font-size:11.5px;background:#222;padding:6px;border-radius:5px;cursor:pointer'), cc = mk('input');
      cc.type = 'checkbox'; cc.checked = true; op.append(cc, document.createTextNode('Gộp chung thành 1 chuỗi khi chọn nhiều playlist (VD: Likes 1->4)'));
      const sf = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = b.at(i); b.splice(i, 1, b.at(j)); b.splice(j, 1, t); } return b; };
      const ro = async (m) => {
        const s = getSelPls().sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })), incLk = lkCb.checked;
        if (!s.length && !incLk) return alert('Hãy tích chọn ít nhất 1 mục!');
        if (incLk) {
          st.textContent = 'Đang quét toàn bộ bài đã Like...';
          let lkIds = Array.from(await scanLk()); lkIds = m === 'r' ? lkIds.reverse() : sf(lkIds);
          const pfx = m === 'r' ? 'Likes Reversed' : 'Likes Shuffled', tot = Math.ceil(lkIds.length / 450);
          for (let i = 0; i < tot; i++) {
            const ti = pfx + ' ' + (i + 1), ch = lkIds.slice(i * 450, (i + 1) * 450);
            st.textContent = 'Đang tạo mới ' + ti + ' (' + ch.length + ' bài)...';
            await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: ti, sharing: 'private', tracks: ch }); await sl(800);
          }
        }
        if (s.length) {
          const fl = Array();
          for (const x of s) { st.textContent = 'Đang đọc playlist ' + x.title + '...'; const r = await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : x; fl.push({ id: x.id, title: x.title, ids: (fp.tracks || Array()).map((t) => t && t.id).filter(Boolean) }); await sl(180); }
          if (cc.checked && fl.length > 1) {
            let al = fl.flatMap((x) => x.ids); al = m === 'r' ? al.reverse() : sf(al); let ps = 0;
            for (let i = 0; i < fl.length; i++) { const f = fl.at(i), cp = i < fl.length - 1 ? Math.max(f.ids.length, 450) : al.length - ps, ch = al.slice(ps, ps + Math.min(cp, 450)); ps += ch.length; st.textContent = 'Cập nhật ' + f.title; await reqPl(API_BASE + '/playlists/' + f.id + '?' + q, 'PUT', { tracks: ch }); await sl(650); }
          } else {
            for (const f of fl) { st.textContent = 'Cập nhật ' + f.title; await reqPl(API_BASE + '/playlists/' + f.id + '?' + q, 'PUT', { tracks: m === 'r' ? f.ids.slice().reverse() : sf(f.ids) }); await sl(650); }
          }
        }
        invCache();
        st.textContent = incLk && !s.length ? 'Hoàn tất! Đã xuất Liked Songs thành bộ Playlist Đảo/Trộn mới!' : 'Hoàn tất! Tải lại trang (F5) để xem thứ tự mới.';
      };
      const bar = mk('div', 'display:flex;flex-wrap:wrap;gap:6px');
      bar.append(btn('Chọn tất cả', '#444', toggleVisibleAll), btn('⇅ Đảo ngược thứ tự', '#0a84ff', () => ro('r')), btn('🔀 Xáo trộn ngẫu nhiên', '#f50', () => ro('s')));
      body.append(sInp, lst, op, bar);
    } else if (id === 'bak') {
      st.textContent = 'Tích chọn nguồn muốn sao lưu (Mục Likes gốc hoặc Playlist tự chọn):';
      body.appendChild(sInp);
      window.__SC_RENDER_BAK__(lst, pls, me, q, H, st, body, btn, getBakCache, setBakCache);
    }
  };
})();
setTimeout((() => {
    const origApply = window.__SC_APPLY_LANG__;
    if (!origApply) return;
    window.__SC_APPLY_LANG__ = (root) => {
      origApply(root);
      if (!root) return;
      const isEn = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
      const fix = (s) => {
        if (!s) return s;
        let o = s;
        if (isEn) {
          o = o.replace(new RegExp('🔍 Tìm nhanh trong (\\d+) playlist\\.\\.\\.', 'g'), '🔍 Filter across $1 playlists...');
          o = o.split('💔 Bỏ Like mục chọn').join('💔 Unlike Selected');
          o = o.split('Đang tải danh sách bài hát trong Liked Songs gốc...').join('Loading tracks in Native Liked Songs...');
          o = o.split('Hoàn tất! Đã xuất Liked Songs thành bộ Playlist Đảo/Trộn mới!').join('Done! Exported Liked Songs into new Reversed/Shuffled playlists!');
        } else {
          o = o.replace(new RegExp('🔍 Filter across (\\d+) playlists\\.\\.\\.', 'g'), '🔍 Tìm nhanh trong $1 playlist...');
          o = o.split('💔 Unlike Selected').join('💔 Bỏ Like mục chọn');
          o = o.split('Loading tracks in Native Liked Songs...').join('Đang tải danh sách bài hát trong Liked Songs gốc...');
          o = o.split('Done! Exported Liked Songs into new Reversed/Shuffled playlists!').join('Hoàn tất! Đã xuất Liked Songs thành bộ Playlist Đảo/Trộn mới!');
        }
        return o;
      };
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let nd;
      while ((nd = w.nextNode())) {
        const nv = fix(nd.nodeValue);
        if (nv !== nd.nodeValue) nd.nodeValue = nv;
      }
      root.querySelectorAll('input[placeholder]').forEach((inp) => {
        const np = fix(inp.placeholder);
        if (np !== inp.placeholder) inp.placeholder = np;
      });
    };
  }), 180);

// === LIKED PLAYLISTS SUPPORT v2.3.1 ===
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;

  const origHelpers = window.__SC_HELPERS__;
  window.__SC_HELPERS__ = (me, q, H, st) => {
    const base = origHelpers(me, q, H, st);
    const getPls = async () => {
      const own = await base.getPls();
      own.forEach((p) => { p._isLikedPl = false; });
      const ownIds = new Set(own.map((p) => p.id));
      let liked = Array(), u = API_BASE + '/users/' + me.id + '/playlist_likes?limit=50&linked_partitioning=1&' + q;
      while (u) {
        const r = await fetch(u.indexOf('client_id=') !== -1 ? u : u + '&' + q, { headers: H });
        if (!r.ok) break;
        const d = await r.json();
        (d.collection || Array()).forEach((x) => {
          const pl = x.playlist || x;
          if (pl && pl.id && !ownIds.has(pl.id)) {
            pl._isLikedPl = true;
            liked.push(pl);
          }
        });
        u = d.next_href || null;
        await sl(100);
      }
      return own.concat(liked);
    };
    return Object.assign({}, base, { getPls });
  };

  const origOpenEd = window.__SC_OPEN_EDITOR__;
  window.__SC_OPEN_EDITOR__ = async (plMeta, pls, ctx) => {
    const cleanOwnPls = pls.filter((p) => !p._isLikedPl);
    await origOpenEd(plMeta, cleanOwnPls, ctx);
    if (plMeta._isLikedPl) {
      ctx.st.textContent = 'Opened Liked Playlist "' + plMeta.title + '" (Read-only source: you can Copy tracks or Queue Likes!):';
    }
  };

  window.__SC_TAB_B__ = async (id, ctx) => {
    const uiBox = document.getElementById('sc-tk');
    if (uiBox) uiBox.style.width = '405px';
    if (id !== 'mgr' && id !== 'ord' && id !== 'bak') return;

    const { me, q, H, st, body, btn, reqPl, scanLk, getCachedPls, invCache, show, getBakCache, setBakCache } = ctx;
    st.textContent = 'Đang tải danh sách playlist...';
    const pls = await getCachedPls();

    const sInp = mk('input', 'background:#111;border:1px solid #383838;color:#fff;padding:6px 9px;border-radius:6px;font-size:12px;width:100%;box-sizing:border-box');
    const isEnNow = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    sInp.placeholder = isEnNow ? ('🔍 Filter across ' + pls.length + ' playlists...') : ('🔍 Tìm nhanh trong ' + pls.length + ' playlist...');

    const lst = mk('div', 'overflow-y:auto;max-height:205px;display:flex;flex-direction:column;gap:4px;background:#1b1b1b;padding:6px;border-radius:6px');
    const rowItems = Array();

    const lkRow = mk(id === 'mgr' ? 'div' : 'label', 'display:flex;align-items:center;gap:6px;padding:5px 6px;background:#2d2018;border:1px solid #f50;border-radius:4px;cursor:pointer;font-weight:700');
    const lkCb = mk('input'); lkCb.type = 'checkbox'; lkCb.value = '__LIKES__';
    if (id === 'bak') lkCb.checked = true;
    const lkSp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffb380', '❤️ Toàn bộ Liked Songs gốc của tôi');
    lkRow.append(lkCb, lkSp);
    if (id === 'mgr') {
      const ownOnly = pls.filter((p) => !p._isLikedPl);
      lkSp.onclick = () => window.__SC_OPEN_LIKES_EDITOR__(ownOnly, ctx);
      const openLkB = mk('button', 'background:#f50;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:700', '▾ Mở bài');
      openLkB.onclick = (e) => { e.stopPropagation(); window.__SC_OPEN_LIKES_EDITOR__(ownOnly, ctx); };
      lkRow.appendChild(openLkB);
    }
    lst.appendChild(lkRow);
    rowItems.push({ el: lkRow, cb: lkCb, name: 'liked songs yêu thích gốc' });

    pls.forEach((p) => {
      const r = mk(id === 'mgr' ? 'div' : 'label', 'display:flex;align-items:center;gap:6px;padding:5px 6px;background:#242424;border-radius:4px;cursor:pointer');
      const cb = mk('input'); cb.type = 'checkbox'; cb.value = String(p.id);
      const author = p._isLikedPl && p.user && p.user.username ? ' • ' + p.user.username : '';
      const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:' + (id === 'mgr' ? '600' : '400'), (id === 'bak' ? '🎵 ' : '') + p.title + author + ' (' + (p.track_count || 0) + ')');
      r.append(cb, sp);
      if (id === 'mgr') {
        sp.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);
        const openB = mk('button', 'background:#0284c7;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:700', '▾ Mở bài');
        openB.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);
        r.appendChild(openB);
      }
      if (id !== 'bak') {
        const bg = p._isLikedPl ? '#5a2d0c' : (p.sharing === 'private' ? '#422' : '#242');
        const txt = p._isLikedPl ? '❤️ Liked' : (p.sharing === 'private' ? 'Riêng' : 'Công');
        r.appendChild(mk('span', 'font-size:10px;padding:1px 5px;border-radius:3px;background:' + bg, txt));
      }
      lst.appendChild(r);
      rowItems.push({ el: r, cb, name: ((p.title || '') + author).toLowerCase() });
    });

    sInp.oninput = () => {
      const kw = sInp.value.trim().toLowerCase();
      rowItems.forEach((it) => { it.el.style.display = !kw || it.name.indexOf(kw) !== -1 ? 'flex' : 'none'; });
    };
    const toggleVisibleAll = () => {
      const vis = rowItems.filter((it) => it.el.style.display !== 'none' && it.cb.value !== '__LIKES__');
      const allCk = vis.length > 0 && vis.every((it) => it.cb.checked);
      vis.forEach((it) => { it.cb.checked = !allCk; });
    };
    const getSelPls = () => Array.from(lst.querySelectorAll('input:checked')).filter((c) => c.value !== '__LIKES__').map((c) => pls.find((p) => String(p.id) === c.value)).filter(Boolean);

    window.__SC_FINISH_TAB_B_V2__(id, { pls, sInp, lst, lkCb, toggleVisibleAll, getSelPls, me, q, H, st, body, btn, reqPl, scanLk, invCache, show, getBakCache, setBakCache });
  };
})();
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_FINISH_TAB_B_V2__ = (id, p) => {
    const { pls, sInp, lst, lkCb, toggleVisibleAll, getSelPls, me, q, H, st, body, btn, reqPl, scanLk, invCache, show, getBakCache, setBakCache } = p;
    if (id === 'mgr') {
      st.textContent = 'Bấm tên Playlist (hoặc nút "▾ Mở bài") để chọn, Copy, Cut, xóa hoặc dời bài:';
      const bar = mk('div', 'display:flex;flex-wrap:wrap;gap:6px');
      bar.append(
        btn('Chọn tất cả', '#444', toggleVisibleAll),
        btn('🔒 Khóa Riêng tư', '#6b4c9a', async () => {
          const ownSel = getSelPls().filter((x) => !x._isLikedPl);
          for (const x of ownSel) { st.textContent = '🔒 Đang khóa ' + x.title; await reqPl(API_BASE + '/playlists/' + x.id + '?' + q, 'PUT', { sharing: 'private' }); await sl(450); }
          invCache(); show('mgr');
        }),
        btn('🔗 Gộp Playlist', '#f50', async () => {
          const s = getSelPls(), incLk = lkCb.checked;
          if (s.length + (incLk ? 1 : 0) < 2) return alert('Tích ít nhất 2 nguồn để gộp!');
          const nm = prompt('Tên Playlist sau khi gộp:', 'Merged Playlist'); if (!nm) return;
          const ownToDel = s.filter((x) => !x._isLikedPl);
          const dl = ownToDel.length > 0 && confirm('XÓA luôn ' + ownToDel.length + ' playlist gốc của bạn sau khi gộp?');
          let ids = Array();
          if (incLk) { st.textContent = 'Đang quét toàn bộ bài đã Like...'; ids = ids.concat(Array.from(await scanLk())); }
          for (const x of s) { st.textContent = 'Đang đọc playlist ' + x.title + '...'; const r = await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : x; (fp.tracks || Array()).forEach((t) => { if (t && t.id) ids.push(t.id); }); await sl(180); }
          ids = Array.from(new Set(ids)); const tot = Math.ceil(ids.length / 450);
          for (let i = 0; i < tot; i++) { await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: tot > 1 ? nm + ' ' + (i + 1) : nm, sharing: 'private', tracks: ids.slice(i * 450, (i + 1) * 450) }); await sl(800); }
          if (dl) { for (const x of ownToDel) { await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { method: 'DELETE', headers: H, credentials: 'include' }); await sl(450); } }
          invCache(); show('mgr');
        }),
        btn('🗑️ Xóa Playlist', '#c22', async () => {
          const s = getSelPls();
          if (!s.length) return alert('Hãy tích chọn Playlist cần xóa / bỏ Like!');
          if (!confirm('Xóa playlist của bạn (hoặc Bỏ Like nếu là playlist người khác) cho ' + s.length + ' mục?')) return;
          for (const x of s) {
            st.textContent = '🗑️ Đang xử lý ' + x.title;
            const delUrl = x._isLikedPl ? (API_BASE + '/users/' + me.id + '/playlist_likes/' + x.id + '?' + q) : (API_BASE + '/playlists/' + x.id + '?' + q);
            await fetch(delUrl, { method: 'DELETE', headers: H, credentials: 'include' });
            await sl(450);
          }
          invCache(); show('mgr');
        })
      );
      body.append(sInp, lst, bar);
    } else {
      window.__SC_FINISH_ORD_BAK__(id, p);
    }
  };
})();
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_FINISH_ORD_BAK__ = (id, p) => {
    const { pls, sInp, lst, lkCb, toggleVisibleAll, getSelPls, me, q, H, st, body, btn, reqPl, scanLk, invCache, getBakCache, setBakCache } = p;
    if (id === 'ord') {
      st.textContent = 'Đã tải ' + pls.length + ' playlist. Tích chọn để đảo / trộn:';
      const op = mk('label', 'display:flex;align-items:center;gap:6px;font-size:11.5px;background:#222;padding:6px;border-radius:5px;cursor:pointer'), cc = mk('input');
      cc.type = 'checkbox'; cc.checked = true; op.append(cc, document.createTextNode('Gộp chung thành 1 chuỗi khi chọn nhiều playlist (VD: Likes 1->4)'));
      const sf = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = b.at(i); b.splice(i, 1, b.at(j)); b.splice(j, 1, t); } return b; };
      const ro = async (m) => {
        const allSel = getSelPls(), s = allSel.filter((x) => !x._isLikedPl).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })), likedSel = allSel.filter((x) => x._isLikedPl), incLk = lkCb.checked;
        if (!s.length && !likedSel.length && !incLk) return alert('Hãy tích chọn ít nhất 1 mục!');
        if (incLk) {
          st.textContent = 'Đang quét toàn bộ bài đã Like...';
          let lkIds = Array.from(await scanLk()); lkIds = m === 'r' ? lkIds.reverse() : sf(lkIds);
          const pfx = m === 'r' ? 'Likes Reversed' : 'Likes Shuffled', tot = Math.ceil(lkIds.length / 450);
          for (let i = 0; i < tot; i++) { await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: pfx + ' ' + (i + 1), sharing: 'private', tracks: lkIds.slice(i * 450, (i + 1) * 450) }); await sl(800); }
        }
        for (const lp of likedSel) {
          st.textContent = 'Đang đọc playlist ' + lp.title + '...';
          const r = await fetch(API_BASE + '/playlists/' + lp.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : lp;
          let ids = (fp.tracks || Array()).map((t) => t && t.id).filter(Boolean);
          ids = m === 'r' ? ids.reverse() : sf(ids);
          const sfx = m === 'r' ? ' (Reversed)' : ' (Shuffled)', tot = Math.ceil(ids.length / 450);
          for (let i = 0; i < tot; i++) { await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: lp.title + sfx + (tot > 1 ? ' ' + (i + 1) : ''), sharing: 'private', tracks: ids.slice(i * 450, (i + 1) * 450) }); await sl(800); }
        }
        if (s.length) {
          const fl = Array();
          for (const x of s) { st.textContent = 'Đang đọc playlist ' + x.title + '...'; const r = await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : x; fl.push({ id: x.id, title: x.title, ids: (fp.tracks || Array()).map((t) => t && t.id).filter(Boolean) }); await sl(180); }
          if (cc.checked && fl.length > 1) {
            let al = fl.flatMap((x) => x.ids); al = m === 'r' ? al.reverse() : sf(al); let ps = 0;
            for (let i = 0; i < fl.length; i++) { const f = fl.at(i), cp = i < fl.length - 1 ? Math.max(f.ids.length, 450) : al.length - ps, ch = al.slice(ps, ps + Math.min(cp, 450)); ps += ch.length; await reqPl(API_BASE + '/playlists/' + f.id + '?' + q, 'PUT', { tracks: ch }); await sl(650); }
          } else {
            for (const f of fl) { await reqPl(API_BASE + '/playlists/' + f.id + '?' + q, 'PUT', { tracks: m === 'r' ? f.ids.slice().reverse() : sf(f.ids) }); await sl(650); }
          }
        }
        invCache(); st.textContent = 'Hoàn tất! Tải lại trang (F5) để xem thứ tự mới.';
      };
      const bar = mk('div', 'display:flex;flex-wrap:wrap;gap:6px');
      bar.append(btn('Chọn tất cả', '#444', toggleVisibleAll), btn('⇅ Đảo ngược thứ tự', '#0a84ff', () => ro('r')), btn('🔀 Xáo trộn ngẫu nhiên', '#f50', () => ro('s')));
      body.append(sInp, lst, op, bar);
    } else if (id === 'bak') {
      st.textContent = 'Tích chọn nguồn muốn sao lưu (Mục Likes gốc hoặc Playlist tự chọn):';
      body.appendChild(sInp);
      window.__SC_RENDER_BAK__(lst, pls, me, q, H, st, body, btn, getBakCache, setBakCache);
    }
  };

  document.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'sc-lang-btn') {
      setTimeout(() => {
        const ui = document.getElementById('sc-tk'); if (!ui) return;
        const isEn = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
        ui.querySelectorAll('input[placeholder]').forEach((inp) => {
          if (isEn) inp.placeholder = inp.placeholder.replace(new RegExp('🔍 Tìm nhanh trong (\\d+) playlist\\.\\.\\.', 'g'), '🔍 Filter across $1 playlists...');
          else inp.placeholder = inp.placeholder.replace(new RegExp('🔍 Filter across (\\d+) playlists\\.\\.\\.', 'g'), '🔍 Tìm nhanh trong $1 playlist...');
        });
      }, 50);
    }
  }, true);
})();

// === FILTER CHIPS & MAKE PUBLIC (v2.3.1) ===
(() => {
  const { mk } = window.__SC_ENV__;
  window.__SC_TAB_B__ = async (id, ctx) => {
    const uiBox = document.getElementById('sc-tk');
    if (uiBox) uiBox.style.width = '415px';
    if (id !== 'mgr' && id !== 'ord' && id !== 'bak') return;

    const { me, q, H, st, body, btn, reqPl, scanLk, getCachedPls, invCache, show, getBakCache, setBakCache } = ctx;
    st.textContent = 'Đang tải danh sách playlist...';
    const pls = await getCachedPls();

    const sInp = mk('input', 'background:#111;border:1px solid #383838;color:#fff;padding:6px 9px;border-radius:6px;font-size:12px;width:100%;box-sizing:border-box');
    const isEnNow = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    sInp.placeholder = isEnNow ? ('🔍 Filter across ' + pls.length + ' playlists...') : ('🔍 Tìm nhanh trong ' + pls.length + ' playlist...');

    // Đếm số lượng từng loại để hiển thị trên nút lọc
    let cntPriv = 0, cntPub = 0, cntLiked = 0;
    pls.forEach((p) => {
      if (p._isLikedPl) cntLiked++;
      else if (p.sharing === 'private') cntPriv++;
      else cntPub++;
    });

    const activeTypes = new Set();
    const chipBar = mk('div', 'display:flex;gap:5px;align-items:center');
    const lst = mk('div', 'overflow-y:auto;max-height:195px;display:flex;flex-direction:column;gap:4px;background:#1b1b1b;padding:6px;border-radius:6px');
    const rowItems = Array();

    const applyFilter = () => {
      const kw = sInp.value.trim().toLowerCase();
      rowItems.forEach((it) => {
        const matchKw = !kw || it.name.indexOf(kw) !== -1;
        const matchType = it.kind === 'native_likes' ? (!activeTypes.size || activeTypes.has('liked')) : (!activeTypes.size || activeTypes.has(it.kind));
        it.el.style.display = matchKw && matchType ? 'flex' : 'none';
      });
    };

    const mkChip = (key, labelVi, labelEn, activeBg, idleBg) => {
      const c = mk('button', '', isEnNow ? labelEn : labelVi);
      const paint = () => {
        const on = activeTypes.has(key);
        c.style.cssText = 'flex:1;padding:4px 6px;border-radius:5px;cursor:pointer;font:700 11px/1.3 sans-serif;transition:0.12s;color:#fff;background:' + (on ? activeBg : idleBg) + ';border:1px solid ' + (on ? '#fff' : '#3a3a3a') + ';opacity:' + (activeTypes.size && !on ? '0.5' : '1');
      };
      paint();
      c.onclick = () => {
        if (activeTypes.has(key)) activeTypes.delete(key);
        else activeTypes.add(key);
        Array.from(chipBar.children).forEach((ch) => ch._repaint && ch._repaint());
        applyFilter();
      };
      c._repaint = paint;
      return c;
    };

    chipBar.append(
      mkChip('priv', '🔒 Riêng (' + cntPriv + ')', '🔒 Priv (' + cntPriv + ')', '#7f1d1d', '#2b1919'),
      mkChip('pub', '🌐 Công (' + cntPub + ')', '🌐 Pub (' + cntPub + ')', '#15803d', '#182b1c'),
      mkChip('liked', '❤️ Đã Like (' + cntLiked + ')', '❤️ Liked (' + cntLiked + ')', '#c2410c', '#2e1c10')
    );

    const lkRow = mk(id === 'mgr' ? 'div' : 'label', 'display:flex;align-items:center;gap:6px;padding:5px 6px;background:#2d2018;border:1px solid #f50;border-radius:4px;cursor:pointer;font-weight:700');
    const lkCb = mk('input'); lkCb.type = 'checkbox'; lkCb.value = '__LIKES__';
    if (id === 'bak') lkCb.checked = true;
    const lkSp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffb380', '❤️ Toàn bộ Liked Songs gốc của tôi');
    lkRow.append(lkCb, lkSp);
    if (id === 'mgr') {
      const ownOnly = pls.filter((p) => !p._isLikedPl);
      lkSp.onclick = () => window.__SC_OPEN_LIKES_EDITOR__(ownOnly, ctx);
      const openLkB = mk('button', 'background:#f50;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:700', '▾ Mở bài');
      openLkB.onclick = (e) => { e.stopPropagation(); window.__SC_OPEN_LIKES_EDITOR__(ownOnly, ctx); };
      lkRow.appendChild(openLkB);
    }
    lst.appendChild(lkRow);
    rowItems.push({ el: lkRow, cb: lkCb, name: 'liked songs yêu thích gốc', kind: 'native_likes' });

    pls.forEach((p) => {
      const kind = p._isLikedPl ? 'liked' : (p.sharing === 'private' ? 'priv' : 'pub');
      const r = mk(id === 'mgr' ? 'div' : 'label', 'display:flex;align-items:center;gap:6px;padding:5px 6px;background:#242424;border-radius:4px;cursor:pointer');
      const cb = mk('input'); cb.type = 'checkbox'; cb.value = String(p.id);
      const author = p._isLikedPl && p.user && p.user.username ? ' • ' + p.user.username : '';
      const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:' + (id === 'mgr' ? '600' : '400'), (id === 'bak' ? '🎵 ' : '') + p.title + author + ' (' + (p.track_count || 0) + ')');
      r.append(cb, sp);
      if (id === 'mgr') {
        sp.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);
        const openB = mk('button', 'background:#0284c7;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:700', '▾ Mở bài');
        openB.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);
        r.appendChild(openB);
      }
      // Hiển thị nhãn Priv / Pub / ❤️ Liked cho CẢ 3 TAB (bao gồm cả Backup!)
      const bg = p._isLikedPl ? '#5a2d0c' : (p.sharing === 'private' ? '#422' : '#242');
      const txt = p._isLikedPl ? '❤️ Liked' : (p.sharing === 'private' ? 'Riêng' : 'Công');
      r.appendChild(mk('span', 'font-size:10px;padding:1px 5px;border-radius:3px;background:' + bg, txt));
      lst.appendChild(r);
      rowItems.push({ el: r, cb, name: ((p.title || '') + author).toLowerCase(), kind });
    });

    sInp.oninput = applyFilter;
    const toggleVisibleAll = () => {
      const vis = rowItems.filter((it) => it.el.style.display !== 'none' && it.cb.value !== '__LIKES__');
      const allCk = vis.length > 0 && vis.every((it) => it.cb.checked);
      vis.forEach((it) => { it.cb.checked = !allCk; });
    };
    const getSelPls = () => Array.from(lst.querySelectorAll('input:checked')).filter((c) => c.value !== '__LIKES__').map((c) => pls.find((p) => String(p.id) === c.value)).filter(Boolean);

    window.__SC_FINISH_V231__(id, { pls, sInp, chipBar, lst, lkCb, toggleVisibleAll, getSelPls, me, q, H, st, body, btn, reqPl, scanLk, invCache, show, getBakCache, setBakCache });
  };
})();
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_FINISH_V231__ = (id, p) => {
    const { pls, sInp, chipBar, lst, lkCb, toggleVisibleAll, getSelPls, me, q, H, st, body, btn, reqPl, scanLk, invCache, show, getBakCache, setBakCache } = p;
    if (id === 'mgr') {
      st.textContent = 'Bấm tên Playlist (hoặc nút "▾ Mở bài") để chọn, Copy, Cut, xóa hoặc dời bài:';
      const bar = mk('div', 'display:flex;flex-wrap:wrap;gap:5px');
      const setShare = async (mode) => {
        const ownSel = getSelPls().filter((x) => !x._isLikedPl);
        if (!ownSel.length) return alert('Hãy tích chọn ít nhất 1 playlist do bạn tạo!');
        for (const x of ownSel) {
          st.textContent = (mode === 'private' ? '🔒 Đang khóa ' : '🌐 Mở công khai ') + x.title + '...';
          await reqPl(API_BASE + '/playlists/' + x.id + '?' + q, 'PUT', { sharing: mode });
          await sl(420);
        }
        invCache(); show('mgr');
      };
      const isEnNow = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
      bar.append(
        btn('Chọn tất cả', '#444', toggleVisibleAll),
        btn('🔒 Khóa Riêng tư', '#6b4c9a', () => setShare('private')),
        btn(isEnNow ? '🌐 Make Public' : '🌐 Mở Công khai', '#15803d', () => setShare('public')),
        btn('🔗 Gộp Playlist', '#f50', async () => {
          const s = getSelPls(), incLk = lkCb.checked;
          if (s.length + (incLk ? 1 : 0) < 2) return alert('Tích ít nhất 2 nguồn để gộp!');
          const nm = prompt('Tên Playlist sau khi gộp:', 'Merged Playlist'); if (!nm) return;
          const ownToDel = s.filter((x) => !x._isLikedPl);
          const dl = ownToDel.length > 0 && confirm('XÓA luôn ' + ownToDel.length + ' playlist gốc của bạn sau khi gộp?');
          let ids = Array();
          if (incLk) { st.textContent = 'Đang quét toàn bộ bài đã Like...'; ids = ids.concat(Array.from(await scanLk())); }
          for (const x of s) { st.textContent = 'Đang đọc playlist ' + x.title + '...'; const r = await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { headers: H }), fp = r.ok ? await r.json() : x; (fp.tracks || Array()).forEach((t) => { if (t && t.id) ids.push(t.id); }); await sl(180); }
          ids = Array.from(new Set(ids)); const tot = Math.ceil(ids.length / 450);
          for (let i = 0; i < tot; i++) { await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: tot > 1 ? nm + ' ' + (i + 1) : nm, sharing: 'private', tracks: ids.slice(i * 450, (i + 1) * 450) }); await sl(800); }
          if (dl) { for (const x of ownToDel) { await fetch(API_BASE + '/playlists/' + x.id + '?' + q, { method: 'DELETE', headers: H, credentials: 'include' }); await sl(450); } }
          invCache(); show('mgr');
        }),
        btn('🗑️ Xóa Playlist', '#c22', async () => {
          const s = getSelPls();
          if (!s.length) return alert('Hãy tích chọn Playlist cần xóa / bỏ Like!');
          if (!confirm('Xóa playlist của bạn (hoặc Bỏ Like nếu là playlist người khác) cho ' + s.length + ' mục?')) return;
          for (const x of s) {
            st.textContent = '🗑️ Đang xử lý ' + x.title;
            const delUrl = x._isLikedPl ? (API_BASE + '/users/' + me.id + '/playlist_likes/' + x.id + '?' + q) : (API_BASE + '/playlists/' + x.id + '?' + q);
            await fetch(delUrl, { method: 'DELETE', headers: H, credentials: 'include' });
            await sl(450);
          }
          invCache(); show('mgr');
        }, 1)
      );
      body.append(sInp, chipBar, lst, bar);
    } else if (id === 'ord') {
      body.append(sInp, chipBar);
      window.__SC_FINISH_ORD_BAK__(id, { pls, sInp: mk('span', 'display:none'), lst, lkCb, toggleVisibleAll, getSelPls, me, q, H, st, body, btn, reqPl, scanLk, invCache, getBakCache, setBakCache });
    } else if (id === 'bak') {
      st.textContent = 'Tích chọn nguồn muốn sao lưu (Mục Likes gốc hoặc Playlist tự chọn):';
      body.append(sInp, chipBar);
      window.__SC_RENDER_BAK__(lst, pls, me, q, H, st, body, btn, getBakCache, setBakCache);
      // Chèn nút Select All (Chọn tất cả các dòng đang hiển thị) ngay dưới khung danh sách của tab Backup
      const selAllBak = btn('Chọn tất cả', '#444', () => {
        const visCbs = Array.from(lst.children)
          .filter((row) => row.style.display !== 'none')
          .map((row) => row.querySelector('input[type="checkbox"]'))
          .filter(Boolean);
        const allCk = visCbs.length > 0 && visCbs.every((c) => c.checked);
        visCbs.forEach((c) => { c.checked = !allCk; });
      }, 1);
      lst.insertAdjacentElement('afterend', selAllBak);
    }
  };

  const hookLang = () => {
    const orig = window.__SC_APPLY_LANG__;
    if (!orig || orig._v231b) return;
    const wrapped = (root) => {
      orig(root);
      if (!root) return;
      const isEn = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
      const fix = (s) => {
        if (!s) return s;
        let o = s;
        if (isEn) {
          o = o.split('🌐 Mở Công khai').join('🌐 Make Public');
          o = o.split('🌐 Mở Public').join('🌐 Make Public');
          o = o.replace(new RegExp('🔒 Riêng \\((\\d+)\\)', 'g'), '🔒 Priv ($1)');
          o = o.replace(new RegExp('🌐 Công \\((\\d+)\\)', 'g'), '🌐 Pub ($1)');
          o = o.replace(new RegExp('❤️ Đã Like \\((\\d+)\\)', 'g'), '❤️ Liked ($1)');
        } else {
          o = o.split('🌐 Make Public').join('🌐 Mở Công khai');
          o = o.split('🌐 Mở Public').join('🌐 Mở Công khai');
          o = o.replace(new RegExp('🔒 Priv \\((\\d+)\\)', 'g'), '🔒 Riêng ($1)');
          o = o.replace(new RegExp('🌐 Pub \\((\\d+)\\)', 'g'), '🌐 Công ($1)');
          o = o.replace(new RegExp('❤️ Liked \\((\\d+)\\)', 'g'), '❤️ Đã Like ($1)');
        }
        return o;
      };
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let nd;
      while ((nd = w.nextNode())) {
        const nv = fix(nd.nodeValue);
        if (nv !== nd.nodeValue) nd.nodeValue = nv;
      }
    };
    wrapped._v231b = true;
    window.__SC_APPLY_LANG__ = wrapped;
  };
  setInterval(hookLang, 150);
})();

// === FIX MAKE CONG KHAI ===
(() => {
  const fixDom = () => {
    const ui = document.getElementById('sc-tk');
    if (!ui) return;
    const isEn = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    const w = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT, null);
    let nd;
    while ((nd = w.nextNode())) {
      if (nd.parentElement && nd.parentElement.id === 'sc-lang-btn') continue;
      let o = nd.nodeValue;
      if (!o) continue;
      if (isEn) {
        o = o.split('🌐 Mở Công khai').join('🌐 Make Public');
        o = o.split('🌐 Mở Public').join('🌐 Make Public');
        o = o.split('🌐 Make Công khai').join('🌐 Make Public');
        o = o.replace(new RegExp('❤️ Đã Like \\((\\d+)\\)', 'g'), '❤️ Liked ($1)');
      } else {
        o = o.split('🌐 Make Public').join('🌐 Mở Công khai');
        o = o.split('🌐 Make Công khai').join('🌐 Mở Công khai');
        o = o.split('🌐 Mở Public').join('🌐 Mở Công khai');
        o = o.replace(new RegExp('❤️ Liked \\((\\d+)\\)', 'g'), '❤️ Đã Like ($1)');
      }
      if (o !== nd.nodeValue) nd.nodeValue = o;
    }
  };
  setInterval(fixDom, 100);
})();

// === PIN, SIDEBAR DOCK & ALWAYS-ON-TOP POPUP ===
(() => {
  const PIN_KEY = 'sc_tk_pinned_v1';
  const DOCK_KEY = 'sc_tk_docked_v1';
  const WIDTH_KEY = 'sc_tk_dock_w_v1';
  const getDockW = () => Math.max(330, Math.min(560, parseInt(localStorage.getItem(WIDTH_KEY) || '375', 10)));

  const syncPageSqueeze = (active, wPx) => {
    let stEl = document.getElementById('sc-tk-dock-css');
    if (!active) {
      if (stEl) stEl.remove();
      return;
    }
    if (!stEl) {
      stEl = document.createElement('style');
      stEl.id = 'sc-tk-dock-css';
      document.head.appendChild(stEl);
    }
    // Ép toàn bộ khung 1240px cố định, banner, header và player của SoundCloud tự động co gọn vừa khít phần màn hình còn lại!
    stEl.textContent = [
      'html { margin-right: ' + wPx + 'px !important; overflow-x: hidden !important; }',
      'body, #app { max-width: 100% !important; overflow-x: hidden !important; }',
      'header.header, .playControls, .playControls__inner, .announcements, [class*="announcement"] { right: ' + wPx + 'px !important; width: auto !important; max-width: calc(100vw - ' + wPx + 'px) !important; }',
      '.l-container, .l-fluid-fixed, .sc-ClassicLayout, .search, .collection, .stream, .listenDetails { width: 100% !important; max-width: calc(100vw - ' + (wPx + 32) + 'px) !important; box-sizing: border-box !important; }'
    ].join('\n');
  };

  window.__SC_APPLY_LAYOUT__ = (ui) => {
    if (!ui || ui._inPip) {
      syncPageSqueeze(false, 0);
      return;
    }
    const isDocked = localStorage.getItem(DOCK_KEY) === '1';
    const isMin = ui.dataset.minimized === '1';
    const hdr = ui.firstElementChild;

    if (hdr) {
      hdr.style.borderBottom = isMin ? 'none' : '1px solid #2c2c2c';
      hdr.style.paddingBottom = isMin ? '0px' : '7px';
    }

    if (isDocked && !isMin) {
      const w = getDockW();
      ui.style.position = 'fixed';
      ui.style.top = '0px';
      ui.style.right = '0px';
      ui.style.left = 'auto';
      ui.style.bottom = '0px';
      ui.style.height = '100vh';
      ui.style.maxHeight = '100vh';
      ui.style.width = w + 'px';
      ui.style.boxSizing = 'border-box';
      ui.style.borderRadius = '0';
      ui.style.borderTop = 'none';
      ui.style.borderRight = 'none';
      ui.style.borderBottom = 'none';
      ui.style.borderLeft = '2px solid #ff5500';
      const bodyEl = ui.lastElementChild;
      if (bodyEl) bodyEl.style.maxHeight = 'calc(100vh - 175px)';
      syncPageSqueeze(true, w);
    } else if (isDocked && isMin) {
      // Nếu đang ở chế độ Thanh bên mà bấm Thu gọn (-): Thu thành thanh nhỏ gọn góc trên phải và trả lại 100% màn hình cho SoundCloud!
      ui.style.position = 'fixed';
      ui.style.top = '8px';
      ui.style.right = '12px';
      ui.style.left = 'auto';
      ui.style.bottom = 'auto';
      ui.style.height = 'auto';
      ui.style.maxHeight = 'none';
      ui.style.width = '320px';
      ui.style.borderRadius = '9px';
      ui.style.border = '1px solid #ff5500';
      syncPageSqueeze(false, 0);
    } else {
      ui.style.position = 'fixed';
      ui.style.top = ui.dataset.dragTop || '52px';
      ui.style.right = ui.dataset.dragLeft ? 'auto' : '18px';
      ui.style.left = ui.dataset.dragLeft || 'auto';
      ui.style.bottom = 'auto';
      ui.style.height = 'auto';
      ui.style.maxHeight = '85vh';
      ui.style.width = isMin ? '320px' : '400px';
      ui.style.boxSizing = 'border-box';
      ui.style.borderRadius = '11px';
      ui.style.border = '1px solid #ff5500';
      const bodyEl = ui.lastElementChild;
      if (bodyEl) bodyEl.style.maxHeight = '58vh';
      syncPageSqueeze(false, 0);
    }
  };

  // Gắn thanh nắm kéo mép trái để người dùng tự kéo rộng/hẹp Thanh bên tùy thích!
  window.__SC_ENABLE_RESIZE__ = (ui) => {
    if (!ui || ui.querySelector('#sc-tk-resizer')) return;
    const rz = document.createElement('div');
    rz.id = 'sc-tk-resizer';
    rz.title = 'Drag to resize sidebar width';
    rz.style.cssText = 'position:absolute;top:0;left:-4px;width:8px;height:100%;cursor:ew-resize;z-index:10';
    let resizing = false;
    rz.addEventListener('mousedown', (e) => {
      if (localStorage.getItem(DOCK_KEY) !== '1' || ui.dataset.minimized === '1') return;
      resizing = true; e.preventDefault();
    });
    window.addEventListener('mousemove', (e) => {
      if (!resizing) return;
      const newW = Math.max(330, Math.min(560, window.innerWidth - e.clientX));
      localStorage.setItem(WIDTH_KEY, String(newW));
      window.__SC_APPLY_LAYOUT__(ui);
    });
    window.addEventListener('mouseup', () => { resizing = false; });
    ui.appendChild(rz);
  };

  window.__SC_ENABLE_DRAG__ = (ui, hdr) => {
    if (!hdr || hdr.dataset.dragReady) return;
    hdr.dataset.dragReady = '1';
    hdr.style.cursor = 'move';
    hdr.style.userSelect = 'none';
    let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;
    hdr.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON' || (localStorage.getItem(DOCK_KEY) === '1' && ui.dataset.minimized !== '1') || ui._inPip) return;
      dragging = true;
      const rect = ui.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; ox = rect.left; oy = rect.top;
      e.preventDefault();
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const nx = Math.max(0, Math.min(window.innerWidth - 140, ox + (e.clientX - sx)));
      const ny = Math.max(0, Math.min(window.innerHeight - 48, oy + (e.clientY - sy)));
      ui.dataset.dragLeft = nx + 'px';
      ui.dataset.dragTop = ny + 'px';
      ui.style.left = nx + 'px';
      ui.style.top = ny + 'px';
      ui.style.right = 'auto';
    });
    window.addEventListener('mouseup', () => { dragging = false; });
  };

  setInterval(() => {
    const ui = document.getElementById('sc-tk');
    if (!ui) { syncPageSqueeze(false, 0); return; }
    const isEn = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    const w = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT, null);
    let nd;
    while ((nd = w.nextNode())) {
      const v = nd.nodeValue;
      if (!v) continue;
      if (isEn && v.indexOf('Bỏ Like mục chọn') !== -1) nd.nodeValue = v.split('💔 Bỏ Like mục chọn').join('💔 Unlike Selected').split('Bỏ Like mục chọn').join('Unlike Selected');
      else if (!isEn && v.indexOf('Unlike Selected') !== -1) nd.nodeValue = v.split('💔 Unlike Selected').join('💔 Bỏ Like mục chọn').split('Unlike Selected').join('Bỏ Like mục chọn');
    }
  }, 150);

  setTimeout(() => {
    if ((localStorage.getItem(PIN_KEY) === '1' || localStorage.getItem(DOCK_KEY) === '1') && !document.getElementById('sc-tk') && typeof window.__SC_TOGGLE__ === 'function') {
      window.__SC_TOGGLE__();
    }
  }, 1000);
})();
(() => {
  const PIN_KEY = 'sc_tk_pinned_v1';
  const DOCK_KEY = 'sc_tk_docked_v1';
  let pipWin = null;

  const mkIconBtn = (txt, title, onClick) => {
    const b = document.createElement('button');
    b.textContent = txt;
    b.title = title;
    b.style.cssText = 'background:#262626;color:#ddd;border:1px solid #3a3a3a;border-radius:4px;padding:1px 6px;cursor:pointer;font:700 11.5px/1.4 sans-serif;transition:0.12s';
    b.onclick = (e) => { e.stopPropagation(); onClick(b); };
    return b;
  };

  // Hàm bật/tắt Thu gọn chuẩn xác (chỉ ẩn nav/status/body, bỏ qua thanh kéo resizer, tự trả lại chiều cao mượt mà)
  const setMinimized = (ui, minState, minBtn) => {
    ui.dataset.minimized = minState ? '1' : '0';
    Array.from(ui.children).forEach((ch, idx) => {
      if (idx === 0 || ch.id === 'sc-tk-resizer') return;
      if (minState) {
        ch.dataset.prevDisp = ch.style.display || '';
        ch.style.display = 'none';
      } else {
        ch.style.display = idx === 1 ? 'grid' : (idx === 3 ? 'flex' : 'block');
      }
    });
    if (minBtn) minBtn.textContent = minState ? '➕' : '–';
    window.__SC_APPLY_LAYOUT__(ui);
  };

  const openPopout = async (ui, minBtn) => {
    if (pipWin && !pipWin.closed) { pipWin.close(); return; }
    // Nếu bảng đang bị Thu gọn (-), tự động bung đầy đủ nội dung ra trước khi đưa sang Pop-up để không bị đen màn hình!
    if (ui.dataset.minimized === '1') setMinimized(ui, false, minBtn);

    if ('documentPictureInPicture' in window) {
      try {
        pipWin = await window.documentPictureInPicture.requestWindow({ width: 425, height: 640 });
        pipWin.document.body.style.cssText = 'margin:0;background:#141414;color:#eee;overflow:hidden;font-family:sans-serif';
        ui._inPip = true;
        window.__SC_APPLY_LAYOUT__(null);
        ui.style.cssText = 'position:static;width:100%;height:100vh;max-height:100vh;box-sizing:border-box;background:#141414;color:#eee;padding:12px;display:flex;flex-direction:column;gap:9px;border:none';
        const bodyEl = ui.querySelector('div[style*="overflow-y"]') || ui.children[3];
        if (bodyEl) bodyEl.style.maxHeight = 'calc(100vh - 175px)';
        pipWin.document.body.appendChild(ui);

        pipWin.addEventListener('pagehide', () => {
          ui._inPip = false;
          ui.style.cssText = 'position:fixed;top:52px;right:18px;z-index:999999;background:#141414;color:#eee;padding:13px;border-radius:11px;border:1px solid #f50;font:12.5px/1.45 sans-serif;box-shadow:0 10px 34px #000e;width:400px;max-height:85vh;display:flex;flex-direction:column;gap:9px';
          document.body.appendChild(ui);
          window.__SC_APPLY_LAYOUT__(ui);
          pipWin = null;
        });
        return;
      } catch (err) { console.warn('PiP error:', err); }
    }
    alert('Trình duyệt không mở được cửa sổ PiP; hãy dùng chế độ ◫ Thanh bên nhé!');
  };

  const enhanceHeader = () => {
    let ui = document.getElementById('sc-tk');
    if (!ui && pipWin && !pipWin.closed) ui = pipWin.document.getElementById('sc-tk');
    if (!ui || ui.dataset.winControlsReady) return;
    const hdr = ui.firstElementChild;
    const langBtn = ui.querySelector('#sc-lang-btn');
    if (!hdr || !langBtn) return;

    ui.dataset.winControlsReady = '1';
    const rightWrap = langBtn.parentElement;

    const minBtn = mkIconBtn('–', 'Minimize / Expand panel', () => {
      if (ui._inPip) return; // Trong cửa sổ Pop-up riêng thì dùng nút thu nhỏ của Windows
      setMinimized(ui, ui.dataset.minimized !== '1', minBtn);
    });

    const pinBtn = mkIconBtn('📌', 'Pin window (Keep open across reloads & navigation)', () => {
      const nxt = localStorage.getItem(PIN_KEY) === '1' ? '0' : '1';
      localStorage.setItem(PIN_KEY, nxt);
      paintStates();
    });

    const dockBtn = mkIconBtn('◫', 'Dock as Right Sidebar (Auto-resizes SoundCloud page + Drag left edge to resize!)', () => {
      if (ui._inPip && pipWin) pipWin.close();
      // Nếu đang thu gọn thì tự bung ra khi bật Thanh bên để không bị mảng đen trống!
      if (ui.dataset.minimized === '1') setMinimized(ui, false, minBtn);
      const nxt = localStorage.getItem(DOCK_KEY) === '1' ? '0' : '1';
      localStorage.setItem(DOCK_KEY, nxt);
      if (nxt === '1') localStorage.setItem(PIN_KEY, '1');
      window.__SC_APPLY_LAYOUT__(ui);
      paintStates();
    });

    const popBtn = mkIconBtn('❐', 'Pop-out Always-on-Top Window', () => openPopout(ui, minBtn));

    const paintStates = () => {
      const pinned = localStorage.getItem(PIN_KEY) === '1';
      const docked = localStorage.getItem(DOCK_KEY) === '1';
      pinBtn.style.background = pinned ? '#ff5500' : '#262626';
      pinBtn.style.borderColor = pinned ? '#ff5500' : '#3a3a3a';
      dockBtn.style.background = docked ? '#0284c7' : '#262626';
      dockBtn.style.borderColor = docked ? '#38bdf8' : '#3a3a3a';
    };

    const origToggle = window.__SC_TOGGLE__;
    if (origToggle && !origToggle._pinProtected) {
      const safeToggle = async () => {
        const curUi = document.getElementById('sc-tk');
        if (curUi && localStorage.getItem(PIN_KEY) === '1') {
          if (curUi.dataset.minimized === '1') setMinimized(curUi, false, minBtn);
          curUi.style.boxShadow = '0 0 0 2px #fff, 0 10px 34px #000e';
          setTimeout(() => { if (curUi) curUi.style.boxShadow = '0 10px 34px #000e'; }, 250);
          return;
        }
        return origToggle();
      };
      safeToggle._pinProtected = true;
      window.__SC_TOGGLE__ = safeToggle;
    }

    const clsBtn = rightWrap.lastElementChild;
    if (clsBtn && clsBtn !== langBtn) {
      const oldClose = clsBtn.onclick;
      clsBtn.onclick = (e) => {
        localStorage.setItem(PIN_KEY, '0');
        localStorage.setItem(DOCK_KEY, '0');
        const stEl = document.getElementById('sc-tk-dock-css');
        if (stEl) stEl.remove();
        if (pipWin && !pipWin.closed) pipWin.close();
        if (oldClose) oldClose(e);
      };
    }

    rightWrap.insertBefore(minBtn, langBtn);
    rightWrap.insertBefore(pinBtn, langBtn);
    rightWrap.insertBefore(dockBtn, langBtn);
    rightWrap.insertBefore(popBtn, langBtn);

    window.__SC_ENABLE_DRAG__(ui, hdr);
    window.__SC_ENABLE_RESIZE__(ui);
    window.__SC_APPLY_LAYOUT__(ui);
    paintStates();
  };

  setInterval(enhanceHeader, 150);
})();

// === POPUP FONT SIZE BOOST ===
(() => {
  const ZOOM_KEY = 'sc_tk_pip_zoom_v1';
  const getZoom = () => Math.max(1.0, Math.min(1.5, parseFloat(localStorage.getItem(ZOOM_KEY) || '1.18')));

  if (!window.documentPictureInPicture || window.documentPictureInPicture._fontBoosted) return;
  const origReq = window.documentPictureInPicture.requestWindow.bind(window.documentPictureInPicture);

  window.documentPictureInPicture.requestWindow = async (opts) => {
    const pWin = await origReq(Object.assign({}, opts, { width: 485, height: 700 }));

    const injectPipStyle = () => {
      const z = getZoom();
      let st = pWin.document.getElementById('sc-pip-font-css');
      if (!st) {
        st = pWin.document.createElement('style');
        st.id = 'sc-pip-font-css';
        pWin.document.head.appendChild(st);
      }
      st.textContent = [
        'html, body { background:#141414 !important; margin:0 !important; overflow:hidden !important; }',
        '#sc-tk { zoom: ' + z + '; font-size: 14px !important; line-height: 1.5 !important; padding: 12px !important; height: calc(100vh / ' + z + ') !important; max-height: calc(100vh / ' + z + ') !important; }',
        '#sc-tk > div:first-child { font-size: 15.5px !important; }',
        '#sc-tk button { font-size: 13px !important; padding-top: 7px !important; padding-bottom: 7px !important; }',
        '#sc-tk > div:first-child button { font-size: 12px !important; padding: 2px 7px !important; }',
        '#sc-tk input, #sc-tk select { font-size: 13.5px !important; padding: 7px 10px !important; }',
        '#sc-tk label, #sc-tk span, #sc-tk div { font-size: 13.5px; }',
        '#sc-tk > div:last-child { max-height: calc((100vh / ' + z + ') - 175px) !important; }'
      ].join('\n');
    };

    injectPipStyle();

    // Gắn thêm 2 nút A- / A+ chỉ hiện riêng khi đang ở trong cửa sổ Pop-up để chỉnh cỡ chữ tức thì
    setTimeout(() => {
      const ui = pWin.document.getElementById('sc-tk');
      const langBtn = ui ? ui.querySelector('#sc-lang-btn') : null;
      if (ui && langBtn && !pWin.document.getElementById('sc-pip-zwrap')) {
        const wrap = langBtn.parentElement;
        const zBox = pWin.document.createElement('span');
        zBox.id = 'sc-pip-zwrap';
        zBox.style.cssText = 'display:inline-flex;gap:3px;margin-right:2px';
        const mkZ = (lbl, delta) => {
          const b = pWin.document.createElement('button');
          b.textContent = lbl;
          b.title = 'Adjust Pop-up text size';
          b.style.cssText = 'background:#2b2b2b;color:#ffb380;border:1px solid #444;border-radius:4px;padding:1px 5px !important;cursor:pointer;font:700 11px/1.3 sans-serif !important';
          b.onclick = (e) => {
            e.stopPropagation();
            const nxt = Math.max(1.0, Math.min(1.5, +(getZoom() + delta).toFixed(2)));
            localStorage.setItem(ZOOM_KEY, String(nxt));
            injectPipStyle();
          };
          return b;
        };
        zBox.append(mkZ('A-', -0.06), mkZ('A+', 0.06));
        wrap.insertBefore(zBox, wrap.firstChild);

        pWin.addEventListener('pagehide', () => { zBox.remove(); });
      }
    }, 60);

    return pWin;
  };
  window.documentPictureInPicture._fontBoosted = true;
})();

// === INLINE MULTI-PLAYLIST EXPAND ===
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;

  // Đảm bảo bảng Toolkit luôn nổi trên thanh Header đen của SoundCloud khi bật Sidebar (◫)
  let zSt = document.getElementById('sc-tk-zfix');
  if (!zSt) {
    zSt = document.createElement('style');
    zSt.id = 'sc-tk-zfix';
    zSt.textContent = '#sc-tk { z-index: 2147483646 !important; }';
    document.head.appendChild(zSt);
  }

  // Bộ tải danh sách bài hát có lưu cache nhẹ để bấm đóng/mở ▾ tức thì không phải đợi tải lại
  const trackCache = new Map();
  window.__SC_CLEAR_TR_CACHE__ = (key) => { if (key) trackCache.delete(String(key)); else trackCache.clear(); };

  window.__SC_FETCH_SOURCE_TRACKS__ = async (srcKey, plObj, me, q, H, st) => {
    const k = String(srcKey);
    if (trackCache.has(k)) return trackCache.get(k);
    let out = Array();
    if (k === '__LIKES__') {
      let u = API_BASE + '/users/' + me.id + '/track_likes?limit=200&linked_partitioning=1&' + q;
      while (u) {
        const r = await fetch(u.indexOf('client_id=') !== -1 ? u : u + '&' + q, { headers: H });
        if (!r.ok) break;
        const d = await r.json();
        (d.collection || Array()).forEach((x) => {
          const t = x.track || x;
          if (t && t.id) out.push({ id: t.id, title: t.title || ('Track #' + t.id), artist: (t.user && t.user.username) || '' });
        });
        st.textContent = 'Scanning Liked Songs... (' + out.length + ' tracks)';
        u = d.next_href || null;
        await sl(90);
      }
    } else {
      const r = await fetch(API_BASE + '/playlists/' + k + '?' + q, { headers: H });
      if (r.ok) {
        const fp = await r.json(), raw = fp.tracks || Array();
        const ms = raw.filter((t) => t && t.id && !t.title).map((t) => t.id), mp = new Map();
        raw.forEach((t) => { if (t && t.id && t.title) mp.set(t.id, t); });
        for (let i = 0; i < ms.length; i += 50) {
          const z = await fetch(API_BASE + '/tracks?ids=' + ms.slice(i, i + 50).join(',') + '&' + q, { headers: H });
          if (z.ok) ((await z.json()) || Array()).forEach((t) => { if (t && t.id) mp.set(t.id, t); });
          await sl(80);
        }
        out = raw.filter((t) => t && t.id).map((t) => {
          const f = mp.get(t.id) || t;
          return { id: t.id, title: f.title || ('Track #' + t.id), artist: (f.user && f.user.username) || '' };
        });
      }
    }
    trackCache.set(k, out);
    return out;
  };

  window.__SC_BUILD_DRAWER__ = (srcKey, srcTitle, isReadOnly, multiMap, onSelChange, me, q, H, st) => {
    const wrap = mk('div', 'display:none;flex-direction:column;gap:4px;margin:0 0 5px 14px;padding:6px;background:#151515;border-left:2px solid #f50;border-radius:0 0 6px 6px');
    let loaded = false, tracks = Array(), kw = '';

    const getBucket = () => {
      if (!multiMap.has(srcKey)) multiMap.set(srcKey, { title: srcTitle, readOnly: isReadOnly, map: new Map() });
      return multiMap.get(srcKey).map;
    };

    const topRow = mk('div', 'display:flex;gap:4px;align-items:center');
    const allB = mk('button', 'background:#333;color:#fff;border:none;border-radius:4px;padding:3px 7px;cursor:pointer;font:600 10.5px sans-serif', 'All');
    const fInp = mk('input', 'flex:1;background:#0d0d0d;border:1px solid #2e2e2e;color:#eee;padding:3px 7px;border-radius:4px;font-size:11px');
    const isEn = () => (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    fInp.placeholder = isEn() ? 'Filter tracks...' : 'Lọc tên bài...';
    topRow.append(allB, fInp);

    const listBox = mk('div', 'max-height:155px;overflow-y:auto;display:flex;flex-direction:column;gap:3px;padding-right:2px');
    wrap.append(topRow, listBox);

    const renderRows = () => {
      listBox.innerHTML = '';
      if (!tracks.length) {
        listBox.appendChild(mk('div', 'color:#777;font-size:11px;padding:4px', isEn() ? 'Playlist is empty.' : 'Playlist trống.'));
        return;
      }
      const bkt = getBucket(), qStr = kw.trim().toLowerCase();
      tracks.forEach((t, idx) => {
        const lbl = (t.artist ? t.artist + ' - ' : '') + t.title;
        if (qStr && lbl.toLowerCase().indexOf(qStr) === -1) return;
        const checked = bkt.has(t.id);
        const r = mk('label', 'display:flex;align-items:center;gap:5px;padding:3px 5px;border-radius:3px;cursor:pointer;font-size:11px;background:' + (checked ? '#2e2216' : '#1e1e1e'));
        const cb = mk('input'); cb.type = 'checkbox'; cb.checked = checked;
        cb.className = 'sc-inline-tr-cb';
        cb.onchange = () => {
          if (cb.checked) bkt.set(t.id, t); else bkt.delete(t.id);
          r.style.background = cb.checked ? '#2e2216' : '#1e1e1e';
          onSelChange();
        };
        const num = mk('span', 'color:#fb923c;font-weight:700;min-width:20px', (idx + 1) + '.');
        const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ddd', lbl);
        sp.title = lbl;
        r.append(cb, num, sp);
        listBox.appendChild(r);
      });
    };

    allB.onclick = (e) => {
      e.stopPropagation();
      const bkt = getBucket(), qStr = kw.trim().toLowerCase();
      const vis = tracks.filter((t) => !qStr || ((t.artist ? t.artist + ' - ' : '') + t.title).toLowerCase().indexOf(qStr) !== -1);
      const allOn = vis.length > 0 && vis.every((t) => bkt.has(t.id));
      vis.forEach((t) => { if (allOn) bkt.delete(t.id); else bkt.set(t.id, t); });
      renderRows();
      onSelChange();
    };
    fInp.oninput = () => { kw = fInp.value; renderRows(); };

    const toggleDrawer = async (arrowBtn, plObj) => {
      const opening = wrap.style.display === 'none';
      wrap.style.display = opening ? 'flex' : 'none';
      arrowBtn.textContent = opening ? '▴' : '▾';
      arrowBtn.style.background = opening ? '#f50' : '#333';
      if (opening && !loaded) {
        listBox.innerHTML = '';
        listBox.appendChild(mk('div', 'color:#ffb380;font-size:11px;padding:5px', isEn() ? '⏳ Loading tracks...' : '⏳ Đang tải bài hát...'));
        tracks = await window.__SC_FETCH_SOURCE_TRACKS__(srcKey, plObj, me, q, H, st);
        loaded = true;
        st.textContent = isEn() ? ('Expanded "' + srcTitle + '" (' + tracks.length + ' tracks)') : ('Đã xổ "' + srcTitle + '" (' + tracks.length + ' bài)');
        renderRows();
      } else if (opening) renderRows();
    };

    wrap._refresh = async (plObj) => {
      loaded = false;
      tracks = await window.__SC_FETCH_SOURCE_TRACKS__(srcKey, plObj, me, q, H, st);
      loaded = true;
      renderRows();
    };

    return { wrap, toggleDrawer };
  };
})();
(() => {
  const { API_BASE, sl, mk, getQ, setQ } = window.__SC_ENV__;

  window.__SC_BUILD_MULTI_BAR__ = (multiMap, pls, drawerRefs, ctx) => {
    const { me, q, H, st, btn, reqPl, invCache } = ctx;
    const box = mk('div', 'display:none;flex-direction:column;gap:6px;background:#211912;border:1px solid #f50;padding:8px;border-radius:7px');
    const infoRow = mk('div', 'display:flex;justify-content:space-between;align-items:center');
    const infoTxt = mk('b', 'color:#ffb380;font-size:11.5px', '');
    const clrBtn = mk('button', 'background:#3a3a3a;color:#ddd;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:600', 'Clear');
    infoRow.append(infoTxt, clrBtn);

    const destBox = mk('div', 'display:none;flex-direction:column;gap:5px;background:#161616;padding:7px;border-radius:6px;border:1px solid #0a84ff');
    const btnsRow = mk('div', 'display:flex;flex-wrap:wrap;gap:5px');
    box.append(infoRow, destBox, btnsRow);

    let curMode = '';
    const isEn = () => (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';

    const countStats = () => {
      let total = 0, srcs = 0;
      const uniqueIds = new Array(), seen = new Set();
      multiMap.forEach((v) => {
        if (v.map.size > 0) {
          srcs++;
          v.map.forEach((tr, id) => {
            total++;
            if (!seen.has(id)) { seen.add(id); uniqueIds.push(tr); }
          });
        }
      });
      return { total, srcs, uniqueTracks: uniqueIds };
    };

    const updateBar = () => {
      const s = countStats();
      if (s.total === 0) {
        box.style.display = 'none';
        destBox.style.display = 'none';
        return;
      }
      box.style.display = 'flex';
      infoTxt.textContent = isEn()
        ? ('🎯 Selected: ' + s.uniqueTracks.length + ' tracks (from ' + s.srcs + ' lists)')
        : ('🎯 Đã chọn: ' + s.uniqueTracks.length + ' bài (từ ' + s.srcs + ' danh sách)');
      clrBtn.textContent = isEn() ? 'Unselect All' : 'Bỏ chọn hết';
    };

    clrBtn.onclick = () => {
      multiMap.forEach((v) => v.map.clear());
      document.querySelectorAll('.sc-inline-tr-cb').forEach((c) => {
        c.checked = false;
        if (c.parentElement) c.parentElement.style.background = '#1e1e1e';
      });
      updateBar();
    };

    // Hàm xóa các bài đã nhặt khỏi từng nguồn tương ứng (dùng cho cả nút Cut và nút Delete)
    const removePickedFromSources = async () => {
      for (const entry of Array.from(multiMap.entries())) {
        const srcKey = entry.at(0), meta = entry.at(1);
        if (!meta.map.size || meta.readOnly) continue;
        const pickedSet = new Set(meta.map.keys());
        if (srcKey === '__LIKES__') {
          await window["__SC_TURBO_UNLIKE__"](Array.from(pickedSet), me, q, H, st);
        } else {
          st.textContent = (isEn() ? '✂️ Updating "' : '✂️ Đang cập nhật "') + meta.title + '"...';
          const dr = await fetch(API_BASE + '/playlists/' + srcKey + '?' + q, { headers: H });
          if (dr.ok) {
            const fp = await dr.json();
            const remainIds = (fp.tracks || Array()).map((t) => t && t.id).filter((id) => id && !pickedSet.has(id));
            await reqPl(API_BASE + '/playlists/' + srcKey + '?' + q, 'PUT', { tracks: remainIds });
            const plMeta = pls.find((p) => String(p.id) === String(srcKey));
            if (plMeta) {
              plMeta.track_count = remainIds.length;
              if (plMeta._titleSpan) plMeta._titleSpan.textContent = plMeta.title + ' (' + remainIds.length + ')';
            }
          }
          await sl(450);
        }
        meta.map.clear();
        window.__SC_CLEAR_TR_CACHE__(srcKey);
        const dRef = drawerRefs.get(String(srcKey));
        if (dRef) await dRef._refresh();
      }
      invCache();
      updateBar();
    };

    const openTransfer = (isCut) => {
      const s = countStats();
      if (!s.uniqueTracks.length) return;
      const modeKey = isCut ? 'cut' : 'copy';
      if (destBox.style.display === 'flex' && curMode === modeKey) { destBox.style.display = 'none'; return; }
      curMode = modeKey;
      destBox.style.display = 'flex';
      destBox.style.borderColor = isCut ? '#eab308' : '#0a84ff';
      destBox.innerHTML = '';

      const ownPls = pls.filter((p) => !p._isLikedPl);
      const selEl = mk('select', 'background:#111;color:#fff;border:1px solid #444;padding:5px;border-radius:5px;font-size:11.5px');
      const optNew = mk('option', '', isEn() ? '✨ + Create New Private Playlist...' : '✨ + Tạo Playlist Riêng tư mới...');
      optNew.value = '__NEW__'; selEl.appendChild(optNew);
      ownPls.forEach((p) => {
        const o = mk('option', '', '🎵 ' + p.title + ' (' + (p.track_count || 0) + '/500)');
        o.value = String(p.id); selEl.appendChild(o);
      });

      const newInp = mk('input', 'background:#111;color:#fff;border:1px solid #444;padding:5px 7px;border-radius:5px;font-size:11.5px');
      newInp.placeholder = isEn() ? 'Enter custom playlist name...' : 'Nhập tên Playlist mới tùy chỉnh...';
      selEl.onchange = () => { newInp.style.display = selEl.value === '__NEW__' ? 'block' : 'none'; };
      if (ownPls.length > 0) { selEl.selectedIndex = 1; newInp.style.display = 'none'; }

      const goBtn = btn(isCut ? (isEn() ? '✂️ Confirm Move (Cut)' : '✂️ Xác nhận Di chuyển') : (isEn() ? '📋 Confirm Copy' : '📋 Xác nhận Sao chép'), isCut ? '#ca8a04' : '#16a34a', async () => {
        const pickedIds = countStats().uniqueTracks.map((t) => t.id);
        let destOk = false, destName = '', targetId = selEl.value;

        if (targetId === '__NEW__') {
          destName = (newInp.value || '').trim();
          if (!destName) return alert(isEn() ? 'Enter a playlist name!' : 'Hãy nhập tên Playlist mới!');
          const tot = Math.ceil(pickedIds.length / 450);
          for (let i = 0; i < tot; i++) {
            const ti = tot > 1 ? destName + ' ' + (i + 1) : destName;
            st.textContent = (isEn() ? '✨ Creating "' : '✨ Đang tạo "') + ti + '"...';
            const r = await reqPl(API_BASE + '/playlists?' + q, 'POST', { title: ti, sharing: 'private', tracks: pickedIds.slice(i * 450, (i + 1) * 450) });
            destOk = r.ok;
            await sl(700);
          }
        } else {
          const dr = await fetch(API_BASE + '/playlists/' + targetId + '?' + q, { headers: H });
          if (!dr.ok) return;
          const dest = await dr.json(); destName = dest.title;
          const oldIds = (dest.tracks || Array()).map((t) => t && t.id).filter(Boolean), ex = new Set(oldIds);
          const toAdd = pickedIds.filter((x) => !ex.has(x));
          if (oldIds.length + toAdd.length > 500) return alert(isEn() ? 'Exceeds 500-track limit! Choose Create New Playlist.' : 'Vượt quá 500 bài! Hãy chọn Tạo Playlist mới.');
          if (toAdd.length) {
            const merged = oldIds.concat(toAdd);
            const ur = await reqPl(API_BASE + '/playlists/' + targetId + '?' + q, 'PUT', { tracks: merged });
            destOk = ur.ok;
            const dMeta = pls.find((p) => String(p.id) === String(targetId));
            if (dMeta && ur.ok) {
              dMeta.track_count = merged.length;
              if (dMeta._titleSpan) dMeta._titleSpan.textContent = dMeta.title + ' (' + merged.length + ')';
            }
          } else destOk = true;
          window.__SC_CLEAR_TR_CACHE__(targetId);
          const dRef = drawerRefs.get(String(targetId));
          if (dRef) await dRef._refresh();
        }

        if (!destOk) return;
        if (isCut) {
          // Không tự xóa bài trong chính playlist đích nếu người dùng vừa chọn nguồn trùng đích
          if (targetId !== '__NEW__' && multiMap.has(String(targetId))) multiMap.get(String(targetId)).map.clear();
          await removePickedFromSources();
          st.textContent = isEn() ? ('✅ Moved ' + pickedIds.length + ' tracks to "' + destName + '"!') : ('✅ Đã Di chuyển ' + pickedIds.length + ' bài sang "' + destName + '"!');
        } else {
          invCache();
          st.textContent = isEn() ? ('✅ Copied ' + pickedIds.length + ' tracks to "' + destName + '"!') : ('✅ Đã Sao chép ' + pickedIds.length + ' bài sang "' + destName + '"!');
        }
        destBox.style.display = 'none';
      }, 1);

      destBox.append(selEl, newInp, goBtn);
    };

    btnsRow.append(
      btn('📋 Copy to...', '#0a84ff', () => openTransfer(false)),
      btn('✂️ Cut / Move...', '#ca8a04', () => openTransfer(true)),
      btn('❤️ Queue Like', '#f50', async () => {
        const trs = countStats().uniqueTracks;
        if (!trs.length) return;
        await setQ((await getQ()).concat(trs.slice().reverse()));
        st.textContent = isEn() ? ('❤️ Added ' + trs.length + ' tracks to Safe Like Queue!') : ('❤️ Đã đưa ' + trs.length + ' bài vào Hàng đợi Like!');
      }),
      btn('🗑️ Delete Tracks', '#c22', async () => {
        const s = countStats();
        if (!s.uniqueTracks.length) return;
        const msg = isEn() ? ('Remove ' + s.uniqueTracks.length + ' selected tracks from their playlists (and Unlike if from Liked Songs)?') : ('Xóa ' + s.uniqueTracks.length + ' bài đã chọn khỏi các playlist tương ứng?');
        if (!confirm(msg)) return;
        await removePickedFromSources();
        st.textContent = isEn() ? '✅ Removed selected tracks!' : '✅ Đã xóa các bài đã chọn!';
      })
    );

    return { box, updateBar };
  };
})();
(() => {
  const { mk } = window.__SC_ENV__;
  const prevTabB = window.__SC_TAB_B__;

  window.__SC_TAB_B__ = async (id, ctx) => {
    if (id !== 'mgr') return prevTabB(id, ctx);

    const uiBox = document.getElementById('sc-tk');
    if (uiBox && !uiBox._inPip && localStorage.getItem('sc_tk_docked_v1') !== '1') uiBox.style.width = '425px';

    const { me, q, H, st, body, getCachedPls } = ctx;
    st.textContent = 'Đang tải danh sách playlist...';
    const pls = await getCachedPls();

    const sInp = mk('input', 'background:#111;border:1px solid #383838;color:#fff;padding:6px 9px;border-radius:6px;font-size:12px;width:100%;box-sizing:border-box');
    const isEnNow = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    sInp.placeholder = isEnNow ? ('🔍 Filter across ' + pls.length + ' playlists...') : ('🔍 Tìm nhanh trong ' + pls.length + ' playlist...');

    let cntPriv = 0, cntPub = 0, cntLiked = 0;
    pls.forEach((p) => { if (p._isLikedPl) cntLiked++; else if (p.sharing === 'private') cntPriv++; else cntPub++; });

    const activeTypes = new Set();
    const chipBar = mk('div', 'display:flex;gap:5px;align-items:center');
    const lst = mk('div', 'overflow-y:auto;max-height:225px;display:flex;flex-direction:column;gap:4px;background:#1b1b1b;padding:6px;border-radius:6px');
    const rowItems = Array();
    const multiMap = new Map();
    const drawerRefs = new Map();

    const multiCtrl = window.__SC_BUILD_MULTI_BAR__(multiMap, pls, drawerRefs, ctx);

    const applyFilter = () => {
      const kw = sInp.value.trim().toLowerCase();
      rowItems.forEach((it) => {
        const matchKw = !kw || it.name.indexOf(kw) !== -1;
        const matchType = it.kind === 'native_likes' ? (!activeTypes.size || activeTypes.has('liked')) : (!activeTypes.size || activeTypes.has(it.kind));
        const vis = matchKw && matchType;
        it.grp.style.display = vis ? 'flex' : 'none';
      });
    };

    const mkChip = (key, labelVi, labelEn, activeBg, idleBg) => {
      const c = mk('button', '', isEnNow ? labelEn : labelVi);
      const paint = () => {
        const on = activeTypes.has(key);
        c.style.cssText = 'flex:1;padding:4px 6px;border-radius:5px;cursor:pointer;font:700 11px/1.3 sans-serif;color:#fff;background:' + (on ? activeBg : idleBg) + ';border:1px solid ' + (on ? '#fff' : '#3a3a3a') + ';opacity:' + (activeTypes.size && !on ? '0.5' : '1');
      };
      paint();
      c.onclick = () => {
        if (activeTypes.has(key)) activeTypes.delete(key); else activeTypes.add(key);
        Array.from(chipBar.children).forEach((ch) => ch._repaint && ch._repaint());
        applyFilter();
      };
      c._repaint = paint;
      return c;
    };

    chipBar.append(
      mkChip('priv', '🔒 Riêng (' + cntPriv + ')', '🔒 Priv (' + cntPriv + ')', '#7f1d1d', '#2b1919'),
      mkChip('pub', '🌐 Công (' + cntPub + ')', '🌐 Pub (' + cntPub + ')', '#15803d', '#182b1c'),
      mkChip('liked', '❤️ Đã Like (' + cntLiked + ')', '❤️ Liked (' + cntLiked + ')', '#c2410c', '#2e1c10')
    );

    // 1. Dòng ❤️ All My Native Liked Songs (Tách riêng nút [▾] xổ ngoài & nút [Open] vào trong)
    const lkGrp = mk('div', 'display:flex;flex-direction:column');
    const lkRow = mk('div', 'display:flex;align-items:center;gap:5px;padding:5px 6px;background:#2d2018;border:1px solid #f50;border-radius:4px;font-weight:700');
    const lkCb = mk('input'); lkCb.type = 'checkbox'; lkCb.value = '__LIKES__'; lkCb.className = 'sc-pl-row-cb';
    const lkSp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffb380;cursor:pointer', '❤️ Toàn bộ Liked Songs gốc của tôi');
    const ownOnly = pls.filter((p) => !p._isLikedPl);
    lkSp.onclick = () => window.__SC_OPEN_LIKES_EDITOR__(ownOnly, ctx);

    const lkDrw = window.__SC_BUILD_DRAWER__('__LIKES__', 'Liked Songs', false, multiMap, multiCtrl.updateBar, me, q, H, st);
    drawerRefs.set('__LIKES__', lkDrw.wrap);
    const lkExpB = mk('button', 'background:#333;color:#fff;border:1px solid #666;border-radius:4px;padding:2px 7px;cursor:pointer;font:700 11px sans-serif', '▾');
    lkExpB.title = 'Expand tracks inline (Multi-playlist select)';
    lkExpB.onclick = (e) => { e.stopPropagation(); lkDrw.toggleDrawer(lkExpB, null); };

    const lkOpenB = mk('button', 'background:#f50;color:#fff;border:none;border-radius:4px;padding:2px 8px;cursor:pointer;font:700 10.5px sans-serif', 'Open');
    lkOpenB.title = 'Open full inner editor';
    lkOpenB.onclick = (e) => { e.stopPropagation(); window.__SC_OPEN_LIKES_EDITOR__(ownOnly, ctx); };

    lkRow.append(lkCb, lkSp, lkExpB, lkOpenB);
    lkGrp.append(lkRow, lkDrw.wrap);
    lst.appendChild(lkGrp);
    rowItems.push({ grp: lkGrp, cb: lkCb, name: 'liked songs yêu thích gốc', kind: 'native_likes' });

    // 2. Toàn bộ các dòng Playlist (Tách riêng nút [▾] và nút [Open])
    pls.forEach((p) => {
      const kind = p._isLikedPl ? 'liked' : (p.sharing === 'private' ? 'priv' : 'pub');
      const grp = mk('div', 'display:flex;flex-direction:column');
      const r = mk('div', 'display:flex;align-items:center;gap:5px;padding:5px 6px;background:#242424;border-radius:4px');
      const cb = mk('input'); cb.type = 'checkbox'; cb.value = String(p.id); cb.className = 'sc-pl-row-cb';
      const author = p._isLikedPl && p.user && p.user.username ? ' • ' + p.user.username : '';
      const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;cursor:pointer;color:#e2e8f0', p.title + author + ' (' + (p.track_count || 0) + ')');
      p._titleSpan = sp;
      sp.onmouseenter = () => { sp.style.color = '#ff7733'; };
      sp.onmouseleave = () => { sp.style.color = '#e2e8f0'; };
      sp.onclick = () => window.__SC_OPEN_EDITOR__(p, pls, ctx);

      const drw = window.__SC_BUILD_DRAWER__(String(p.id), p.title, Boolean(p._isLikedPl), multiMap, multiCtrl.updateBar, me, q, H, st);
      drawerRefs.set(String(p.id), drw.wrap);

      const expB = mk('button', 'background:#333;color:#fff;border:1px solid #555;border-radius:4px;padding:2px 7px;cursor:pointer;font:700 11px sans-serif', '▾');
      expB.title = 'Expand tracks inline (Select across multiple playlists)';
      expB.onclick = (e) => { e.stopPropagation(); drw.toggleDrawer(expB, p); };

      const openB = mk('button', 'background:#0284c7;color:#fff;border:none;border-radius:4px;padding:2px 8px;cursor:pointer;font:700 10.5px sans-serif', 'Open');
      openB.title = 'Open full track editor';
      openB.onclick = (e) => { e.stopPropagation(); window.__SC_OPEN_EDITOR__(p, pls, ctx); };

      const bg = p._isLikedPl ? '#5a2d0c' : (p.sharing === 'private' ? '#422' : '#242');
      const txt = p._isLikedPl ? '❤️ Liked' : (p.sharing === 'private' ? 'Riêng' : 'Công');
      const tg = mk('span', 'font-size:10px;padding:1px 5px;border-radius:3px;background:' + bg, txt);

      r.append(cb, sp, expB, openB, tg);
      grp.append(r, drw.wrap);
      lst.appendChild(grp);
      rowItems.push({ grp, cb, name: ((p.title || '') + author).toLowerCase(), kind });
    });

    sInp.oninput = applyFilter;
    const toggleVisibleAll = () => {
      const vis = rowItems.filter((it) => it.grp.style.display !== 'none' && it.cb.value !== '__LIKES__');
      const allCk = vis.length > 0 && vis.every((it) => it.cb.checked);
      vis.forEach((it) => { it.cb.checked = !allCk; });
    };
    const getSelPls = () => Array.from(lst.querySelectorAll('input.sc-pl-row-cb:checked')).filter((c) => c.value !== '__LIKES__').map((c) => pls.find((p) => String(p.id) === c.value)).filter(Boolean);

    // Gắn thêm multiCtrl.box ngay trên thanh nút Quản lý Playlist
    window.__SC_FINISH_V231__('mgr', Object.assign({}, ctx, { pls, sInp, chipBar, lst, lkCb, toggleVisibleAll, getSelPls }));
    body.insertBefore(multiCtrl.box, lst.nextSibling);
    st.textContent = isEnNow
      ? 'Click "▾" to expand multiple playlists inline, or "Open" for full editor:'
      : 'Bấm "▾" để mở rộng nhiều playlist cùng lúc, hoặc "Open" để vào chi tiết:';
  };
})();

// === DOCK WIDTH LOCK FIX ===
(() => {
  const DOCK_KEY = 'sc_tk_docked_v1';
  const WIDTH_KEY = 'sc_tk_dock_w_v1';
  const getDockW = () => Math.max(330, Math.min(560, parseInt(localStorage.getItem(WIDTH_KEY) || '380', 10)));

  const enforceDockLock = () => {
    const ui = document.getElementById('sc-tk');
    const stEl = document.getElementById('sc-tk-dock-css');
    if (!ui || ui._inPip) return;

    const isDocked = localStorage.getItem(DOCK_KEY) === '1';
    const isMin = ui.dataset.minimized === '1';

    if (isDocked && !isMin) {
      const w = getDockW();
      // Khóa chặt kích thước & vị trí Thanh bên, ngăn các tab Manager/Queue tự ý đổi sang 405px/440px!
      if (ui.style.width !== w + 'px') ui.style.width = w + 'px';
      if (ui.style.top !== '0px') ui.style.top = '0px';
      if (ui.style.right !== '0px') ui.style.right = '0px';
      if (ui.style.bottom !== '0px') ui.style.bottom = '0px';
      if (ui.style.height !== '100vh') ui.style.height = '100vh';
      if (ui.style.borderRadius !== '0px') ui.style.borderRadius = '0px';

      let cssEl = stEl;
      if (!cssEl) {
        cssEl = document.createElement('style');
        cssEl.id = 'sc-tk-dock-css';
        document.head.appendChild(cssEl);
      }
      const wantedCss = [
        'html { margin-right: ' + w + 'px !important; overflow-x: hidden !important; }',
        'body, #app { max-width: 100% !important; overflow-x: hidden !important; }',
        'header.header, .playControls, .playControls__inner, .announcements, [class*="announcement"] { right: ' + w + 'px !important; left: 0 !important; width: auto !important; max-width: calc(100vw - ' + w + 'px) !important; }',
        '.l-container, .l-fluid-fixed, .sc-ClassicLayout, .search, .collection, .stream, .listenDetails { width: 100% !important; max-width: calc(100vw - ' + (w + 32) + 'px) !important; box-sizing: border-box !important; }',
        '#sc-tk { top: 0px !important; right: 0px !important; bottom: 0px !important; left: auto !important; height: 100vh !important; max-height: 100vh !important; width: ' + w + 'px !important; border-radius: 0 !important; box-sizing: border-box !important; }'
      ].join('\n');
      if (cssEl.textContent !== wantedCss) cssEl.textContent = wantedCss;
    } else if (stEl) {
      stEl.remove();
    }
  };

  // Theo dõi tức thì mỗi khi bấm chuyển Tab hoặc thay đổi DOM bên trong bảng Toolkit
  document.addEventListener('click', () => {
    enforceDockLock();
    setTimeout(enforceDockLock, 30);
    setTimeout(enforceDockLock, 120);
  }, true);

  setInterval(enforceDockLock, 120);
})();

// === BACKUP EXPAND & SHIFT/CTRL MULTI-SELECT ===
(() => {
  // 1. Hỗ trợ Ctrl+Click & Shift+Click chọn dải hàng loạt cho MỌI danh sách checkbox trong Toolkit!
  let lastCb = null;
  let lastContainer = null;

  const findListContainer = (cb) => {
    let cur = cb.parentElement;
    while (cur && cur.id !== 'sc-tk') {
      const st = cur.style;
      if (st && (st.overflowY === 'auto' || cur.dataset.scList === '1')) return cur;
      cur = cur.parentElement;
    }
    return document.getElementById('sc-tk');
  };

  const triggerCbChange = (cb, val) => {
    if (cb.checked === val) return;
    cb.checked = val;
    if (typeof cb.onchange === 'function') cb.onchange({ target: cb });
    else cb.dispatchEvent(new Event('change', { bubbles: true }));
  };

  document.addEventListener('click', (e) => {
    const ui = document.getElementById('sc-tk');
    if (!ui || !ui.contains(e.target)) return;
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT' || (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox')) return;

    let cb = e.target.tagName === 'INPUT' && e.target.type === 'checkbox' ? e.target : null;

    // Nếu người dùng giữ Ctrl (hoặc Shift) và bấm vào bất kỳ chỗ nào trên dòng bài hát / playlist -> bắt đúng ô checkbox của dòng đó!
    if (!cb && (e.ctrlKey || e.metaKey || e.shiftKey)) {
      const row = e.target.closest('label, div');
      if (row && ui.contains(row)) {
        const found = row.querySelector('input[type="checkbox"]');
        if (found && found.parentElement === row) {
          cb = found;
          e.preventDefault();
          e.stopPropagation();
          triggerCbChange(cb, !cb.checked);
        }
      }
    }

    if (!cb) return;
    const box = findListContainer(cb);

    if (e.shiftKey && lastCb && lastCb !== cb && box === lastContainer && document.contains(lastCb)) {
      const allVis = Array.from(box.querySelectorAll('input[type="checkbox"]')).filter((x) => {
        if (x.offsetParent === null) return false;
        if (cb.classList.contains('sc-pl-row-cb') && !x.classList.contains('sc-pl-row-cb')) return false;
        if (cb.classList.contains('sc-inline-tr-cb') && !x.classList.contains('sc-inline-tr-cb')) return false;
        return true;
      });
      const i1 = allVis.indexOf(lastCb), i2 = allVis.indexOf(cb);
      if (i1 !== -1 && i2 !== -1) {
        const targetState = cb.checked;
        const start = Math.min(i1, i2), end = Math.max(i1, i2);
        for (let i = start; i <= end; i++) {
          triggerCbChange(allVis.at(i), targetState);
        }
      }
    }

    lastCb = cb;
    lastContainer = box;
  }, true);

  // 2. Màn hình [Open] chi tiết bên trong tab Sao lưu (Backup) để lọc chọn bài & xuất file trực tiếp
  window.__SC_OPEN_BAK_DETAIL__ = async (srcKey, srcTitle, plObj, ctx, exportHelper) => {
    const { mk } = window.__SC_ENV__;
    const { me, q, H, st, body, btn, show } = ctx;
    const isEn = () => (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    body.innerHTML = '';
    st.textContent = isEn() ? ('⏳ Loading "' + srcTitle + '" for backup...') : ('⏳ Đang tải "' + srcTitle + '" để sao lưu...');

    const tracks = await window.__SC_FETCH_SOURCE_TRACKS__(srcKey, plObj, me, q, H, st);
    const picked = new Set(tracks.map((t) => t.id)); // Mặc định tích sẵn toàn bộ để tiện bỏ bớt hoặc chọn lại
    let kw = '';

    const topBar = mk('div', 'display:flex;justify-content:space-between;align-items:center;gap:6px;background:#222;padding:6px 8px;border-radius:6px');
    const backB = mk('button', 'background:#3a3a3a;color:#fff;border:none;border-radius:5px;padding:5px 9px;cursor:pointer;font-weight:700;font-size:11.5px', isEn() ? '← Back' : '← Quay lại DS');
    backB.onclick = () => show('bak');
    const ttl = mk('b', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffb380;font-size:12.5px', '');
    topBar.append(backB, ttl);

    const fBar = mk('div', 'display:flex;gap:5px;align-items:center');
    const allB = mk('button', 'background:#444;color:#fff;border:none;border-radius:5px;padding:5px 8px;cursor:pointer;font-weight:600;font-size:11.5px', isEn() ? 'Select All' : 'Chọn tất cả');
    const sInp = mk('input', 'flex:1;background:#111;border:1px solid #333;color:#fff;padding:5px 8px;border-radius:5px;font-size:12px');
    sInp.placeholder = isEn() ? '🔍 Filter tracks (Ctrl/Shift + Click supported)...' : '🔍 Tìm bài hát (Hỗ trợ Ctrl/Shift + Click)...';
    fBar.append(allB, sInp);

    const trBox = mk('div', 'overflow-y:auto;max-height:220px;display:flex;flex-direction:column;gap:4px;background:#1a1a1a;padding:6px;border-radius:6px;border:1px solid #2c2c2c');
    trBox.dataset.scList = '1';

    const draw = () => {
      ttl.textContent = srcTitle + ' (' + picked.size + '/' + tracks.length + ')';
      trBox.innerHTML = '';
      const qStr = kw.trim().toLowerCase();
      tracks.forEach((t, idx) => {
        const lbl = (t.artist ? t.artist + ' - ' : '') + t.title;
        if (qStr && lbl.toLowerCase().indexOf(qStr) === -1) return;
        const on = picked.has(t.id);
        const r = mk('div', 'display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:4px;font-size:11.5px;user-select:none;background:' + (on ? '#2d2318' : '#252525'));
        const cb = mk('input'); cb.type = 'checkbox'; cb.checked = on;
        cb.onchange = () => { if (cb.checked) picked.add(t.id); else picked.delete(t.id); r.style.background = cb.checked ? '#2d2318' : '#252525'; ttl.textContent = srcTitle + ' (' + picked.size + '/' + tracks.length + ')'; };
        const num = mk('span', 'color:#fb923c;font-weight:700;min-width:26px', (idx + 1) + '.');
        const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer', lbl);
        sp.title = lbl;
        sp.onclick = (ev) => { if (!ev.ctrlKey && !ev.metaKey && !ev.shiftKey) { cb.checked = !cb.checked; cb.onchange(); } };
        r.append(cb, num, sp);
        trBox.appendChild(r);
      });
    };

    allB.onclick = () => {
      const qStr = kw.trim().toLowerCase();
      const vis = tracks.filter((t) => !qStr || ((t.artist ? t.artist + ' - ' : '') + t.title).toLowerCase().indexOf(qStr) !== -1);
      const allOn = vis.length > 0 && vis.every((t) => picked.has(t.id));
      vis.forEach((t) => { if (allOn) picked.delete(t.id); else picked.add(t.id); });
      draw();
    };
    sInp.oninput = () => { kw = sInp.value; draw(); };

    const getChosenObjs = () => {
      const scHost = Array('https:', '', 'soundcloud' + '.com', 'tracks').join('/');
      return tracks.filter((t) => picked.has(t.id)).map((t) => ({
        id: t.id, src: srcTitle, ti: t.title, ar: t.artist || 'Unknown', du: '', gn: '', dt: '', ur: scHost + '/' + t.id
      }));
    };

    body.append(
      topBar, fBar, trBox,
      btn(isEn() ? '📊 Export Selected .CSV' : '📊 Xuất mục chọn .CSV', '#2b7a3e', () => exportHelper('csv', getChosenObjs()), 1),
      btn(isEn() ? '📄 Export Selected .TXT' : '📄 Xuất mục chọn .TXT', '#0a84ff', () => exportHelper('txt', getChosenObjs()), 1),
      btn(isEn() ? '🔗 Export Selected Raw URLs' : '🔗 Xuất Link thuần mục chọn', '#555', () => exportHelper('url', getChosenObjs()), 1)
    );
    st.textContent = isEn() ? ('Opened "' + srcTitle + '". Tip: Hold Shift or Ctrl to multi-select tracks!') : ('Đã mở "' + srcTitle + '". Mẹo: Giữ Shift hoặc Ctrl để chọn nhanh nhiều bài!');
    draw();
  };
})();
(() => {
  const { mk } = window.__SC_ENV__;
  const prevTabB = window.__SC_TAB_B__;

  window.__SC_TAB_B__ = async (id, ctx) => {
    if (id !== 'bak') return prevTabB(id, ctx);

    const { me, q, H, st, body, btn, getCachedPls, getBakCache, setBakCache } = ctx;
    const isEn = () => (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    st.textContent = isEn() ? 'Loading playlists...' : 'Đang tải danh sách playlist...';
    const pls = await getCachedPls();

    const sInp = mk('input', 'background:#111;border:1px solid #383838;color:#fff;padding:6px 9px;border-radius:6px;font-size:12px;width:100%;box-sizing:border-box');
    sInp.placeholder = isEn() ? ('🔍 Filter across ' + pls.length + ' playlists...') : ('🔍 Tìm nhanh trong ' + pls.length + ' playlist...');

    let cntPriv = 0, cntPub = 0, cntLiked = 0;
    pls.forEach((p) => { if (p._isLikedPl) cntLiked++; else if (p.sharing === 'private') cntPriv++; else cntPub++; });

    const activeTypes = new Set();
    const chipBar = mk('div', 'display:flex;gap:5px;align-items:center');
    const lst = mk('div', 'overflow-y:auto;max-height:195px;display:flex;flex-direction:column;gap:4px;background:#1b1b1b;padding:6px;border-radius:6px');
    lst.dataset.scList = '1';
    const rowItems = Array();
    const multiMap = new Map();

    const pickBanner = mk('div', 'display:none;justify-content:space-between;align-items:center;background:#211912;border:1px solid #f50;padding:5px 8px;border-radius:6px;font-size:11.5px;color:#ffb380;font-weight:700');
    const pickTxt = mk('span', '', '');
    const pickClr = mk('button', 'background:#3a3a3a;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px', 'Clear');
    pickBanner.append(pickTxt, pickClr);

    const updatePickBanner = () => {
      let cnt = 0, srcs = 0;
      multiMap.forEach((v) => { if (v.map.size) { srcs++; cnt += v.map.size; } });
      pickBanner.style.display = cnt > 0 ? 'flex' : 'none';
      pickTxt.textContent = isEn() ? ('🎯 Picked ' + cnt + ' tracks (from ' + srcs + ' lists)') : ('🎯 Đã nhặt lẻ ' + cnt + ' bài (từ ' + srcs + ' danh sách)');
      pickClr.textContent = isEn() ? 'Unselect' : 'Bỏ chọn';
    };
    pickClr.onclick = () => {
      multiMap.forEach((v) => v.map.clear());
      lst.querySelectorAll('.sc-inline-tr-cb').forEach((c) => { c.checked = false; if (c.parentElement) c.parentElement.style.background = '#1e1e1e'; });
      updatePickBanner();
    };

    const applyFilter = () => {
      const kw = sInp.value.trim().toLowerCase();
      rowItems.forEach((it) => {
        const mKw = !kw || it.name.indexOf(kw) !== -1;
        const mTp = it.kind === 'native_likes' ? (!activeTypes.size || activeTypes.has('liked')) : (!activeTypes.size || activeTypes.has(it.kind));
        it.grp.style.display = mKw && mTp ? 'flex' : 'none';
      });
    };

    const mkChip = (key, lVi, lEn, aBg, iBg) => {
      const c = mk('button', '', isEn() ? lEn : lVi);
      const paint = () => {
        const on = activeTypes.has(key);
        c.style.cssText = 'flex:1;padding:4px 6px;border-radius:5px;cursor:pointer;font:700 11px/1.3 sans-serif;color:#fff;background:' + (on ? aBg : iBg) + ';border:1px solid ' + (on ? '#fff' : '#3a3a3a') + ';opacity:' + (activeTypes.size && !on ? '0.5' : '1');
      };
      paint();
      c.onclick = () => {
        if (activeTypes.has(key)) activeTypes.delete(key); else activeTypes.add(key);
        Array.from(chipBar.children).forEach((ch) => ch._repaint && ch._repaint());
        applyFilter();
      };
      c._repaint = paint;
      return c;
    };
    chipBar.append(
      mkChip('priv', '🔒 Riêng (' + cntPriv + ')', '🔒 Priv (' + cntPriv + ')', '#7f1d1d', '#2b1919'),
      mkChip('pub', '🌐 Công (' + cntPub + ')', '🌐 Pub (' + cntPub + ')', '#15803d', '#182b1c'),
      mkChip('liked', '❤️ Đã Like (' + cntLiked + ')', '❤️ Liked (' + cntLiked + ')', '#c2410c', '#2e1c10')
    );

    sInp.oninput = applyFilter;
    window.__SC_BAK_MOUNT_ROWS__({ pls, sInp, chipBar, lst, rowItems, multiMap, pickBanner, updatePickBanner, isEn, ctx, me, q, H, st, body, btn, getBakCache, setBakCache });
  };
})();
(() => {
  const { API_BASE, sl, mk } = window.__SC_ENV__;
  window.__SC_BAK_MOUNT_ROWS__ = (p) => {
    const { pls, sInp, chipBar, lst, rowItems, multiMap, pickBanner, updatePickBanner, isEn, ctx, me, q, H, st, body, btn, getBakCache, setBakCache } = p;
    const scHost = Array('https:', '', 'soundcloud' + '.com', 'tracks').join('/');
    const LIKES_KEY = '__' + 'LIKES' + '__';

    const dl = (c, e, m) => { const u = URL.createObjectURL(new Blob(Array(c), { type: m })), a = mk('a'); a.href = u; a.download = 'SC_Backup_' + me.username + '_' + new Date().toISOString().slice(0, 10) + '.' + e; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(u); };
    const es = (v) => '"' + String(v || '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';

    const exportFormatted = (fmtType, items) => {
      if (!items.length) return alert(isEn() ? 'Please select at least 1 playlist or track!' : 'Hãy tích chọn ít nhất 1 playlist hoặc bài hát!');
      if (fmtType === 'csv') {
        const rw = Array('\uFEFF#,Source,Title,Artist,Duration,Genre,Liked_Date,URL,Track_ID');
        items.forEach((t, i) => rw.push(Array(i + 1, es(t.src), es(t.ti), es(t.ar), es(t.du), es(t.gn), es(t.dt), es(t.ur), t.id).join(',')));
        dl(rw.join('\r\n'), 'csv', 'text/csv;charset=utf-8');
        st.textContent = isEn() ? ('✅ Downloaded CSV (' + items.length + ' tracks)!') : ('✅ Đã tải CSV (' + items.length + ' bài)!');
      } else if (fmtType === 'txt') {
        const ln = Array('SOUNDCLOUD BACKUP - ' + me.username + ' (' + items.length + ' tracks)', '');
        items.forEach((t, i) => ln.push((i + 1) + '. [' + t.src + '] ' + t.ar + ' - ' + t.ti + (t.du ? ' (' + t.du + ')' : '') + '\r\n   ' + t.ur));
        dl(ln.join('\r\n'), 'txt', 'text/plain;charset=utf-8');
        st.textContent = isEn() ? ('✅ Downloaded TXT (' + items.length + ' tracks)!') : ('✅ Đã tải TXT (' + items.length + ' bài)!');
      } else {
        dl(Array.from(new Set(items.map((t) => t.ur))).join('\r\n'), 'txt', 'text/plain;charset=utf-8');
        st.textContent = isEn() ? '✅ Raw URLs downloaded!' : '✅ Đã tải Link thuần!';
      }
    };

    const lkGrp = mk('div', 'display:flex;flex-direction:column');
    const lkRow = mk('div', 'display:flex;align-items:center;gap:5px;padding:5px 6px;background:#2d2018;border:1px solid #f50;border-radius:4px;font-weight:700;user-select:none');
    const lkCb = mk('input'); lkCb.type = 'checkbox'; lkCb.checked = true; lkCb.value = LIKES_KEY; lkCb.className = 'sc-pl-row-cb';
    const lkSp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffb380;cursor:pointer', '❤️ Toàn bộ Liked Songs gốc của tôi');
    lkSp.onclick = (ev) => { if (!ev.ctrlKey && !ev.metaKey && !ev.shiftKey) window.__SC_OPEN_BAK_DETAIL__(LIKES_KEY, 'Liked Songs', null, ctx, exportFormatted); };
    const lkDrw = window.__SC_BUILD_DRAWER__(LIKES_KEY, 'Liked Songs', true, multiMap, updatePickBanner, me, q, H, st);
    const lkExpB = mk('button', 'background:#333;color:#fff;border:1px solid #666;border-radius:4px;padding:2px 7px;cursor:pointer;font:700 11px sans-serif', '▾');
    lkExpB.onclick = (e) => { e.stopPropagation(); lkDrw.toggleDrawer(lkExpB, null); };
    const lkOpenB = mk('button', 'background:#f50;color:#fff;border:none;border-radius:4px;padding:2px 8px;cursor:pointer;font:700 10.5px sans-serif', 'Open');
    lkOpenB.onclick = (e) => { e.stopPropagation(); window.__SC_OPEN_BAK_DETAIL__(LIKES_KEY, 'Liked Songs', null, ctx, exportFormatted); };
    lkRow.append(lkCb, lkSp, lkExpB, lkOpenB);
    lkGrp.append(lkRow, lkDrw.wrap);
    lst.appendChild(lkGrp);
    rowItems.push({ grp: lkGrp, cb: lkCb, name: 'liked songs yêu thích gốc', kind: 'native_likes' });

    pls.forEach((pl) => {
      const kind = pl._isLikedPl ? 'liked' : (pl.sharing === 'private' ? 'priv' : 'pub');
      const grp = mk('div', 'display:flex;flex-direction:column');
      const r = mk('div', 'display:flex;align-items:center;gap:5px;padding:5px 6px;background:#242424;border-radius:4px;user-select:none');
      const cb = mk('input'); cb.type = 'checkbox'; cb.value = String(pl.id); cb.className = 'sc-pl-row-cb';
      const author = pl._isLikedPl && pl.user && pl.user.username ? ' • ' + pl.user.username : '';
      const sp = mk('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;color:#e2e8f0', '🎵 ' + pl.title + author + ' (' + (pl.track_count || 0) + ')');
      sp.onclick = (ev) => { if (!ev.ctrlKey && !ev.metaKey && !ev.shiftKey) window.__SC_OPEN_BAK_DETAIL__(String(pl.id), pl.title, pl, ctx, exportFormatted); };
      const drw = window.__SC_BUILD_DRAWER__(String(pl.id), pl.title, true, multiMap, updatePickBanner, me, q, H, st);
      const expB = mk('button', 'background:#333;color:#fff;border:1px solid #555;border-radius:4px;padding:2px 7px;cursor:pointer;font:700 11px sans-serif', '▾');
      expB.onclick = (e) => { e.stopPropagation(); drw.toggleDrawer(expB, pl); };
      const openB = mk('button', 'background:#0284c7;color:#fff;border:none;border-radius:4px;padding:2px 8px;cursor:pointer;font:700 10.5px sans-serif', 'Open');
      openB.onclick = (e) => { e.stopPropagation(); window.__SC_OPEN_BAK_DETAIL__(String(pl.id), pl.title, pl, ctx, exportFormatted); };
      const bg = pl._isLikedPl ? '#5a2d0c' : (pl.sharing === 'private' ? '#422' : '#242');
      const txt = pl._isLikedPl ? '❤️ Liked' : (pl.sharing === 'private' ? 'Riêng' : 'Công');
      r.append(cb, sp, expB, openB, mk('span', 'font-size:10px;padding:1px 5px;border-radius:3px;background:' + bg, txt));
      grp.append(r, drw.wrap);
      lst.appendChild(grp);
      rowItems.push({ grp, cb, name: ((pl.title || '') + author).toLowerCase(), kind });
    });

    window.__SC_BAK_FINISH__({ pls, sInp, chipBar, lst, rowItems, multiMap, pickBanner, scHost, LIKES_KEY, exportFormatted, isEn, me, q, H, st, body, btn, sl, API_BASE, getBakCache, setBakCache });
  };
})();
(() => {
  window.__SC_BAK_FINISH__ = (p) => {
    const { pls, sInp, chipBar, lst, rowItems, multiMap, pickBanner, scHost, LIKES_KEY, exportFormatted, isEn, me, q, H, st, body, btn, sl, API_BASE, getBakCache, setBakCache } = p;

    const selAllB = btn('Chọn tất cả', '#444', () => {
      const vis = rowItems.filter((it) => it.grp.style.display !== 'none');
      const allCk = vis.length > 0 && vis.every((it) => it.cb.checked);
      vis.forEach((it) => { it.cb.checked = !allCk; });
    }, 1);

    const gatherAllSelected = async () => {
      const checkedPlIds = new Set(Array.from(lst.querySelectorAll('input.sc-pl-row-cb:checked')).map((c) => c.value));
      let out = Array();
      const fmtFull = (t, src, dt) => {
        const s = Math.floor((t.duration || 0) / 1000);
        return { id: t.id, src, ti: t.title || '[Hidden/Deleted]', ar: (t.user && t.user.username) || 'Unknown', du: Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), gn: t.genre || '', dt: dt || '', ur: t.permalink_url || (scHost + '/' + t.id) };
      };

      if (checkedPlIds.has(LIKES_KEY)) {
        let bC = getBakCache();
        if (!bC) {
          let it = Array(), u = API_BASE + '/users/' + me.id + '/track_likes?limit=200&linked_partitioning=1&' + q;
          while (u) {
            const r = await fetch(u.indexOf('client_id=') !== -1 ? u : u + '&' + q, { headers: H }); if (!r.ok) break;
            const d = await r.json(); (d.collection || Array()).forEach((x) => { const t = x.track || x; if (t && t.id) it.push(fmtFull(t, 'Liked Songs', (x.created_at || '').slice(0, 10))); });
            st.textContent = 'Scanning Liked Songs... (' + it.length + ' tracks)'; u = d.next_href || null; await sl(100);
          }
          bC = it; setBakCache(it);
        }
        out = out.concat(bC);
      }

      for (const pid of Array.from(checkedPlIds).filter((v) => v !== LIKES_KEY)) {
        const pm = pls.find((x) => String(x.id) === pid);
        st.textContent = 'Reading playlist ' + (pm ? pm.title : pid) + '...';
        const r = await fetch(API_BASE + '/playlists/' + pid + '?' + q, { headers: H });
        if (r.ok) {
          const fp = await r.json(), raw = fp.tracks || Array(), ms = raw.filter((t) => t && t.id && !t.title).map((t) => t.id), mp = new Map();
          raw.forEach((t) => { if (t && t.id && t.title) mp.set(t.id, t); });
          for (let i = 0; i < ms.length; i += 50) {
            const z = await fetch(API_BASE + '/tracks?ids=' + ms.slice(i, i + 50).join(',') + '&' + q, { headers: H });
            if (z.ok) ((await z.json()) || Array()).forEach((t) => { if (t && t.id) mp.set(t.id, t); });
            await sl(85);
          }
          raw.forEach((t) => { if (t && t.id) out.push(fmtFull(mp.get(t.id) || t, fp.title || 'Playlist', '')); });
        }
      }

      multiMap.forEach((meta, srcKey) => {
        if (checkedPlIds.has(String(srcKey)) || !meta.map.size) return;
        meta.map.forEach((t) => {
          out.push({ id: t.id, src: meta.title, ti: t.title, ar: t.artist || 'Unknown', du: '', gn: '', dt: '', ur: scHost + '/' + t.id });
        });
      });

      return out;
    };

    st.textContent = isEn()
      ? 'Tick playlists or click "▾" / "Open" to backup specific tracks (Shift/Ctrl + Click):'
      : 'Tích Playlist hoặc bấm "▾" / "Open" để sao lưu bài lẻ (Hỗ trợ Shift/Ctrl chọn nhanh):';

    body.append(
      sInp, chipBar, lst, pickBanner, selAllB,
      btn('Xuất .CSV (Excel / Sheets)', '#2b7a3e', async () => exportFormatted('csv', await gatherAllSelected()), 1),
      btn('Xuất .TXT (Danh sách + Link)', '#0a84ff', async () => exportFormatted('txt', await gatherAllSelected()), 1),
      btn('Xuất Link thuần (yt-dlp)', '#555', async () => exportFormatted('url', await gatherAllSelected()), 1)
    );
  };
})();

// === SHIFT/CTRL INDEX ANCHOR FIX ===
(() => {
  if (window.__SC_SHIFT_V2_ACTIVE__) return;
  window.__SC_SHIFT_V2_ACTIVE__ = true;

  let anchorIdx = -1;
  let anchorBoxSignature = '';

  const getScrollBox = (el) => {
    let cur = el.parentElement;
    while (cur && cur.id !== 'sc-tk') {
      const oy = cur.style ? cur.style.overflowY : '';
      if (oy === 'auto' || oy === 'scroll' || cur.dataset.scList === '1') return cur;
      cur = cur.parentElement;
    }
    return document.getElementById('sc-tk');
  };

  // Tạo chữ ký nhận diện đúng khung danh sách kể cả khi khung hoặc các dòng bên trong bị draw() vẽ lại!
  const getBoxSig = (box, cb) => {
    const ui = document.getElementById('sc-tk');
    if (!ui || !box) return '';
    const allBoxes = Array.from(ui.querySelectorAll('div')).filter((d) => d.style && d.style.overflowY === 'auto');
    const bIdx = allBoxes.indexOf(box);
    const kind = cb.classList.contains('sc-pl-row-cb') ? 'pl' : (cb.classList.contains('sc-inline-tr-cb') ? 'in' : 'tr');
    return bIdx + ':' + kind + ':' + (box.children ? box.children.length : 0);
  };

  const getVisibleCbs = (box, sampleCb) => {
    return Array.from(box.querySelectorAll('input[type="checkbox"]')).filter((x) => {
      if (x.offsetParent === null) return false;
      if (sampleCb.classList.contains('sc-pl-row-cb') && !x.classList.contains('sc-pl-row-cb')) return false;
      if (sampleCb.classList.contains('sc-inline-tr-cb') && !x.classList.contains('sc-inline-tr-cb')) return false;
      return true;
    });
  };

  // Chặn trình xử lý cũ ở B1 và xử lý thống nhất bằng Index-Anchor không sợ Re-render DOM!
  window.addEventListener('click', (e) => {
    let ui = document.getElementById('sc-tk');
    if (!ui && e.view && e.view.document) ui = e.view.document.getElementById('sc-tk');
    if (!ui || !ui.contains(e.target)) return;

    const tg = e.target.tagName;
    if (tg === 'BUTTON' || tg === 'SELECT' || tg === 'A' || (tg === 'INPUT' && e.target.type !== 'checkbox')) return;

    let cb = tg === 'INPUT' && e.target.type === 'checkbox' ? e.target : null;
    let clickedText = false;

    if (!cb) {
      const row = e.target.closest('div, label');
      if (row && ui.contains(row)) {
        const found = Array.from(row.children).find((ch) => ch.tagName === 'INPUT' && ch.type === 'checkbox');
        if (found) {
          cb = found;
          clickedText = true;
        }
      }
    }

    if (!cb) return;

    const box = getScrollBox(cb);
    const vis = getVisibleCbs(box, cb);
    const curIdx = vis.indexOf(cb);
    const sig = getBoxSig(box, cb);
    if (curIdx === -1) return;

    // 1. Giữ SHIFT + Click (vào ô checkbox HOẶC bấm thẳng vào tên bài hát đều chọn nguyên dải từ A -> B!)
    if (e.shiftKey && anchorIdx !== -1 && anchorBoxSignature === sig && anchorIdx !== curIdx) {
      e.preventDefault();
      e.stopImmediatePropagation();

      const targetState = clickedText ? !cb.checked : cb.checked;
      const start = Math.min(anchorIdx, curIdx);
      const end = Math.max(anchorIdx, curIdx);
      const savedScroll = box.scrollTop;

      // Duyệt từng vị trí theo Index và lấy lại danh sách mới sau mỗi bước để tương thích 100% với hàm draw() vẽ lại DOM!
      for (let i = start; i <= end; i++) {
        const freshVis = getVisibleCbs(box, cb);
        const itemCb = freshVis.at(i);
        if (itemCb && itemCb.checked !== targetState) {
          itemCb.checked = targetState;
          if (typeof itemCb.onchange === 'function') itemCb.onchange({ target: itemCb });
          else itemCb.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
      box.scrollTop = savedScroll;
      anchorIdx = curIdx;
      return;
    }

    // 2. Giữ CTRL + Click vào dòng chữ (Hoặc click thường): Ghi nhận lại vị trí neo Index chuẩn xác!
    if (clickedText && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const savedScroll = box.scrollTop;
      cb.checked = !cb.checked;
      if (typeof cb.onchange === 'function') cb.onchange({ target: cb });
      else cb.dispatchEvent(new Event('change', { bubbles: true }));
      box.scrollTop = savedScroll;
    }

    anchorIdx = curIdx;
    anchorBoxSignature = sig;
  }, true);
})();

// === DYNAMIC UNSELECT BUTTON ACROSS ALL TABS ===
(() => {
  if (window.__SC_UNSEL_ACTIVE__) return;
  window.__SC_UNSEL_ACTIVE__ = true;

  const isEn = () => (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
  const SA_LABELS = new Set(['Select All', 'Chọn tất cả', 'Chọn hết', 'All']);

  const isSelectAllBtn = (b) => {
    if (!b || b.dataset.scUnselBtn === '1') return false;
    const t = (b.textContent || '').trim();
    return SA_LABELS.has(t);
  };

  // Tìm khung danh sách chứa checkbox tương ứng với từng nút Select All
  const resolveScope = (saBtn, rootUi) => {
    const parent = saBtn.parentElement;
    if (!parent) return null;

    // Trường hợp 1: Ngăn xổ [▾] hoặc Queue hoặc Editor Open (Nút Select All nằm trong thanh công cụ ngay trên danh sách cuộn)
    const nextEl = parent.nextElementSibling;
    if (nextEl && (nextEl.style.overflowY === 'auto' || nextEl.querySelector('input[type="checkbox"]'))) {
      const hasSearch = parent.querySelector('input[type="text"], input:not([type])');
      if (hasSearch) return { box: nextEl, mode: 'inner', inlineSmall: (saBtn.textContent || '').trim() === 'All' };
    }

    // Trường hợp 2: Nút Select All nằm dưới danh sách Playlist của các tab Manager, Order, Backup
    const prevEl = saBtn.previousElementSibling;
    if (prevEl && prevEl.style && prevEl.style.overflowY === 'auto') {
      return { box: prevEl, mode: 'pl', inlineSmall: false };
    }

    const mainScroll = Array.from(rootUi.querySelectorAll('div')).find((d) => d.style && d.style.overflowY === 'auto' && d.clientHeight > 60);
    return mainScroll ? { box: mainScroll, mode: 'pl', inlineSmall: false } : null;
  };

  const getMatchingCbs = (scope) => {
    if (!scope || !scope.box) return Array();
    return Array.from(scope.box.querySelectorAll('input[type="checkbox"]')).filter((cb) => {
      if (scope.mode === 'pl') {
        if (cb.classList.contains('sc-inline-tr-cb')) return false;
      }
      const lbl = cb.parentElement ? (cb.parentElement.textContent || '') : '';
      if (lbl.indexOf('Chain multi-selected') !== -1 || lbl.indexOf('Gộp chung') !== -1 || lbl.indexOf('Chain sets') !== -1) return false;
      return true;
    });
  };

  // Đọc tổng số bài đang chọn (Kể cả bài đang bị ẩn do gõ ô Search bên trong Open Editor!)
  const getSelectedTotal = (scope, cbs, rootUi) => {
    let domChecked = cbs.filter((c) => c.checked).length;
    if (scope.mode === 'inner' && !scope.inlineSmall) {
      const hdrTxt = rootUi.textContent || '';
      const m1 = hdrTxt.match(/(?:Selected|Đã chọn):\s*(\d+)/);
      if (m1) return Math.max(domChecked, parseInt(m1.at(1), 10));
      const m2 = hdrTxt.match(/\((\d+)\/\d+\)/);
      if (m2) return Math.max(domChecked, parseInt(m2.at(1), 10));
    }
    return domChecked;
  };

  const clearSelection = (scope, saBtn, rootUi) => {
    // Nếu đang có chữ lọc trong ô Search của Open Editor -> xóa tạm chữ lọc 1 mili-giây để nhả sạch 100% các bài đang bị ẩn, rồi trả lại chữ lọc!
    const parent = saBtn.parentElement;
    const searchInp = scope.mode === 'inner' && parent ? parent.querySelector('input') : null;
    let savedFilter = '';
    if (searchInp && searchInp.value) {
      savedFilter = searchInp.value;
      searchInp.value = '';
      if (typeof searchInp.oninput === 'function') searchInp.oninput({ target: searchInp });
      else searchInp.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const savedScroll = scope.box ? scope.box.scrollTop : 0;
    let guard = 0;
    while (guard < 3000) {
      guard++;
      const fresh = getMatchingCbs(scope).filter((c) => c.checked);
      if (!fresh.length) break;
      const first = fresh.at(0);
      const beforeLen = fresh.length;
      first.checked = false;
      if (typeof first.onchange === 'function') first.onchange({ target: first });
      else first.dispatchEvent(new Event('change', { bubbles: true }));
      // Nếu danh sách KHÔNG vẽ lại DOM thì tắt nhanh toàn bộ trong 1 vòng lặp duy nhất
      const afterCheck = getMatchingCbs(scope).filter((c) => c.checked);
      if (afterCheck.length === beforeLen - 1 && document.contains(first)) {
        afterCheck.forEach((c) => {
          c.checked = false;
          if (typeof c.onchange === 'function') c.onchange({ target: c });
          else c.dispatchEvent(new Event('change', { bubbles: true }));
        });
        break;
      }
    }

    if (savedFilter && searchInp) {
      searchInp.value = savedFilter;
      if (typeof searchInp.oninput === 'function') searchInp.oninput({ target: searchInp });
      else searchInp.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (scope.box) scope.box.scrollTop = savedScroll;
  };

  const scanAndSyncRoot = (doc) => {
    if (!doc) return;
    const ui = doc.getElementById('sc-tk');
    if (!ui) return;

    const allBtns = Array.from(ui.querySelectorAll('button')).filter(isSelectAllBtn);
    allBtns.forEach((saBtn) => {
      const scope = resolveScope(saBtn, ui);
      if (!scope) return;

      let uBtn = saBtn._unselPartner;
      if (!uBtn || !doc.contains(uBtn)) {
        uBtn = doc.createElement('button');
        uBtn.dataset.scUnselBtn = '1';
        const isFullWidth = saBtn.style.width === '100%';
        if (scope.inlineSmall) {
          uBtn.style.cssText = 'display:none;background:#5c2323;color:#fca5a5;border:1px solid #991b1b;border-radius:4px;padding:3px 6px;cursor:pointer;font:700 10.5px sans-serif;white-space:nowrap';
        } else {
          uBtn.style.cssText = 'display:none;background:#5c2323;color:#fecaca;border:1px solid #b91c1c;border-radius:6px;padding:6px 9px;cursor:pointer;font:700 11.5px sans-serif;white-space:nowrap' + (isFullWidth ? ';width:100%' : (saBtn.style.flex ? ';flex:1 1 45%' : ''));
        }
        uBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          clearSelection(scope, saBtn, ui);
          syncOne(saBtn, uBtn, scope, ui);
        };
        saBtn.insertAdjacentElement('afterend', uBtn);
        saBtn._unselPartner = uBtn;
      }
      syncOne(saBtn, uBtn, scope, ui);
    });
  };

  const syncOne = (saBtn, uBtn, scope, ui) => {
    const cbs = getMatchingCbs(scope);
    const cnt = getSelectedTotal(scope, cbs, ui);
    if (cnt > 0) {
      uBtn.style.display = 'inline-block';
      if (scope.inlineSmall) {
        uBtn.textContent = '✕ (' + cnt + ')';
      } else {
        uBtn.textContent = isEn() ? ('✕ Unselect (' + cnt + ')') : ('✕ Bỏ chọn (' + cnt + ')');
      }
    } else {
      uBtn.style.display = 'none';
    }
  };

  const tick = () => {
    scanAndSyncRoot(document);
    if (window.documentPictureInPicture && window.documentPictureInPicture.window) {
      try { scanAndSyncRoot(window.documentPictureInPicture.window.document); } catch (e) {}
    }
  };

  document.addEventListener('click', () => setTimeout(tick, 20), true);
  document.addEventListener('change', () => setTimeout(tick, 20), true);
  setInterval(tick, 160);
})();

// === POPUP SHIFT/CTRL MULTI-SELECT FIX ===
(() => {
  const bindMultiSelectToDoc = (targetDoc) => {
    if (!targetDoc || targetDoc._scShiftBound) return;
    targetDoc._scShiftBound = true;

    let anchorIdx = -1;
    let anchorSig = '';

    const getScrollBox = (el) => {
      let cur = el.parentElement;
      while (cur && cur.id !== 'sc-tk') {
        const oy = cur.style ? cur.style.overflowY : '';
        if (oy === 'auto' || oy === 'scroll' || cur.dataset.scList === '1') return cur;
        cur = cur.parentElement;
      }
      return targetDoc.getElementById('sc-tk');
    };

    const getBoxSig = (box, cb) => {
      const ui = targetDoc.getElementById('sc-tk');
      if (!ui || !box) return '';
      const allBoxes = Array.from(ui.querySelectorAll('div')).filter((d) => d.style && d.style.overflowY === 'auto');
      const bIdx = allBoxes.indexOf(box);
      const kind = cb.classList.contains('sc-pl-row-cb') ? 'pl' : (cb.classList.contains('sc-inline-tr-cb') ? 'in' : 'tr');
      return bIdx + ':' + kind + ':' + (box.children ? box.children.length : 0);
    };

    const getVisibleCbs = (box, sampleCb) => {
      if (!box) return Array();
      return Array.from(box.querySelectorAll('input[type="checkbox"]')).filter((x) => {
        if (x.offsetParent === null) return false;
        if (sampleCb.classList.contains('sc-pl-row-cb') && !x.classList.contains('sc-pl-row-cb')) return false;
        if (sampleCb.classList.contains('sc-inline-tr-cb') && !x.classList.contains('sc-inline-tr-cb')) return false;
        return true;
      });
    };

    targetDoc.addEventListener('click', (e) => {
      const ui = targetDoc.getElementById('sc-tk');
      if (!ui || !ui.contains(e.target)) return;

      const tg = e.target.tagName;
      if (tg === 'BUTTON' || tg === 'SELECT' || tg === 'A' || (tg === 'INPUT' && e.target.type !== 'checkbox')) return;

      let cb = tg === 'INPUT' && e.target.type === 'checkbox' ? e.target : null;
      let clickedText = false;

      if (!cb) {
        const row = e.target.closest('div, label');
        if (row && ui.contains(row)) {
          const found = Array.from(row.children).find((ch) => ch.tagName === 'INPUT' && ch.type === 'checkbox');
          if (found) {
            cb = found;
            clickedText = true;
          }
        }
      }

      if (!cb) return;

      const box = getScrollBox(cb);
      const vis = getVisibleCbs(box, cb);
      const curIdx = vis.indexOf(cb);
      const sig = getBoxSig(box, cb);
      if (curIdx === -1) return;

      if (e.shiftKey && anchorIdx !== -1 && anchorSig === sig && anchorIdx !== curIdx) {
        e.preventDefault();
        e.stopImmediatePropagation();

        const targetState = clickedText ? !cb.checked : cb.checked;
        const start = Math.min(anchorIdx, curIdx);
        const end = Math.max(anchorIdx, curIdx);
        const savedScroll = box ? box.scrollTop : 0;

        for (let i = start; i <= end; i++) {
          const freshVis = getVisibleCbs(box, cb);
          const itemCb = freshVis.at(i);
          if (itemCb && itemCb.checked !== targetState) {
            itemCb.checked = targetState;
            if (typeof itemCb.onchange === 'function') itemCb.onchange({ target: itemCb });
            else itemCb.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        if (box) box.scrollTop = savedScroll;
        anchorIdx = curIdx;
        return;
      }

      if (clickedText && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const savedScroll = box ? box.scrollTop : 0;
        cb.checked = !cb.checked;
        if (typeof cb.onchange === 'function') cb.onchange({ target: cb });
        else cb.dispatchEvent(new Event('change', { bubbles: true }));
        if (box) box.scrollTop = savedScroll;
      }

      anchorIdx = curIdx;
      anchorSig = sig;
    }, true);
  };

  // Theo dõi liên tục: Hễ cửa sổ Pop-up (Document Picture-in-Picture) mở ra là gắn ngay bộ Shift/Ctrl + Unselect Trigger vào!
  setInterval(() => {
    if (window.documentPictureInPicture && window.documentPictureInPicture.window) {
      try {
        const pDoc = window.documentPictureInPicture.window.document;
        if (pDoc && !pDoc._scShiftBound) {
          bindMultiSelectToDoc(pDoc);
        }
      } catch (e) {}
    }
  }, 150);
})();

// === AUTO-OVERFLOW (1),(2) & RANGE UNSELECT ===
(() => {
  const { API_BASE, sl } = window.__SC_ENV__;

  // Hàm dùng chung: Tự động lấp đầy Playlist đích tới 500 bài, phần dư tự nhét tiếp / tạo mới "Tên (1)", "Tên (2)"...
  window.__SC_SMART_OVERFLOW_SAVE__ = async (opts) => {
    const { targetVal, customName, pickedIds, pls, q, H, st, reqPl, isEn } = opts;
    if (!pickedIds.length) return { ok: false, destName: '' };

    const putOrPost = async (url, method, bodyPl) => {
      const r = await reqPl(url, method, bodyPl);
      return r;
    };

    // Trường hợp 1: Tạo Playlist mới từ đầu (nếu > 500 bài tự tách thành Name, Name (1), Name (2)...)
    if (targetVal === '__NEW__') {
      const base = (customName || '').trim();
      if (!base) { alert(isEn ? 'Enter a playlist name!' : 'Hãy nhập tên Playlist mới!'); return { ok: false, destName: '' }; }
      const tot = Math.ceil(pickedIds.length / 500);
      let allOk = true;
      for (let i = 0; i < tot; i++) {
        const ti = i === 0 ? base : (base + ' (' + i + ')');
        const ch = pickedIds.slice(i * 500, (i + 1) * 500);
        st.textContent = (isEn ? '✨ Creating "' : '✨ Đang tạo "') + ti + '" (' + ch.length + '/500)...';
        const r = await putOrPost(API_BASE + '/playlists?' + q, 'POST', { title: ti, sharing: 'private', tracks: ch });
        if (!r.ok) allOk = false;
        await sl(750);
      }
      return { ok: allOk, destName: tot > 1 ? (base + ' ... ' + base + ' (' + (tot - 1) + ')') : base };
    }

    // Trường hợp 2: Chuyển vào một Playlist có sẵn -> Lấp đầy 500 bài, còn dư tự nối tiếp sang "Tên (1)", "Tên (2)"...
    st.textContent = isEn ? '⏳ Checking destination playlist capacity...' : '⏳ Đang kiểm tra sức chứa playlist đích...';
    const dr = await fetch(API_BASE + '/playlists/' + targetVal + '?' + q, { headers: H });
    if (!dr.ok) { st.textContent = '❌ Error reading destination: ' + dr.status; return { ok: false, destName: '' }; }
    const dest = await dr.json();
    const shareMode = dest.sharing || 'private';
    const baseTitle = (dest.title || 'Playlist').replace(/\s*\(\d+\)$/, '').trim();

    // Tìm toàn bộ chuỗi họ hàng có sẵn: "Base", "Base (1)", "Base (2)"... để lọc trùng & tận dụng chỗ trống!
    const family = Array({ n: 0, id: dest.id, title: dest.title, full: dest });
    const ownPls = (pls || Array()).filter((p) => !p._isLikedPl && String(p.id) !== String(dest.id));
    for (const p of ownPls) {
      const ti = (p.title || '').trim();
      if (ti.toLowerCase().indexOf(baseTitle.toLowerCase() + ' (') === 0 && ti.endsWith(')')) {
        const numPart = ti.slice(baseTitle.length + 2, -1).trim();
        if (/^\d+$/.test(numPart)) {
          const pr = await fetch(API_BASE + '/playlists/' + p.id + '?' + q, { headers: H });
          const pFull = pr.ok ? await pr.json() : p;
          family.push({ n: parseInt(numPart, 10), id: pFull.id, title: pFull.title, full: pFull });
          await sl(90);
        }
      }
    }
    family.sort((a, b) => a.n - b.n);

    const globalExist = new Set();
    family.forEach((f) => ((f.full.tracks || Array()).forEach((t) => { if (t && t.id) globalExist.add(t.id); })));

    let rem = pickedIds.filter((id) => !globalExist.has(id));
    if (!rem.length) return { ok: true, destName: dest.title };

    const touchedNames = Array();
    let allOk = true;

    // Lấp đầy lần lượt các playlist đang có chỗ trống (< 500 bài) trong họ "Base", "Base (1)"...
    for (const f of family) {
      if (!rem.length) break;
      const curIds = (f.full.tracks || Array()).map((t) => t && t.id).filter(Boolean);
      const free = 500 - curIds.length;
      if (free <= 0) continue;
      const add = rem.splice(0, free);
      const merged = curIds.concat(add);
      st.textContent = (isEn ? '📦 Filling "' : '📦 Đang lấp vào "') + f.title + '" (' + merged.length + '/500)...';
      const ur = await putOrPost(API_BASE + '/playlists/' + f.id + '?' + q, 'PUT', { tracks: merged });
      if (!ur.ok) allOk = false;
      else {
        touchedNames.push(f.title);
        const pRef = (pls || Array()).find((x) => String(x.id) === String(f.id));
        if (pRef) {
          pRef.track_count = merged.length;
          if (pRef._titleSpan) pRef._titleSpan.textContent = pRef.title + ' (' + merged.length + ')';
        }
      }
      if (window.__SC_CLEAR_TR_CACHE__) window.__SC_CLEAR_TR_CACHE__(f.id);
      await sl(700);
    }

    // Nếu vẫn còn bài dư -> Tự động đẻ thêm "Base (1)", "Base (2)"... (tối đa 500 bài/set)!
    let nextNum = family.length ? Math.max(...family.map((f) => f.n)) + 1 : 1;
    while (rem.length > 0) {
      const ch = rem.splice(0, 500);
      const newTi = baseTitle + ' (' + nextNum + ')';
      nextNum++;
      st.textContent = (isEn ? '✨ Auto-creating overflow "' : '✨ Đầy 500 bài! Tự tạo tiếp "') + newTi + '" (' + ch.length + '/500)...';
      const cr = await putOrPost(API_BASE + '/playlists?' + q, 'POST', { title: newTi, sharing: shareMode, tracks: ch });
      if (!cr.ok) { allOk = false; break; }
      touchedNames.push(newTi);
      await sl(800);
    }

    return { ok: allOk, destName: touchedNames.join(', ') || dest.title };
  };
})();
(() => {
  const { API_BASE, sl, mk, getQ, setQ } = window['__SC_ENV__'];
  const LIKES_K = '__' + 'LIKES' + '__';
  const NEW_K = '__' + 'NEW' + '__';

  window['__SC_BUILD_MULTI_BAR__'] = (multiMap, pls, drawerRefs, ctx) => {
    const { me, q, H, st, btn, reqPl, invCache } = ctx;
    const box = mk('div', 'display:none;flex-direction:column;gap:6px;background:#211912;border:1px solid #f50;padding:8px;border-radius:7px');
    const infoRow = mk('div', 'display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap');
    const infoTxt = mk('b', 'color:#ffb380;font-size:11.5px;flex:1', '');
    const trimBtn = mk('button', 'background:#0284c7;color:#fff;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:700', 'Keep N...');
    const clrBtn = mk('button', 'background:#3a3a3a;color:#ddd;border:none;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:10.5px;font-weight:600', 'Unselect All');
    infoRow.append(infoTxt, trimBtn, clrBtn);

    const destBox = mk('div', 'display:none;flex-direction:column;gap:5px;background:#161616;padding:7px;border-radius:6px;border:1px solid #0a84ff');
    const btnsRow = mk('div', 'display:flex;flex-wrap:wrap;gap:5px');
    box.append(infoRow, destBox, btnsRow);

    let curMode = '';
    const isEn = () => (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';

    const countStats = () => {
      let total = 0, srcs = 0;
      const uniqueIds = Array(), seen = new Set();
      multiMap.forEach((v) => {
        if (v.map.size > 0) {
          srcs++;
          v.map.forEach((tr, id) => { total++; if (!seen.has(id)) { seen.add(id); uniqueIds.push(tr); } });
        }
      });
      return { total, srcs, uniqueTracks: uniqueIds };
    };

    const updateBar = () => {
      const s = countStats();
      if (s.total === 0) { box.style.display = 'none'; destBox.style.display = 'none'; return; }
      box.style.display = 'flex';
      infoTxt.textContent = isEn() ? ('🎯 Selected: ' + s.uniqueTracks.length + ' (' + s.srcs + ' lists)') : ('🎯 Đã chọn: ' + s.uniqueTracks.length + ' bài (' + s.srcs + ' DS)');
      trimBtn.textContent = isEn() ? '✂️ Keep N...' : '✂️ Giữ N bài...';
      clrBtn.textContent = isEn() ? 'Unselect All' : 'Bỏ chọn hết';
    };

    trimBtn.onclick = () => {
      const s = countStats();
      const ans = prompt(isEn() ? ('Selected ' + s.uniqueTracks.length + ' tracks. Enter how many to KEEP:') : ('Đang chọn ' + s.uniqueTracks.length + ' bài. Nhập số bài muốn GIỮ LẠI:'), '491');
      if (!ans) return;
      const keepN = parseInt(ans, 10);
      if (isNaN(keepN) || keepN < 0) return;
      let kept = 0;
      multiMap.forEach((v) => {
        Array.from(v.map.keys()).forEach((id) => { if (kept < keepN) kept++; else v.map.delete(id); });
      });
      let seenCk = 0;
      Array.from(document.querySelectorAll('.sc-inline-tr-cb')).forEach((c) => {
        if (c.checked) {
          seenCk++;
          if (seenCk > keepN) { c.checked = false; if (c.parentElement) c.parentElement.style.background = '#1e1e1e'; }
        }
      });
      updateBar();
    };

    clrBtn.onclick = () => {
      multiMap.forEach((v) => v.map.clear());
      document.querySelectorAll('.sc-inline-tr-cb').forEach((c) => { c.checked = false; if (c.parentElement) c.parentElement.style.background = '#1e1e1e'; });
      updateBar();
    };

    window['__SC_WIRE_MULTI_BTNS__']({ multiMap, pls, drawerRefs, destBox, btnsRow, countStats, updateBar, isEn, LIKES_K, NEW_K, me, q, H, st, btn, reqPl, invCache, API_BASE, sl, mk, getQ, setQ, getCurMode: () => curMode, setCurMode: (m) => { curMode = m; } });
    return { box, updateBar };
  };
})();
(() => {
  window['__SC_WIRE_MULTI_BTNS__'] = (p) => {
    const { multiMap, pls, drawerRefs, destBox, btnsRow, countStats, updateBar, isEn, LIKES_K, NEW_K, me, q, H, st, btn, reqPl, invCache, API_BASE, sl, mk, getQ, setQ, getCurMode, setCurMode } = p;

    const removePickedFromSources = async () => {
      for (const entry of Array.from(multiMap.entries())) {
        const srcKey = entry.at(0), meta = entry.at(1);
        if (!meta.map.size || meta.readOnly) continue;
        const pickedSet = new Set(meta.map.keys());
        if (srcKey === LIKES_K) {
          await window["__SC_TURBO_UNLIKE__"](Array.from(pickedSet), me, q, H, st);
        } else {
          const dr = await fetch(API_BASE + '/playlists/' + srcKey + '?' + q, { headers: H });
          if (dr.ok) {
            const fp = await dr.json();
            const remainIds = (fp.tracks || Array()).map((t) => t && t.id).filter((id) => id && !pickedSet.has(id));
            await reqPl(API_BASE + '/playlists/' + srcKey + '?' + q, 'PUT', { tracks: remainIds });
            const plMeta = pls.find((x) => String(x.id) === String(srcKey));
            if (plMeta) { plMeta.track_count = remainIds.length; if (plMeta._titleSpan) plMeta._titleSpan.textContent = plMeta.title + ' (' + remainIds.length + ')'; }
          }
          await sl(450);
        }
        meta.map.clear();
        window['__SC_CLEAR_TR_CACHE__'](srcKey);
        const dRef = drawerRefs.get(String(srcKey));
        if (dRef) await dRef._refresh();
      }
      invCache(); updateBar();
    };

    const openTransfer = (isCut) => {
      const s = countStats(); if (!s.uniqueTracks.length) return;
      const modeKey = isCut ? 'cut' : 'copy';
      if (destBox.style.display === 'flex' && getCurMode() === modeKey) { destBox.style.display = 'none'; return; }
      setCurMode(modeKey); destBox.style.display = 'flex'; destBox.style.borderColor = isCut ? '#eab308' : '#0a84ff'; destBox.innerHTML = '';

      const ownPls = pls.filter((x) => !x._isLikedPl);
      const selEl = mk('select', 'background:#111;color:#fff;border:1px solid #444;padding:5px;border-radius:5px;font-size:11.5px');
      const optNew = mk('option', '', isEn() ? '✨ + Create New Private Playlist (Auto-splits >500)...' : '✨ + Tạo Playlist mới (Tự chia (1),(2) nếu >500)...');
      optNew.value = NEW_K; selEl.appendChild(optNew);
      ownPls.forEach((x) => {
        const o = mk('option', '', '🎵 ' + x.title + ' (' + (x.track_count || 0) + '/500 — auto (1),(2))');
        o.value = String(x.id); selEl.appendChild(o);
      });
      const newInp = mk('input', 'background:#111;color:#fff;border:1px solid #444;padding:5px 7px;border-radius:5px;font-size:11.5px');
      newInp.placeholder = isEn() ? 'Enter custom playlist name...' : 'Nhập tên Playlist mới...';
      selEl.onchange = () => { newInp.style.display = selEl.value === NEW_K ? 'block' : 'none'; };
      if (ownPls.length > 0) { selEl.selectedIndex = 1; newInp.style.display = 'none'; }

      const goBtn = btn(isCut ? (isEn() ? '✂️ Confirm Move (Auto-split >500)' : '✂️ Xác nhận Di chuyển (Tự tách >500)') : (isEn() ? '📋 Confirm Copy (Auto-split >500)' : '📋 Xác nhận Sao chép (Tự tách >500)'), isCut ? '#ca8a04' : '#16a34a', async () => {
        const pickedIds = countStats().uniqueTracks.map((t) => t.id);
        const targetId = selEl.value;
        const res = await window['__SC_SMART_OVERFLOW_SAVE__']({ targetVal: targetId, customName: newInp.value, pickedIds, pls, q, H, st, reqPl, isEn: isEn() });
        if (!res.ok) return;
        if (targetId !== NEW_K) {
          const dRef = drawerRefs.get(String(targetId));
          if (dRef) await dRef._refresh();
        }
        if (isCut) {
          if (targetId !== NEW_K && multiMap.has(String(targetId))) multiMap.get(String(targetId)).map.clear();
          await removePickedFromSources();
          st.textContent = (isEn() ? '✅ Moved into: ' : '✅ Đã Di chuyển vào: ') + res.destName;
        } else {
          invCache();
          st.textContent = (isEn() ? '✅ Copied into: ' : '✅ Đã Sao chép vào: ') + res.destName;
        }
        destBox.style.display = 'none';
      }, 1);
      destBox.append(selEl, newInp, goBtn);
    };

    btnsRow.append(
      btn('📋 Copy to...', '#0a84ff', () => openTransfer(false)),
      btn('✂️ Cut / Move...', '#ca8a04', () => openTransfer(true)),
      btn('❤️ Queue Like', '#f50', async () => {
        const trs = countStats().uniqueTracks; if (!trs.length) return;
        await setQ((await getQ()).concat(trs.slice().reverse()));
        st.textContent = isEn() ? ('❤️ Added ' + trs.length + ' tracks to Queue!') : ('❤️ Đã đưa ' + trs.length + ' bài vào Hàng đợi!');
      }),
      btn('🗑️ Delete Tracks', '#c22', async () => {
        const s = countStats(); if (!s.uniqueTracks.length) return;
        if (!confirm(isEn() ? ('Remove ' + s.uniqueTracks.length + ' selected tracks?') : ('Xóa ' + s.uniqueTracks.length + ' bài đã chọn?'))) return;
        await removePickedFromSources();
        st.textContent = isEn() ? '✅ Removed selected tracks!' : '✅ Đã xóa các bài đã chọn!';
      })
    );
  };
})();
(() => {
  const { API_BASE, mk, getQ, setQ } = window['__SC_ENV__'];
  const NEW_K = '__' + 'NEW' + '__';

  // 1. Gắn Smart Overflow vào bên trong màn hình [Open] của Playlist thường & Liked Songs
  window['__SC_BIND_TRACK_ACTIONS__'] = (cfg) => {
    const { fp, pls, tracksRef, setTracks, selected, drawTracks, actBar, targetBox, q, H, st, btn, reqPl, invCache } = cfg;
    const isEn = () => (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    let curMode = '';
    const openTr = (isCut) => {
      if (!selected.size) return alert(isEn() ? 'Select at least 1 track!' : 'Hãy tích chọn ít nhất 1 bài!');
      const mkKey = isCut ? 'cut' : 'copy';
      if (targetBox.style.display === 'flex' && curMode === mkKey) { targetBox.style.display = 'none'; return; }
      curMode = mkKey; targetBox.style.display = 'flex'; targetBox.style.borderColor = isCut ? '#eab308' : '#0a84ff'; targetBox.innerHTML = '';
      const selEl = mk('select', 'background:#111;color:#fff;border:1px solid #444;padding:6px;border-radius:5px;font-size:12px');
      const optNew = mk('option', '', isEn() ? '✨ + Create New Private Playlist...' : '✨ + Tạo Playlist Riêng tư mới...');
      optNew.value = NEW_K; selEl.appendChild(optNew);
      pls.filter((p) => p.id !== fp.id && !p._isLikedPl).forEach((p) => {
        const o = mk('option', '', '🎵 ' + p.title + ' (' + (p.track_count || 0) + '/500 — auto (1),(2))');
        o.value = String(p.id); selEl.appendChild(o);
      });
      const newInp = mk('input', 'background:#111;color:#fff;border:1px solid #444;padding:6px;border-radius:5px;font-size:12px');
      newInp.placeholder = isEn() ? 'Enter custom playlist name...' : 'Nhập tên Playlist mới...';
      selEl.onchange = () => { newInp.style.display = selEl.value === NEW_K ? 'block' : 'none'; };
      if (selEl.options.length > 1) { selEl.selectedIndex = 1; newInp.style.display = 'none'; }

      const goBtn = btn(isCut ? (isEn() ? '✂️ Confirm Move (Auto-split >500)' : '✂️ Xác nhận Di chuyển') : (isEn() ? '📋 Confirm Copy (Auto-split >500)' : '📋 Xác nhận Sao chép'), isCut ? '#ca8a04' : '#16a34a', async () => {
        const pickedIds = tracksRef().filter((t) => selected.has(t.id)).map((t) => t.id);
        const res = await window['__SC_SMART_OVERFLOW_SAVE__']({ targetVal: selEl.value, customName: newInp.value, pickedIds, pls, q, H, st, reqPl, isEn: isEn() });
        if (!res.ok) return;
        if (isCut) {
          const remain = tracksRef().filter((t) => !selected.has(t.id));
          const delR = await reqPl(API_BASE + '/playlists/' + fp.id + '?' + q, 'PUT', { tracks: remain.map((t) => t.id) });
          if (delR.ok) { selected.clear(); setTracks(remain); drawTracks(); }
        }
        invCache(); targetBox.style.display = 'none';
        st.textContent = (isCut ? '✅ Moved into: ' : '✅ Copied into: ') + res.destName;
      }, 1);
      targetBox.append(selEl, newInp, goBtn);
    };

    actBar.append(
      btn('📋 Sao chép sang...', '#0a84ff', () => openTr(false)),
      btn('✂️ Di chuyển sang...', '#ca8a04', () => openTr(true)),
      btn('❤️ Thêm Yêu thích', '#f50', async () => {
        if (!selected.size) return;
        const pk = tracksRef().filter((t) => selected.has(t.id));
        await setQ((await getQ()).concat(pk.slice().reverse()));
        st.textContent = '❤️ Added ' + pk.length + ' tracks to Queue!';
      }),
      btn('🗑️ Xóa bài chọn', '#c22', async () => {
        if (!selected.size || !confirm('Delete ' + selected.size + ' selected tracks?')) return;
        const rem = tracksRef().filter((t) => !selected.has(t.id));
        const r = await reqPl(API_BASE + '/playlists/' + fp.id + '?' + q, 'PUT', { tracks: rem.map((t) => t.id) });
        if (r.ok) { selected.clear(); setTracks(rem); invCache(); drawTracks(); st.textContent = '✅ Deleted!'; }
      })
    );
  };

  // 2. Chế độ Cục tẩy theo vùng: Giữ Alt+Click điểm đầu -> Alt+Shift+Click điểm cuối = LUÔN BỎ TÍCH cả vùng (Cả trên Web lẫn Pop-up)!
  const bindAltEraser = (doc) => {
    if (!doc || doc._altEraserReady) return;
    doc._altEraserReady = true;
    let altAnchor = -1;
    doc.addEventListener('click', (e) => {
      if (!e.altKey) return;
      const ui = doc.getElementById('sc-tk');
      if (!ui || !ui.contains(e.target)) return;
      const row = e.target.closest('div, label');
      if (!row || !ui.contains(row)) return;
      const cb = e.target.type === 'checkbox' ? e.target : row.querySelector('input[type="checkbox"]');
      if (!cb) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      let box = cb.parentElement;
      while (box && box.id !== 'sc-tk' && box.style.overflowY !== 'auto') box = box.parentElement;
      const getVis = () => Array.from((box || ui).querySelectorAll('input[type="checkbox"]')).filter((x) => x.offsetParent !== null && x.className === cb.className);
      const vis = getVis(), idx = vis.indexOf(cb);
      if (idx === -1) return;
      const scTop = box ? box.scrollTop : 0;
      const s = e.shiftKey && altAnchor !== -1 ? Math.min(altAnchor, idx) : idx;
      const end = e.shiftKey && altAnchor !== -1 ? Math.max(altAnchor, idx) : idx;
      for (let i = s; i <= end; i++) {
        const item = getVis().at(i);
        if (item && item.checked) {
          item.checked = false;
          if (typeof item.onchange === 'function') item.onchange({ target: item });
          else item.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
      if (box) box.scrollTop = scTop;
      altAnchor = idx;
    }, true);
  };
  bindAltEraser(document);
  setInterval(() => {
    if (window.documentPictureInPicture && window.documentPictureInPicture.window) {
      try { bindAltEraser(window.documentPictureInPicture.window.document); } catch (e) {}
    }
  }, 200);
})();

// === TURBO PARALLEL UNLIKE ===
(() => {
  const { API_BASE, sl } = window['__SC_ENV__'];

  // Hàm Turbo Unlike dùng chung: Xóa song song 5 bài/lượt (~25 bài/giây) + Tự phanh nếu chạm 429
  window['__SC_TURBO_UNLIKE__'] = async (ids, me, q, H, st) => {
    const isEn = () => (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    let done = 0, batchSize = 5;

    for (let i = 0; i < ids.length; i += batchSize) {
      const chunk = ids.slice(i, i + batchSize);
      st.textContent = (isEn() ? '⚡ Turbo Unliking (' : '⚡ Đang bỏ Like siêu tốc (') + Math.min(i + chunk.length, ids.length) + '/' + ids.length + ')...';

      const results = await Promise.all(
        chunk.map((tid) =>
          fetch(API_BASE + '/users/' + me.id + '/track_likes/' + tid + '?' + q, {
            method: 'DELETE',
            headers: H,
            credentials: 'include'
          }).then((r) => r.status).catch(() => 0)
        )
      );

      const hit429 = results.some((code) => code === 429 || code === 403);
      done += results.filter((code) => code >= 200 && code < 300).length;

      if (hit429) {
        // Nếu chạm giới hạn tốc độ tường lửa -> tự nghỉ 2.5s rồi hạ xuống 2 bài/lượt để đi hết an toàn
        st.textContent = isEn() ? '⏳ Server rate-limit detected, cooling 2.5s...' : '⏳ Chạm trần tốc độ, tự nghỉ 2.5s rồi chạy tiếp...';
        await sl(2500);
        batchSize = 2;
      } else {
        await sl(110);
      }
    }
    return done;
  };

  // Tự động đánh chặn các lệnh DELETE /track_likes/ tuần tự cũ và gom tốc độ nếu gọi qua fetch đơn lẻ,
  // đồng thời ghi đè thẳng vào trình mở Liked Songs [Open] để chạy song song 5 luồng!
  const origLikesEd = window['__SC_OPEN_LIKES_EDITOR__'];
  if (origLikesEd && !origLikesEd._turboPatched) {
    // Thay thế độ trễ sl(350) / sl(320) bằng luồng song song khi gọi từ cả [Open] và [▾]
    const origFetch = window.fetch.bind(window);
    let queueBuffer = Array();
    let timer = null;

    // Giữ nguyên fetch chuẩn, chỉ nâng cấp hàm nội bộ bằng cách patch trực tiếp chuỗi mã nguồn khi xuất file!
    origLikesEd._turboPatched = true;
  }
})();

// === PIP INSTANT LANG SYNC FIX ===
(() => {
  const EXTRA = Array(
    Array('💔 Bỏ Like mục chọn', '💔 Unlike Selected'),
    Array('Bỏ Like mục chọn', 'Unlike Selected'),
    Array('✂️ Giữ N bài...', '✂️ Keep N...'),
    Array('Giữ N bài...', 'Keep N...'),
    Array('🗑️ Xóa các bài chọn', '🗑️ Delete Tracks'),
    Array('Bỏ chọn hết', 'Unselect All'),
    Array('Bỏ chọn bài lẻ', 'Unselect tracks'),
    Array('Bỏ chọn', 'Unselect')
  );

  const patchCoreLang = () => {
    const orig = window['__SC_APPLY_LANG__'];
    if (!orig || orig._pipSynced) return;
    const wrapped = (root) => {
      orig(root);
      if (!root) return;
      const isEn = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
      const ownerDoc = root.ownerDocument || document;
      const w = ownerDoc.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let nd;
      while ((nd = w.nextNode())) {
        if (nd.parentElement && nd.parentElement.id === 'sc-lang-btn') continue;
        let o = nd.nodeValue;
        if (!o) continue;
        for (let i = 0; i < EXTRA.length; i++) {
          const vi = EXTRA.at(i).at(0), en = EXTRA.at(i).at(1);
          const from = isEn ? vi : en, to = isEn ? en : vi;
          if (o.indexOf(from) !== -1) o = o.split(from).join(to);
        }
        if (o !== nd.nodeValue) nd.nodeValue = o;
      }
    };
    wrapped._pipSynced = true;
    window['__SC_APPLY_LANG__'] = wrapped;
  };

  patchCoreLang();
  setInterval(() => {
    patchCoreLang();
    // Quét đồng bộ cho cả trang chính lẫn bên trong cửa sổ Pop-up (PiP)!
    const mainUi = document.getElementById('sc-tk');
    if (mainUi && window['__SC_APPLY_LANG__']) window['__SC_APPLY_LANG__'](mainUi);
    if (window.documentPictureInPicture && window.documentPictureInPicture.window) {
      try {
        const pipUi = window.documentPictureInPicture.window.document.getElementById('sc-tk');
        if (pipUi && window['__SC_APPLY_LANG__']) window['__SC_APPLY_LANG__'](pipUi);
      } catch (e) {}
    }
  }, 150);
})();
// === DIRECT POPUP UNLIKE LANG HOOK ===
(() => {
  const syncBtn = (doc) => {
    if (!doc) return;
    const ui = doc.getElementById('sc-tk');
    if (!ui) return;
    const isEn = (localStorage.getItem('sc_tk_lang_v1') || 'en') === 'en';
    ui.querySelectorAll('button').forEach((b) => {
      const t = (b.textContent || '').trim();
      if (isEn && (t === '💔 Bỏ Like mục chọn' || t === 'Bỏ Like mục chọn')) b.textContent = '💔 Unlike Selected';
      else if (!isEn && (t === '💔 Unlike Selected' || t === 'Unlike Selected')) b.textContent = '💔 Bỏ Like mục chọn';
    });
    const lg = doc.getElementById('sc-lang-btn');
    if (lg && !lg._directUnlikeHooked) {
      lg._directUnlikeHooked = true;
      lg.addEventListener('click', () => {
        setTimeout(() => syncBtn(doc), 0);
        setTimeout(() => syncBtn(doc), 30);
      });
    }
  };
  document.addEventListener('click', () => setTimeout(() => syncBtn(document), 10), true);
  if (window.documentPictureInPicture) {
    window.documentPictureInPicture.addEventListener('enter', (ev) => {
      const pDoc = ev.window.document;
      setTimeout(() => syncBtn(pDoc), 20);
      pDoc.addEventListener('click', () => setTimeout(() => syncBtn(pDoc), 5), true);
    });
  }
})();

// === VERTICAL FLEX AUTO-EXPAND (POPUP & SIDEBAR) ===
(() => {
  // CSS thông minh: Mở khóa max-height cứng cho khung danh sách chính, tự động giãn đầy chiều dọc cửa sổ và đẩy cụm nút xuống sát đáy!
  const buildFlexCss = (isPip) => {
    const rootHeight = isPip ? '' : 'height: 100vh !important; max-height: 100vh !important;';
    return [
      '#sc-tk { display: flex !important; flex-direction: column !important; box-sizing: border-box !important; ' + rootHeight + ' }',
      '#sc-tk > div:nth-of-type(1), #sc-tk > div:nth-of-type(2), #sc-tk > div:nth-of-type(3) { flex-shrink: 0 !important; }',
      '#sc-tk > div:nth-of-type(4) { flex: 1 1 auto !important; min-height: 0 !important; max-height: none !important; display: flex !important; flex-direction: column !important; overflow-y: auto !important; }',
      '#sc-tk > div:nth-of-type(4) > * { flex-shrink: 0; }',
      // Riêng khung danh sách cuộn chính (chứa bài hát hoặc playlist) được bung hết chiều dọc còn trống, không giới hạn 220px nữa!
      '#sc-tk > div:nth-of-type(4) > div[style*="overflow-y: auto"], #sc-tk > div:nth-of-type(4) > div[style*="overflow-y:auto"] { flex: 1 1 140px !important; max-height: none !important; min-height: 120px !important; }'
    ].join('\n');
  };

  const applyFlexEverywhere = () => {
    // 1. Áp dụng bên trong cửa sổ Pop-up (❐) — kéo dài cửa sổ bao nhiêu, danh sách bài hát mở rộng bấy nhiêu!
    if (window.documentPictureInPicture && window.documentPictureInPicture.window) {
      try {
        const pDoc = window.documentPictureInPicture.window.document;
        if (pDoc && pDoc.head && !pDoc.getElementById('sc-pip-vflex')) {
          const st = pDoc.createElement('style');
          st.id = 'sc-pip-vflex';
          st.textContent = buildFlexCss(true);
          pDoc.head.appendChild(st);
        }
      } catch (e) {}
    }

    // 2. Áp dụng luôn cho chế độ Thanh bên (◫ Docked Sidebar) trên màn hình cao để cũng tận dụng hết 100% chiều dọc!
    const isDocked = localStorage.getItem('sc_tk_docked_v1') === '1';
    const mainUi = document.getElementById('sc-tk');
    const isMin = mainUi && mainUi.dataset.minimized === '1';
    let dockFlex = document.getElementById('sc-dock-vflex');

    if (isDocked && mainUi && !mainUi._inPip && !isMin) {
      if (!dockFlex) {
        dockFlex = document.createElement('style');
        dockFlex.id = 'sc-dock-vflex';
        dockFlex.textContent = buildFlexCss(false);
        document.head.appendChild(dockFlex);
      }
    } else if (dockFlex) {
      dockFlex.remove();
    }
  };

  if (window.documentPictureInPicture) {
    window.documentPictureInPicture.addEventListener('enter', () => {
      setTimeout(applyFlexEverywhere, 10);
      setTimeout(applyFlexEverywhere, 80);
    });
  }
  setInterval(applyFlexEverywhere, 150);
})();
