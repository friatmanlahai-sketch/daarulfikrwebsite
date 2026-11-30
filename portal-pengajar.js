/* Portal Pengajar — kontrol santri: daftar santri, absensi, kontrol belajar (Iqra', Tahsin, Tahfidz, Literasi), rekap & rapor, pengumuman, profil.
   Dimuat setelah skrip utama di portal-pengajar.html. Semua teks ditulis lewat textContent. */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  var TZ = 'Asia/Makassar';
  function today() { return new Date().toLocaleDateString('sv-SE', { timeZone: TZ }); }
  function bulanIni() { return today().slice(0, 7); }
  function fmt(d) { try { return d ? new Date(d + (String(d).length === 10 ? 'T00:00:00' : '')).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; } catch (e) { return d || ''; } }
  function nama(a, b) { return String(a.nama || '').localeCompare(String(b.nama || ''), 'id'); }
  function norm(t) { return String(t || '').toLowerCase(); }
  function waNo(h) { h = String(h || '').replace(/[^0-9]/g, ''); if (h.indexOf('0') === 0) h = '62' + h.slice(1); return h; }
  var KET = ['Hadir', 'Izin', 'Sakit', 'Alpa'], NILAI = ['A', 'B', 'C', 'Ulang'], JENIS = ["Iqra'", 'Tahsin', 'Tahfidz', 'Literasi'];
  var CONTOH = { "Iqra'": "mis. Iqra' 3 hal. 12", Tahsin: 'mis. Tajwid: mad thabi\'i, Al-Fatihah', Tahfidz: 'mis. An-Naba 1–10', Literasi: 'mis. Buku "Kisah Nabi" hal. 5–12 / menulis ringkasan' };
  function jenisRingkas(sid) { var r = {}; JENIS.forEach(function (j) { r[j] = 0; }); berkas(sid).forEach(function (h) { if (r[h.jenis] != null) r[h.jenis]++; }); return r; }
  /* foto: kecilkan lalu simpan ke dokumen */
  function pilihFoto(cb) { var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = function () { if (i.files && i.files[0]) cb(i.files[0]); }; i.click(); }

  var S = { san: [], abs: [], haf: [], me: null, uid: '', admin: false, ready: false, tab: 'beranda', agm: [] };
  var PJ = window.PJ = {};

  /* ===== util UI ===== */
  var tt; function toast(m, bad) { var t = $('pjt'); t.textContent = m; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(function () { t.className = ''; }, 3200); }
  function opt(sel, v, t) { var o = el('option', '', t || v); o.value = v; sel.appendChild(o); return o; }
  function chip(c, t) { return el('span', 'bd ' + c, t); }
  function mine(s) { return !!(S.me && S.me.nama && s.pengajar && norm(s.pengajar).trim() === norm(S.me.nama).trim()); }
  function adaMine() { return S.san.some(mine); }
  function absOf(sid, tgl) { return S.abs.filter(function (a) { return a.sid === sid && a.tanggal === tgl; })[0]; }
  function berkas(sid) { return S.haf.filter(function (h) { return h.sid === sid; }).sort(function (a, b) { return (b.tanggal || '') > (a.tanggal || '') ? 1 : -1; }); }
  function rekapSantri(sid, bln) {
    var r = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0, n: 0 };
    S.abs.forEach(function (a) { if (a.sid === sid && (!bln || String(a.tanggal).slice(0, 7) === bln) && r[a.ket] != null) { r[a.ket]++; r.n++; } });
    r.pct = r.n ? Math.round(r.Hadir / r.n * 100) : null; return r;
  }
  function saring(L, q, saya, prog) {
    q = norm(q).trim();
    return L.filter(function (s) { return (!saya || mine(s)) && (!prog || s.program === prog) && (!q || norm([s.nama, s.kelas, s.program, s.ortu, s.pengajar, s.no].join(' ')).indexOf(q) > -1); });
  }
  function ctl(parent, id, ph, withProg) {
    var bar = el('div', 'fb'), q = el('input', 'pi'); q.type = 'search'; q.placeholder = ph || 'Cari nama santri…'; q.id = id + 'q'; q.setAttribute('aria-label', 'Cari santri'); bar.appendChild(q);
    var pg = el('select', 'pi'); pg.id = id + 'p'; pg.setAttribute('aria-label', 'Program'); opt(pg, '', 'Semua program');
    var ps = []; S.san.forEach(function (s) { if (s.program && ps.indexOf(s.program) < 0) ps.push(s.program); }); ps.sort().forEach(function (p) { opt(pg, p); }); bar.appendChild(pg);
    var lb = el('label', 'ck'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = id + 's'; cb.checked = adaMine(); lb.appendChild(cb); lb.appendChild(document.createTextNode(' Hanya santri saya')); bar.appendChild(lb);
    parent.appendChild(bar); return { q: q, p: pg, s: cb };
  }

  /* ===== modal ===== */
  var lastF;
  function modal(judul, build) {
    var m = $('pjm'); lastF = document.activeElement; m.textContent = '';
    var c = el('div', 'mc gl'), x = el('button', 'mx', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Tutup'); x.onclick = tutup;
    c.appendChild(x); c.appendChild(el('h3', 'mh', judul)); build(c); m.appendChild(c); m.classList.add('on'); document.body.style.overflow = 'hidden'; x.focus();
  }
  function tutup() { var m = $('pjm'); m.classList.remove('on'); m.textContent = ''; document.body.style.overflow = ''; if (lastF && lastF.focus) try { lastF.focus(); } catch (e) { } }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('pjm').classList.contains('on')) tutup(); });
  $('pjm').addEventListener('click', function (e) { if (e.target === this) tutup(); });

  /* ===== tab ===== */
  var RENDER = {};
  function buka(t) {
    S.tab = t;
    [].forEach.call(document.querySelectorAll('.tbn'), function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    [].forEach.call(document.querySelectorAll('.tp'), function (p) { p.classList.toggle('on', p.id === 't-' + t); });
    if (S.ready && RENDER[t]) RENDER[t]();
    try { history.replaceState(null, '', '#' + t); } catch (e) { }
    scrollTo({ top: 0 });
  }
  PJ.buka = buka;
  /* foto + nama pengajar di bilah atas */
  window.PJ_head = function (av) {
    var old = $('hav'); if (old) old.remove();
    var k = $('kel'); if (!k || !av) return;
    var w = el('a', 'tb lb'); w.id = 'hav'; w.href = '#profil'; w.style.padding = '4px 14px 4px 5px'; w.title = 'Profil saya';
    var a = DF.avatar(av, 'sav sm'); a.style.cssText = 'width:30px;height:30px;font-size:.9rem;box-shadow:none'; w.appendChild(a);
    w.appendChild(el('span', '', String(av.nama || 'Pengajar').split(' ')[0]));
    w.onclick = function (e) { e.preventDefault(); buka('profil'); };
    k.parentNode.insertBefore(w, k);
  };
  if (window.PJ_me) window.PJ_head(window.PJ_me);
  [].forEach.call(document.querySelectorAll('.tbn,[data-go]'), function (b) { b.addEventListener('click', function () { buka(b.dataset.t || b.dataset.go); }); });

  /* ===== muat data ===== */
  function muat() {
    var ls = function (c) { return DB.list(c).catch(function (e) { toast('Gagal memuat ' + c + ': ' + DB.err(e), true); return []; }); };
    return Promise.all([ls('santri'), ls('absensi'), ls('hafalan'), ls('pengaturan')]).then(function (r) {
      var pl = (r[3] || []).filter(function (x) { return x.id === 'pilihan'; })[0] || {};
      [[JENIS, pl.jenis], [NILAI, pl.nilai]].forEach(function (p) { if (p[1] && p[1].length) { p[0].length = 0; Array.prototype.push.apply(p[0], p[1]); } });
      S.san = (r[0] || []).filter(function (s) { return s.status === 'Diterima' && s.nama; }).sort(nama); S.abs = r[1] || []; S.haf = r[2] || []; S.ready = true;
    });
  }
  PJ.start = function (u, staf) {
    S.uid = (u && u.uid) || ''; S.me = staf || null; S.admin = !!(staf && staf.peran === 'Admin'); S.ready = false;
    PJ.stop(); muat().then(function () { stat(); var h = (location.hash || '').slice(1); buka(document.getElementById('t-' + h) ? h : 'beranda'); pantau(); });
  };
  /* ===== sinkron otomatis dengan data admin (realtime) ===== */
  var LEPAS = [], SEGAR = {};
  PJ.stop = function () { LEPAS.forEach(function (f) { f(); }); LEPAS = []; SEGAR = {}; };
  /* objek lama diperbarui di tempat, supaya jendela detail dan formulir yang terbuka ikut memakai data baru */
  function gabung(lama, baru) {
    var peta = {}; lama.forEach(function (x) { peta[x.id] = x; });
    return baru.map(function (y) { var x = peta[y.id]; if (!x) return y; Object.keys(x).forEach(function (k) { if (!(k in y)) delete x[k]; }); return Object.assign(x, y); });
  }
  function pantau() {
    if (!(window.DB && DB.cloud)) return;
    var fs = firebase.firestore();
    function dengar(c, f) {
      LEPAS.push(fs.collection(c).onSnapshot(function (q) { f(q.docs.map(function (d) { return Object.assign({}, d.data(), { id: d.id }); })); }, function (e) { console.warn('sinkron ' + c, e); }));
    }
    function segarkan(tab) { stat(); if (tab.indexOf(S.tab) > -1 && SEGAR[S.tab]) SEGAR[S.tab](); }
    dengar('santri', function (L) { S.san = gabung(S.san, L.filter(function (s) { return s.status === 'Diterima' && s.nama; })).sort(nama); segarkan(['santri', 'absensi', 'hafalan', 'rekap']); });
    dengar('absensi', function (L) { S.abs = gabung(S.abs, L); segarkan(['santri', 'absensi', 'rekap']); });
    dengar('hafalan', function (L) { S.haf = gabung(S.haf, L); segarkan(['santri', 'hafalan', 'rekap']); });
    dengar('pengumuman', function () { if (S.tab === 'pengumuman') RENDER.pengumuman(); });
  }
  /* dipanggil saat data akun diubah admin; formulir edit biodata yang sedang diisi tidak diganggu */
  PJ.akun = function () {
    if (!S.ready) return;
    stat();
    if (S.tab === 'profil' && !$('t-profil').querySelector('form')) RENDER.profil();
  };
  function stat() {
    var t = today(), wk = new Date(Date.now() - 6 * 864e5).toLocaleDateString('sv-SE', { timeZone: TZ });
    $('s1').dataset.n = S.san.length;
    $('s2').dataset.n = S.abs.filter(function (a) { return a.tanggal === t && a.ket === 'Hadir'; }).length;
    $('s3').dataset.n = S.haf.filter(function (h) { return h.tanggal >= wk && h.tanggal <= t; }).length;
    $('s4').dataset.n = S.san.filter(mine).length;
    if (window.PJ_hitung) window.PJ_hitung();
    var belum = S.san.filter(function (s) { return !absOf(s.id, t); }).length;
    var n = $('nudge'); n.textContent = '';
    if (S.san.length && belum) { var b = el('button', 'tb', '✅ ' + belum + ' santri belum diabsen hari ini — absen sekarang'); b.type = 'button'; b.onclick = function () { buka('absensi'); }; n.appendChild(b); }
  }

  /* ===== SANTRI ===== */
  RENDER.santri = function () {
    var box = $('t-santri'); box.textContent = '';
    var h = el('div', 'rh'); h.appendChild(el('h3', '', '🧑‍🎓 Daftar Santri')); var cn = el('span', 'cnt'); h.appendChild(cn); box.appendChild(h);
    var f = ctl(box, 'sn'), g = el('div', 'sg'); box.appendChild(g);
    function gambar() {
      var t = today(), L = saring(S.san, f.q.value, f.s.checked, f.p.value); g.textContent = ''; cn.textContent = L.length + ' dari ' + S.san.length + ' santri';
      if (!L.length) { g.appendChild(el('p', 'kos', S.san.length ? 'Tidak ada santri yang cocok.' : 'Belum ada santri berstatus Diterima. Terima pendaftar lewat panel admin.')); return; }
      L.forEach(function (s) {
        var c = el('button', 'gl sk'), a = absOf(s.id, t), hf = berkas(s.id)[0]; c.type = 'button';
        c.appendChild(DF.avatar(s, 'sav'));
        var b = el('div', 'sb'); b.appendChild(el('b', '', s.nama)); b.appendChild(el('small', '', [s.program, s.kelas].filter(Boolean).join(' · ') || 'Santri'));
        var m = el('div', 'smt'); m.appendChild(a ? chip('k' + a.ket, a.ket + ' hari ini') : chip('kx', 'Belum diabsen'));
        if (hf) m.appendChild(chip('kh', (hf.jenis || '') + ' ' + (hf.nilai || ''))); b.appendChild(m); c.appendChild(b);
        c.onclick = function () { detail(s); }; g.appendChild(c);
      });
    }
    ['input', 'change'].forEach(function (ev) { f.q.addEventListener(ev, gambar); f.p.addEventListener(ev, gambar); f.s.addEventListener(ev, gambar); }); gambar(); SEGAR.santri = gambar;
  };
  function dl(c, rows) { var d = el('dl', 'bio'); rows.forEach(function (r) { if (!r[1]) return; var w = el('div'); w.appendChild(el('dt', '', r[0])); var dd = el('dd', '', r[1]); w.appendChild(dd); d.appendChild(w); }); c.appendChild(d); return d; }
  function detail(s) {
    modal(s.nama, function (c) {
      var top = el('div', 'dtop'); top.appendChild(DF.avatar(s, 'sav big')); var tx = el('div'); tx.appendChild(el('div', 'dj', [s.program, s.kelas].filter(Boolean).join(' · '))); tx.appendChild(el('div', 'ds', 'No. ' + (s.no || '-'))); top.appendChild(tx); c.appendChild(top);
      var lahir = [s.tempat, s.lahir ? fmt(s.lahir) : ''].filter(Boolean).join(', ');
      dl(c, [['Jenis kelamin', s.jk], ['Tempat, tgl lahir', lahir], ['Sekolah', s.sekolah], ['Orang tua / wali', s.ortu], ['WhatsApp', s.hp], ['Alamat', [s.alamat, s.desa, s.kec].filter(Boolean).join(', ')], ['Pengajar', s.pengajar], ['Kemampuan membaca', s.level], ['Kesehatan / alergi', s.kesehatan], ['Catatan', s.catatan]]);
      var r = rekapSantri(s.id), rb = rekapSantri(s.id, bulanIni()), rw = el('div', 'rk4');
      KET.forEach(function (k) { var d = el('div', 'k' + k); d.appendChild(el('b', '', r[k])); d.appendChild(el('span', '', k)); rw.appendChild(d); });
      c.appendChild(el('h4', 'sh', 'Kehadiran (seluruhnya) · bulan ini ' + (rb.pct == null ? '-' : rb.pct + '%'))); c.appendChild(rw);
      var jr = jenisRingkas(s.id), jw = el('div', 'smt'); JENIS.forEach(function (j) { jw.appendChild(chip('kh', j + ': ' + jr[j])); });
      c.appendChild(el('h4', 'sh', 'Kontrol belajar (' + JENIS.join(', ') + ')')); c.appendChild(jw);
      var hs = berkas(s.id).slice(0, 5);
      if (!hs.length) c.appendChild(el('p', 'kos', 'Belum ada catatan kontrol belajar.')); else { var ul = el('ul', 'hl2'); hs.forEach(function (h) { var li = el('li'); li.appendChild(el('span', 'tg', fmt(h.tanggal))); li.appendChild(el('b', '', [h.jenis, h.materi].filter(Boolean).join(' · '))); if (h.nilai) li.appendChild(chip('n' + h.nilai, h.nilai)); ul.appendChild(li); }); c.appendChild(ul); }
      var t = today(), a = absOf(s.id, t); c.appendChild(el('h4', 'sh', 'Absen hari ini' + (a ? ' (tercatat: ' + a.ket + ')' : '')));
      var seg = el('div', 'seg'); KET.forEach(function (k) { var b = el('button', 'k' + k + (a && a.ket === k ? ' on' : ''), k); b.type = 'button'; b.onclick = function () { simpanAbsen(s, t, k, a && a.catatan).then(function () { toast(s.nama + ': ' + k); stat(); detail(s); }, galat); }; seg.appendChild(b); }); c.appendChild(seg);
      c.appendChild(el('h4', 'sh', 'Ubah kemampuan & catatan'));
      var f = el('form', 'ef'), lv = el('input', 'pi'), ct = el('textarea', 'pi'); lv.value = s.level || ''; lv.placeholder = "Tingkat / kemampuan (mis. Iqra' 3, Tahsin, Tahfidz Juz 30, Literasi lancar)"; ct.value = s.catatan || ''; ct.rows = 2; ct.placeholder = 'Catatan perkembangan santri'; ct.maxLength = 500;
      var sv = el('button', 'tb', 'Simpan'); sv.type = 'submit'; f.appendChild(lv); f.appendChild(ct); f.appendChild(sv);
      f.onsubmit = function (e) { e.preventDefault(); sv.disabled = true; DB.set('santri', s.id, { level: lv.value.trim(), catatan: ct.value.trim() }).then(function () { s.level = lv.value.trim(); s.catatan = ct.value.trim(); toast('Tersimpan'); detail(s); }, function (er) { sv.disabled = false; galat(er); }); };
      c.appendChild(f);
      var fb2 = el('button', 'tb sm', '📷 ' + (s.foto ? 'Ganti foto' : 'Tambah foto')); fb2.type = 'button';
      fb2.onclick = function () { pilihFoto(function (file) { fb2.disabled = true; DB.fotoFile(file, 480, 0.8).then(function (u) { return DB.set('santri', s.id, { foto: u }).then(function () { s.foto = u; toast('Foto ' + s.nama + ' tersimpan ✓'); detail(s); if (S.tab === 'santri' && RENDER.santri) RENDER.santri(); }); }).catch(function (er) { fb2.disabled = false; galat(er); }); }); };
      top.appendChild(fb2);
      var ac = el('div', 'acts'), b1 = el('button', 'tb', '🎯 Kontrol santri'); b1.type = 'button'; b1.onclick = function () { tutup(); buka('hafalan'); var sl = $('hfs'); if (sl) sl.value = s.id; };
      ac.appendChild(b1);
      var w = waNo(s.hp); if (w) { var wa = el('a', 'tb', '💬 WhatsApp orang tua'); wa.href = 'https://wa.me/' + w + '?text=' + encodeURIComponent("Assalamu'alaikum, kami dari Daarul Fikr mengenai santri " + s.nama + '.'); wa.target = '_blank'; wa.rel = 'noopener'; ac.appendChild(wa); }
      c.appendChild(ac);
    });
  }
  function galat(e) { toast('Gagal: ' + (window.DB && DB.err ? DB.err(e) : (e && e.message) || e), true); }

  /* ===== ABSENSI ===== */
  function simpanAbsen(s, tgl, ket, cat) {
    var ex = absOf(s.id, tgl), d = { ket: ket, catatan: cat || '', oleh: (S.me && S.me.nama) || '', ouid: S.uid };
    if (ex) return DB.set('absensi', ex.id, d).then(function () { Object.assign(ex, d); });
    var n = Object.assign({ tanggal: tgl, sid: s.id, snama: s.nama }, d);
    return DB.add('absensi', n).then(function (id) { n.id = id; if (!S.abs.some(function (a) { return a.id === id; })) S.abs.push(n); });
  }
  RENDER.absensi = function () {
    var box = $('t-absensi'); box.textContent = '';
    var h = el('div', 'rh'); h.appendChild(el('h3', '', '✅ Absensi')); box.appendChild(h);
    var tb = el('div', 'fb'), dt = el('input', 'pi'); dt.type = 'date'; dt.value = today(); dt.max = today(); dt.setAttribute('aria-label', 'Tanggal'); tb.appendChild(dt); box.appendChild(tb);
    var f = ctl(box, 'ab'), sum = el('div', 'sumr'), lst = el('div', 'ar'), foot = el('div', 'acts'); box.appendChild(sum); box.appendChild(lst); box.appendChild(foot);
    var pilih = {}, cat = {}, ubah = {};
    function muatTgl() { pilih = {}; cat = {}; ubah = {}; S.san.forEach(function (s) { var a = absOf(s.id, dt.value); if (a) { pilih[s.id] = a.ket; cat[s.id] = a.catatan || ''; } }); }
    function hitung() {
      sum.textContent = ''; var c = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0, belum: 0 };
      S.san.forEach(function (s) { var p = pilih[s.id]; if (p) c[p]++; else c.belum++; });
      KET.concat(['belum']).forEach(function (k) { var d = el('div', 'k' + (k === 'belum' ? 'x' : k)); d.appendChild(el('b', '', c[k])); d.appendChild(el('span', '', k === 'belum' ? 'Belum' : k)); sum.appendChild(d); });
    }
    function gambar() {
      var L = saring(S.san, f.q.value, f.s.checked, f.p.value); lst.textContent = '';
      if (!L.length) { lst.appendChild(el('p', 'kos', 'Tidak ada santri yang cocok.')); return; }
      L.forEach(function (s) {
        var r = el('div', 'gl ab'), nm = el('div', 'an'); nm.appendChild(DF.avatar(s, 'sav sm')); var tx = el('div'); tx.appendChild(el('b', '', s.nama)); tx.appendChild(el('small', '', s.program || '')); nm.appendChild(tx); r.appendChild(nm);
        var seg = el('div', 'seg'); KET.forEach(function (k) { var b = el('button', 'k' + k + (pilih[s.id] === k ? ' on' : ''), k); b.type = 'button'; b.setAttribute('aria-pressed', pilih[s.id] === k); b.onclick = function () { pilih[s.id] = k; ubah[s.id] = 1; [].forEach.call(seg.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); hitung(); }; seg.appendChild(b); }); r.appendChild(seg);
        var ci = el('input', 'pi ci'); ci.placeholder = 'Catatan (opsional)'; ci.maxLength = 200; ci.value = cat[s.id] || ''; ci.oninput = function () { cat[s.id] = ci.value; ubah[s.id] = 1; }; r.appendChild(ci); lst.appendChild(r);
      });
    }
    var all = el('button', 'tb', '✔ Semua hadir'); all.type = 'button'; all.onclick = function () { saring(S.san, f.q.value, f.s.checked, f.p.value).forEach(function (s) { if (!pilih[s.id]) { pilih[s.id] = 'Hadir'; ubah[s.id] = 1; } }); gambar(); hitung(); };
    var sv = el('button', 'tb pr', '💾 Simpan absensi'); sv.type = 'button';
    sv.onclick = function () {
      var todo = S.san.filter(function (s) { var p = pilih[s.id], a = absOf(s.id, dt.value); return ubah[s.id] && p && (!a || a.ket !== p || (a.catatan || '') !== (cat[s.id] || '')); });
      if (!todo.length) { toast('Tidak ada perubahan untuk disimpan.'); return; }
      sv.disabled = true; sv.textContent = 'Menyimpan…'; var ok = 0, gal = 0;
      todo.reduce(function (p, s) { return p.then(function () { return simpanAbsen(s, dt.value, pilih[s.id], cat[s.id]).then(function () { ok++; delete ubah[s.id]; }, function () { gal++; }); }); }, Promise.resolve()).then(function () {
        sv.disabled = false; sv.textContent = '💾 Simpan absensi'; toast(gal ? ok + ' tersimpan, ' + gal + ' gagal (periksa izin akun).' : ok + ' absensi tersimpan ✓', !!gal); stat(); hitung();
      });
    };
    foot.appendChild(all); foot.appendChild(sv);
    dt.onchange = function () { muatTgl(); gambar(); hitung(); };
    ['input', 'change'].forEach(function (ev) { f.q.addEventListener(ev, gambar); f.p.addEventListener(ev, gambar); f.s.addEventListener(ev, gambar); });
    muatTgl(); gambar(); hitung();
    SEGAR.absensi = function () {
      S.san.forEach(function (s) { if (ubah[s.id]) return; var a = absOf(s.id, dt.value); if (a) { pilih[s.id] = a.ket; cat[s.id] = a.catatan || ''; } else { delete pilih[s.id]; delete cat[s.id]; } });
      if (!(lst.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) gambar();
      hitung();
    };
  };

  /* ===== HAFALAN ===== */
  RENDER.hafalan = function () {
    var box = $('t-hafalan'); box.textContent = '';
    var h = el('div', 'rh'); h.appendChild(el('h3', '', '🎯 Kontrol Santri')); h.appendChild(el('span', 'cnt', JENIS.join(', '))); box.appendChild(h);
    var fm = el('form', 'gl pn hf'); box.appendChild(fm);
    function fld(lab, node) { var l = el('label', '', lab); l.appendChild(node); fm.appendChild(l); return node; }
    var tg = el('input', 'pi'); tg.type = 'date'; tg.value = today(); tg.max = today(); tg.required = true; fld('Tanggal', tg);
    var sl = el('select', 'pi'); sl.id = 'hfs'; sl.required = true; opt(sl, '', 'Pilih santri'); (adaMine() ? S.san.filter(mine).concat(S.san.filter(function (s) { return !mine(s); })) : S.san).forEach(function (s) { opt(sl, s.id, s.nama + (mine(s) ? ' ★' : '')); }); fld('Santri (★ = santri saya)', sl);
    var pv = el('div', 'dtop'); pv.style.cssText = 'grid-column:1/-1;margin:0'; fm.appendChild(pv);
    sl.onchange = function () { pv.textContent = ''; var z = S.san.filter(function (q) { return q.id === sl.value; })[0]; if (!z) return; pv.appendChild(DF.avatar(z, 'sav')); var t2 = el('div'); t2.appendChild(el('div', 'dj', z.nama)); t2.appendChild(el('div', 'ds', [z.program, z.kelas, z.level].filter(Boolean).join(' · '))); pv.appendChild(t2); };
    var jn = el('select', 'pi'); JENIS.forEach(function (j) { opt(jn, j); }); fld('Program', jn);
    var mt = el('input', 'pi'); mt.required = true; mt.maxLength = 120; mt.placeholder = CONTOH[JENIS[0]] || ''; fld('Materi', mt);
    jn.onchange = function () { mt.placeholder = CONTOH[jn.value] || ''; };
    var nl = el('select', 'pi'); NILAI.forEach(function (n) { opt(nl, n); }); fld('Nilai', nl);
    var ct = el('input', 'pi'); ct.maxLength = 200; ct.placeholder = 'Catatan (opsional)'; fld('Catatan', ct);
    var sv = el('button', 'tb pr', '💾 Simpan kontrol'); sv.type = 'submit'; fm.appendChild(sv);
    fm.onsubmit = function (e) {
      e.preventDefault(); var s = S.san.filter(function (z) { return z.id === sl.value; })[0]; if (!s) return; sv.disabled = true;
      var d = { tanggal: tg.value, sid: s.id, snama: s.nama, jenis: jn.value, materi: mt.value.trim(), nilai: nl.value, catatan: ct.value.trim(), oleh: (S.me && S.me.nama) || '', ouid: S.uid };
      DB.add('hafalan', d).then(function (id) { d.id = id; if (!S.haf.some(function (h) { return h.id === id; })) S.haf.push(d); mt.value = ''; ct.value = ''; sv.disabled = false; toast('Kontrol ' + s.nama + ' (' + d.jenis + ') tersimpan ✓'); stat(); daftar(); }, function (er) { sv.disabled = false; galat(er); });
    };
    box.appendChild(el('h3', 'sub', 'Riwayat kontrol'));
    var fb = el('div', 'fb'), q = el('input', 'pi'); q.type = 'search'; q.placeholder = 'Cari santri atau materi…'; fb.appendChild(q); var fj = el('select', 'pi'); fj.setAttribute('aria-label', 'Program'); opt(fj, '', 'Semua program'); JENIS.forEach(function (j) { opt(fj, j); }); fb.appendChild(fj); var sa = el('label', 'ck'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = adaMine(); sa.appendChild(cb); sa.appendChild(document.createTextNode(' Hanya santri saya')); fb.appendChild(sa); box.appendChild(fb);
    var lst = el('div', 'hr'); box.appendChild(lst);
    function daftar() {
      var ids = {}; S.san.forEach(function (s) { ids[s.id] = s; }); var kt = norm(q.value).trim();
      var L = S.haf.filter(function (x) { return (!cb.checked || (ids[x.sid] && mine(ids[x.sid]))) && (!fj.value || x.jenis === fj.value) && (!kt || norm([x.snama, x.materi, x.jenis].join(' ')).indexOf(kt) > -1); }).sort(function (a, b) { return (b.tanggal || '') > (a.tanggal || '') ? 1 : (b.tanggal || '') < (a.tanggal || '') ? -1 : 0; }).slice(0, 40);
      lst.textContent = ''; if (!L.length) { lst.appendChild(el('p', 'kos', 'Belum ada catatan kontrol.')); return; }
      L.forEach(function (x) {
        var r = el('div', 'gl hi'), a = el('div', 'hb'); r.appendChild(DF.avatar(ids[x.sid] || { nama: x.snama }, 'sav sm')); a.appendChild(el('b', '', x.snama || '')); a.appendChild(el('small', '', fmt(x.tanggal) + ' · ' + [x.jenis, x.materi].filter(Boolean).join(' · ') + (x.catatan ? ' — ' + x.catatan : ''))); r.appendChild(a);
        if (x.nilai) r.appendChild(chip('n' + x.nilai, x.nilai));
        if (S.admin || (x.ouid && x.ouid === S.uid)) { var d = el('button', 'dx', '🗑'); d.type = 'button'; d.title = 'Hapus'; d.setAttribute('aria-label', 'Hapus setoran'); d.onclick = function () { if (!confirm('Hapus setoran ini?')) return; DB.del('hafalan', x.id).then(function () { S.haf = S.haf.filter(function (z) { return z.id !== x.id; }); toast('Dihapus'); stat(); daftar(); }, galat); }; r.appendChild(d); }
        lst.appendChild(r);
      });
    }
    q.oninput = daftar; cb.onchange = daftar; fj.onchange = daftar; daftar(); SEGAR.hafalan = daftar;
  };

  /* ===== REKAP & RAPOR ===== */
  RENDER.rekap = function () {
    var box = $('t-rekap'); box.textContent = '';
    var h = el('div', 'rh'); h.appendChild(el('h3', '', '📊 Rekap & Rapor')); box.appendChild(h);
    var fb = el('div', 'fb'), bl = el('input', 'pi'); bl.type = 'month'; bl.value = bulanIni(); bl.setAttribute('aria-label', 'Bulan'); fb.appendChild(bl); box.appendChild(fb);
    var f = ctl(box, 'rk'), wrap = el('div', 'gl pn tw2'); box.appendChild(wrap); var ac = el('div', 'acts'); box.appendChild(ac);
    var rows = [];
    function gambar() {
      var L = saring(S.san, f.q.value, f.s.checked, f.p.value); wrap.textContent = ''; rows = [];
      if (!L.length) { wrap.appendChild(el('p', 'kos', 'Tidak ada santri yang cocok.')); return; }
      var t = el('table', 'rt'), th = el('thead'), tr = el('tr'); ['Santri', 'H', 'I', 'S', 'A', '% Hadir', 'Setoran', 'Nilai terakhir', ''].forEach(function (x) { tr.appendChild(el('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tbd = el('tbody');
      L.forEach(function (s) {
        var r = rekapSantri(s.id, bl.value), hs = berkas(s.id).filter(function (x) { return String(x.tanggal).slice(0, 7) === bl.value; }), row = el('tr');
        var c0 = el('td', 'nm', s.nama); row.appendChild(c0); KET.forEach(function (k) { row.appendChild(el('td', 'k' + k, r[k])); });
        row.appendChild(el('td', r.pct != null && r.pct < 75 ? 'lw' : '', r.pct == null ? '-' : r.pct + '%')); row.appendChild(el('td', '', hs.length)); row.appendChild(el('td', '', hs[0] ? hs[0].nilai || '-' : '-'));
        var tdb = el('td'), b = el('button', 'tb sm', 'Rapor'); b.type = 'button'; b.onclick = function () { rapor(s, bl.value); }; tdb.appendChild(b); row.appendChild(tdb); tbd.appendChild(row);
        rows.push([s.nama, s.program || '', r.Hadir, r.Izin, r.Sakit, r.Alpa, r.pct == null ? '' : r.pct, hs.length, hs[0] ? hs[0].nilai || '' : '']);
      });
      t.appendChild(tbd); wrap.appendChild(t);
    }
    var ex = el('button', 'tb', '⬇ Unduh CSV'); ex.type = 'button';
    ex.onclick = function () {
      var csv = [['Nama', 'Program', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Persen hadir', 'Setoran', 'Nilai terakhir']].concat(rows).map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'rekap-santri-' + bl.value + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    };
    var pr = el('button', 'tb', '🖨 Cetak rekap'); pr.type = 'button'; pr.onclick = function () { document.body.classList.remove('cprn'); window.print(); };
    ac.appendChild(ex); ac.appendChild(pr);
    bl.onchange = gambar; ['input', 'change'].forEach(function (ev) { f.q.addEventListener(ev, gambar); f.p.addEventListener(ev, gambar); f.s.addEventListener(ev, gambar); }); gambar(); SEGAR.rekap = gambar;
  };
  function rapor(s, bln) {
    var c = $('cetak'); c.textContent = '';
    var r = rekapSantri(s.id, bln), hs = berkas(s.id).filter(function (x) { return String(x.tanggal).slice(0, 7) === bln; }).reverse();
    var bt = new Date(bln + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    c.appendChild(el('h1', '', 'Laporan Perkembangan Santri')); c.appendChild(el('p', 'cs', 'Rumah Quran dan Literasi Daarul Fikr · Desa Tolondadu, Bolaang Uki'));
    var d = el('table', 'cb'); [['Nama', s.nama], ['Level', s.level || '-'], ['No. pendaftaran', s.no || '-'], ['Program', s.program || '-'], ['Pengajar', s.pengajar || (S.me && S.me.nama) || '-'], ['Periode', bt]].forEach(function (x) { var tr = el('tr'); tr.appendChild(el('th', '', x[0])); tr.appendChild(el('td', '', x[1])); d.appendChild(tr); }); c.appendChild(d);
    c.appendChild(el('h2', '', 'Kehadiran')); c.appendChild(el('p', '', 'Hadir ' + r.Hadir + ' · Izin ' + r.Izin + ' · Sakit ' + r.Sakit + ' · Alpa ' + r.Alpa + (r.pct == null ? '' : ' · Kehadiran ' + r.pct + '%')));
    var jr2 = jenisRingkas(s.id); c.appendChild(el('h2', '', 'Kontrol belajar (' + JENIS.join(', ') + ')')); c.appendChild(el('p', '', JENIS.map(function (j) { return j + ' ' + jr2[j]; }).join(' · ') + ' (seluruh waktu)'));
    if (!hs.length) c.appendChild(el('p', '', 'Tidak ada catatan pada bulan ini.')); else { var t = el('table', 'cb'), hr = el('tr'); ['Tanggal', 'Program', 'Materi', 'Nilai', 'Catatan'].forEach(function (x) { hr.appendChild(el('th', '', x)); }); t.appendChild(hr); hs.forEach(function (x) { var tr = el('tr'); [fmt(x.tanggal), x.jenis, x.materi, x.nilai, x.catatan].forEach(function (v) { tr.appendChild(el('td', '', v || '')); }); t.appendChild(tr); }); c.appendChild(t); }
    if (s.catatan) { c.appendChild(el('h2', '', 'Catatan pengajar')); c.appendChild(el('p', '', s.catatan)); }
    c.appendChild(el('p', 'ttd', 'Pengajar,\n\n\n' + ((S.me && S.me.nama) || '..............')));
    document.body.classList.add('cprn'); setTimeout(function () { window.print(); }, 100);
  }
  addEventListener('afterprint', function () { document.body.classList.remove('cprn'); });

  /* ===== PENGUMUMAN ===== */
  var KC = { Umum: 'Umum', Penting: 'Penting', Kegiatan: 'Kegiatan', Libur: 'Libur' };
  RENDER.pengumuman = function () {
    var box = $('t-pengumuman'); box.textContent = ''; var h = el('div', 'rh'); h.appendChild(el('h3', '', '📢 Pengumuman')); box.appendChild(h); var ul = el('ul', 'pg big'); box.appendChild(ul); ul.appendChild(el('li', 'kos', 'Memuat…'));
    DB.list('pengumuman').then(function (L) {
      L = (L || []).slice().sort(function (a, b) { if ((a.pin === 'Ya') !== (b.pin === 'Ya')) return a.pin === 'Ya' ? -1 : 1; return (a.tgl || '') < (b.tgl || '') ? 1 : -1; }); ul.textContent = '';
      if (!L.length) { ul.appendChild(el('li', 'kos', 'Belum ada pengumuman.')); return; }
      L.forEach(function (x) { var li = document.createElement('li'), m = el('span', 'pm'), k = KC[x.kategori] || 'Umum'; m.appendChild(el('span', 'kt ' + k, k)); m.appendChild(document.createTextNode([fmt(String(x.tgl || '').slice(0, 10)), x.oleh].filter(Boolean).join(' · '))); li.appendChild(el('b', '', (x.pin === 'Ya' ? '📌 ' : '') + (x.judul || ''))); li.appendChild(m); li.appendChild(el('span', 'is full', x.isi || '')); ul.appendChild(li); });
    }, function () { ul.textContent = ''; ul.appendChild(el('li', 'kos', 'Gagal memuat pengumuman.')); });
  };

  /* ===== EDIT BIODATA ===== */
  var BIOTAMPIL = [['hp', 'Nomor HP / WhatsApp'], ['nik', 'NIK'], ['kk', 'No. KK'], ['jk', 'Jenis kelamin'], ['tempat', 'Tempat lahir'], ['lahir', 'Tanggal lahir'], ['nikah', 'Status pernikahan'], ['pasangan', 'Nama suami/istri'], ['anak', 'Jumlah anak'], ['alamat', 'Alamat'], ['desa', 'Desa/Kelurahan'], ['kecamatan', 'Kecamatan'], ['kabupaten', 'Kabupaten/Kota'], ['provinsi', 'Provinsi'], ['kodepos', 'Kode pos'], ['pendidikan', 'Pendidikan terakhir'], ['kampus', 'Sekolah/Perguruan tinggi'], ['jurusan', 'Jurusan'], ['npwp', 'NPWP'], ['mulai', 'Mulai bertugas'], ['darurat', 'Kontak darurat']];
  var WAJIB = ['hp', 'nik', 'kk', 'jk', 'tempat', 'lahir', 'nikah', 'alamat', 'desa', 'kecamatan', 'kabupaten', 'provinsi', 'pendidikan', 'kampus', 'jurusan', 'mulai', 'darurat'];
  /* ===== UL: daftar dinamis + upload berkas (PDF/gambar) =====
     Berkas disimpan di koleksi 'berkas' (satu dokumen per berkas), bukan di dokumen staf,
     supaya tidak mentok batas 1 MB per dokumen. Dokumen staf hanya menyimpan rujukan {id,nama,tipe}. */
  var UL = (function () {
    var CACHE = {}, PDF_MAX = 550000, DATA_MAX = 780000, MAXFILE = 10, API = {};
    function dbAdd() { return (API.add || DB.add).apply(DB, arguments); }
    function dbDel() { return (API.del || DB.del).apply(DB, arguments); }
    var LD = {
      keahlian: { judul: 'Keahlian', tambah: '+ Tambah keahlian', f: [['nama', 'Keahlian']], maks: 2900 },
      pelatihan: { judul: 'Riwayat pelatihan', tambah: '+ Tambah pelatihan', f: [['nama', 'Nama pelatihan'], ['penyelenggara', 'Penyelenggara'], ['tahun', 'Tahun'], ['durasi', 'Durasi']], maks: 9000, berkas: 'pelatihan' },
      riwayatpend: { judul: 'Riwayat pendidikan', tambah: '+ Tambah riwayat pendidikan', f: [['nama', 'Sekolah / Perguruan tinggi'], ['jenjang', 'Jenjang'], ['jurusan', 'Jurusan'], ['tahun', 'Tahun lulus']], maks: 3900 },
      prestasi: { judul: 'Prestasi', tambah: '+ Tambah prestasi', f: [['nama', 'Nama prestasi'], ['tingkat', 'Tingkat (mis. Kabupaten)'], ['penyelenggara', 'Penyelenggara'], ['tahun', 'Tahun']], maks: 8000, berkas: 'prestasi' }
    };
    var FD = { sertifikat: { judul: 'Sertifikat keahlian', maks: 3900 }, ijazah: { judul: 'Ijazah', maks: 3900 } };
    function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
    function pesan(m) { if (typeof toast === 'function') toast(m, true); else alert(m); }
    function mime(u) { return (String(u).match(/^data:([^;,]+)/) || [])[1] || ''; }
    function norm(x) { return typeof x === 'string' ? { nama: 'Sertifikat', tipe: mime(x), data: x } : x; }
    function parse(v) { var a; try { a = JSON.parse(v || '[]'); } catch (x) { a = null; } return Array.isArray(a) ? a : null; }
    function ambil(v) { return (parse(v) || []).map(norm).filter(Boolean); }
    function dataOf(e) { return (e && (e.data || (e.id && CACHE[e.id] && CACHE[e.id].data))) || ''; }
    function muat(owner) {
      if (!owner || !(window.DB && DB.query)) return Promise.resolve();
      return Promise.resolve().then(function () { return DB.query('berkas', 'pemilik', owner); }).then(function (L) { (L || []).forEach(function (x) { CACHE[x.id] = x; }); }).catch(function () { });
    }
    function buka(e) {
      var u = dataOf(e); if (!u) { pesan('Berkas belum termuat. Coba lagi sebentar lagi.'); return; }
      var q = u.split(','), m = q[0].match(/:(.*?);/)[1], b = atob(q[1]), n = b.length, x = new Uint8Array(n); while (n--) x[n] = b.charCodeAt(n);
      window.open(URL.createObjectURL(new Blob([x], { type: m })));
    }
    function tile(e) {
      var u = dataOf(e), pdf = (e.tipe || mime(u)) === 'application/pdf';
      if (!pdf && u) { var im = document.createElement('img'); im.src = u; im.alt = e.nama || 'Berkas'; im.title = e.nama || ''; im.style.cssText = 'height:80px;border-radius:8px;border:1px solid #ccd;cursor:zoom-in'; im.onclick = function () { buka(e); }; return im; }
      var t = el('div', '', pdf ? '📄' : '🖼'); t.title = e.nama || ''; t.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;width:70px;height:80px;border-radius:8px;border:1px solid #ccd;background:#fdf1f0;cursor:pointer;font-size:1.6rem';
      var s = el('small', '', pdf ? 'PDF' : 'memuat…'); s.style.cssText = 'font-size:.6rem;font-weight:700;color:#c0392b'; t.appendChild(s); t.onclick = function () { buka(e); }; return t;
    }
    function baca(f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { no(new Error('Berkas tidak bisa dibaca')); }; r.readAsDataURL(f); }); }
    async function proses(f) {
      if (f.type === 'application/pdf') { if (f.size > PDF_MAX) { pesan('PDF "' + f.name + '" lebih dari 550 KB. Kompres dulu, atau unggah sebagai foto.'); return null; } return { nama: f.name, tipe: f.type, data: await baca(f) }; }
      if (/^image\//.test(f.type)) {
        var dims = [1400, 1000, 700];
        for (var i = 0; i < dims.length; i++) { var u = await DB.fotoFile(f, dims[i], 0.75); if (u && u.length < DATA_MAX) return { nama: f.name, tipe: mime(u) || f.type, data: u }; }
        pesan('Gambar "' + f.name + '" terlalu besar.'); return null;
      }
      pesan('Format "' + f.name + '" tidak didukung. Gunakan PDF, JPG, atau PNG.'); return null;
    }
    async function simpanItem(owner, jenis, e) {
      if (!e.data) return { id: e.id, nama: e.nama, tipe: e.tipe };
      var id = await dbAdd('berkas', { pemilik: owner, jenis: jenis, nama: e.nama || '', tipe: e.tipe || '', data: e.data, tgl: new Date().toISOString().slice(0, 10) });
      CACHE[id] = { id: id, data: e.data, nama: e.nama, tipe: e.tipe }; return { id: id, nama: e.nama, tipe: e.tipe };
    }
    async function hapusIds(ids) { for (var i = 0; i < ids.length; i++) { try { await dbDel('berkas', ids[i]); delete CACHE[ids[i]]; } catch (x) { } } }
    var ref = function (e) { var o = { nama: e.nama, tipe: e.tipe }; if (e.id) o.id = e.id; return o; };

    function fileWidget(nama, awal) {
      var fd = FD[nama], a = ambil(awal), hapus = [], w = el('div'); w.style.gridColumn = '1/-1';
      w.appendChild(el('label', '', fd.judul + ' (PDF maks. 550 KB, atau foto JPG/PNG; maksimal ' + MAXFILE + ' berkas)'));
      var gal = el('div'); gal.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin:6px 0';
      var fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*,application/pdf'; fi.multiple = true;
      function gambar() {
        gal.textContent = ''; if (!a.length) gal.appendChild(el('small', 'kos', 'Belum ada berkas diunggah.'));
        a.forEach(function (e, i) {
          var b = el('div'); b.style.position = 'relative'; b.appendChild(tile(e));
          var d = el('button', '', '✖'); d.type = 'button'; d.title = 'Hapus'; d.style.cssText = 'position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:0;background:#c0392b;color:#fff;cursor:pointer;line-height:1';
          d.onclick = function () { if (e.id) hapus.push(e.id); a.splice(i, 1); gambar(); }; b.appendChild(d); gal.appendChild(b);
        });
      }
      fi.onchange = async function () {
        for (var f of Array.from(fi.files)) { if (a.length >= MAXFILE) { pesan('Maksimal ' + MAXFILE + ' berkas.'); break; } try { var e = await proses(f); if (e) a.push(e); } catch (er) { pesan('Gagal memproses berkas: ' + (window.DB && DB.err ? DB.err(er) : er.message)); } }
        fi.value = ''; gambar();
      };
      w.appendChild(gal); w.appendChild(fi); gambar();
      return {
        node: w,
        get: function () { return a.length ? JSON.stringify(a.map(ref)) : ''; },
        commit: async function (owner) { var out = []; for (var i = 0; i < a.length; i++) out.push(await simpanItem(owner, nama, a[i])); a = out; return a.length ? JSON.stringify(a.map(ref)) : ''; },
        selesai: function () { return hapusIds(hapus.splice(0)); }
      };
    }

    function parseList(name, v) { var a = parse(v); if (!a) { a = []; if (name === 'keahlian' && v) a = [{ nama: String(v) }]; } return a; }
    function listWidget(name, awal) {
      var d = LD[name], a = parseList(name, awal), hapus = [], w = el('div'); w.style.gridColumn = '1/-1';
      w.appendChild(el('label', '', d.judul)); var box = el('div'); w.appendChild(box);
      function gambar() {
        box.textContent = ''; if (!a.length) box.appendChild(el('small', 'kos', 'Belum ada. Klik tombol tambah.'));
        a.forEach(function (r, i) {
          var row = el('div'); row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;align-items:center';
          d.f.forEach(function (f) { var n = el('input', 'pi'); n.placeholder = f[1]; n.maxLength = 100; n.value = r[f[0]] || ''; n.style.cssText = 'flex:1 1 140px;margin:0'; n.oninput = function () { r[f[0]] = n.value; }; row.appendChild(n); });
          if (d.berkas) {
            var at = el('span'); at.style.cssText = 'display:inline-flex;gap:4px;align-items:center';
            var fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*,application/pdf'; fi.style.display = 'none';
            var bt = el('button', 'tb', '📎 ' + (r.sert ? 'Ganti sertifikat' : 'Sertifikat')); bt.type = 'button'; bt.onclick = function () { fi.click(); };
            fi.onchange = async function () { var f = fi.files[0]; fi.value = ''; if (!f) return; try { var e = await proses(f); if (e) { if (r.sert && r.sert.id) hapus.push(r.sert.id); r.sert = e; gambar(); } } catch (er) { pesan('Gagal memproses berkas: ' + er.message); } };
            at.appendChild(bt); at.appendChild(fi);
            if (r.sert) {
              var ch = el('a', '', '📄 ' + (r.sert.nama || 'berkas')); ch.href = '#'; ch.style.cssText = 'max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.85em'; ch.onclick = function (ev) { ev.preventDefault(); buka(r.sert); };
              var cx = el('button', 'tb', '✖'); cx.type = 'button'; cx.title = 'Hapus sertifikat'; cx.onclick = function () { if (r.sert.id) hapus.push(r.sert.id); delete r.sert; gambar(); };
              at.appendChild(ch); at.appendChild(cx);
            }
            row.appendChild(at);
          }
          var x = el('button', 'tb', '✖'); x.type = 'button'; x.title = 'Hapus baris'; x.onclick = function () { if (r.sert && r.sert.id) hapus.push(r.sert.id); a.splice(i, 1); gambar(); }; row.appendChild(x); box.appendChild(row);
        });
      }
      var ad = el('button', 'tb sm', d.tambah); ad.type = 'button'; ad.onclick = function () { a.push({}); gambar(); }; w.appendChild(ad); gambar();
      function get() {
        var c = a.map(function (r) { var o = {}; d.f.forEach(function (f) { var v = String(r[f[0]] || '').trim(); if (v) o[f[0]] = v; }); if (r.sert) o.sert = ref(r.sert); return o; }).filter(function (o) { return o.nama; });
        return c.length ? JSON.stringify(c) : '';
      }
      return {
        node: w, get: get,
        commit: async function (owner) {
          for (var i = 0; i < a.length; i++) { var r = a[i]; if (!r.sert) continue; if (!String(r.nama || '').trim()) { if (r.sert.id) hapus.push(r.sert.id); delete r.sert; continue; } if (r.sert.data) r.sert = await simpanItem(owner, d.berkas, r.sert); }
          return get();
        },
        selesai: function () { return hapusIds(hapus.splice(0)); }
      };
    }

    function lihat(name, v) {
      var w = el('div'); w.style.marginTop = '4px';
      if (FD[name]) {
        var b = ambil(v); w.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin-top:4px';
        if (!b.length) w.appendChild(el('span', '', '—')); else b.forEach(function (e) { w.appendChild(tile(e)); });
        return w;
      }
      var a = parseList(name, v).filter(function (r) { return r.nama; });
      if (!a.length) { w.appendChild(el('span', '', '—')); return w; }
      if (name === 'keahlian') { w.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:4px'; a.forEach(function (r) { var c = el('span', '', r.nama); c.style.cssText = 'border:1px solid #9bb;border-radius:12px;padding:2px 10px'; w.appendChild(c); }); return w; }
      a.forEach(function (r, i) {
        var li = el('div', '', (i + 1) + '. ' + r.nama + LD[name].f.slice(1).map(function (f) { return r[f[0]]; }).filter(Boolean).map(function (z) { return ' · ' + z; }).join('')); li.style.margin = '3px 0';
        if (r.sert) { var l = el('a', '', ' 📎 Sertifikat'); l.href = '#'; l.onclick = function (ev) { ev.preventDefault(); buka(r.sert); }; li.appendChild(l); }
        w.appendChild(li);
      });
      return w;
    }
    return { api: API, LD: LD, FD: FD, muat: muat, ambil: ambil, dataOf: dataOf, buka: buka, tile: tile, fileWidget: fileWidget, listWidget: listWidget, lihat: lihat, maks: function (k) { return (LD[k] || FD[k]).maks; } };
  })();

  /* ===== Cetak biodata 1 halaman (A4) ===== */
function cetakBiodata(m,w){
  m=m||{};
  var h=function(v){return String(v==null?'':v).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var js=function(v){try{var a=JSON.parse(v||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}};
  var tgl=function(v){if(!v)return'';var d=new Date(v+'T00:00:00');return isNaN(d)?v:d.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})};
  var ke=js(m.keahlian);if(!ke.length&&m.keahlian&&String(m.keahlian).charAt(0)!=='[')ke=[{nama:m.keahlian}];
  var pl=js(m.pelatihan),se=UL.ambil(m.sertifikat).concat(UL.ambil(m.ijazah)),pr=js(m.prestasi);
  var ttl=[m.tempat,tgl(m.lahir)].filter(Boolean).join(', ');
  var tr=function(a,b){return'<tr><td class="k">'+a+'</td><td>'+(h(b)||'-')+'</td></tr>'};
  var gambar=se.map(function(e){return UL.dataOf(e)}).filter(function(u){return u.indexOf('data:image')===0}).slice(0,6),nPdf=se.length-gambar.length;
  var html='<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Biodata '+h(m.nama)+'</title><style>'
   +'@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;font-size:10.5px;color:#111;margin:0;line-height:1.35}'
   +'.hd{text-align:center;border-bottom:3px double #08402b;padding-bottom:6px;margin-bottom:8px}.hd b{font-size:14px;color:#08402b;display:block}.hd small{font-size:9.5px}'
   +'h1{font-size:13px;text-align:center;margin:6px 0 8px;letter-spacing:.5px}h2{font-size:10.5px;background:#e8f3ed;color:#08402b;margin:8px 0 3px;padding:2px 6px;border-left:3px solid #c9a24a}'
   +'.top{display:flex;gap:12px;align-items:flex-start}.top .t{flex:1}.ft{width:30mm;height:40mm;border:1px solid #888;object-fit:cover;display:flex;align-items:center;justify-content:center;color:#888;font-size:9px;text-align:center}'
   +'table{border-collapse:collapse;width:100%}td{padding:1.5px 4px;vertical-align:top}td.k{width:34%;color:#444}td.k:after{content:" :"}'
   +'.g{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}.ch span{display:inline-block;border:1px solid #9bb;border-radius:10px;padding:1px 8px;margin:2px 3px 2px 0}'
   +'table.p td,table.p th{border:1px solid #999;padding:2px 5px;text-align:left}table.p th{background:#f2f2f2}.sr img{height:60px;margin:2px 6px 2px 0;border:1px solid #bbb}'
   +'.ttd{display:flex;justify-content:flex-end;margin-top:12px}.ttd div{width:60mm;text-align:center}.ttd .sp{height:42px}'
   +'</style></head><body><div class="hd"><b>RUMAH QURAN DAN LITERASI DAARUL FIKR</b><small>Desa Tolondadu, Kec. Bolaang Uki, Kab. Bolaang Mongondow Selatan, Sulawesi Utara</small></div>'
   +'<h1>BIODATA PEGAWAI</h1>'
   +'<div class="top"><div class="t"><table>'+tr('Nama lengkap',m.nama)+tr('ID Pegawai',m.idpj)+tr('Jabatan / peran',m.jabatan||m.peran)+tr('Tempat, tanggal lahir',ttl)+tr('Jenis kelamin',m.jk)+tr('Status pernikahan',m.nikah)+tr('Nama suami/istri',m.pasangan)+tr('Jumlah anak',m.anak)+'</table></div>'
   +(m.foto?'<img class="ft" src="'+h(m.foto)+'" alt="Foto">':'<div class="ft">Pas foto<br>3 x 4</div>')+'</div>'
   +'<div class="g"><div><h2>Identitas &amp; Kontak</h2><table>'+tr('NIK',m.nik)+tr('No. KK',m.kk)+tr('NPWP',m.npwp)+tr('No. HP / WhatsApp',m.hp)+tr('Email',m.email)+tr('Kontak darurat',m.darurat)+'</table></div>'
   +'<div><h2>Alamat</h2><table>'+tr('Alamat',m.alamat)+tr('Desa/Kelurahan',m.desa)+tr('Kecamatan',m.kecamatan)+tr('Kabupaten/Kota',m.kabupaten)+tr('Provinsi',m.provinsi)+tr('Kode pos',m.kodepos)+'</table></div></div>'
   +'<div class="g"><div><h2>Pendidikan</h2><table>'+tr('Pendidikan terakhir',m.pendidikan)+tr('Sekolah/Perguruan tinggi',m.kampus)+tr('Jurusan',m.jurusan)+'</table></div>'
   +'<div><h2>Kepegawaian</h2><table>'+tr('Mulai bertugas',tgl(m.mulai))+'</table></div></div>'
   +(js(m.riwayatpend).length?'<h2>Riwayat Pendidikan</h2><table class="p"><tr><th style="width:4%">No</th><th style="width:14%">Jenjang</th><th>Sekolah / Perguruan tinggi</th><th>Jurusan</th><th style="width:12%">Tahun lulus</th></tr>'+js(m.riwayatpend).map(function(r,i){return'<tr><td>'+(i+1)+'</td><td>'+h(r.jenjang)+'</td><td>'+h(r.nama)+'</td><td>'+h(r.jurusan)+'</td><td>'+h(r.tahun)+'</td></tr>'}).join('')+'</table>':'')
   +'<h2>Keahlian</h2><div class="ch">'+(ke.length?ke.map(function(k){return'<span>'+h(k.nama)+'</span>'}).join(''):'-')+'</div>'
   +'<h2>Riwayat Pelatihan</h2>'+(pl.length?'<table class="p"><tr><th style="width:4%">No</th><th>Nama pelatihan</th><th>Penyelenggara</th><th style="width:9%">Tahun</th><th style="width:14%">Durasi</th><th style="width:10%">Sertifikat</th></tr>'+pl.map(function(r,i){return'<tr><td>'+(i+1)+'</td><td>'+h(r.nama)+'</td><td>'+h(r.penyelenggara)+'</td><td>'+h(r.tahun)+'</td><td>'+h(r.durasi)+'</td><td>'+(r.sert?'Ada':'-')+'</td></tr>'}).join('')+'</table>':'<div>-</div>')
   +(pr.length?'<h2>Prestasi</h2><table class="p"><tr><th style="width:4%">No</th><th>Nama prestasi</th><th style="width:16%">Tingkat</th><th>Penyelenggara</th><th style="width:9%">Tahun</th><th style="width:10%">Sertifikat</th></tr>'+pr.map(function(r,i){return'<tr><td>'+(i+1)+'</td><td>'+h(r.nama)+'</td><td>'+h(r.tingkat)+'</td><td>'+h(r.penyelenggara)+'</td><td>'+h(r.tahun)+'</td><td>'+(r.sert?'Ada':'-')+'</td></tr>'}).join('')+'</table>':'')
   +(se.length?'<h2>Sertifikat &amp; Ijazah</h2><div class="sr">'+gambar.map(function(u){return'<img src="'+h(u)+'" alt="Sertifikat">'}).join('')+(nPdf?'<div>'+nPdf+' berkas PDF tersimpan di sistem.</div>':'')+'</div>':'')
   +'<div class="ttd"><div>Tolondadu, '+new Date().toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})+'<br>Yang bersangkutan,<div class="sp"></div><b><u>'+h(m.nama)+'</u></b></div></div>'
   +'</body></html>';
  w=w||window.open('');if(!w){alert('Izinkan pop-up di browser untuk mencetak biodata.');return}
  w.document.write(html);w.document.close();setTimeout(function(){w.focus();w.print()},500);
}

  /* ===== Biodata bertab ===== */
  var BIOF = { hp: ['Nomor HP / WhatsApp', 'tel'], nik: ['NIK (16 digit)'], kk: ['No. KK (16 digit)'], jk: ['Jenis kelamin', 'sel', ['', 'Laki-laki', 'Perempuan']], tempat: ['Tempat lahir'], lahir: ['Tanggal lahir', 'date'], nikah: ['Status pernikahan', 'sel', ['', 'Belum menikah', 'Menikah', 'Cerai hidup', 'Cerai mati']], pasangan: ['Nama suami/istri'], anak: ['Jumlah anak'], alamat: ['Alamat (jalan, RT/RW)', 'area'], desa: ['Desa/Kelurahan'], kecamatan: ['Kecamatan'], kabupaten: ['Kabupaten/Kota'], provinsi: ['Provinsi'], kodepos: ['Kode pos'], npwp: ['NPWP (jika ada)'], mulai: ['Mulai bertugas', 'date'], darurat: ['Kontak darurat (nama & nomor)'], pendidikan: ['Pendidikan terakhir'], kampus: ['Sekolah/Perguruan tinggi'], jurusan: ['Jurusan'] };
  var TABNAMA = ['Biodata Diri', 'Riwayat Pelatihan', 'Keahlian', 'Riwayat Pendidikan', 'Prestasi'];
  var K_DIRI = ['hp', 'nik', 'kk', 'jk', 'tempat', 'lahir', 'nikah', 'pasangan', 'anak', 'alamat', 'desa', 'kecamatan', 'kabupaten', 'provinsi', 'kodepos', 'npwp', 'mulai', 'darurat'], K_PEND = ['pendidikan', 'kampus', 'jurusan'];
  function lbl(k) { return BIOF[k][0].replace(/ \(.*\)$/, ''); }
  function tabSet(names, grid, awal) {
    var bar = el('div'); bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px;grid-column:1/-1';
    var cur = 0, btns = [], panels = names.map(function (n, i) {
      var p = el('div'); p.dataset.tab = i; if (grid) p.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;grid-column:1/-1';
      var b = el('button', 'tb sm', n); b.type = 'button'; b.onclick = function () { pilih(i); }; bar.appendChild(b); btns.push(b); return p;
    });
    function pilih(i) { cur = i; panels.forEach(function (p, j) { p.style.display = j === i ? (grid ? 'grid' : '') : 'none'; btns[j].classList.toggle('pr', j === i); }); }
    pilih(awal || 0);
    return { bar: bar, panels: panels, pilih: pilih, aktif: function () { return cur; } };
  }
  function formBiodata(box, m) {
    var wrap = el('div'), mode = 'lihat', tcur = null; box.appendChild(wrap);
    function lihat(awal) {
      mode = 'lihat'; wrap.textContent = '';
      var c = el('div', 'gl pn'), h = el('div', 'rh'); h.appendChild(el('h4', 'sh', 'Biodata'));
      var cb = el('button', 'tb sm', '🖨 Cetak 1 halaman'); cb.type = 'button'; cb.onclick = function () { cetakBiodata(Object.assign({}, m, { email: m.email || (window.firebase && firebase.auth && firebase.auth().currentUser ? firebase.auth().currentUser.email : '') })); }; h.appendChild(cb);
      var eb = el('button', 'tb sm', '✏️ Edit biodata'); eb.type = 'button'; h.appendChild(eb); c.appendChild(h);
      var T = tcur = tabSet(TABNAMA, false, awal); c.appendChild(T.bar);
      var rows = function (ks) { return ks.map(function (k) { var v = m[k] || ''; if (v && (k === 'lahir' || k === 'mulai')) v = fmt(v); return [lbl(k), v || '—']; }); };
      var sec = function (p, judul, node) { var w = el('div', 'bio'); w.appendChild(el('dt', '', judul)); w.appendChild(node); p.appendChild(w); };
      dl(T.panels[0], [['ID Pegawai', m.idpj || '—']].concat(rows(K_DIRI)));
      sec(T.panels[1], 'Riwayat pelatihan', UL.lihat('pelatihan', m.pelatihan));
      sec(T.panels[2], 'Keahlian', UL.lihat('keahlian', m.keahlian));
      sec(T.panels[2], 'Sertifikat keahlian', UL.lihat('sertifikat', m.sertifikat));
      dl(T.panels[3], rows(K_PEND));
      sec(T.panels[3], 'Riwayat pendidikan', UL.lihat('riwayatpend', m.riwayatpend));
      sec(T.panels[3], 'Ijazah', UL.lihat('ijazah', m.ijazah));
      sec(T.panels[4], 'Prestasi', UL.lihat('prestasi', m.prestasi));
      T.panels.forEach(function (p) { c.appendChild(p); });
      eb.onclick = function () { mode = 'edit'; wrap.textContent = ''; formBiodataEdit(wrap, m, lihat, T.aktif()); };
      wrap.appendChild(c);
    }
    lihat(0);
    UL.muat(S.uid).then(function () { if (mode === 'lihat') lihat(tcur ? tcur.aktif() : 0); });
  }
  function formBiodataEdit(box, m, batal, awal) {
    var f = el('form', 'gl pn hf'), isi = {};
    var h = el('h4', 'sh', 'Edit biodata'); h.style.gridColumn = '1/-1'; f.appendChild(h);
    var T = tabSet(TABNAMA, true, awal); f.appendChild(T.bar);
    var buat = function (k, p) {
      var b = BIOF[k], t = b[1] || 'text', n = el(t === 'sel' ? 'select' : 'input', 'pi');
      if (t === 'sel') b[2].forEach(function (o) { opt(n, o, o || 'Pilih'); });
      else { n.type = t === 'area' ? 'text' : t; n.maxLength = k === 'nik' || k === 'kk' ? 16 : k === 'hp' ? 25 : t === 'area' ? 290 : 90; }
      n.value = m[k] || ''; n.name = k; isi[k] = n;
      var w = WAJIB.indexOf(k) >= 0; if (w) n.required = true;
      var l = el('label', '', b[0] + (w ? ' *' : '')); l.appendChild(n); p.appendChild(l);
    };
    K_DIRI.forEach(function (k) { buat(k, T.panels[0]); });
    var W = { pelatihan: UL.listWidget('pelatihan', m.pelatihan), keahlian: UL.listWidget('keahlian', m.keahlian), sertifikat: UL.fileWidget('sertifikat', m.sertifikat), riwayatpend: UL.listWidget('riwayatpend', m.riwayatpend), ijazah: UL.fileWidget('ijazah', m.ijazah), prestasi: UL.listWidget('prestasi', m.prestasi) };
    T.panels[1].appendChild(W.pelatihan.node);
    T.panels[2].appendChild(W.keahlian.node); T.panels[2].appendChild(W.sertifikat.node);
    K_PEND.forEach(function (k) { buat(k, T.panels[3]); });
    T.panels[3].appendChild(W.riwayatpend.node); T.panels[3].appendChild(W.ijazah.node);
    T.panels[4].appendChild(W.prestasi.node);
    T.panels.forEach(function (p) { f.appendChild(p); });
    var sudah = false; f.addEventListener('invalid', function (e) { if (sudah) return; sudah = true; setTimeout(function () { sudah = false; }, 0); var p = e.target.closest('[data-tab]'); if (p) T.pilih(+p.dataset.tab); }, true);
    var cat = el('p', 'kos', 'Tanda * wajib diisi. Berkas yang diunggah baru tersimpan setelah Anda menekan Simpan biodata.'); cat.style.gridColumn = '1/-1'; f.appendChild(cat);
    var s = el('button', 'tb pr', '💾 Simpan biodata'); s.type = 'submit'; f.appendChild(s);
    var bt = el('button', 'tb', 'Batal'); bt.type = 'button'; bt.onclick = function () { batal(T.aktif()); }; f.appendChild(bt);
    f.onsubmit = async function (e) {
      e.preventDefault(); var d = {}; Object.keys(isi).forEach(function (k) { d[k] = isi[k].value.trim(); });
      var salah = ['nik', 'kk'].filter(function (k) { return d[k] && !/^\d{16}$/.test(d[k]); })[0];
      if (salah) { T.pilih(0); toast((salah === 'nik' ? 'NIK' : 'No. KK') + ' harus 16 digit angka.', true); return; }
      var lbh = Object.keys(W).filter(function (k) { return W[k].get().length > UL.maks(k); })[0];
      if (lbh) { toast('Isian "' + (UL.LD[lbh] || UL.FD[lbh]).judul + '" terlalu banyak. Kurangi beberapa baris.', true); return; }
      s.disabled = true; s.textContent = 'Menyimpan…';
      try {
        for (var k in W) d[k] = await W[k].commit(S.uid);
        await DB.set('staf', S.uid, d);
        await Promise.all(Object.keys(W).map(function (k) { return W[k].selesai(); }));
        if (S.me) Object.assign(S.me, d); toast('Biodata disimpan ✓'); RENDER.profil();
      } catch (er) { s.disabled = false; s.textContent = '💾 Simpan biodata'; toast('Gagal menyimpan: ' + DB.err(er), true); }
    };
    box.appendChild(f);
  }

  /* ===== PROFIL ===== */
  RENDER.profil = function () {
    var box = $('t-profil'); box.textContent = ''; var h = el('div', 'rh'); h.appendChild(el('h3', '', '👤 Profil Saya')); box.appendChild(h);
    var c = el('div', 'gl pn'), m = S.me || {}; var top = el('div', 'dtop'); top.appendChild(DF.avatar(window.PJ_me || m, 'sav big')); var tx = el('div'); tx.appendChild(el('div', 'dj', m.nama || 'Pengajar')); tx.appendChild(el('div', 'ds', m.jabatan || m.peran || '')); top.appendChild(tx); var fp = el('button', 'tb sm', '📷 Ganti foto saya'); fp.type = 'button'; top.appendChild(fp);
    fp.onclick = function () { pilihFoto(function (file) { fp.disabled = true; DB.fotoFile(file, 480, 0.8).then(function (u) { return DB.set('staf', S.uid, { foto: u }).then(function () { DB.list('pengajar').then(function (L) { if ((L || []).some(function (z) { return z.id === 'staf_' + S.uid; })) DB.set('pengajar', 'staf_' + S.uid, { foto: u }).catch(function () { }); }).catch(function () { }); if (S.me) S.me.foto = u; var av = Object.assign({}, window.PJ_me || {}, { foto: u }); window.PJ_me = av; var hf = $('hf'); if (hf) { hf.textContent = ''; hf.appendChild(DF.avatar(av, 'hp')); } if (window.PJ_head) window.PJ_head(av); toast('Foto profil tersimpan ✓'); RENDER.profil(); }); }).catch(function (er) { fp.disabled = false; galat(er.code === 'permission-denied' ? new Error('Foto belum bisa disimpan. Pastikan firestore.rules terbaru sudah di-deploy.') : er); }); }); };
    c.appendChild(top);
    dl(c, [['ID Pegawai', m.idpj], ['Email', m.email || (window.firebase && firebase.auth && firebase.auth().currentUser ? firebase.auth().currentUser.email : '')], ['WhatsApp', m.hp], ['Peran', m.peran], ['Jumlah santri saya', String(S.san.filter(mine).length)]]);
    var ac = el('div', 'acts'), rs = el('button', 'tb', '🔑 Kirim email reset password'); rs.type = 'button';
    rs.onclick = function () { var em = m.email || (window.firebase && firebase.auth().currentUser && firebase.auth().currentUser.email); if (!em || !(window.DB && DB.cloud)) { toast('Reset password hanya tersedia saat online (mode Firebase).', true); return; } firebase.auth().sendPasswordResetEmail(em).then(function () { toast('Email reset dikirim ke ' + em); }, galat); };
    ac.appendChild(rs); var lo = el('button', 'tb', 'Keluar'); lo.type = 'button'; lo.onclick = function () { $('kel').click(); }; ac.appendChild(lo); c.appendChild(ac);
    c.appendChild(el('p', 'kos', 'Foto dan biodata bisa Anda ubah sendiri. Nama, email, dan peran diubah oleh admin lewat menu Manajemen Akun.')); box.appendChild(c);
    if (!S.admin) formBiodata(box, m);
  };
  RENDER.rekan = function () { var s = $('cr'); if (s) s.dispatchEvent(new Event('input')); };
  if (window.PJ_pending) { var pp = window.PJ_pending; window.PJ_pending = null; PJ.start(pp[0], pp[1]); }
})();
