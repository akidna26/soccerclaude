// Uji masukan nyata pada hasil build: node tools/e2e.cjs [url]  (bawaan: dist/index.html lewat file://)
const { chromium } = require('playwright'), path = require('path'), URL_ = process.argv[2] || 'file://' + path.resolve('dist/index.html');
const place = `(who,x,z)=>{const s=bola.state;s.phase='play';const p=s.players[who],b=s.ball;p.x=x;p.z=z;p.st='move';p.charge=0;p.vx=p.vz=0;b.owner=who;b.x=x+.5;b.z=z;b.y=.17;b.vx=b.vy=b.vz=0;b.shot=b.pass=null;s.ctrl[0]=0;for(const q of s.players)if(q.id!==who){q.x=q.team?-9:-6;q.z=q.id%3*4-4;q.st='move';if(q.role==='keeper')q.x=q.team?15:-15}s.teams[0].energy=s.teams[1].energy=100;bola.log=[]}`;
const hook = `(()=>{bola.log=[];const h=bola.stage.handle.bind(bola.stage);bola.stage.handle=(e,s)=>{for(const q of e)bola.log.push(JSON.stringify(q));h(e,s);bola.top=Math.max(bola.top||0,s.ball.y)};const c=bola.input.command.bind(bola.input);bola.input.command=()=>{const k=c();if(k.act)bola.log.push('CMD '+JSON.stringify(k.act));return k}})()`;
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'LULUS' : 'GAGAL', n, v ? '' : x); if (!v) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (touch, w = 640, h = 320) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); await p.goto(URL_); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 60000 }); return p; };
  const until = (p, f, a) => p.waitForFunction(f, a, { timeout: 25000, polling: 50 }).then(() => true, () => false), log = p => p.evaluate(() => bola.log.join('\n').slice(0, 700));
  const begin = async p => { await p.click('[data-a=pick]'); await p.click('[data-a=start]'); await p.evaluate(`${hook};bola.ff(110)`); };
  const saw = (p, re) => until(p, r => bola.log.some(l => new RegExp(r).test(l)), re);
  async function desk() {
    const p = await open(false); await begin(p);
    await p.evaluate(`(${place})(0,0,0)`); await p.keyboard.down('d'); ok('kb: D menggerakkan pemain', await until(p, () => bola.state.players[0].x > .6)); await p.keyboard.up('d');
    await p.evaluate(`(${place})(0,0,0)`); await p.keyboard.press('j'); ok('kb: J mengoper', await saw(p, '"pass"|"kick"'), await log(p));
    await p.evaluate(`(${place})(0,8,0)`); await p.keyboard.down('k'); await until(p, () => bola.state.players[0].charge > .35); await p.keyboard.up('k'); ok('kb: tahan K lalu lepas menembak', await saw(p, '"(shot|shoot|kick)"'), await log(p)); ok('kb: tembakan biasa bukan jurus', !/jurusStart","by":0/.test(await log(p)), await log(p));
    await p.evaluate(`(${place})(0,8,0)`); await p.keyboard.down('k'); await until(p, () => bola.state.players[0].charge > 1.0); await p.keyboard.up('k'); ok('kb: K sampai emas = jurus tembak', await saw(p, 'jurusStart'), await log(p));
    await p.keyboard.press('p'); ok('jeda: P membuka menu', await until(p, () => !!document.querySelector('[data-a=resume]'))); const t0 = await p.evaluate(() => bola.state.tick ?? bola.state.time); await p.waitForTimeout(700); ok('jeda: simulasi berhenti', t0 === await p.evaluate(() => bola.state.tick ?? bola.state.time));
    await p.click('[data-a=calm]'); await p.click('[data-a=calm]'); await p.click('[data-a=help2]'); await p.click('[data-a=back]'); await p.click('[data-a=resume]'); ok('jeda: lanjut', await until(p, t => (bola.state.tick ?? bola.state.time) !== t, t0));
    await p.evaluate(`for(let i=0;i<60&&bola.state.phase!=='end';i++)bola.ff(600)`); ok('hasil: layar akhir muncul', await until(p, () => !!document.querySelector('[data-a=rematch]'))); await p.click('[data-a=rematch]'); ok('main lagi: skor kembali 0-0', await p.evaluate(() => bola.state.teams[0].score + bola.state.teams[1].score === 0 && bola.state.phase !== 'end'));
    ok('desktop: tanpa galat halaman', !p.errs.length, p.errs.join('|'));
  }
  async function hp() {
    const p = await open(true), cdp = await p.context().newCDPSession(p); await begin(p); const c = async s => { const r = await p.locator(s).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); const sh = await c('.b.shoot'), ps = await c('.b.pass'), sp = await c('.b.sprint'), L = { x: 90, y: 230, id: 1 };
    await p.evaluate(`(${place})(0,0,0)`); await T('touchStart', [L]); await T('touchMove', [{ ...L, x: 140 }]); ok('sentuh: stik kiri menggerakkan pemain', await until(p, () => bola.state.players[0].x > .6), await p.evaluate(() => [bola.input.stickX, bola.state.players[0].x].join()));
    await p.evaluate(`(${place})(0,8,0)`); const st = { ...L, x: 140 }; await T('touchStart', [st, { ...sh, id: 2 }]); await until(p, () => bola.state.players[0].charge > 1.0); await T('touchEnd', [st]); ok('sentuh: dua jari, tahan Tembak sampai emas = jurus', await saw(p, 'jurusStart'), await log(p)); await T('touchEnd', []);
    await p.evaluate(`bola.ff(240);(${place})(0,8,0);bola.top=0`); await T('touchStart', [{ ...sh, id: 3 }]); await until(p, () => bola.state.players[0].charge > .2); await T('touchMove', [{ x: sh.x, y: sh.y - 45, id: 3 }]); await T('touchEnd', []); ok('sentuh: geser atas = cungkil', await saw(p, 'CMD.*chip') && await until(p, () => bola.top > 1.2), await p.evaluate(() => bola.top + bola.log.join()));
    await p.evaluate(`bola.ff(240);(${place})(0,0,0)`); await T('touchStart', [{ ...ps, id: 4 }]); await T('touchEnd', []); ok('sentuh: ketuk Oper', await saw(p, '"pass"|"kick"'), await log(p));
    await p.evaluate(`bola.ff(240);(${place})(0,0,0)`); await T('touchStart', [{ ...sp, id: 5 }]); await T('touchMove', [{ x: sp.x - 45, y: sp.y, id: 5 }]); ok('sentuh: geser Lari = gocek', await until(p, () => bola.state.players[0].st === 'skill' || bola.log.some(l => /skill|dribble/.test(l))), await p.evaluate(() => bola.state.players[0].st)); await T('touchEnd', []);
    ok('sentuh: tanpa galat halaman', !p.errs.length, p.errs.join('|'));
  }
  // Pertahanan: lawan memegang bola di depan pemain
  const foe = `(()=>{(${place})(0,-4,0);const s=bola.state,o=s.players[3];o.x=-1.6;o.z=0;s.ball.owner=3;s.ball.x=-2.1;s.ball.z=0;s.ball.last=3;s.ball.lastTeam=1;s.players[1].x=8})()`;
  async function tegak() { // HP terkunci tegak: gim harus tetap mendatar dan sentuhan ikut terkonversi
    const p = await open(true, 320, 640), cdp = await p.context().newCDPSession(p); await begin(p);
    const box = await p.evaluate(() => { const a = document.querySelector('#app'); return [a.clientWidth, a.clientHeight, a.classList.contains('rot')].join(); }); ok('tegak: gim diputar jadi 640x320', box === '640,320,true', box);
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), c = async s => { const r = await p.locator(s).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const sp = await c('.b.sprint'), sh = await c('.b.shoot'), ps = await c('.b.pass'), th = await c('.b.through'); ok('tegak: Lari di pojok, Umpan di kirinya, Tembak di atasnya, Terobosan di atas Umpan', ps.y < sp.y - 40 && sh.x > sp.x + 40 && th.x > ps.x + 40 && th.y < sh.y - 40);
    await p.evaluate(`(${place})(0,0,0)`); await T('touchStart', [{ x: 90, y: 100, id: 1 }]); await T('touchMove', [{ x: 90, y: 150, id: 1 }]); ok('tegak: geser searah lebar gim = lari ke kanan', await until(p, () => bola.state.players[0].x > .6), await p.evaluate(() => [bola.input.stickX, bola.input.stickZ].join())); await T('touchEnd', []);
    await p.evaluate(foe); await until(p, () => document.querySelector('#hud').classList.contains('def')); ok('bertahan: label ala FC Mobile', await p.evaluate(() => ['sprint', 'shoot', 'pass'].map(b => document.querySelector('.b.' + b + ' span').textContent).join() === 'Lari & Tekel,Sliding,Ganti'));
    await p.evaluate(foe); await Promise.all([T('touchStart', [{ ...sp, id: 2 }]), T('touchEnd', [])]); ok('bertahan: ketuk Lari & Tekel = tekel', await saw(p, 'CMD.*"tackle"'), await log(p));
    await p.evaluate(foe); await T('touchStart', [{ ...sp, id: 3 }]); await p.waitForTimeout(700); await T('touchEnd', []); ok('bertahan: tahan = menempel, bukan tekel', !(await log(p)).includes('CMD'), await log(p));
    await p.evaluate(foe); await T('touchStart', [{ ...sh, id: 4 }]); await T('touchEnd', []); ok('bertahan: Sliding di letak Tembak', await saw(p, 'CMD.*"slide"'), await log(p));
    await p.evaluate(foe); await T('touchStart', [{ ...th, id: 6 }]); await T('touchMove', [{ x: th.x - 45, y: th.y, id: 6 }]); await T('touchEnd', []); ok('bertahan: geser bawah Bek ke-2 = kiper maju', await saw(p, 'CMD.*"rush"'), await p.evaluate(() => JSON.stringify({ log: bola.log.length, tick: bola.state.tick, phase: bola.state.phase, clock: bola.state.clock, owner: bola.state.ball.owner, ball: [bola.state.ball.x, bola.state.ball.z], menu: document.querySelector('#screen').innerText.slice(0, 60), down: Object.keys(bola.input.down) })));
    await p.evaluate(() => bola.act('layout')); await p.waitForTimeout(100); await p.evaluate(() => 0); const q = await c('.b.sprint'); await T('touchStart', [{ ...q, id: 5 }]); await T('touchMove', [{ x: q.x + 20, y: q.y - 30, id: 5 }]); await T('touchEnd', []); const q2 = await c('.b.sprint'); ok('atur tombol: tombol ikut jari dan tersimpan', Math.abs(q2.y - q.y + 30) < 3 && Math.abs(q2.x - q.x - 20) < 3 && await p.evaluate(() => !!localStorage.getItem('bola.tombol')), JSON.stringify([q, q2]));
    ok('tegak: tanpa galat halaman', !p.errs.length, p.errs.join('|'));
  }
  const J = { desk, hp, tegak }; await Promise.all((process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(J)).map(k => J[k]())); await b.close(); console.log(bad ? bad + ' gagal' : 'semua lulus'); process.exit(bad ? 1 : 0);
})();
