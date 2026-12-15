// Daily Readings — automated checks (version from tools/build.py). Run: node test.js   (needs: npm install playwright)
// Every check is date-proof: expectations are computed from the day the suite runs, or use fixed past dates.
// Sections 1–11 test the app as a reader uses it; 12 tests offline packages, backup and restore; 13 tests the
// service worker, the update from version 34 and the review copy, laid out as on GitHub Pages; 14 tests the ROCOR
// alignment (fasting, colours, feasts, readings and the local date) against the reference dates in the ROCOR report;
// 15 tests the prayer book (v37): its data and texts, library, entries, reader, search, commemoration lists, Today
// links, offline texts, backup, and the review copy's separate storage. 16 tests version 38: the compact Today screen
// on small screens, the fast in plain words from the one engine in every view, meal plans (planning, copying,
// repeating, clearing, backup and restore), sharing and printing a week or month, Customise Today, and v37 data kept.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');
const { chromium } = require('playwright');

const DIR = __dirname;
const VER = fs.readFileSync(path.join(__dirname,'tools','build.py'),'utf8').match(/VERSION\s*=\s*"(\d+)"/)[1];
const EXE = fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
const TYPES = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json',
  '.webmanifest':'application/manifest+json', '.png':'image/png', '.woff2':'font/woff2', '.txt':'text/plain' };

// A day as orthocal.info sends it. The passages are complete, as the real service sends them (KJV).
function passage(tag, a, b){ const out=[]; for(let v=a; v<=b; v++) out.push({ verse:v, content:`KJV ${tag} ${v} text.` }); return out; }
const MOCK = {
  pascha_distance: 42,
  summary_title: "Ss. Cyrus and John; Ss. Sergius and Herman of Valaam",
  titles: [
    "Translation of the relics of Ss. Cyrus and John the Unmercenaries (412)",
    "Ss. Sergius and Herman, abbots of Valaam (1353)",
    "Icon of the Most Holy Theotokos 'Of the Three Hands'",
    "Ven. Sennuphius the Standard-Bearer of Egypt (4th c.)",
    "Righteous Anna (Hannah), mother of the prophet Samuel Righteous Anna (Hannah), mother of the prophet Samuel"
  ],
  fast_level_desc: "Apostles Fast",
  fast_exception_desc: "Wine and Oil are Allowed",
  feasts: [], saints: [], service_notes: [],
  stories: [
    { title: "Ss. Sergius and Herman of Valaam",
      story: "The holy founders of Valaam monastery laboured in asceticism on the island of Valaam in Lake Ladoga.\n\nTheir relics remain at the monastery they founded." }
  ],
  readings: [
    { source: "Epistle", display: "Romans 9:1-5", passage: passage('Rom', 1, 5) },
    { source: "Gospel", desc: "Apostles", display: "Matthew 9:18-26", passage: passage('Matt', 18, 26) },
    { source: "6th Matins Gospel", display: "Luke 24:36-53", passage: passage('Luke', 36, 53) }
  ]
};
const clone = o => JSON.parse(JSON.stringify(o));
const MOCK_STRICT = clone(MOCK); MOCK_STRICT.fast_level_desc = "Fast"; MOCK_STRICT.fast_exception_desc = "";
const MOCK_NOFAST = clone(MOCK);
// St Vladimir case: the record carries a fish allowance that applies only when the day falls on Wed/Fri.
MOCK_NOFAST.fast_level_desc = "No Fast"; MOCK_NOFAST.fast_exception_desc = "Fish, Wine and Oil are Allowed";

// A server that can mount different folders under different paths (to mimic GitHub Pages).
function serve(port, mounts){
  const srv = http.createServer((req,res)=>{
    let p = decodeURIComponent(req.url.split('?')[0]);
    const m = mounts.find(([prefix])=>p.startsWith(prefix));
    if(!m){ res.writeHead(404); res.end('nf'); return; }
    let rel = p.slice(m[0].length); if(rel==='' || rel.endsWith('/')) rel += 'index.html';
    const f = path.join(typeof m[1]==='function' ? m[1]() : m[1], rel);
    fs.readFile(f,(e,buf)=>{
      if(e){ res.writeHead(404); res.end('nf'); return; }
      res.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream', 'Cache-Control':'no-cache'});
      res.end(buf);
    });
  });
  return new Promise(r=>srv.listen(port,()=>r(srv)));
}
// The unlicensed NKJV source used by version 34. Version 35 must never call it; every call is counted.
let bollsCalls = 0;
function mockBolls(route){
  bollsCalls++;
  const m = route.request().url().match(/NKJV\/(\d+)\/(\d+)\//);
  if(!m){ route.abort(); return; }
  const verses = [];
  for(let n=1;n<=60;n++) verses.push({ pk:n, verse:n, text: `NKJV B${m[1]} C${m[2]} v${n} text.` });
  route.fulfill({ status:200, contentType:'application/json', body: JSON.stringify(verses) });
}
async function mockApi(target, data){
  await target.route('**orthocal.info/api/**', r=> r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify(data) }));
  await target.route('**bolls.life/**', mockBolls);
  await target.route('**allorigins.win/**', r=> r.abort());
}

const results = [];
function check(name, cond){ results.push((cond?'PASS':'FAIL')+' — '+name); }
const sleep = ms => new Promise(r=>setTimeout(r,ms));
// Version 39 keeps secondary controls closed until wanted (More for today, reading options, the fast's details, the
// reader's menu, Settings groups). Before a click, whatever holds the target is opened as a reader would open it.
async function reveal(page, sel){
  if(typeof sel!=='string') return;
  await page.evaluate(sel=>{
    let e=null; try{ e=document.querySelector(sel); }catch(x){ return; }
    if(!e) return;
    const isHidden=n=>n.classList && n.classList.contains('hidden');
    for(let n=e; n && n!==document.body; n=n.parentElement){
      if(n.tagName==='DETAILS' && !n.open && !(n.contains(e) && e.tagName==='SUMMARY' && e.parentElement===n)) n.open=true;
      if(n.id==='tdSupp' && isHidden(n)) document.getElementById('tdMoreHead').click();
      if(n.id==='readOpts' && isHidden(n)) document.getElementById('readOptBtn').click();
      if(n.id==='fastMore' && isHidden(n)) document.getElementById('fastInfoBtn').click();
      if(n.id==='rdMenu' && isHidden(n)) document.getElementById('rdMenuBtn').click();
    }
  }, sel).catch(()=>{});
}
// Settings groups are closed until opened. A test that goes to Settings first records how the groups were found
// (checked in section 4), then opens them all, as a reader opens the one they need.
const openSetGroups = page => page.evaluate(()=>{ const g=[...document.querySelectorAll('#view-settings details.setgrp')];
  if(!window.__setgrpAtOpen) window.__setgrpAtOpen = g.map(d=>d.id+(d.open?'+':'-')).join(','); g.forEach(d=>d.open=true); }).catch(()=>{});
async function clk(page, sel, opts){
  await reveal(page, sel); const r = await page.click(sel, opts);
  if(sel==='#setBtn' || sel==='.tab[data-tab="settings"]') await openSetGroups(page);
  return r;
}
async function tab(page, name){ await clk(page, `.tab[data-tab="${name}"]`); await page.waitForTimeout(150); }
async function visibleView(page){ return page.evaluate(()=>['today','calendar','scripture','prayer','settings'].find(t=>!document.getElementById('view-'+t).hidden)); }
async function setDate(page, iso){
  // jump the Today view to a date (as the calendar's "Open this day" does)
  await page.evaluate(iso=>{ const p=iso.split('-'); window.__selectDay(new Date(+p[0],+p[1]-1,+p[2])); document.getElementById('dpOpen').click(); }, iso);
}
const pkgStat = (page, id) => page.$eval('#pkg-'+id+' .pkstat', e=>e.textContent);
const waitPkg = (page, id, re, ms) => page.waitForFunction(([id,src])=>{ const e=document.querySelector('#pkg-'+id+' .pkstat'); return !!e && new RegExp(src).test(e.textContent); },
  [id, re.source], {timeout: ms||30000}).then(()=>true).catch(()=>false);
const dayKey = d => 'day:julian:'+d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
const ACCENTS = /[̀-ͯΆΈ-ΊΌΎ-ΐά-ΰό-ώἀ-῿]/;

(async()=>{
  const PORT = 8099, base = `http://localhost:${PORT}/`;
  const server = await serve(PORT, [['/', DIR]]);
  const browser = await chromium.launch({ executablePath: EXE });

  const now = new Date();
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const addDays = (d,n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n);
  const jd = addDays(t0, -13);
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const ymd = '' + jd.getFullYear() + String(jd.getMonth()+1).padStart(2,'0') + String(jd.getDate()).padStart(2,'0');
  const expectedOCUrl = 'https://orthochristian.com/calendar/' + ymd + '.html';
  const expHTM = 'https://www.holytrinityorthodox.com/calendar/calendar.php?month='+(t0.getMonth()+1)+
    '&today='+t0.getDate()+'&year='+t0.getFullYear()+'&dt=1&header=1&lives=1&trp=1&scripture=1';
  const expAzbyka = 'https://azbyka.ru/worships/?date='+t0.getFullYear()+'-'+
    String(t0.getMonth()+1).padStart(2,'0')+'-'+String(t0.getDate()).padStart(2,'0');
  const fmtLong = d => d.toLocaleDateString('en-AU',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const swText = fs.readFileSync(path.join(DIR,'sw.js'),'utf8');
  const APP_CACHE = 'orthodox-readings-' + swText.match(/var CACHE = PREFIX \+ "([^"]+)"/)[1];      // e.g. orthodox-readings-v35-1a2b3c4d5e
  const PKGS = JSON.parse(fs.readFileSync(path.join(DIR,'packages.json'),'utf8')).packages;

  // ================= 1. TODAY — design, content and engines =================
  let ctx = await browser.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:1 });
  let page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', e=>pageErrors.push(e.message));
  await page.addInitScript(()=>{ navigator.share = (o)=>{ window.__shared=o; return Promise.resolve(); };
    window.__copied=null; Object.defineProperty(navigator,'clipboard',{value:{writeText:v=>{window.__copied=v;return Promise.resolve();}},configurable:true}); });
  bollsCalls = 0;
  await mockApi(page, MOCK);
  await page.goto(base,{waitUntil:'networkidle'});
  await page.waitForSelector('.reading',{timeout:5000});
  await page.waitForFunction(()=>document.querySelectorAll('.reading .body .v').length===32,{timeout:5000}).catch(()=>{});

  // --- design language ---
  const design = await page.evaluate(()=>{
    const cs = e=>getComputedStyle(e);
    const root = cs(document.documentElement);
    return {
      bg: cs(document.body).backgroundColor,
      card: cs(document.querySelector('.card')).backgroundColor,
      ink: cs(document.body).color,
      tokens: ['--burg','--gold','--bg','--card','--ink','--line'].map(t=>root.getPropertyValue(t).trim().toUpperCase()).join(','),
      title: document.querySelector('.brand .t').textContent, sub: !!document.querySelector('.brand .s'), topH: document.querySelector('.top').getBoundingClientRect().height,
      cross: !!document.querySelector('.top .cross svg use[href="#i-cross"]'),
      serif: cs(document.querySelector('.qtext')).fontFamily, sans: cs(document.querySelector('.tab')).fontFamily,
      radius: cs(document.querySelector('.card')).borderTopLeftRadius
    };
  });
  check('palette: warm ivory ground, white cards, primary text #302B25', design.bg==='rgb(250, 247, 239)' && design.card==='rgb(255, 255, 255)' && design.ink==='rgb(48, 43, 37)');
  check('palette tokens as briefed (burgundy, gold, ivory, card, text, borders)', design.tokens==='#641E28,#C5A46D,#FAF7EF,#FFFFFF,#302B25,#E5DFD4');
  check('v39 header: compact — the cross and "Daily Readings", no subtitle, no taller than 60 px', design.cross && design.title==='Daily Readings' && !design.sub && design.topH<=60 || console.log(design));
  check('serif for Scripture and sayings, sans-serif for the interface', /Literata/.test(design.serif) && !/Literata/.test(design.sans));
  check('softly rounded cards (16px)', design.radius==='16px');
  const crossDraw = await page.evaluate(()=>document.querySelector('#i-cross path').getAttribute('d'));
  check('Orthodox cross: foot-bar raised on the viewer’s left (Christ’s right)', /M8 17\.5l8 4/.test(crossDraw));
  const fontOK = await page.evaluate(async()=>{ await document.fonts.load('16px Literata','Ἐν ἀρχῇ ἦν ὁ λόγος In the beginning'); await document.fonts.ready;
    const loaded=[...document.fonts].filter(f=>f.family.replace(/"/g,'')==='Literata' && f.status==='loaded').map(f=>f.unicodeRange);
    return loaded.some(r=>/U\+1F00-1FFF/i.test(r)) && loaded.some(r=>/U\+0?370/i.test(r)) && loaded.some(r=>/U\+0{0,3}0-0{0,2}FF/i.test(r)); });
  check('bundled serif loads for English and polytonic Greek', fontOK===true);
  check('no duplicate element ids in the page', (await page.evaluate(()=>{ const s={}; let d=0; document.querySelectorAll('[id]').forEach(e=>{ if(s[e.id]) d++; s[e.id]=1; }); return d; }))===0);

  // --- bottom navigation ---
  const nav = await page.evaluate(()=>{
    const t=document.querySelector('.tabs'), r=t.getBoundingClientRect();
    return { labels:[...t.querySelectorAll('.tab span')].map(s=>s.textContent).join(','),
      icons:t.querySelectorAll('.tab svg').length, fixed:getComputedStyle(t).position==='fixed',
      bottom:Math.round(r.bottom)===innerHeight, active:document.querySelector('.tab.active').getAttribute('data-tab'),
      pad: parseFloat(getComputedStyle(document.body).paddingBottom) >= r.height };
  });
  check('five-tab bar: Today, Calendar, Scripture, Prayer, Settings with icons (no extra tabs)', nav.labels==='Today,Calendar,Scripture,Prayer,Settings' && nav.icons===5);
  check('tab bar fixed to the bottom, Today active, page padded so nothing hides behind it', nav.fixed && nav.bottom && nav.active==='today' && nav.pad);

  // --- liturgical colour engine (ROCOR Liturgical Handbook; the full set is checked in section 14) ---
  const lit = await page.evaluate((mock)=>({
    natTheot: window.__litKey(new Date(2026,8,21), mock), exalt: window.__litKey(new Date(2026,8,27), mock),
    transfig: window.__litKey(new Date(2026,7,19), mock), pascha: window.__litKey(new Date(2026,3,12), mock),
    pentecost:window.__litKey(new Date(2026,4,31), mock),
    martyr:   window.__litKey(new Date(2026,9,20), {summary_title:'Great-martyr Artemius'}),
    prophet:  window.__litKey(new Date(2026,6,16), {summary_title:'Holy Prophet Elias'}),
    theotIcon:window.__litKey(new Date(2026,9,22), {summary_title:'Icon of the Most Holy Theotokos'}),
    lentWk:   window.__litKey(new Date(2027,2,17), {summary_title:'Ven. Somebody'}),
    plain:    window.__litKey(new Date(2026,6,14), {summary_title:'Tuesday of the 6th week after Pentecost'}),
    beheading:window.__litKey(new Date(2026,8,11), {summary_title:'Beheading of St John the Baptist'})
  }), MOCK);
  check('lit: Theotokos feast blue · Cross red · Transfiguration white', lit.natTheot==='blue' && lit.exalt==='red' && lit.transfig==='white');
  check('lit: Pascha white · Pentecost green · martyr red · prophet gold', lit.pascha==='white' && lit.pentecost==='green' && lit.martyr==='red' && lit.prophet==='gold');
  check('lit: Theotokos icon blue · Lent weekday black · Beheading red', lit.theotIcon==='blue' && lit.lentWk==='black' && lit.beheading==='red');
  check('lit: an ordinary day outside a fast is gold', lit.plain==='gold');
  const domLit = await page.evaluate((mock)=>({ applied: document.documentElement.getAttribute('data-lit'),
    expected: window.__litKey(new Date(), mock), row: !document.getElementById('litRow').classList.contains('hidden') }), MOCK);
  check('liturgical colour applied and named every day (the handbook gives every day a colour)', domLit.applied===domLit.expected && domLit.row===true);
  await page.evaluate(()=>{ window.__selectDay(new Date(2026,7,19)); document.getElementById('dpOpen').click(); });
  await page.waitForFunction(()=>/19 August 2026/.test(document.getElementById('date').textContent),{timeout:5000});
  const litRow = await page.evaluate(()=>({ shown:!document.getElementById('litRow').classList.contains('hidden'), text:document.getElementById('litText').textContent }));
  check('Transfiguration shows the liturgical colour indicator: White', litRow.shown && litRow.text==='White');
  await clk(page, '#today'); await page.waitForTimeout(300);

  // --- A. the day card: dates, season, fast ---
  const osExp = jd.getDate()+' '+MONTHS[jd.getMonth()]+', Old Style';
  const day = await page.evaluate(()=>({ wd:document.querySelector('#date .wd').textContent, dmy:document.querySelector('#date .dmy').textContent,
    all:document.getElementById('date').textContent, alt:document.getElementById('altdate').textContent,
    tone:window.__toneOfWeek(new Date()), todayHidden:document.getElementById('today').classList.contains('hidden'),
    summary:document.getElementById('summary').textContent, ctlInCard: !!document.querySelector('#dayCard #prev') && !!document.querySelector('#dayCard #next') && !!document.querySelector('#dayCard #today') }));
  const expWd = t0.toLocaleDateString('en-AU',{weekday:'long'}), expDmy = t0.toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'});
  check('Gregorian date: weekday line over the date', day.wd===expWd && day.dmy===expDmy && day.all===expWd+' '+expDmy);
  check('Julian (Old Style) date with the tone of the week', day.alt.replace(/ /g,' ')===osExp+(day.tone? ' · Tone '+day.tone : ''));
  check('previous, next and return-to-today live in the day card; return hidden on today', day.ctlInCard && day.todayHidden);
  check('feast / day headline shown', /Cyrus|Sergius/.test(day.summary));
  const fast = await page.evaluate(()=>{ const r=window.__dayRule(new Date()), fi=window.__fastInfo(new Date());
    return { cat:document.getElementById('fastWrap').getAttribute('data-cat'), lv:document.getElementById('fastWrap').getAttribute('data-lv'), txt:document.getElementById('fastText').textContent,
      exc:document.getElementById('fastExc').textContent, key:document.getElementById('fastKey').textContent, r:{name:r.name, cat:r.cat, lv:r.lv},
      fi:{label:fi.label, code:fi.code, excl:fi.excl, ctx:window.__fastContext(fi)}, badge:document.getElementById('fastDot').textContent, note:document.getElementById('fastNote').textContent,
      src:document.getElementById('fastSrc').textContent, srcShown:!document.getElementById('fastSrc').classList.contains('hidden') }; });
  check('fasting (v38): today’s ROCOR rule in plain words with its code and colour, the reason beneath; the source calendar’s allowance shown only where it differs',
    fast.key==='Fasting' && fast.txt===fast.fi.label && fast.badge===fast.fi.code && fast.lv===fast.r.lv && fast.cat===fast.r.cat &&
    fast.exc===[fast.fi.excl, fast.fi.ctx].filter(Boolean).join(' · ') &&
    (fast.r.lv==='oil' ? !fast.srcShown : (fast.srcShown && /orthocal\.info, which follows the OCA’s calendar\) gives: Apostles Fast — wine and oil allowed/.test(fast.src))));
  check('fasting (v38): a discreet note that this is the Church’s general rule, and that one’s own rule follows one’s spiritual father',
    /general rule \(Typikon, as kept in ROCOR\)/.test(fast.note) && /spiritual father/.test(fast.note));
  const seasonDom = await page.evaluate(()=>{ const s=window.__liturgicalSeason(new Date());
    return { name:document.getElementById('tdSeason').textContent, sub:document.getElementById('tdSeasonSub').textContent, exp:s,
      inCard: !!document.querySelector('#dayCard #seasonRow #tdSeason') }; });
  check('current liturgical season in the day card ('+seasonDom.name+')', seasonDom.inCard && seasonDom.name===seasonDom.exp.name && seasonDom.sub===(seasonDom.exp.detail||'') && seasonDom.name.length>3);
  const S = await page.evaluate(()=>{ const f=(y,m,d)=>{ const s=window.__liturgicalSeason(new Date(y,m,d)); return s.name+' | '+(s.detail||''); }; return {
    nat1:f(2026,10,28), entry:f(2026,11,4), eve:f(2027,0,6), nativity:f(2027,0,7), svyatki:f(2027,0,10), eveTh:f(2027,0,18), theoph:f(2027,0,19),
    publican:f(2026,1,1), meatfare:f(2026,1,15), cheese:f(2026,1,18), clean:f(2026,1,23), orth:f(2026,2,1), lent3:f(2026,2,11), cross:f(2026,2,15),
    lazarus:f(2026,3,4), palm:f(2026,3,5), gfri:f(2026,3,10), pascha:f(2026,3,12), bright:f(2026,3,13), thomas:f(2026,3,19), wk5:f(2026,4,13), asc:f(2026,4,21),
    pent:f(2026,4,31), allSaints:f(2026,5,7), ap1:f(2026,5,8), ap24:f(2026,6,1), dorm1:f(2026,7,14), dorm:f(2026,7,28), ord:f(2026,8,21) }; });
  check('season engine: Nativity Fast counted day by day (28 Nov 2026 day 1 of 40; 4 Dec day 7; 6 Jan 2027 day 40, the Eve)',
    S.nat1==='Nativity Fast — Day 1 of 40 | 26th week after Pentecost' && S.entry==='Nativity Fast — Day 7 of 40 | 27th week after Pentecost' &&
    S.eve==='Nativity Fast — Day 40 of 40 | Eve of the Nativity of Christ');
  check('season engine: Nativity, Christmastide (fast-free), Eve of Theophany, Theophany',
    S.nativity==='The Nativity of Christ | Christmastide — fast-free until the Eve of Theophany' && S.svyatki==='Christmastide | Fast-free until the Eve of Theophany' &&
    S.eveTh==='Eve of Theophany | 34th week after Pentecost' && S.theoph==='The Theophany of the Lord | ');
  check('season engine: the Triodion weeks before Lent (Publican, Meatfare, Cheesefare)',
    S.publican==='Pre-Lenten weeks (Triodion) | Sunday of the Publican and the Pharisee' && S.meatfare==='Pre-Lenten weeks (Triodion) | Meatfare Sunday — the Last Judgement' &&
    S.cheese==='Pre-Lenten weeks (Triodion) | Cheesefare week');
  check('season engine: Great Lent day of 40, its weeks and named Sundays (Orthodoxy, the Cross)',
    S.clean==='Great Lent — Day 1 of 40 | 1st week of Great Lent' && S.orth==='Great Lent — Day 7 of 40 | 1st Sunday of Great Lent — the Triumph of Orthodoxy' &&
    S.lent3==='Great Lent — Day 17 of 40 | 3rd week of Great Lent' && S.cross==='Great Lent — Day 21 of 40 | 3rd Sunday of Great Lent — the Veneration of the Cross');
  check('season engine: Lazarus Saturday, Palm Sunday, Holy Week, Pascha, Bright Week',
    S.lazarus==='Lazarus Saturday | The eve of Palm Sunday' && S.palm==='Palm Sunday | The Entry of the Lord into Jerusalem' && S.gfri==='Holy Week | Great and Holy Friday' &&
    S.pascha==='Pascha | The Resurrection of Christ' && S.bright==='Bright Week | Bright Monday — fast-free');
  check('season engine: Paschal season (Thomas Sunday, 5th week, Ascension), Pentecost, All Saints',
    S.thomas==='Paschal season | Thomas Sunday — 2nd Sunday of Pascha' && S.wk5==='Paschal season | 5th week of Pascha' && S.asc==='Paschal season | The Ascension of the Lord' &&
    S.pent==='Pentecost | The Holy Trinity' && S.allSaints==='1st Sunday after Pentecost — All Saints | ');
  check('season engine: Apostles’ Fast (34 days in 2026), Dormition Fast (14 days), Dormition, ordinary weeks',
    S.ap1==='Apostles’ Fast — Day 1 of 34 | 2nd week after Pentecost' && S.ap24==='Apostles’ Fast — Day 24 of 34 | 5th week after Pentecost' &&
    S.dorm1==='Dormition Fast — Day 1 of 14 | 11th week after Pentecost' && S.dorm==='The Dormition of the Theotokos | 13th week after Pentecost' && S.ord==='17th week after Pentecost | ');

  // --- tones, Paschalion, tracker ---
  const tones = await page.evaluate(()=>[[2026,2,1],[2026,3,19],[2026,3,26],[2026,7,2],[2026,10,24],[2027,0,3],[2026,3,5],[2026,3,12],[2026,3,18]].map(a=>window.__toneOfWeek(new Date(a[0],a[1],a[2]))));
  check('tone of the week matches OrthoChristian on six dates', tones.slice(0,6).join(',')==='5,1,2,8,8,6');
  check('no tone from Palm Sunday through Bright Saturday', tones[6]===null && tones[7]===null && tones[8]===null);
  const tones2 = await page.evaluate(()=>[[2027,3,24],[2027,5,20],[2027,5,21],[2027,5,22],[2027,5,23],[2027,5,24],[2027,5,25],[2027,5,26],[2026,3,4],[2026,4,31],[2026,5,6],
    [2027,3,23],[2027,5,19],[2027,5,27],[2027,5,28],[2026,3,3],[2026,5,7]].map(a=>window.__toneOfWeek(new Date(a[0],a[1],a[2]))));
  check('no tone on Lazarus Saturday or from Pentecost Sunday to the Saturday after it, as the St. Innocent Liturgical Calendar prints (24 Apr and 20–26 Jun 2027; the same days of 2026); the days on either side keep theirs (Fri 23 Apr 2027 tone 5, Sat 19 Jun tone 6, All Saints Sunday 27 Jun and the Monday after tone 8)',
    tones2.slice(0,11).every(x=>x===null) && tones2.slice(11).join(',')==='5,6,8,8,1,8' || console.log(tones2));
  const paschas = await page.evaluate(()=>[2026,2027,2028,2029,2030].map(y=>window.__paschaCivil(y).toDateString()));
  check('Paschalion 2026–2030: 12 Apr, 2 May, 16 Apr, 8 Apr, 28 Apr', paschas.join('|')==='Sun Apr 12 2026|Sun May 02 2027|Sun Apr 16 2028|Sun Apr 08 2029|Sun Apr 28 2030');
  const chips = await page.$$eval('#tracker .chip', n=>n.map(x=>x.textContent));
  let nextP = null; for(const y of [t0.getFullYear(), t0.getFullYear()+1]){ const P = await page.evaluate(y=>window.__paschaCivil(y).getTime(), y); if(P>t0.getTime()){ nextP=P; break; } }
  const expPd = Math.round((nextP - t0.getTime())/86400000);
  check('tracker: Pascha countdown ('+expPd+' days), next feast, no fast names', chips.some(c=>c==='Pascha in '+expPd+' days') && chips.some(c=>/^Next feast:/.test(c)) && !chips.some(c=>/Fast|Lent/.test(c)));

  // --- order of the Today screen (v38: dates, season and feast, fast · Epistle, Gospel · other readings · saints · Wisdom · prayers and resources) ---
  const order = await page.evaluate(()=>{
    const seq=['#dayCard','#readings','#commemCard','#quoteCard','#tdMore','#otherCard','#tdMorning','#tdEvening','#tdHymns','#toPrayer','#customiseBtn'];
    const before=(a,b)=>!!(document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & Node.DOCUMENT_POSITION_FOLLOWING);
    return seq.every((s,i)=>i===0 || before(seq[i-1], s)) && !!document.querySelector('#commemCard #livesCard');
  });
  check('v39 Today order: date card → Epistle & Gospel → Saints (with Lives) → Wisdom → More for today (other readings, Morning & Evening Prayers, hymns, resources)', order===true);
  const links = await page.evaluate(()=>({ m:document.getElementById('tdMorning').getAttribute('data-pr'), e:document.getElementById('tdEvening').getAttribute('data-pr'),
    tag:document.getElementById('tdMorning').tagName, ms:document.getElementById('tdMorningSub').textContent,
    h:document.getElementById('tdHymns').getAttribute('href'), tgt:document.getElementById('tdHymns').getAttribute('target') }));
  check('Morning and Evening Prayers open the prayer book; the troparia of the day open directly', links.m==='morning-prayers' && links.e==='evening-prayers' && links.tag==='BUTTON' &&
    /ROCOR diocese/.test(links.ms) && links.h===expHTM && links.tgt==='_blank');

  // --- C. Wisdom of the Fathers ---
  const fjson = JSON.parse(fs.readFileSync(path.join(DIR,'fathers.json'),'utf8'));
  const ids = new Set(fjson.quotes.map(q=>q.id));
  check('sayings file (format 2): '+fjson.quotes.length+' sayings, unique ids, a status each; every saying in the rotation names its work; every one awaiting review says why',
    fjson.version===2 && fjson.quotes.length>=121 && ids.size===fjson.quotes.length && fjson.quotes.every(q=>['sourced','adapted','review'].includes(q.status)) &&
    fjson.quotes.filter(q=>q.status!=='review').every(q=>q.work) && fjson.quotes.filter(q=>q.status==='review').every(q=>q.note));
  const verifiedQ = fjson.quotes.filter(q=>q.verified);
  check('v39 sayings audit: every saying states its licence; each public-domain one names its translation and the two copies it was checked against word for word ('+verifiedQ.length+' so far)',
    fjson.quotes.every(q=>typeof q.licence==='string' && q.licence.length>5 && 'translation' in q && 'verified' in q) &&
    fjson.quotes.filter(q=>q.licence==='Public domain').every(q=>q.translation && q.verified && q.verified.against.length>=2 && q.verified.against.every(u=>/^https:\/\//.test(u)) && /^\d{4}-\d{2}-\d{2}$/.test(q.verified.date)) &&
    verifiedQ.length>=6 || console.log(fjson.quotes.filter(q=>!q.licence).map(q=>q.id)));
  const pool = fjson.quotes.filter(q=>q.status!=='review');
  const doy = Math.round((t0 - new Date(t0.getFullYear(),0,1))/86400000);
  const expQ = pool[doy % pool.length];
  const expSrc = (expQ.status==='adapted' ? 'Adapted from ' : '') + expQ.work + (expQ.ref ? ', '+expQ.ref : '');
  const quote = await page.evaluate(()=>({ q:document.getElementById('quoteText').textContent, by:document.getElementById('quoteBy').textContent,
    small:(document.querySelector('#quoteBy small')||{}).textContent||'', share:!!document.getElementById('quoteShare'), fav:!!document.getElementById('quoteFav'),
    review:!document.getElementById('quoteStatus').classList.contains('hidden') }));
  check('saying of the day in full, with its saint', quote.q.indexOf(expQ.q.slice(0,40))>-1 && quote.by.indexOf(expQ.by)===0);
  check('the original work (and place in it where verified) under the saint; share and save on the card', quote.small===expSrc && quote.share && quote.fav && !quote.review);
  const rot = await page.evaluate(ids=>{ const seen=new Set(); for(let i=0;i<400;i++){ const q=window.__quoteForDay(new Date(2026,0,1+i)); if(q) seen.add(q.id); } return [...seen].filter(id=>ids.includes(id)).length; },
    fjson.quotes.filter(q=>q.status==='review').map(q=>q.id));
  check('sayings awaiting review never appear in the daily rotation (400 days checked)', rot===0);
  const clampProbe = await page.evaluate(()=>{
    const long = 'A very long saying of the fathers that certainly runs past the two hundred and twenty character clamp threshold, so the wisdom card folds it to four lines and offers a read-more control for the reader, and nothing is lost by it at all.';
    const orig = window.__setFathers({quotes:[{id:'q900', q:long, by:'Test Father', status:'sourced', work:'Test'}]});
    const t=document.getElementById('quoteText'), m=document.getElementById('quoteMore');
    const clamped1 = t.classList.contains('clamped') && !m.classList.contains('hidden');
    m.click(); const expanded = !t.classList.contains('clamped') && /Show less/.test(m.textContent);
    window.__setFathers({quotes:[{id:'q901', q:'Short saying.', by:'Test Father', status:'sourced', work:'Test'}]});
    const short1 = !t.classList.contains('clamped') && m.classList.contains('hidden');
    window.__setFathers({quotes:[{id:'q902', q:'Unverified saying.', by:'Someone', status:'review', note:'not found'}]});
    const hiddenWhenOnlyReview = document.getElementById('quoteCard').classList.contains('hidden');
    window.__setFathers(orig);
    return {clamped1, expanded, short1, hiddenWhenOnlyReview};
  });
  check('long saying folds with read-more; short saying never folds', clampProbe.clamped1 && clampProbe.expanded && clampProbe.short1);
  check('an unverified saying is never shown by default (the card hides rather than show one)', clampProbe.hiddenWhenOnlyReview);
  await clk(page, '#quoteFav'); await page.waitForTimeout(100);
  const fav1 = await page.evaluate(()=>({ store:JSON.parse(localStorage.getItem('user:favQuotes')||'[]'), pressed:document.getElementById('quoteFav').getAttribute('aria-pressed') }));
  check('heart saves the saying to your favourites, on this device', fav1.store.length===1 && fav1.store[0]===expQ.id && fav1.pressed==='true');
  await tab(page,'prayer');
  const favSub = await page.textContent('#savedQuotesSub');
  await clk(page, '#savedQuotesLink');
  const favRows = await page.$$eval('#savedQuotesBody .sqrow', n=>n.map(x=>x.textContent));
  await clk(page, '#savedQuotesBody .sqrow .linkbtn:nth-child(3)');     // Remove
  const favAfter = await page.evaluate(()=>({ rows:document.querySelectorAll('#savedQuotesBody .sqrow').length, store:JSON.parse(localStorage.getItem('user:favQuotes')||'[]').length }));
  await page.goBack(); await page.waitForTimeout(200); await page.goBack(); await page.waitForTimeout(200);
  check('saved sayings listed in the Prayer tab with their sources; removing one works', /1 saying saved/.test(favSub) && favRows.length===1 && favRows[0].indexOf(expQ.q.slice(0,30))>-1 && favRows[0].indexOf(expQ.work)>-1 && favAfter.rows===0 && favAfter.store===0);
  check('heart shows the saying as not saved once removed', (await page.getAttribute('#quoteFav','aria-pressed'))==='false');

  // --- B. Holy Scripture on Today ---
  const tools = await page.evaluate(()=>({ lang:!!document.querySelector('#readingsCtl #langSeg'), txt:!!document.querySelector('#txtSeg'),
    size:!!document.querySelector('#scriptureHead #sizeSeg'), all:!document.getElementById('openAllBtn').classList.contains('hidden'),
    langActive:document.querySelector('#langSeg button.active').getAttribute('data-lang') }));
  check('reading controls: English/Parallel/Greek, size, open-all (no NKJV switch)', tools.lang && !tools.txt && tools.size && tools.all && tools.langActive==='en');
  const nVerses = await page.$$eval('.reading .body .v', n=>n.length);
  const badges = await page.$$eval('.reading .ver', n=>n.map(x=>x.textContent));
  const nkNote = await page.$eval('#nkjvNote', e=>e.classList.contains('hidden'));
  check('NKJV paused: the King James text throughout (32 verses, every reading marked KJV), no NKJV notice', nVerses===32 && badges.join(',')==='KJV,KJV,KJV' && nkNote);
  const srcLabels = await page.$$eval('.reading .src', n=>n.map(x=>x.textContent));
  check('reading labels: Epistle · Gospel — Apostles · 6th Matins Gospel', srcLabels.join('|')==='Epistle|Gospel — Apostles|6th Matins Gospel');
  const split = await page.evaluate(()=>({ main:[...document.querySelectorAll('#readings .reading')].map(r=>r.querySelector('.src').textContent),
    prim:document.querySelectorAll('#readings .reading.primary').length, other:document.querySelectorAll('#otherReadings .reading').length,
    otherShown:!document.getElementById('otherCard').classList.contains('hidden'), otherOpen:document.getElementById('otherCard').classList.contains('open'),
    count:document.getElementById('otherCount').textContent }));
  check('the Liturgy Epistle and Gospel stand first; the other readings are folded below them', split.main.join('|')==='Epistle|Gospel — Apostles' && split.prim===2 && split.other===1 && split.otherShown && !split.otherOpen && split.count==='1');
  await clk(page, '#otherHead');
  const otherOpen = await page.evaluate(()=>getComputedStyle(document.getElementById('otherReadings')).display!=='none' && document.getElementById('otherHead').getAttribute('aria-expanded')==='true');
  await clk(page, '#otherHead');
  check('“Other readings today” opens on a tap', otherOpen);
  const readingsClosed = await page.$$eval('#readings .reading .body', ns=>ns.every(n=>getComputedStyle(n).display==='none'));
  await clk(page, '#readings .reading .head');
  const firstOpen = await page.$eval('#readings .reading .body', n=>getComputedStyle(n).display!=='none');
  check('readings fold; a tap opens one (expandable cards)', readingsClosed && firstOpen);
  await clk(page, '#langSeg button[data-lang="par"]');
  await page.waitForFunction(()=>document.querySelectorAll('.reading .body .gk').length===32,{timeout:5000}).catch(()=>{});
  const stillOpen = await page.evaluate(()=>document.querySelectorAll('.reading.open').length===1 && document.querySelector('#readings .reading').classList.contains('open'));
  check('changing language keeps the open reading open', stillOpen===true);
  await clk(page, '#langSeg button[data-lang="en"]'); await page.waitForTimeout(200);
  await clk(page, '#openAllBtn');
  const allOpen = await page.$$eval('#readings .reading', ns=>ns.every(n=>n.classList.contains('open')));
  const lblClose = await page.textContent('#openAllBtn');
  await clk(page, '#openAllBtn');
  const allClosed = await page.$$eval('.reading', ns=>ns.every(n=>!n.classList.contains('open')));
  check('open-all opens the Epistle and Gospel and toggles back', allOpen && /Close all/.test(lblClose) && allClosed);

  // --- Saints of the Day ---
  const peek = await page.textContent('#commemPeek');
  const commClosed = await page.$eval('#commemList', e=>getComputedStyle(e).display==='none' || getComputedStyle(e.parentElement).display==='none');
  await clk(page, '#commemHead');
  const commems = await page.$$eval('#commemList li', n=>n.map(x=>x.textContent));
  const commemHref = await page.getAttribute('#commemLink','href');
  const commCount = await page.textContent('#commemCount');
  check('commemorations fold by default, show the first while folded, and open with a count', commClosed && /^Translation of the relics/.test(peek) && commems.length>=4 && commCount===String(commems.length));
  check('doubled feed entry collapsed (Righteous Anna case)', commems.includes('Righteous Anna (Hannah), mother of the prophet Samuel') && !commems.some(t=>/Samuel Righteous/.test(t)));
  check('complete-list link → exact OrthoChristian day page', commemHref===expectedOCUrl);
  const lifeTitle = await page.textContent('#livesList details summary');
  await clk(page, '#livesList details summary');
  const lifeParas = await page.$$eval('#livesList details .ltext p', n=>n.length);
  await clk(page, '#livesList details summary');
  const livesAttr = await page.$eval('#livesCard .tattr', e=>e.textContent);
  await clk(page, '#commemHead');
  check('Lives of the Saints inside Saints of the Day: expandable entries, credited to John Brady through orthocal.info (his former web address is not named)', /Sergius/.test(lifeTitle) && lifeParas===2 &&
    livesAttr==='Lives of the Saints by John Brady, provided through orthocal.info.' && !/abbamoses/i.test(livesAttr));

  // --- the supplement: ROCOR commemorations and the parish supplement ---
  const suppUnit = await page.evaluate(()=>({
    iveron: window.__supplementFor(new Date(2026,10,24), ['Martyrs Menas, Victor and Vincent','Our Righteous Father Theodore the Studite (826)']),
    dedup:  window.__supplementFor(new Date(2026,10,24), ['Iveron Icon of the Mother of God']),
    gabriel:window.__supplementFor(new Date(2026,10,2), []), plain: window.__supplementFor(new Date(2026,10,25), []) }));
  check('supplement: Montreal Iveron 24 Nov · skipped if upstream has it · St Gabriel 2 Nov · silent otherwise; each names its source',
    suppUnit.iveron.length===1 && /Montreal.*Iveron/.test(suppUnit.iveron[0].t) && suppUnit.iveron[0].src==='parish supplement' && suppUnit.dedup.length===0 &&
    suppUnit.gabriel.length===1 && /Urgebadze/.test(suppUnit.gabriel[0].t) && suppUnit.plain.length===0);
  await setDate(page, '2026-11-24');
  await page.waitForFunction(()=>/24 November 2026/.test(document.getElementById('date').textContent),{timeout:5000});
  await clk(page, '#commemHead');
  const supp = await page.evaluate(()=>({ li:[...document.querySelectorAll('#commemList li.supp')].map(x=>x.textContent),
    note:!document.getElementById('commemSuppNote').classList.contains('hidden'),
    glyph:getComputedStyle(document.querySelector('#commemList li.supp'),'::after').content }));
  await clk(page, '#commemHead');
  check('24 Nov: Montreal Iveron rendered with ✦ and its attribution', supp.li.length===1 && /Montreal/.test(supp.li[0]) && supp.note && /✦/.test(supp.glyph));
  await clk(page, '#today'); await page.waitForTimeout(400);

  // --- St Theophan / Gospel selection (unchanged) ---
  const gsel = await page.evaluate(()=>[window.__gospelRef([
      {source:'9th Matins Gospel', display:'John 20:19-31'}, {source:'Epistle', display:'1 Corinthians 3:9-17'},
      {source:'Epistle', desc:'Prophet Elijah', display:'James 5:10-20'}, {source:'Gospel', display:'Matthew 14:22-34'},
      {source:'Gospel', desc:'Prophet Elijah', display:'Luke 4:22-30'}]),
    window.__gospelRef([{source:'Matins Gospel', display:'Luke 1:39-49'},{source:'Gospel', desc:'Theotokos', display:'Luke 10:38-42'}])]);
  check('St Theophan follows the Liturgy Gospel, never the Matins Gospel', gsel[0]==='Matthew 14:22-34' && gsel[1]==='Luke 10:38-42');

  // --- year engine (unchanged) ---
  const yr = await page.evaluate(()=>{
    const ev=window.__yearEvents(2026), names=ev.feasts.map(f=>f.name);
    return { n: ev.feasts.length, first: ev.feasts[0].name+'|'+ev.feasts[0].d.toDateString(), pascha: ev.feasts.find(f=>f.pascha).d.toDateString(),
      annBeforePascha: names.indexOf('Annunciation') < names.findIndex(n=>/PASCHA/.test(n)),
      fasts: ev.fasts.map(f=>f.name+'|'+f.s.toDateString()+'|'+f.e.toDateString()) };
  });
  check('year 2026: thirteen feasts, Nativity 7 Jan first, Pascha 12 Apr', yr.n===13 && yr.first==='Nativity of Christ|Wed Jan 07 2026' && yr.pascha==='Sun Apr 12 2026' && yr.annBeforePascha);
  check('year 2026: five fasting seasons with the right dates', yr.fasts.length===5 &&
    /Nativity Fast\|Fri Nov 28 2025\|Tue Jan 06 2026/.test(yr.fasts[0]) && /Great Lent & Holy Week\|Mon Feb 23 2026\|Sat Apr 11 2026/.test(yr.fasts[1]) &&
    /Apostles’ Fast\|Mon Jun 08 2026\|Sat Jul 11 2026/.test(yr.fasts[2]) && /Dormition Fast\|Fri Aug 14 2026\|Thu Aug 27 2026/.test(yr.fasts[3]) &&
    /Nativity Fast\|Sat Nov 28 2026\|Wed Jan 06 2027/.test(yr.fasts[4]));

  // --- the ROCOR fasting rule (Typikon) + the colour categories built on it; section 14 checks it against the references ---
  // These are the app's own rules (fastRuleOwn). From 14 Jan 2027 to 13 Jan 2028 the app shows the fast printed in the
  // St. Innocent Liturgical Calendar instead (section 18); the rules are still tested here on those dates, because they
  // decide every day outside that calendar's year.
  const fr = await page.evaluate(()=>{ const f=(y,m,d)=>{ const r=window.__fastRuleOwn(new Date(y,m,d)); return r.lv+'/'+r.f; }; return {
    bright:f(2026,3,13), ordWed:f(2027,6,21), ordThu:f(2026,6,23), transfig:f(2026,7,19), dorm:f(2026,7,20), exalt:f(2026,8,27), exaltMon:f(2027,8,27), beheading:f(2026,8,11),
    trinityFri:f(2026,5,5), apSat:f(2026,5,13), apMon:f(2027,5,28), apTue:f(2027,5,29), apWed:f(2027,5,30), forerunWed:f(2027,6,7),
    natMon:f(2026,10,30), natTue:f(2026,11,1), natWed:f(2026,11,2), natSat:f(2026,10,28), entryFri:f(2026,11,4), nicholasSat:f(2026,11,19),
    natLateSat:f(2027,0,2), natLateMon:f(2027,0,4), natEve:f(2027,0,6), svyatki:f(2027,0,8), theophEve:f(2027,0,18), synaxisWed:f(2027,0,20),
    cleanMon:f(2027,2,15), lentWed:f(2027,2,17), lentSat:f(2027,2,20), fortyMon:f(2027,2,22), annunciationWed:f(2027,3,7), greatCanonThu:f(2027,3,15),
    lent5Wed:f(2027,3,14), lent5Fri:f(2027,3,16), lazarus:f(2027,3,24), palm:f(2027,3,25), gthu:f(2027,3,29), gfri:f(2027,3,30), gsat:f(2027,4,1),
    cheesefareWed:f(2027,2,10), publicanWed:f(2027,1,24), paschalWed:f(2027,4,12), midfeast:f(2027,4,26), leavetakingPascha:f(2027,5,9),
    philipFri:f(2026,10,27), kazanWed:f(2026,10,4), polyFri:f(2027,6,23), savaWed:f(2027,0,27),
    feastEntry:window.__fastRuleOwn(new Date(2026,11,4)).feast, why:window.__fastRuleOwn(new Date(2026,11,4)).why }; });
  check('fastRule: Bright Monday free · ordinary Wednesday strict · ordinary Thursday no fast · Trinity-week Friday free',
    fr.bright==='free/0' && fr.ordWed==='strict/1' && fr.ordThu==='free/0' && fr.trinityFri==='free/0');
  check('fastRule: Transfiguration fish · Dormition weekday strict · Exaltation and Beheading wine and oil, whatever the weekday',
    fr.transfig==='fish/2' && fr.dorm==='strict/2' && fr.exalt==='oil/2' && fr.exaltMon==='oil/2' && fr.beheading==='oil/2');
  check('fastRule (Typikon ch. 33): Apostles’ Fast — Saturday fish, Monday strict, Tuesday wine and oil, Wednesday strict; the Forerunner’s Nativity fish',
    fr.apSat==='fish/1' && fr.apMon==='strict/1' && fr.apTue==='oil/1' && fr.apWed==='strict/1' && fr.forerunWed==='fish/1');
  check('fastRule (Typikon ch. 33): Nativity Fast — Monday strict, Tuesday wine and oil, Wednesday strict, Saturday fish; Entry and St Nicholas fish',
    fr.natMon==='strict/1' && fr.natTue==='oil/1' && fr.natWed==='strict/1' && fr.natSat==='fish/1' && fr.entryFri==='fish/1' && fr.nicholasSat==='fish/1' && /Entry/.test(fr.feastEntry||'') && /Entry/.test(fr.why));
  check('fastRule: from 20 December (OS) no fish even on Saturday · 22 December Monday strict · the Eve strict · Christmastide free · Eve of Theophany strict · Synaxis of the Forerunner fish',
    fr.natLateSat==='oil/2' && fr.natLateMon==='strict/2' && fr.natEve==='strict/2' && fr.svyatki==='free/0' && fr.theophEve==='strict/2' && fr.synaxisWed==='fish/1');
  check('fastRule: Lent — weekdays strict, weekends wine and oil, Forty Martyrs wine and oil, Annunciation fish, Thursday of the Great Canon wine and oil (Wednesday and Friday of that week strict)',
    fr.cleanMon==='strict/2' && fr.lentWed==='strict/2' && fr.lentSat==='oil/2' && fr.fortyMon==='oil/2' && fr.annunciationWed==='fish/2' && fr.greatCanonThu==='oil/2' && fr.lent5Wed==='strict/2' && fr.lent5Fri==='strict/2');
  check('fastRule: Lazarus Saturday caviar · Palm Sunday fish · Great Thursday wine and oil · Great Friday strict · Great Saturday wine without oil',
    fr.lazarus==='caviar/2' && fr.palm==='fish/2' && fr.gthu==='oil/2' && fr.gfri==='strict/2' && fr.gsat==='wine/2');
  check('fastRule: Cheesefare Wednesday meat only · Publican week free · Paschal-season Wednesday fish (with Mid-Pentecost and the Leavetaking of Pascha)',
    fr.cheesefareWed==='meat/1' && fr.publicanWed==='free/0' && fr.paschalWed==='fish/1' && fr.midfeast==='fish/1' && fr.leavetakingPascha==='fish/1');
  check('fastRule: ranked days on Wednesday or Friday — Apostle Philip wine and oil · Kazan Icon fish · a polyeleos saint wine and oil · St Sava fish',
    fr.philipFri==='oil/1' && fr.kazanWed==='fish/1' && fr.polyFri==='oil/1' && fr.savaWed==='fish/1');
  const cats = await page.evaluate(()=>{ const c=(y,m,d)=>window.__dayRule(new Date(y,m,d)); return [c(2026,3,13),c(2026,6,22),c(2026,11,4),c(2026,11,1),c(2027,2,17),c(2027,2,10),c(2027,3,24),c(2027,4,1)].map(r=>r.cat+':'+r.label); });
  check('fasting categories and plain words: free · fast · fish · wine & oil · strict · cheesefare · caviar · wine without oil', cats.join('|')===
    'free:No fast|fast:Fast day — no wine or oil|fish:Fast — fish, wine and oil allowed|wine:Fast — wine and oil allowed|strict:Strict fast — no wine or oil|fish:Cheesefare week — meat excluded; dairy, eggs and fish allowed|wine:Fast — wine, oil and caviar allowed|strict:Strict fast — wine allowed, no oil');
  const season = await page.evaluate(()=>{ const s=window.__seasonOf(new Date(2026,11,4)); return s && s.name+'|'+s.day+'|'+s.len; });
  check('season engine: 4 Dec 2026 is day 7 of 40 of the Nativity Fast', season==='Nativity Fast|7|40');

  // --- share sheet and images ---
  await clk(page, '#shareBtn');
  const shareDay = await page.evaluate(()=>({ open:!document.getElementById('shareMenu').classList.contains('hidden'), title:document.getElementById('shareTitle').textContent,
    rows:[...document.querySelectorAll('#shareMenu .arow')].filter(r=>!r.classList.contains('hidden')).map(r=>r.id).join(',') }));
  await clk(page, '#shareTextBtn');
  const shared = await page.evaluate(()=>window.__shared);
  const menuClosed = await page.$eval('#shareMenu', e=>e.classList.contains('hidden'));
  check('day share sheet: text and image options; choosing one closes it', shareDay.open && shareDay.title==='Share this day' && shareDay.rows==='shareTextBtn,shareDayBtn' && menuClosed);
  check('shared text holds the date, headline and readings', !!shared && /Cyrus/.test(shared.text) && /Romans 9:1-5/.test(shared.text) && /Old Calendar/.test(shared.text));
  const tiles = await page.evaluate(()=>{
    function probe(kind){ const c=window.__buildTile(kind), x=c.getContext('2d');
      const px=x.getImageData(540,540,1,1).data, corner=x.getImageData(4,4,1,1).data; return { w:c.width, h:c.height, drawn:px[3]===255, corner:[corner[0],corner[1],corner[2]] }; }
    return { w:probe('wisdom'), d:probe('day') };
  });
  check('wisdom image: 1080px square on ivory', tiles.w.w===1080 && tiles.w.h===1080 && tiles.w.drawn && tiles.w.corner.join(',')==='250,247,239');
  check('feast-day image: 1080px square on burgundy', tiles.d.w===1080 && tiles.d.drawn && tiles.d.corner.join(',')==='100,30,40');
  await clk(page, '#quoteShare');
  const shareQ = await page.evaluate(()=>({ title:document.getElementById('shareTitle').textContent,
    rows:[...document.querySelectorAll('#shareMenu .arow')].filter(r=>!r.classList.contains('hidden')).map(r=>r.id).join(',') }));
  await clk(page, '#copyQuoteBtn'); await page.waitForTimeout(150);
  const copiedQ = await page.evaluate(()=>window.__copied);
  check('saying share sheet: image, text, copy; copy carries the saint and the source', shareQ.title==='Share the saying' && shareQ.rows==='shareWisdomBtn,shareQuoteTextBtn,copyQuoteBtn' && copiedQ && copiedQ.indexOf(expQ.by)>-1 && copiedQ.indexOf(expQ.work)>-1);
  const tileShare = await page.evaluate(()=>new Promise(res=>{
    window.__shared=null; navigator.canShare=()=>true;
    document.getElementById('quoteShare').click(); document.getElementById('shareWisdomBtn').click();
    // The browser turns a canvas into a PNG in its idle time. A page on a screen has idle time between frames; headless
    // Chromium on some machines grants none unless frames are being asked for (it then finishes only at its own deadline,
    // about 7 s). So a frame is asked for at each look, as a visible page would have; the 3-second limit is unchanged.
    let n=0;(function poll(){ n++; if(window.__shared||n>60) res(window.__shared&&window.__shared.files?{name:window.__shared.files[0].name,size:window.__shared.files[0].size}:null); else { requestAnimationFrame(()=>{}); setTimeout(poll,50); } })();
  }));
  check('wisdom image shares as a PNG file', !!tileShare && /wisdom\.png$/.test(tileShare.name) && tileShare.size>20000);

  // --- reading size (Scripture, sayings and lives; the interface keeps its size) ---
  const tabFont0 = await page.$eval('.tab', e=>getComputedStyle(e).fontSize);
  await clk(page, '#sizeSeg button[data-sz="+"]');
  const rs1 = await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--rs').trim());
  const tabFont1 = await page.$eval('.tab', e=>getComputedStyle(e).fontSize);
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  const rs2 = await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--rs').trim());
  await clk(page, '#sizeSeg button[data-sz="-"]');
  check('A+ enlarges reading text (1.1) and is remembered; navigation text unchanged', rs1==='1.1' && rs2==='1.1' && tabFont0===tabFont1);

  // --- D. Customise Today ---
  await clk(page, '#customiseBtn');
  const cust = await page.evaluate(()=>({ open:!document.getElementById('customiseSheet').classList.contains('hidden'),
    ids:[...document.querySelectorAll('#custList .switch[data-sec-id]')].map(s=>s.getAttribute('data-sec-id')+(s.getAttribute('aria-checked')==='true'?'+':'-')).join(','),
    prefs:[...document.querySelectorAll('#custList .switch[data-pref]')].map(s=>s.getAttribute('data-pref')+(s.getAttribute('aria-checked')==='true'?'+':'-')).join(','),
    order:[...document.querySelectorAll('#custList .ordrow')].map(r=>r.querySelector('.ordbtn').getAttribute('data-grp')).join(',') }));
  check('Customise Today (v38): sections on by default, prayers and resources in their own reorderable group; the date, fast and Epistle & Gospel always stay',
    cust.open && cust.ids==='saints+,wisdom+,tracker+,others+,prayers+,hymns+,notes+,more+' && cust.order==='others,prayers,shortcuts,hymns,notes,more' && cust.prefs==='autoOpen-,prayersFirst-' || console.log(cust));
  await clk(page, '#custList .switch[data-sec-id="wisdom"]'); await clk(page, '#custList .switch[data-sec-id="prayers"]');
  const hid = await page.evaluate(()=>({ q:document.getElementById('quoteCard').classList.contains('hidden'), m:document.getElementById('tdMorning').classList.contains('hidden'),
    e:document.getElementById('tdEvening').classList.contains('hidden'), store:localStorage.getItem('pref:todayHide') }));
  await page.goBack(); await page.waitForTimeout(200);
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  const hid2 = await page.evaluate(()=>({ q:document.getElementById('quoteCard').classList.contains('hidden'), m:document.getElementById('tdMorning').classList.contains('hidden'),
    r:document.querySelectorAll('#readings .reading').length, d:!document.getElementById('dayCard').classList.contains('hidden') }));
  check('hiding Wisdom and the prayers takes them off Today, and the choice is remembered', hid.q && hid.m && hid.e && hid.store==='["wisdom","prayers"]' && hid2.q && hid2.m && hid2.r===2 && hid2.d);
  await clk(page, '#setBtn'); await clk(page, '#setCustomiseBtn');
  await clk(page, '#custList .switch[data-sec-id="wisdom"]'); await clk(page, '#custList .switch[data-sec-id="prayers"]');
  await page.goBack(); await page.waitForTimeout(150); await clk(page, '.tab[data-tab="today"]');
  check('the same choices from Settings; turning them back on restores Today', !(await page.$eval('#quoteCard', e=>e.classList.contains('hidden'))) && (await page.evaluate(()=>localStorage.getItem('pref:todayHide')))==='[]');

  // ================= 2. CALENDAR =================
  await clk(page, '#date');
  const calOpen = { view: await visibleView(page), month: await page.textContent('#calTitle'), year: await page.textContent('#calYearBtn') };
  check('tapping the date opens the Calendar tab on the current month', calOpen.view==='calendar' && calOpen.month===MONTHS[t0.getMonth()] && calOpen.year===String(t0.getFullYear()));
  const grid = await page.evaluate(()=>({ cells:document.querySelectorAll('#calGrid .cd').length, wd:document.querySelectorAll('#calGrid .cwd').length,
    tod:document.querySelectorAll('#calGrid .cd.tod').length, legend:document.getElementById('calLegend').textContent }));
  check('month grid: 42 days + 7 weekday heads, today marked, a legend of every fasting level with its code', grid.cells===42 && grid.wd===7 && grid.tod===1 &&
    ['SStrict fast','WWine, no oil','WOWine & oil','CCaviar, wine & oil','FFish, wine & oil','DCheesefare (no meat)','No fast','Great feast','Meal plan','Today'].every(t=>grid.legend.indexOf(t)>-1));
  await page.goBack(); await page.waitForTimeout(300);
  check('Back from the Calendar returns to Today and stays in the app', (await visibleView(page))==='today' && /8099/.test(page.url()));
  await tab(page,'calendar');
  for(let i=0;i<60;i++){
    const m = (await page.textContent('#calTitle')).trim(), y = parseInt(await page.textContent('#calYearBtn'),10);
    if(m==='August' && y===2026) break;
    await clk(page, (y*12+MONTHS.indexOf(m)) > 2026*12+7 ? '#calPrev' : '#calNext');
  }
  const aug19 = await page.evaluate(()=>{ const c=[...document.querySelectorAll('#calGrid .cd:not(.om)')].find(x=>x.querySelector('.n').textContent==='19');
    return { cls:c.className, mk:(c.querySelector('.mk')||{}).textContent||'', fc:(c.querySelector('.fc')||{}).textContent||'', title:c.title, aria:c.getAttribute('aria-label') }; });
  check('19 Aug 2026 cell: fish-allowed colour and code, feast cross, named in its label', /lv-fish/.test(aug19.cls) && /cat-fish/.test(aug19.cls) && /f2/.test(aug19.cls) && aug19.mk==='✚' && aug19.fc==='F' && /Transfiguration/.test(aug19.title) && /Fish, wine and oil permitted/.test(aug19.aria));
  await page.evaluate(()=>[...document.querySelectorAll('#calGrid .cd:not(.om)')].find(x=>x.querySelector('.n').textContent==='19').click());
  const panel = await page.evaluate(()=>({ view:['today','calendar'].find(t=>!document.getElementById('view-'+t).hidden), date:document.getElementById('dpDate').textContent,
    sub:document.getElementById('dpSub').textContent, pill:document.getElementById('dpPill').textContent, pillCat:document.getElementById('dpPill').className,
    feast:document.getElementById('dpFeast').textContent, why:document.getElementById('dpWhy').textContent, sel:document.querySelectorAll('#calGrid .cd.sel').length }));
  check('first tap selects the day and shows its panel (date, Old Style, rule in words, reason, feast)', panel.view==='calendar' && /19 August 2026/.test(panel.date) && /^6 August, Old Style/.test(panel.sub) &&
    panel.pill==='Fish, wine and oil permitted' && /lv-fish/.test(panel.pillCat) && /cat-fish/.test(panel.pillCat) && /Transfiguration/.test(panel.feast) && panel.why==='No meat, dairy or eggs · Dormition Fast, for the Transfiguration' && panel.sel===1);
  await page.evaluate(()=>[...document.querySelectorAll('#calGrid .cd:not(.om)')].find(x=>x.querySelector('.n').textContent==='19').click());
  await page.waitForFunction(()=>/19 August 2026/.test(document.getElementById('date').textContent),{timeout:5000});
  const jumped = { view: await visibleView(page), todayBtn: await page.$eval('#today', e=>!e.classList.contains('hidden')),
    chips: await page.$$eval('#tracker .chip', n=>n.map(x=>x.textContent).join(' | ')), href: await page.getAttribute('#commemLink','href') };
  check('second tap opens that day on Today', jumped.view==='today' && /Transfiguration.*— today/.test(jumped.chips) && /20260806\.html$/.test(jumped.href));
  check('"Return to today" appears away from today', jumped.todayBtn===true);
  await clk(page, '#today'); await page.waitForTimeout(400);
  check('"Return to today" returns and hides', await page.$eval('#today', e=>e.classList.contains('hidden')));

  // week view
  await tab(page,'calendar');
  await clk(page, '#calSeg button[data-pane="week"]');
  const wk = await page.evaluate(()=>({ rows:document.querySelectorAll('#wkRows .wrow').length, mon:document.querySelector('#wkRows .wrow .wd small').textContent,
    sw:document.querySelectorAll('#wkRows .wrow .sw').length, sel:document.querySelectorAll('#wkRows .wrow.sel').length,
    os:/OS/.test(document.querySelector('#wkRows .wrow .wx small').textContent), panel:!document.getElementById('dayPanel').classList.contains('hidden') }));
  check('week view: seven rows from Monday with colour dots, Old Style dates, selected day', wk.rows===7 && wk.mon==='Mon' && wk.sw===7 && wk.sel===1 && wk.os && wk.panel);
  const wkT1 = await page.textContent('#wkTitle'); await clk(page, '#wkNext'); const wkT2 = await page.textContent('#wkTitle'); await clk(page, '#wkPrev');
  check('week arrows move a week', wkT1!==wkT2 && (await page.textContent('#wkTitle'))===wkT1);

  // year view
  await clk(page, '#calSeg button[data-pane="year"]');
  const yv = await page.evaluate(()=>({ rows:document.querySelectorAll('#yrBody .yrow').length, fasts:document.querySelectorAll('#yrBody .yfast').length,
    title:document.getElementById('yrTitle').textContent, panelHidden:document.getElementById('dayPanel').classList.contains('hidden') }));
  await clk(page, '#yrPrev'); const yPrev = await page.textContent('#yrTitle'); await clk(page, '#yrNext');
  check('year view: 13 great feasts and the fasting seasons; arrows change year', yv.rows===13 && yv.fasts>=4 && yv.title===String(t0.getFullYear()) && yPrev===String(t0.getFullYear()-1) && yv.panelHidden);
  const yrShared = await page.evaluate(()=>new Promise(res=>{ window.__shared=null; navigator.canShare=()=>true; document.getElementById('yrShare').click();
    let n=0;(function poll(){ n++; if(window.__shared||n>60) res(window.__shared&&window.__shared.files?window.__shared.files[0].name:null); else { requestAnimationFrame(()=>{}); setTimeout(poll,50); } })(); }));   // a frame at each look: see the wisdom image above
  const tile2 = await page.evaluate(()=>{ const c=window.__buildYearTile(2026); const px=c.getContext('2d').getImageData(540,960,1,1).data; return {w:c.width,h:c.height,drawn:px[3]===255}; });
  check('year image: 1080×1920 PNG named for the year', yrShared==='church-year-'+t0.getFullYear()+'.png' && tile2.w===1080 && tile2.h===1920 && tile2.drawn || console.log('year image:', yrShared, tile2));
  await page.$$eval('#yrBody .yrow', ns=>{ ns.find(n=>/PASCHA/.test(n.textContent)).click(); });
  const paschaThisYear = await page.evaluate(y=>window.__paschaCivil(y).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'}), t0.getFullYear());
  await page.waitForFunction(p=>document.getElementById('date').textContent.indexOf(p)>-1, paschaThisYear, {timeout:5000});
  check('tapping Pascha in the year opens Pascha on Today', (await visibleView(page))==='today');
  await clk(page, '#today'); await page.waitForTimeout(300);

  // fasting notes and progress
  await tab(page,'calendar'); await clk(page, '#calSeg button[data-pane="month"]');
  await page.evaluate(()=>window.__selectDay(new Date(2026,6,22)));     // ordinary Wednesday, in the past
  const jVis = await page.$eval('#dpJournal', e=>!e.classList.contains('hidden'));
  await clk(page, '#logSeg button[data-log="k"]');
  const logged = await page.evaluate(()=>{ const cell=[...document.querySelectorAll('#calGrid .cd:not(.om)')].find(x=>x.querySelector('.n').textContent==='22');
    return { store:JSON.parse(localStorage.getItem('user:fastlog')||'{}'), mark:!!(cell && cell.querySelector('.kept')),
      sum:document.getElementById('logSum').textContent, active:document.querySelector('#logSeg button.active').getAttribute('data-log') }; });
  check('fasting note: "Kept" is saved privately and marked on the day', jVis && logged.store['2026-07-22']==='k' && !!logged.mark && logged.active==='k');
  check('month summary counts fast days and your notes (no streaks or scores)', /July 2026: \d+ fast days by the general rule\. Your notes: 1 kept/.test(logged.sum) && !/streak|score|badge/i.test(logged.sum));
  await page.fill('#fastNoteText', 'Kept it with the family.'); await clk(page, '#dpDate');
  await page.evaluate(()=>window.__selectDay(new Date(2026,6,24)));
  const otherDayNote = await page.inputValue('#fastNoteText');
  await page.evaluate(()=>window.__selectDay(new Date(2026,6,22)));
  const backNote = await page.inputValue('#fastNoteText');
  const noteStore = await page.evaluate(()=>JSON.parse(localStorage.getItem('user:fastnotes')||'{}'));
  check('a private written note for a fast day: saved for that day only, shown again on return', noteStore['2026-07-22']==='Kept it with the family.' && Object.keys(noteStore).length===1 && otherDayNote==='' && backNote==='Kept it with the family.');
  await page.fill('#fastNoteText', ''); await clk(page, '#dpDate');
  check('emptying the note removes it', (await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('user:fastnotes')||'{}')).length))===0);
  await clk(page, '#logSeg button[data-log="p"]');
  const part = await page.evaluate(()=>JSON.parse(localStorage.getItem('user:fastlog'))['2026-07-22']);
  await clk(page, '#logSeg button[data-log=""]');
  const cleared = await page.evaluate(()=>!('2026-07-22' in JSON.parse(localStorage.getItem('user:fastlog'))));
  check('"In part" and "No note" update or clear the note', part==='p' && cleared);
  const futureFast = await page.evaluate(()=>{ const t=new Date(); for(let i=2;i<60;i++){ const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()+i); if(window.__fastRule(d).f>0){ window.__selectDay(d); return !document.getElementById('dpJournal').classList.contains('hidden'); } } return null; });
  check('no note can be made for a future day', futureFast===false);
  await page.evaluate(()=>window.__selectDay(new Date(2026,11,4)));
  const prog = await page.evaluate(()=>({ txt:document.getElementById('seasonText').textContent, w:document.getElementById('seasonBar').style.width,
    note:document.querySelector('#fastCard .note').textContent }));
  check('season progress: Nativity Fast — day 7 of 40 with a simple bar', prog.txt==='Nativity Fast — day 7 of 40' && prog.w==='18%');
  check('discreet note: fasting guided by your spiritual father; notes stay on this device', /spiritual father/.test(prog.note) && /stay on this device/.test(prog.note));
  await clk(page, '.tab[data-tab="today"]'); await page.waitForTimeout(200);

  // ================= 3. PRAYER, SUPPORT =================
  await tab(page,'prayer'); await page.waitForSelector('#prCats1 .lrow',{timeout:5000});
  const pr = await page.evaluate(()=>({ cats:[...document.querySelectorAll('#prLibCard .lrow:not(.hidden)')].map(r=>r.querySelector('.ltxt').firstChild.textContent.trim()),
    support:!!document.querySelector('#prHome #supportLink'), bank:/032-695|458 013|Westpac/.test(document.documentElement.outerHTML), t:document.getElementById('prayersTitle').textContent,
    h:document.getElementById('prayersLink').getAttribute('data-pr'), hr:new Date().getHours(), alt:document.getElementById('prayersAltLink').getAttribute('data-pr'),
    tropar:document.getElementById('troparLink').getAttribute('href'), theo:document.getElementById('theophanLink').getAttribute('href'),
    az:document.getElementById('azbykaLink').getAttribute('href'), azShown:!document.getElementById('azbykaCard').classList.contains('hidden'),
    pro:document.getElementById('prologueLink').getAttribute('href'), theoSub:document.getElementById('theophanSub').textContent,
    jv:document.querySelector('#troparLink .ltxt').textContent, dio:document.getElementById('dioceseLink').getAttribute('href'),
    sup:[...document.querySelectorAll('#supportCard .lrow')].map(r=>[r.id, r.tagName, r.getAttribute('href')||'', r.getAttribute('target')||'', r.getAttribute('rel')||'', r.getAttribute('referrerpolicy')||''].join(' ')),
    supTxt:[...document.querySelectorAll('#supportCard .lrow .ltxt')].map(t=>t.firstChild.textContent.trim()), supNote:(document.getElementById('supportNote')||{}).textContent||'',
    supShown:(()=>{ const c=document.getElementById('supportCard'); return !!c && c.getBoundingClientRect().height>0; })(),
    sup2:['supportHtm2','supportSip2'].map(i=>{ const a=document.getElementById(i); return a ? a.getAttribute('href')+' '+a.getAttribute('target')+' '+a.getAttribute('rel') : ''; }) }));
  const MONL=['january','february','march','april','may','june','july','august','september','october','november','december'];
  check('v39 Prayer tab: four groups, then External Orthodox Resources (favourites and saved sayings appear only when there are some); the study links with the ROCOR diocesan calendar',
    pr.cats.join('|')==='Daily prayers|Holy Communion|Canons and akathists|Needs, the living and the departed|External Orthodox Resources' && /rocor\.org\.au/.test(pr.dio) || console.log(pr.cats));
  check('v39 public edition: no parish bank details anywhere in the page (they appear only in the personal edition)', !pr.support && !pr.bank);
  // Support links for the two publishers whose work the app follows (added 15 Dec 2026). Each address was read from the
  // publisher's own website that day: the monastery's "Donate" page, and the press's shop (it has no donation page).
  const SUP_HTM='https://jordanville.org/donate/', SUP_SIP='https://www.stinnocentpress.com/collections/all';
  check('support links (public edition): the Prayer tab’s Support card gives Holy Trinity Monastery’s own donation page and St. Innocent Press’s shop, each opening the publisher’s website in a new tab without a referrer; the app says it is independent of both; the same two links are in Settings → About',
    pr.supShown && pr.sup.join('|')==='supportHtm A '+SUP_HTM+' _blank noopener noreferrer no-referrer|supportSip A '+SUP_SIP+' _blank noopener noreferrer no-referrer' &&
    pr.supTxt.join('|')==='Donate to Holy Trinity Monastery, Jordanville|Support St. Innocent Press' && /independent of both and receives nothing from either/.test(pr.supNote) &&
    pr.sup2.join('|')===SUP_HTM+' _blank noopener noreferrer|'+SUP_SIP+' _blank noopener noreferrer' || console.log(pr.sup, pr.supTxt, pr.supNote, pr.sup2));
  check('daily prayers: the prayers for this time of day come first', pr.hr>=16 ? (pr.t==='Prayers Before Sleep' && pr.h==='evening-prayers' && pr.alt==='morning-prayers') : (pr.t==='Morning Prayers' && pr.h==='morning-prayers' && pr.alt==='evening-prayers'));
  check('Holy Trinity calendar row → that day’s page, named for what it is (the calendar Jordanville’s website shows)', pr.tropar===expHTM && /^Holy Trinity Calendar/.test(pr.jv) && /Jordanville/.test(pr.jv) && !/\(ROCOR\)/.test(pr.jv));
  check('St Theophan → OrthoChristian day page, citing the Liturgy Gospel', pr.theo===expectedOCUrl && /Matthew 9:18-26/.test(pr.theoSub) && !/Luke 24/.test(pr.theoSub));
  check('Full Service Texts → azbyka for the civil date', pr.azShown && pr.az===expAzbyka);
  check('Prologue of Ohrid → the Old Style day', pr.pro==='https://www.myrrh-bearers.org/prologue/'+MONL[jd.getMonth()]+'/'+jd.getDate()+'.htm');
  check('Prologue handles 29 February Old Style', (await page.evaluate(()=>window.__prologueURL(new Date(2028,2,13))))==='https://www.myrrh-bearers.org/prologue/february/29.htm');
  // The personal edition keeps the parish's details (tools/build.py --edition personal)
  const PERS = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-personal-'));
  execSync(`python3 "${path.join(DIR,'tools','build.py')}" --edition personal --out "${PERS}"`);
  for(const n of fs.readdirSync(DIR)) if(!['index.html','sw.js','node_modules','.git'].includes(n)) fs.symlinkSync(path.join(DIR,n), path.join(PERS,n));
  const persServer = await serve(8093, [['/', PERS]]);
  { const pctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); const pp = await pctx.newPage();
    await pp.addInitScript(()=>{ window.__copied=null; Object.defineProperty(navigator,'clipboard',{value:{writeText:v=>{window.__copied=v;return Promise.resolve();}},configurable:true}); });
    await mockApi(pp, MOCK); await pp.goto('http://localhost:8093/',{waitUntil:'networkidle'}); await pp.waitForSelector('.reading',{timeout:8000});
    await pp.click('.tab[data-tab="prayer"]'); await pp.waitForTimeout(300);
    const edn = await pp.evaluate(()=>({ link:!!document.querySelector('#prHome #supportLink'), link2:!!document.getElementById('supportLink2'),
      rows:[...document.querySelectorAll('#supportCard .lrow')].map(r=>r.id).join(','), set:['supportLink2','supportHtm2','supportSip2'].every(i=>!!document.getElementById(i)),
      hrefs:['supportHtm','supportSip'].map(i=>document.getElementById(i).getAttribute('href')).join('|') }));
    await pp.click('#supportLink');
    const supText = await pp.$eval('.supPanel', e=>e.textContent);
    check('personal edition: the parish support row on the Prayer tab and in Settings', edn.link && edn.link2);
    check('personal edition: the parish comes first in the Support card, then the monastery and the press; all three are in Settings → About too',
      edn.rows==='supportLink,supportHtm,supportSip' && edn.set && edn.hrefs===SUP_HTM+'|'+SUP_SIP || console.log(edn));
    check('support sheet: parish name, Westpac, BSB 032-695, account 458 013', /Russian Orthodox Church Abroad/.test(supText) && /Wollongong Parish/.test(supText) && /032-695/.test(supText) && /458 013/.test(supText) && /Westpac/.test(supText) && /payment reference/.test(supText));
    await pp.click('.supcopy[data-copy="032695"]'); await pp.waitForTimeout(150);
    check('BSB copies digits only, with a tick', (await pp.evaluate(()=>window.__copied))==='032695' && (await pp.$eval('.supcopy[data-copy="032695"]', e=>e.textContent))==='✓');
    check('parish website link kept in the sheet', (await pp.$eval('.supPanel a[href*="cerkov"]', e=>e.getAttribute('href')))==='https://wollongong.cerkov.ru/');
    await pp.goBack(); await pp.waitForTimeout(300);
    const afterBack1 = { sheet: await pp.$eval('#supportOverlay', e=>e.classList.contains('hidden')), view: await pp.evaluate(()=>['today','calendar','scripture','prayer','settings'].find(t=>!document.getElementById('view-'+t).hidden)) };
    await pp.goBack(); await pp.waitForTimeout(300);
    check('Back closes the sheet first, then returns to Today', afterBack1.sheet && afterBack1.view==='prayer' && (await pp.evaluate(()=>!document.getElementById('view-today').hidden)) && /8093/.test(pp.url()));
    await pctx.close(); }
  await new Promise(r=>persServer.close(r)); fs.rmSync(PERS,{recursive:true,force:true});
  await page.click('.tab[data-tab="today"]'); await page.waitForTimeout(200);

  // ================= 4. SETTINGS =================
  await clk(page, '#setBtn'); await page.waitForTimeout(600);
  const st = await page.evaluate(()=>({ view:!document.getElementById('view-settings').hidden, theme:document.querySelector('#themeSeg button.active').getAttribute('data-theme'),
    eds:[...document.querySelectorAll('#gkEdOpts .opt')].map(o=>o.getAttribute('data-ed')+(o.classList.contains('active')?'*':'')).join(','),
    cal:document.querySelector('.opt[data-cal="julian"]').classList.contains('active'), nc:document.querySelector('.opt[data-cal="revised"]').disabled,
    ncTxt:document.querySelector('.opt[data-cal="revised"]').textContent, grp:window.__setgrpAtOpen, aboutTxt:document.getElementById('about').textContent,
    data:document.getElementById('dataLbl').textContent, ver:document.getElementById('verLbl').textContent, eng:document.getElementById('engTextLbl').textContent,
    logos:document.getElementById('logosRow').classList.contains('hidden'), review:document.getElementById('reviewQuotesSw').getAttribute('aria-checked') }));
  check('header settings button opens Settings', st.view);
  check('appearance: theme Auto by default', st.theme==='auto');
  check('Greek editions offered separately: Byzantine Textform (chosen) and Patriarchal Text', st.eds==='rp*,pt');
  check('English text: King James Version; the NKJV is paused until its publisher grants permission', /^King James Version\./.test(st.eng) && /paused until its publisher grants permission/.test(st.eng));
  check('calendar: Old Calendar in use; New Calendar shown as not yet available, with the reason', st.cal && st.nc && /cannot be made by shifting dates/.test(st.ncTxt));
  check('v39 Settings: seven groups — Appearance, Reading preferences, Calendar and tradition, Customise Today, Offline content, Personal data and backups, About — each closed until opened',
    st.grp==='setAppearance-,setReading-,traditionCard-,setToday-,offlineCard-,setData-,about-' || console.log('groups:', st.grp));
  check('About & sources folded; names ROCOR as the tradition, the OCA basis of the day data, every source and the Patriarchal transcription', /about-$/.test(st.grp) && /Greek Horologion/.test(st.aboutTxt) && /ROCOR/.test(st.aboutTxt) && /OCA’s calendar/.test(st.aboutTxt) && /Antoniades/.test(st.aboutTxt) && /Robinson/.test(st.aboutTxt));
  check('saved-data summary and version shown (Version '+VER+' · build)', /days? of readings/.test(st.data) && /fasting notes?/.test(st.data) && new RegExp('^Version '+VER+' · build [0-9a-f]{10}$').test(st.ver));
  check('the ΛΟΓΟΣ link stays hidden until that app is published (no link to an unavailable app)', st.logos);
  check('“Sayings awaiting review” is off by default', st.review==='false');
  await clk(page, '#about summary'); await page.waitForTimeout(400);
  const srcs = await page.evaluate(()=>({ n:document.querySelectorAll('#sourcesList .srcitem').length,
    titles:[...document.querySelectorAll('#sourcesList .srcitem .stitle')].map(t=>t.textContent),
    nkjv:[...document.querySelectorAll('#sourcesList .srcitem')].find(d=>/New King James/.test(d.textContent)),
    allLic:[...document.querySelectorAll('#sourcesList .srcitem')].every(d=>/Licence:/.test(d.textContent) && /Checked:/.test(d.textContent)) }));
  const nkjvItem = await page.evaluate(()=>{ const d=[...document.querySelectorAll('#sourcesList .srcitem')].find(d=>/New King James/.test(d.textContent)); return d ? d.querySelector('.stag').textContent : ''; });
  const sayItem = await page.evaluate(()=>{ const d=[...document.querySelectorAll('#sourcesList .srcitem')].find(d=>/Sayings of the Fathers/.test(d.textContent)); return d ? d.textContent : ''; });
  const reg = JSON.parse(fs.readFileSync(path.join(DIR,'data','sources.json'),'utf8'));
  const counts = fjson.quotes.reduce((a,q)=>(a[q.status]=(a[q.status]||0)+1,a),{});
  const shownSrc = reg.sources.filter(s=>!/^not used/i.test(s.status) && s.id!=='parish');
  check('content source registry: every source the app uses or links to is listed with its licence and the date checked ('+shownSrc.length+' of '+reg.sources.length+'; candidates not used stay in the register)',
    srcs.n===shownSrc.length && srcs.n>=12 && srcs.allLic && !srcs.titles.some(t=>/bank details/i.test(t)) &&
    reg.sources.every(s=>s.title && s.licence && s.status && s.checked && 'url' in s && 'attribution' in s && 'review' in s));
  check('v39 licence register: every entry has its category, review status and what may be redistributed where (Scripture, quotations, lives, prayers, calendar, fonts, icons, images)',
    reg.sources.every(s=>s.category && s.reviewStatus && typeof s.redistribution==='string') &&
    ['Scripture','Quotations','Lives of the saints','Prayers','Calendar data','Font','Icons','Images'].every(c=>reg.sources.some(s=>s.category===c)) || console.log(reg.sources.filter(s=>!(s.category && s.reviewStatus)).map(s=>s.id)));
  check('registry: NKJV shown as paused; the sayings show how many are sourced, adapted and awaiting review', /Paused/.test(nkjvItem) &&
    sayItem.indexOf(counts.sourced+' sourced · '+counts.adapted+' adapted · '+counts.review+' awaiting review')>-1);
  const abbaLinks = await page.evaluate(()=>document.querySelectorAll('a[href*="abbamoses" i]').length);
  const sById = id => reg.sources.find(s=>s.id===id) || {};
  check('credits (14 Dec 2026): orthocal.info’s confirmation is recorded; the Lives are credited to John Brady through orthocal.info, with no link to the address that is no longer his',
    !/not yet been confirmed/i.test(sById('orthocal').licence) && /10 December 2026/.test(sById('orthocal').licence) &&
    sById('abbamoses').url==='' && sById('abbamoses').attribution==='Lives of the Saints by John Brady, provided through orthocal.info' &&
    abbaLinks===0 && !reg.sources.some(s=>/abbamoses/i.test(s.url||'')) &&
    // the old address appears nowhere a reader could see or follow it: not in the page as built, nor in any register entry's wording
    !/abbamoses\.com/i.test(fs.readFileSync(path.join(DIR,'index.html'),'utf8')) && !/abbamoses\.com/i.test(JSON.stringify(reg)));
  check('permissions (14 Dec 2026): the Prayer Book agreement, with its citation exactly as required, and the St. Innocent Press blessing are in the register and listed in Settings',
    sById('htp-prayerbook').attribution==='Prayer Book, Fourth Edition - Revised (Jordanville, New York: Holy Trinity Publications, 2005) ISBN 9780884651758' &&
    /11 December 2026/.test(sById('htp-prayerbook').licence) && !/^not used/i.test(sById('htp-prayerbook').status) &&
    /St\. Innocent Press/.test(sById('stinnocent').attribution) && /14 December 2026/.test(sById('stinnocent').licence) &&
    ['Prayer Book (the Jordanville Prayer Book)','St. Innocent Liturgical Calendar'].every(t=>srcs.titles.includes(t)));
  check('reading-size control in Settings shows the size', /^\d+%$/.test(await page.textContent('#scaleLbl')));
  await clk(page, '#reviewQuotesSw');
  const revOn = await page.evaluate(ids=>{ let n=0; for(let i=0;i<400;i++){ const q=window.__quoteForDay(new Date(2026,0,1+i)); if(q && ids.includes(q.id)) n++; } return {n, store:localStorage.getItem('pref:reviewQuotes')}; },
    fjson.quotes.filter(q=>q.status==='review').map(q=>q.id));
  const revCard = await page.evaluate(()=>{ window.__setFathers({quotes:[{id:'q903', q:'Unverified saying.', by:'Someone', status:'review', note:'not found'}]});
    return { shown:!document.getElementById('quoteCard').classList.contains('hidden'), label:!document.getElementById('quoteStatus').classList.contains('hidden') && document.getElementById('quoteStatus').textContent,
      small:(document.querySelector('#quoteBy small')||{}).textContent||'' }; });
  await clk(page, '#reviewQuotesSw');
  check('turning on “Sayings awaiting review” adds them, clearly marked “Source awaiting review” and with no source claimed', revOn.n>0 && revOn.store==='1' && revCard.shown && revCard.label==='Source awaiting review' && revCard.small==='');
  check('turning it off again leaves them out', (await page.evaluate(()=>localStorage.getItem('pref:reviewQuotes')))==='0');
  const pk = await page.evaluate(()=>[...document.querySelectorAll('#pkgList .pkg')].map(p=>p.id.replace('pkg-','')+'|'+p.querySelector('.pksub').textContent+'|'+p.querySelector('.pkstat').textContent+'|'+(p.querySelector('.pkbtn').classList.contains('hidden')?'':p.querySelector('.pkbtn').textContent)));
  // (the coming week is saved quietly, and Greek chapters already read are kept, so some may be partly there)
  check('offline reading: the coming 30 days, three New Testament texts and the prayer book, each with its size, what is already on the device, and a Save button', pk.length===5 &&
    /^days-30\|Readings, saints and fasting for each day · 30 days · about [\d.]+ (KB|MB)\|(\d+ of the coming 30 days (is|are) on this device\|Save all 30|Not saved\|Save)$/.test(pk[0]) &&
    /^nt-kjv\|King James Version · 27 books · \d+ KB\|Not saved\|Save$/.test(pk[1]) &&
    /^nt-rp\|Byzantine Textform \(Robinson–Pierpont\) · 260 chapters · [\d.]+ MB\|(Not saved\|Save|Partly on this device: \d+ of 260 chapters\|Save all)$/.test(pk[2]) &&
    /^nt-pt\|Patriarchal Text \(1904\/1912\) · 27 books · [\d.]+ MB\|Not saved\|Save$/.test(pk[3]) &&
    /^prayers-en\|The prayers in the app so far · 2 texts · \d+ KB\|Not saved\|Save$/.test(pk[4]) || console.log(pk));
  check('offline reading names what cannot be saved and why (NKJV licence; later stages)', /New King James Version cannot be saved: its licence does not allow it/.test(await page.$eval('#offlineCard', e=>e.textContent)));
  await ctx.close();
  check('no request was made to the unlicensed NKJV source', bollsCalls===0);

  // ================= 5. GREEK — two editions, never mixed =================
  ctx = await browser.newContext({ viewport:{width:390,height:844} });
  page = await ctx.newPage();
  await mockApi(page, MOCK);
  await page.goto(base,{waitUntil:'networkidle'});
  await page.waitForSelector('.reading',{timeout:5000});
  await page.waitForFunction(()=>document.querySelectorAll('.reading .body .v').length===32,{timeout:5000}).catch(()=>{});
  check('Greek off by default (English)', (await page.$$eval('.reading .body .gk', n=>n.length))===0);
  await clk(page, '#langSeg button[data-lang="par"]');
  await page.waitForFunction(()=>document.querySelectorAll('.reading .body .gk').length===32,{timeout:5000}).catch(()=>{});
  const gk = await page.evaluate(()=>{
    const bodies=[...document.querySelectorAll('.reading .body')], first=bodies[0].querySelector('.gk');
    return { n:document.querySelectorAll('.reading .body .gk').length, per:bodies.map(b=>b.querySelectorAll('.gk').length).join(','),
      rom91:first?first.textContent:'', after:first? first.previousElementSibling.classList.contains('v') : false, lang:first?first.getAttribute('lang'):'',
      luke:(bodies[2].querySelector('.gk')||{}).textContent||'', note:document.getElementById('gkEdNote').textContent, noteShown:!document.getElementById('gkEdNote').classList.contains('hidden') };
  });
  check('Parallel: a Greek line under each of the 32 KJV verses (5 + 9 + 18)', gk.n===32 && gk.per==='5,9,18');
  check('Greek sits under its own verse and is the right text (Romans 9:1, Luke 24:36)', gk.after && gk.lang==='grc' && /^1Ἀλήθειαν λέγω ἐν χριστῷ/.test(gk.rom91) && /^36Ταῦτα δὲ αὐτῶν λαλούντων/.test(gk.luke));
  check('the Greek edition is named under the readings', gk.noteShown && /Byzantine Textform \(Robinson–Pierpont, 2018\)/.test(gk.note));
  await clk(page, '#langSeg button[data-lang="grc"]');
  await page.waitForFunction(()=>document.querySelectorAll('.reading .body .gk').length===32,{timeout:5000}).catch(()=>{});
  const grc = await page.evaluate(()=>({ shownEn:[...document.querySelectorAll('.reading .body .v')].filter(v=>getComputedStyle(v).display!=='none').length,
    supShown:getComputedStyle(document.querySelector('.reading .body .gk sup')).display!=='none' }));
  check('Greek only: English hidden where Greek exists; verse numbers on the Greek', grc.shownEn===0 && grc.supShown);
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await page.waitForFunction(()=>document.querySelectorAll('.reading .body .gk').length===32,{timeout:6000}).catch(()=>{});
  const persist = await page.evaluate(()=>({ n:document.querySelectorAll('.reading .body .gk').length, lang:localStorage.getItem('pref:lang'), old:localStorage.getItem('pref:greek') }));
  check('language choice remembered; the v33 Greek switch kept in step for older versions', persist.n===32 && persist.lang==='grc' && persist.old==='1');
  await clk(page, '#langSeg button[data-lang="par"]');
  // Patriarchal Text
  await clk(page, '#setBtn'); await clk(page, '#gkEdOpts .opt[data-ed="pt"]'); await clk(page, '.tab[data-tab="today"]');
  await page.waitForFunction(()=>{ const g=document.querySelector('.reading .body .gk'); return g && /^1αληθειαν λεγω εν χριστω/.test(g.textContent); },{timeout:5000}).catch(()=>{});
  const pt = await page.evaluate(acc=>{ const re=new RegExp(acc.slice(1,-1)); const gks=[...document.querySelectorAll('.reading .body .gk')].map(g=>g.textContent);
    return { n:gks.length, first:gks[0]||'', anyAccent:gks.some(t=>re.test(t)), note:document.getElementById('gkEdNote').textContent, ed:localStorage.getItem('pref:gkEd') }; }, ACCENTS.toString());
  check('Patriarchal Text selectable: Romans 9:1 from the 1904 edition', pt.n===32 && /^1αληθειαν λεγω εν χριστω/.test(pt.first) && pt.ed==='pt');
  check('never mixed: no Byzantine Textform line appears while the Patriarchal Text is chosen', pt.anyAccent===false && /Patriarchal Text \(Antoniades, 1904\/1912/.test(pt.note));
  await clk(page, '#setBtn'); await clk(page, '#gkEdOpts .opt[data-ed="rp"]'); await clk(page, '.tab[data-tab="today"]');
  await page.waitForFunction(()=>{ const g=document.querySelector('.reading .body .gk'); return g && /^1Ἀλήθειαν/.test(g.textContent); },{timeout:5000}).catch(()=>{});
  const rpBack = await page.evaluate(()=>[...document.querySelectorAll('.reading .body .gk')].every(g=>/[ἀ-῾ά-ώ]/.test(g.textContent)));
  check('switching back gives the accented Byzantine Textform throughout', rpBack===true);
  const data = await page.evaluate(async ()=>{
    const j=u=>fetch(u).then(r=>r.json());
    const r16=await j('greek/45/16.json'), r14=await j('greek/45/14.json'), a8=await j('greek/44/8.json');
    const pAc=await j('greek-pt/44.json'), pMk=await j('greek-pt/41.json'), p1j=await j('greek-pt/62.json'), pRo=await j('greek-pt/45.json');
    return { dox:r16['25']===r14['24'] && !!r16['27'], acts837rp:('37' in a8), acts837pt:('37' in pAc['8']), mk716pt:('16' in pMk['7']),
      comma:/\[\[εν τω ουρανω/.test(p1j['5']['7']), ptDox:pRo['16']['25']===pRo['14']['24'], ptBooks:27 };
  });
  check('Byzantine Textform: Romans doxology reachable at 16:25–27; Acts 8:37 absent (as printed)', data.dox && data.acts837rp===false);
  check('Patriarchal Text: Acts 8:37 present; Mark 7:16 absent; 1 John 5:7 in double brackets (as printed)', data.acts837pt && data.mk716pt===false && data.comma && data.ptDox);
  await ctx.close();
  // Old Testament reading: no Greek, with a plain note
  ctx = await browser.newContext({ viewport:{width:390,height:844} });
  page = await ctx.newPage();
  await page.addInitScript(()=>{ localStorage.setItem('pref:lang','par'); });
  const MOCK_OT = clone(MOCK);
  MOCK_OT.readings = [{ source:"Vespers", display:"Isaiah 1:1-3", passage:[{verse:1,content:"The vision of Isaiah."},{verse:2,content:"Hear, O heavens."},{verse:3,content:"The ox knoweth his owner."}] }];
  await mockApi(page, MOCK_OT);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000}); await page.waitForTimeout(400);
  const ot = await page.evaluate(()=>({ g:document.querySelectorAll('.reading .body .gk').length, note:(document.querySelector('.reading .body .gknote')||{}).textContent||'',
    main:document.querySelectorAll('#readings .reading').length }));
  check('Old Testament reading: no Greek, and a note says why', ot.g===0 && /New Testament readings/.test(ot.note));
  check('a day with no Liturgy reading still shows what is appointed, first', ot.main===1);
  await ctx.close();

  // ================= 6. SCRIPTURE READER =================
  ctx = await browser.newContext({ viewport:{width:390,height:844} });
  page = await ctx.newPage();
  await page.addInitScript(()=>{ navigator.share = (o)=>{ window.__shared=o; return Promise.resolve(); };
    window.__copied=null; Object.defineProperty(navigator,'clipboard',{value:{writeText:v=>{window.__copied=v;return Promise.resolve();}},configurable:true}); });
  await mockApi(page, MOCK);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await tab(page,'scripture');
  await page.waitForFunction(()=>document.querySelectorAll('#rdBody .vs').length>0,{timeout:5000});
  const r0 = await page.evaluate(()=>({ t:document.getElementById('rdTitle').textContent, s:document.getElementById('rdSub').textContent, n:document.querySelectorAll('#rdBody .vs').length,
    prevDis:document.getElementById('rdPrev').disabled, next:document.getElementById('rdNext').textContent, ed:document.getElementById('rdEdition').textContent }));
  check('reader opens at Matthew 1 (25 verses), KJV named; nothing before Matthew 1', r0.t==='Matthew' && r0.s==='Chapter 1' && r0.n===25 && r0.prevDis && /Matthew 2/.test(r0.next) && /King James Version/.test(r0.ed));
  await clk(page, '#rdPick');
  const books = await page.$$eval('#pickBody .bklist button', n=>n.map(x=>x.textContent));
  check('book picker lists the 27 books of the New Testament in groups', books.length===27 && books[0]==='Matthew' && books[26]==='Revelation' && (await page.$$eval('#pickBody .bkgrp', n=>n.length))===5);
  await page.$$eval('#pickBody .bklist button', ns=>ns.find(b=>b.textContent==='John').click());
  check('chapter grid for John has 21 chapters', (await page.$$eval('#pickBody .chgrid button', n=>n.length))===21);
  await page.$$eval('#pickBody .chgrid button', ns=>ns.find(b=>b.textContent==='3').click());
  await page.waitForSelector('#rdBody[data-ch="43:3"]',{timeout:5000});
  const j316 = await page.evaluate(()=>({ sheet:document.getElementById('pickSheet').classList.contains('hidden'), t:document.getElementById('rdTitle').textContent,
    v16:document.querySelector('#rdBody .vs[data-v="16"]').textContent }));
  check('choosing John 3 opens it; verse 16 reads correctly', j316.sheet && j316.t==='John' && /For God so loved the world/.test(j316.v16));
  await clk(page, '#rdNext'); const n4 = await page.waitForSelector('#rdBody[data-ch="43:4"]',{timeout:5000}).then(()=>true).catch(()=>false);
  await clk(page, '#rdPrev'); const n3 = await page.waitForSelector('#rdBody[data-ch="43:3"]',{timeout:5000}).then(()=>true).catch(()=>false);
  check('next and previous chapter', n4 && n3);
  await clk(page, '#rdBody .vs[data-v="16"]');
  const vsRef = await page.textContent('#vsRef');
  await clk(page, '#vsCopy'); await page.waitForTimeout(150);
  const copiedV = await page.evaluate(()=>window.__copied);
  check('tap a verse: its reference; Copy gives text with reference and translation', vsRef==='John 3:16' && /^For God so loved the world/.test(copiedV) && /— John 3:16 \(KJV\)$/.test(copiedV));
  await clk(page, '#rdBody .vs[data-v="16"]'); await clk(page, '#vsShare'); await page.waitForTimeout(100);
  check('Share sends the verse with its reference', /John 3:16/.test((await page.evaluate(()=>window.__shared&&window.__shared.text))||''));
  await clk(page, '#rdBody .vs[data-v="16"]'); await clk(page, '#vsMark');
  await clk(page, '#rdBody .vs[data-v="17"]'); await clk(page, '#vsHl');
  const marks = await page.evaluate(()=>({ bm:document.querySelector('#rdBody .vs[data-v="16"]').classList.contains('bm'), hl:document.querySelector('#rdBody .vs[data-v="17"]').classList.contains('hl'),
    sb:JSON.parse(localStorage.getItem('user:bookmarks')).length, sh:JSON.parse(localStorage.getItem('user:highlights')).length }));
  check('bookmark and highlight a verse; both saved on the device', marks.bm && marks.hl && marks.sb===1 && marks.sh===1);
  await clk(page, '#rdSaved');
  const saved = await page.$$eval('#savedBody .svrow .go b', n=>n.map(x=>x.textContent).join(','));
  await page.$$eval('#savedBody .svrow .rm', ns=>ns[0].click());
  const afterRm = { rows: await page.$$eval('#savedBody .svrow', n=>n.length), bm: await page.$eval('#rdBody .vs[data-v="16"]', e=>e.classList.contains('bm')) };
  await page.goBack(); await page.waitForTimeout(250);
  check('saved verses list (bookmarks and highlights); removing one updates the text', saved==='John 3:16,John 3:17' && afterRm.rows===1 && afterRm.bm===false);
  await clk(page, '#rdLangSeg button[data-lang="par"]');
  await page.waitForSelector('#rdBody[data-ch="43:3"][data-mode="par:rp"]',{timeout:5000}).catch(()=>{});
  const rpar = await page.evaluate(()=>({ pairs:document.querySelectorAll('#rdBody .vs.pair').length, g16:document.querySelector('#rdBody .vs[data-v="16"] .gk').textContent,
    ed:document.getElementById('rdEdition').textContent, disp:getComputedStyle(document.querySelector('#rdBody .vs.pair')).display }));
  check('reader Parallel: English and Greek verse by verse (John 3: 36 pairs), stacked on a phone', rpar.pairs===36 && /Οὕτως γὰρ ἠγάπησεν ὁ θεὸς τὸν κόσμον/.test(rpar.g16) && /Byzantine Textform/.test(rpar.ed) && rpar.disp==='block');
  await clk(page, '#rdLangSeg button[data-lang="grc"]');
  await page.waitForSelector('#rdBody[data-ch="43:3"][data-mode="grc:rp"]',{timeout:5000}).catch(()=>{});
  check('reader Greek only', (await page.evaluate(()=>document.querySelectorAll('#rdBody .vs .v').length+'/'+document.querySelectorAll('#rdBody .vs .gk').length))==='0/36');
  await page.evaluate(()=>window.__openReader(42,17,1)); await page.waitForSelector('#rdBody[data-ch="42:17"][data-mode="grc:rp"]',{timeout:5000});
  const lk1736 = await page.evaluate(()=>(document.querySelector('#rdBody .vs[data-v="36"]')||{}).textContent||'');
  await page.evaluate(()=>window.__openReader(45,16,1)); await page.waitForSelector('#rdBody[data-ch="45:16"][data-mode="grc:rp"]',{timeout:5000});
  const ro16 = await page.evaluate(()=>({ v25:!!document.querySelector('#rdBody .vs[data-v="25"]'), notes:[...document.querySelectorAll('#rdBody .gknote')].map(n=>n.textContent).join(' ') }));
  check('reader is faithful to the edition: Luke 17:36 marked as not in the Byzantine Textform', /Verse 36 is not in the Byzantine Textform/.test(lk1736));
  check('Romans 16: the doxology is not duplicated; a note says it stands at 14:24–26', ro16.v25===false && /14:24–26/.test(ro16.notes));
  await clk(page, '#rdLangSeg button[data-lang="en"]');
  await page.evaluate(()=>window.__openReader(43,3,1)); await page.waitForSelector('#rdBody[data-ch="43:3"][data-mode="en:rp"]',{timeout:5000});
  await page.evaluate(()=>{ const v=document.querySelector('#rdBody .vs[data-v="20"]'); window.scrollTo(0, v.getBoundingClientRect().top + pageYOffset + 2); });
  await page.waitForTimeout(800);
  const pos = await page.evaluate(()=>JSON.parse(localStorage.getItem('reader:pos')));
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await tab(page,'scripture'); await page.waitForSelector('#rdBody[data-ch="43:3"]',{timeout:5000}); await page.waitForTimeout(300);
  const back = await page.evaluate(()=>({ t:document.getElementById('rdTitle').textContent+' '+document.getElementById('rdSub').textContent,
    top:document.querySelector('#rdBody .vs[data-v="'+JSON.parse(localStorage.getItem('reader:pos')).v+'"]').getBoundingClientRect().top }));
  check('last reading position remembered (book, chapter and verse)', pos.b===43 && pos.c===3 && pos.v>=19 && pos.v<=21 && back.t==='John Chapter 3' && back.top>-5 && back.top<200);
  await clk(page, '#rdFocus');
  const focus = await page.evaluate(()=>({ on:document.documentElement.classList.contains('focus'), tabs:getComputedStyle(document.querySelector('.tabs')).display, x:getComputedStyle(document.getElementById('focusExit')).display }));
  await page.goBack(); await page.waitForTimeout(250);
  check('distraction-free mode hides everything but the text; Back leaves it', focus.on && focus.tabs==='none' && focus.x!=='none' && !(await page.evaluate(()=>document.documentElement.classList.contains('focus'))) && (await visibleView(page))==='scripture');
  await clk(page, '.tab[data-tab="today"]'); await clk(page, '#readings .reading .head');
  await clk(page, '#readings .reading.open .more');
  await page.waitForSelector('#rdBody[data-ch="45:9"]',{timeout:5000});
  check('"Read all of Romans 9" opens the chapter in the reader', (await visibleView(page))==='scripture');
  await ctx.close();

  // ================= 7. THEME =================
  ctx = await browser.newContext({ viewport:{width:390,height:844}, colorScheme:'light' });
  page = await ctx.newPage(); await mockApi(page, MOCK);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await clk(page, '#themeBtn');
  const dk = await page.evaluate(()=>({ a:document.documentElement.getAttribute('data-theme'), bg:getComputedStyle(document.body).backgroundColor, meta:document.querySelector('meta[name="theme-color"]').content }));
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  const dk2 = await page.evaluate(()=>document.documentElement.getAttribute('data-theme'));
  check('dark mode from the header; remembered; status bar follows', dk.a==='dark' && dk.bg==='rgb(21, 17, 15)' && dk.meta==='#15110F' && dk2==='dark');
  await clk(page, '#setBtn'); await clk(page, '#themeSeg button[data-theme="auto"]');
  check('Auto returns to the phone’s setting (light here)', (await page.evaluate(()=>!document.documentElement.hasAttribute('data-theme') && getComputedStyle(document.body).backgroundColor))==='rgb(250, 247, 239)');
  await ctx.close();
  ctx = await browser.newContext({ viewport:{width:390,height:844}, colorScheme:'dark' });
  page = await ctx.newPage(); await mockApi(page, MOCK);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  const dkAuto = await page.evaluate(()=>({ bg:getComputedStyle(document.body).backgroundColor, card:getComputedStyle(document.querySelector('.card')).backgroundColor, ink:getComputedStyle(document.body).color }));
  check('dark mode follows a dark phone automatically', dkAuto.bg==='rgb(21, 17, 15)' && dkAuto.card==='rgb(31, 26, 23)' && dkAuto.ink==='rgb(238, 231, 219)');
  await ctx.close();

  // ================= 8. SCREEN SIZES (phones, Galaxy Fold cover and inner screens, tablet, desktop) =================
  for(const vp of [[344,882,'Fold cover'],[390,844,'phone'],[412,915,'large phone'],[690,829,'Fold inner'],[768,1024,'tablet'],[1280,800,'desktop']]){
    ctx = await browser.newContext({ viewport:{width:vp[0],height:vp[1]} });
    page = await ctx.newPage(); await mockApi(page, MOCK);
    await page.addInitScript(()=>{ localStorage.setItem('pref:lang','par'); });
    await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
    let overflow = [];
    for(const t of ['today','calendar','scripture','prayer','settings']){
      await clk(page, `.tab[data-tab="${t}"]`); await page.waitForTimeout(t==='scripture'?700:200);
      if(t==='settings'){ await clk(page, '#about summary'); await page.evaluate(()=>document.querySelectorAll('#sourcesList details').forEach(d=>d.open=true)); await page.waitForTimeout(200); }
      const o = await page.evaluate(()=>document.documentElement.scrollWidth - innerWidth);
      if(o>0) overflow.push(t+':'+o);
    }
    await clk(page, '.tab[data-tab="scripture"]'); await page.waitForTimeout(500);
    const lay = await page.evaluate(()=>{ const r=document.querySelector('.tabs').getBoundingClientRect();
      window.scrollTo(0, document.body.scrollHeight); const last=document.getElementById('rdEdition').getBoundingClientRect();
      return { rail: r.left===0 && r.top===0 && Math.round(r.height)===innerHeight && r.width<=100, bar: Math.round(r.bottom)===innerHeight && Math.abs(r.width-document.documentElement.clientWidth)<=1,
        clear: last.bottom <= (getComputedStyle(document.querySelector('.tabs')).position==='fixed' && r.top>0 ? r.top : innerHeight)+1,
        pair: document.querySelector('#rdBody .vs.pair') ? getComputedStyle(document.querySelector('#rdBody .vs.pair')).display : '' }; });
    check(`${vp[2]} ${vp[0]}×${vp[1]}: no sideways scrolling on any tab`, overflow.length===0 || console.log(overflow));
    check(`${vp[2]}: navigation is a ${vp[0]>=960?'side rail':'bottom bar'} and never covers the last line`, (vp[0]>=960 ? lay.rail : lay.bar) && lay.clear);
    check(`${vp[2]}: parallel text ${vp[0]>=680?'side by side':'stacked'}`, lay.pair===(vp[0]>=680?'grid':'block'));
    await ctx.close();
  }

  // ================= 9. SAVED DATA FROM v33 AND v34 IS KEPT AND HONOURED =================
  ctx = await browser.newContext({ viewport:{width:390,height:844} });
  page = await ctx.newPage();
  const old40 = addDays(t0,-40), ahead30 = addDays(t0,30);
  // Today's copy was "saved earlier today": an hour ago, or half-way back to midnight when the tests run in the first two
  // hours of the day. (Until 15 Dec 2026 this was always an hour ago, so a run between midnight and 1 am saw, correctly,
  // "saved on <yesterday>" and failed the check below. The app was right; the test's clock was not.)
  const savedEarlier = Date.now() - Math.min(3600e3, Math.floor((Date.now() - t0.getTime())/2));
  const seeded = { 'pref:cal':'gregorian', 'pref:txt':'nkjv', 'pref:scale':'120', 'pref:greek':'1', 'pref:installDismissed':'1',
    'pref:lang':'par', 'pref:gkEd':'rp', 'reader:pos':JSON.stringify({b:43,c:3,v:16}),
    'user:bookmarks':JSON.stringify([{b:43,c:3,v:16,s:'For God so loved',t:1}]), 'user:highlights':JSON.stringify([{b:45,c:8,v:28,s:'All things',t:2}]),
    'user:fastlog':JSON.stringify({'2026-07-22':'k'}),
    [dayKey(t0)]: JSON.stringify({t:savedEarlier, data:MOCK}), [dayKey(old40)]: JSON.stringify({t:1, data:MOCK}), [dayKey(ahead30)]: JSON.stringify({t:Date.now(), data:MOCK}),
    'nkjv:45:9': JSON.stringify([{verse:1,text:'saved NKJV'}]) };
  await page.addInitScript(s=>{ if(!sessionStorage.getItem('seeded')){ for(const k in s) localStorage.setItem(k,s[k]); sessionStorage.setItem('seeded','1'); } }, seeded);
  bollsCalls = 0;
  await page.route('**orthocal.info/**', r=>r.abort()); await page.route('**allorigins.win/**', r=>r.abort()); await page.route('**bolls.life/**', mockBolls);
  await page.goto(base,{waitUntil:'domcontentloaded'}); await page.waitForSelector('.reading',{timeout:5000}); await page.waitForTimeout(800);
  const honoured = await page.evaluate(()=>({ alt:document.getElementById('altdate').textContent, badges:[...document.querySelectorAll('.reading .ver')].map(x=>x.textContent).join(','),
    lang:document.querySelector('#langSeg button.active').getAttribute('data-lang'), rs:getComputedStyle(document.documentElement).getPropertyValue('--rs').trim(),
    banner:document.getElementById('installBanner').classList.contains('hidden'), off:document.getElementById('offlineBanner').classList.contains('show'),
    offTxt:document.getElementById('offlineBanner').textContent, summary:document.getElementById('summary').textContent }));
  check('v33/v34 choices honoured: Old Calendar, size 120%, Greek → Parallel, install dismissed', /Old\sStyle/.test(honoured.alt) && honoured.lang==='par' && honoured.rs==='1.2' && honoured.banner);
  check('a reader who had the NKJV in version 34 now gets the KJV, and the NKJV source is not contacted', honoured.badges==='KJV,KJV,KJV' && bollsCalls===0);
  check('saved day opens with no connection; the notice says it is a saved copy, of which day, and when it was saved',
    honoured.off && /Cyrus/.test(honoured.summary) && honoured.offTxt.indexOf('Showing the copy of '+fmtLong(t0)+' saved today at')>-1 || console.log('saved day:', honoured.off, honoured.summary, honoured.offTxt));
  await page.waitForTimeout(5200);                                  // housekeeping runs 5 s after opening
  const kept = await page.evaluate(s=>{ const out={}; for(const k in s) out[k]=localStorage.getItem(k)===s[k]; return out; }, seeded);
  const personal = Object.keys(seeded).filter(k=>/^(pref|user|reader):/.test(k));
  check('every earlier preference and personal record survives untouched (bookmarks, highlights, fasting notes, reading position)', personal.every(k=>kept[k]) || console.log(kept));
  check('housekeeping: days older than two weeks are cleared; today and the coming weeks are kept', !kept[dayKey(old40)] && (await page.evaluate(k=>localStorage.getItem(k)===null, dayKey(old40))) && kept[dayKey(ahead30)] && (await page.evaluate(k=>!!localStorage.getItem(k), dayKey(t0))));
  check('NKJV text saved by version 34 is cleared from the device while the NKJV is paused', await page.evaluate(()=>localStorage.getItem('nkjv:45:9')===null));
  const reck = await page.evaluate(()=>({ dec25: window.__fastRule(new Date(2026,11,25)).feast||null, jan7: window.__fastRule(new Date(2027,0,7)).feast||null }));
  check('reckoning fixed: Nativity on 7 Jan civil, not 25 Dec', !/Nativity/.test(reck.dec25||'') && /Nativity of Christ/.test(reck.jan7||''));
  await ctx.close();

  // ================= 10. FASTING STATES, FALLBACKS, ERRORS =================
  for(const [mock, name, iso] of [[MOCK_STRICT,'strict','2026-07-22'],[MOCK_NOFAST,'nofast','2026-07-28']]){
    ctx = await browser.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage(); await mockApi(page, mock);
    await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
    await setDate(page, iso); await page.waitForFunction(d=>document.getElementById('date').textContent.indexOf(d)>-1, iso==='2026-07-22' ? '22 July 2026' : '28 July 2026', {timeout:5000});
    const f = await page.evaluate(()=>({ txt:document.getElementById('fastText').textContent, exc:document.getElementById('fastExc').textContent, cat:document.getElementById('fastWrap').getAttribute('data-cat'),
      lv:document.getElementById('fastWrap').getAttribute('data-lv'), code:document.getElementById('fastDot').textContent, src:!document.getElementById('fastSrc').classList.contains('hidden') }));
    if(name==='strict') check('a plain Wednesday (22 Jul 2026): “Strict fast — no meat, dairy, eggs, fish, wine or oil · Wednesday fast”, code S, the source agrees so no second line',
      f.txt==='Strict fast — no meat, dairy, eggs, fish, wine or oil' && f.exc==='Wednesday fast' && f.cat==='fast' && f.lv==='strict' && f.code==='S' && !f.src);
    else check('No-Fast day: no allowance shown and no second line (St Vladimir on a Tuesday, 28 Jul 2026)', f.txt==='No fast' && f.exc.trim()==='' && f.cat==='free' && !f.src);
    await ctx.close();
  }
  ctx = await browser.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage();
  await page.route('**orthocal.info/**', r=> r.abort()); await page.route('**allorigins.win/**', r=> r.abort()); await page.route('**bolls.life/**', r=> r.abort());
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#errorBanner.show',{timeout:8000}).catch(()=>{});
  const err = await page.evaluate(()=>({ banner:document.getElementById('errorBanner').classList.contains('show'), btxt:document.getElementById('errorBanner').textContent,
    key:document.getElementById('fastKey').textContent, txt:document.getElementById('fastText').textContent, alt:document.getElementById('altdate').textContent,
    season:document.getElementById('tdSeason').textContent, card:!!document.getElementById('offlineDay'), content:!document.getElementById('content').classList.contains('hidden'),
    readings:document.querySelectorAll('.reading').length, saints:document.getElementById('commemCard').classList.contains('hidden'), quote:!document.getElementById('quoteCard').classList.contains('hidden') }));
  const expRule = await page.evaluate(()=>window.__fastInfo(new Date()).label);
  check('nothing reachable: a plain notice naming the day; readings and saints are not invented; the fasting rule is worked out on the device',
    err.banner && err.btxt.indexOf(fmtLong(t0))>-1 && /not shown/.test(err.btxt) && err.readings===0 && err.saints && err.txt===expRule && err.card);
  check('…while the day card still shows what can be worked out exactly: the dates, tone and season', err.content && /Old\sStyle/.test(err.alt) && err.season.length>3 && err.quote);
  await ctx.close();
  ctx = await browser.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage();
  let allow = true;
  await page.route('**orthocal.info/api/**', r=> allow ? r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(MOCK)}) : r.abort());
  await page.route('**allorigins.win/**', r=> r.abort());
  await page.goto(base,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>document.querySelectorAll('.reading .body .v').length===32,{timeout:5000}).catch(()=>{});
  allow = false;
  await page.reload({waitUntil:'domcontentloaded'}); await page.waitForSelector('.reading',{timeout:5000}).catch(()=>{});
  await page.waitForSelector('#offlineBanner.show',{timeout:8000}).catch(()=>{});
  const offTxt = await page.$eval('#offlineBanner', e=>e.textContent);
  check('calendar unreachable: the saved day shows in full, marked as a saved copy with its date', (await page.$$eval('.reading .body .v', n=>n.length))===32 &&
    offTxt.indexOf('The calendar service could not be reached. Showing the copy of '+fmtLong(t0)+' saved today at')===0);
  await ctx.setOffline(true); await page.waitForTimeout(300);
  const chipOn = await page.$eval('#netChip', e=>!e.classList.contains('hidden'));
  allow = true; await ctx.setOffline(false); await page.waitForTimeout(1500);
  const chipOff = await page.$eval('#netChip', e=>e.classList.contains('hidden'));
  const bannerGone = await page.$eval('#offlineBanner', e=>!e.classList.contains('show'));
  check('an “Offline” mark in the header while the phone has no connection; back online, the day reloads and the notice clears', chipOn && chipOff && bannerGone);
  await ctx.close();

  // ================= 11. BACK BUTTON, INSTALL, PREFETCH, A NEW DAY =================
  ctx = await browser.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage();
  let apiCalls = [];
  await page.route('**orthocal.info/api/**', r=>{ apiCalls.push(r.request().url()); r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify(MOCK) }); });
  await page.route('**bolls.life/**', mockBolls);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await tab(page,'calendar'); await tab(page,'scripture'); await tab(page,'settings');
  await page.goBack(); await page.waitForTimeout(300);
  const b1 = await visibleView(page);
  await clk(page, '#shareBtn'); await page.goBack(); await page.waitForTimeout(300);
  const b2 = await page.$eval('#shareMenu', e=>e.classList.contains('hidden'));
  check('Back from any tab returns to Today; Back closes an open sheet; the app is never left by accident', b1==='today' && b2 && /8099/.test(page.url()));
  const preBanner = await page.$eval('#installBanner', e=>e.classList.contains('hidden'));
  await page.evaluate(()=>{ const e=new Event('beforeinstallprompt'); e.prompt=()=>{ window.__prompted=true; return Promise.resolve(); }; e.userChoice=Promise.resolve({outcome:'accepted'}); window.dispatchEvent(e); });
  const postBanner = await page.$eval('#installBanner', e=>!e.classList.contains('hidden'));
  await clk(page, '#setBtn'); await page.waitForTimeout(100);
  const setRow = await page.$eval('#setInstallRow', e=>!e.classList.contains('hidden'));
  await clk(page, '.tab[data-tab="today"]');
  await clk(page, '#installGo'); await page.waitForTimeout(200);
  const prompted = await page.evaluate(()=>window.__prompted===true);
  const goneAfter = await page.$eval('#installBanner', e=>e.classList.contains('hidden'));
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  check('install: banner after the browser offers it; also in Settings; Install prompts; choice remembered', preBanner && postBanner && setRow && prompted && goneAfter && (await page.$eval('#installBanner', e=>e.classList.contains('hidden'))));
  apiCalls = [];
  await page.evaluate(()=>{ for(const k of Object.keys(localStorage)) if(k.startsWith('day:')) localStorage.removeItem(k); });
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await page.waitForTimeout(8500);
  const tomorrow = addDays(t0,1);
  check('the coming week is saved quietly for offline use', apiCalls.length>=6 && (await page.evaluate(k=>!!localStorage.getItem(k), dayKey(tomorrow))));
  check('no NKJV request in normal use', bollsCalls===0);
  await ctx.close();
  // an app left open overnight moves on to the new day
  ctx = await browser.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage(); await mockApi(page, MOCK);
  const lateNight = new Date(2026,10,27,23,59,0);
  await page.clock.install({ time: lateNight });
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  const before0 = await page.textContent('#date');
  await page.clock.runFor(90*1000);                                  // past midnight; the minute check runs
  await page.waitForFunction(()=>/28 November 2026/.test(document.getElementById('date').textContent),{timeout:5000}).catch(()=>{});
  const after0 = { date: await page.textContent('#date'), btn: await page.$eval('#today', e=>e.classList.contains('hidden')), season: await page.textContent('#tdSeason') };
  check('an app left open past midnight moves on to the new day by itself (27 → 28 November 2026)', /27 November 2026/.test(before0) && /28 November 2026/.test(after0.date) && after0.btn && after0.season==='Nativity Fast — Day 1 of 40');
  await ctx.close();
  check('no script errors in the main session', pageErrors.length===0 || console.log(pageErrors));

  // ================= 12. OFFLINE PACKAGES, BACKUP AND RESTORE =================
  // Service workers are blocked here so that every download is visible to the test; the page itself checks
  // and stores each file (the service worker passes package downloads straight to the network).
  const ctxOpts = { viewport:{width:390,height:844}, serviceWorkers:'block', acceptDownloads:true };
  // 12a. the download pool reports once, after every item has finished
  ctx = await browser.newContext(ctxOpts); page = await ctx.newPage(); await mockApi(page, MOCK);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  const poolRun = await page.evaluate(async()=>{
    const log=[]; const items=[...Array(12).keys()];
    const failed = await window.__pool(items, 4, i=>new Promise((res,rej)=>setTimeout(()=>{ log.push(i); (i%5===3 ? rej : res)(); }, (12-i)*25)));
    return { failed, finishedBefore: log.length };
  });
  check('download pool: the result comes once, after all 12 items have finished, with exactly the failures', poolRun.finishedBefore===12 && poolRun.failed.sort((a,b)=>a-b).join(',')==='3,8');
  await ctx.close();
  // 12b. New Testament (KJV): a slow file, a failed file and a damaged file
  ctx = await browser.newContext(ctxOpts); page = await ctx.newPage(); await mockApi(page, MOCK);
  let slowDone = 0, fail46 = true, bad47 = true;
  await page.route('**/kjv/45.json', async r=>{ await sleep(2500); slowDone = Date.now(); await r.continue(); });
  await page.route('**/kjv/46.json', r=> fail46 ? r.fulfill({status:500, body:'error'}) : r.continue());
  await page.route('**/kjv/47.json', r=> bad47 ? r.fulfill({status:200, contentType:'application/json', body:'{"1":{"1":"Paul, called to be an apostle'}) : r.continue());
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await clk(page, '#setBtn'); await page.waitForSelector('#pkg-nt-kjv .pkbtn:not(.hidden)',{timeout:5000});
  await page.evaluate(()=>{ window.__stats=[]; const e=document.getElementById('pkg-nt-kjv');
    new MutationObserver(()=>window.__stats.push([Date.now(), e.querySelector('.pkstat').textContent])).observe(e,{subtree:true,childList:true,characterData:true}); });
  await clk(page, '#pkg-nt-kjv .pkbtn');
  const finished = await waitPkg(page, 'nt-kjv', /^Saved \d+ of 27 books/, 30000);
  const stats = await page.evaluate(()=>window.__stats);
  const firstResult = (stats.find(s=>/^Saved|^On this device/.test(s[1]))||[0])[0];
  const msg = await pkgStat(page,'nt-kjv');
  const state1 = await page.evaluate(async()=>{ const c=await caches.open('orthodox-readings-texts-1'); const ks=(await c.keys()).map(r=>new URL(r.url).pathname).filter(p=>/\/kjv\//.test(p));
    return { n:ks.length, has47:ks.some(p=>/\/kjv\/47\.json$/.test(p)), rec:localStorage.getItem('pkg:orthodox-readings-nt-kjv'), btn:document.querySelector('#pkg-nt-kjv .pkbtn').textContent }; });
  check('downloads: the result is reported only after every file has finished — a slow file is waited for', finished && slowDone>0 && firstResult>=slowDone);
  check('downloads: a failed file and a damaged file are reported honestly (25 of 27 saved), with Retry; nothing claims “saved”',
    msg==='Saved 25 of 27 books. 2 were not downloaded — check your connection, then tap Retry.' && state1.btn==='Retry' && state1.rec===null && !stats.some(s=>/^Saved on this device|^On this device/.test(s[1])));
  check('downloads: a damaged (cut-off) file is never stored', state1.n===25 && !state1.has47);
  fail46 = false; bad47 = false;
  await clk(page, '#pkg-nt-kjv .pkbtn');
  const retried = await waitPkg(page, 'nt-kjv', /^Saved on this device/, 30000);
  const state2 = await page.evaluate(async()=>{ const c=await caches.open('orthodox-readings-texts-1'); const ks=(await c.keys()).map(r=>new URL(r.url).pathname).filter(p=>/\/kjv\//.test(p));
    const ok = await Promise.all(ks.map(async p=>{ try{ JSON.parse(await (await c.match(p)).text()); return true; }catch(e){ return false; } }));
    return { n:ks.length, allJSON:ok.every(Boolean), rec:JSON.parse(localStorage.getItem('pkg:orthodox-readings-nt-kjv')||'null'), btnHidden:document.querySelector('#pkg-nt-kjv .pkbtn').classList.contains('hidden') }; });
  const kjvPkg = PKGS.find(p=>p.id==='nt-kjv');
  check('Retry fetches what is missing; then all 27 books are stored, each readable, and only then is it marked saved', retried && state2.n===27 && state2.allJSON && state2.rec && state2.rec.v===kjvPkg.version && state2.rec.n===27 && state2.btnHidden);
  // two packages at once: the second waits its turn; each reports its own result.
  // Version 38: both taps and the reading of the rows happen in one step, with no pause for the page to repaint, so this
  // proves the row changes at the tap itself. (Until v37 it changed only after a repaint that first reads the offline
  // store, so a check made straight after the tap could still find “Not saved” — the cause of the occasional failure.)
  const instant = await page.evaluate(()=>{
    document.querySelector('#pkg-nt-pt .pkbtn').click(); document.querySelector('#pkg-nt-rp .pkbtn').click();
    const st=id=>document.querySelector('#pkg-'+id+' .pkstat').textContent, bt=id=>document.querySelector('#pkg-'+id+' .pkbtn');
    return { pt:st('nt-pt'), rp:st('nt-rp'), ptOff:bt('nt-pt').disabled, rpOff:bt('nt-rp').disabled, rpBtn:bt('nt-rp').textContent }; });
  check('v38: a tapped package shows its state at once — the first “Saving…”, the second “Waiting”, both buttons disabled',
    /^Saving… 0 of 27 books$/.test(instant.pt) && instant.rp==='Waiting — it starts when the download before it has finished' && instant.ptOff && instant.rpOff && instant.rpBtn==='Waiting…' || console.log('instant:', JSON.stringify(instant)));
  const queued = instant.rp;
  const both = (await waitPkg(page,'nt-pt',/^Saved on this device/,60000)) && (await waitPkg(page,'nt-rp',/^Saved on this device/,90000));
  const counts2 = await page.evaluate(async()=>({ pt:(await (await caches.open('orthodox-readings-texts-1')).keys()).filter(r=>/greek-pt\//.test(r.url)).length,
    rp:(await (await caches.open('orthodox-readings-greek-1')).keys()).length }));
  check('two packages chosen together: the second waits, then each is checked and saved in full (27 books, 260 chapters)', /^Waiting|^Saving/.test(queued) && both && counts2.pt===27 && counts2.rp===260 ||
    console.log('two packages:', JSON.stringify({queued, both, counts2, pt:await pkgStat(page,'nt-pt'), rp:await pkgStat(page,'nt-rp')})));
  await clk(page, '#pkg-nt-kjv .pkrm');
  const confirmShown = await page.$eval('#pkg-nt-kjv .pkconfirm', e=>!e.classList.contains('hidden') && /Remove “New Testament — English — King James Version” from this device\?/.test(e.textContent));
  await clk(page, '#pkg-nt-kjv .pkconfirm .btn.soft');
  await waitPkg(page,'nt-kjv',/^Not saved$/,5000);
  const removed = await page.evaluate(async()=>({ n:(await (await caches.open('orthodox-readings-texts-1')).keys()).filter(r=>/\/kjv\//.test(r.url)).length,
    pt:(await (await caches.open('orthodox-readings-texts-1')).keys()).filter(r=>/greek-pt\//.test(r.url)).length, rec:localStorage.getItem('pkg:orthodox-readings-nt-kjv') }));
  check('Remove asks first, then deletes only that text and its record', confirmShown && removed.n===0 && removed.pt===27 && removed.rec===null);
  await page.evaluate(()=>{ localStorage.setItem('pkg:orthodox-readings-nt-pt', JSON.stringify({v:'000000000000', t:Date.now(), n:27})); });
  await clk(page, '.tab[data-tab="today"]'); await clk(page, '#setBtn');
  const upd = await waitPkg(page,'nt-pt',/^An updated text is available$/,5000) && (await page.$eval('#pkg-nt-pt .pkbtn', e=>e.textContent))==='Update';
  await clk(page, '#pkg-nt-pt .pkbtn');
  check('a newer text in an update is offered as “Update”, and updating saves it again', upd && await waitPkg(page,'nt-pt',/^Saved on this device/,30000));
  const storageTxt = await page.textContent('#storageLbl');
  check('storage used is shown in plain words', /^Offline data for this website: about [\d.]+ (KB|MB)\./.test(storageTxt));
  await ctx.close();
  // 12c. The coming 30 days, one day failing
  ctx = await browser.newContext(ctxOpts); page = await ctx.newPage();
  const badDay = addDays(t0,10); let failDay = true; const askedDays = new Set();
  await page.route('**orthocal.info/api/**', r=>{ const u=r.request().url(); askedDays.add(u);
    if(failDay && u.indexOf('/'+badDay.getFullYear()+'/'+(badDay.getMonth()+1)+'/'+badDay.getDate()+'/')>-1) return r.abort();
    r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify(MOCK) }); });
  await page.route('**allorigins.win/**', r=>r.abort());
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await clk(page, '#setBtn'); await page.waitForSelector('#pkg-days-30 .pkbtn:not(.hidden)',{timeout:5000});
  await clk(page, '#pkg-days-30 .pkbtn');
  const dFail = await waitPkg(page,'days-30',/^Saved 29 of 30 days\. 1 was not downloaded/,30000);
  const dRec1 = await page.evaluate(()=>localStorage.getItem('pkg:orthodox-readings-days-30'));
  failDay = false;
  await clk(page, '#pkg-days-30 .pkbtn');
  const lastDay = addDays(t0,29).toLocaleDateString('en-AU',{weekday:'long',day:'numeric',month:'long'});
  const dOK = await waitPkg(page,'days-30',new RegExp('^Saved: every day to '+lastDay),30000);
  const dKeys = await page.evaluate(keys=>keys.filter(k=>{ const v=localStorage.getItem(k); return v && JSON.parse(v).data; }).length, [...Array(30).keys()].map(i=>dayKey(addDays(t0,i))));
  check('the coming 30 days: a day that fails is reported (29 of 30) with Retry, and not marked saved', dFail && dRec1===null);
  check('Retry completes the 30 days; each is stored with its readings, ready for use offline', dOK && dKeys===30 && !!(await page.evaluate(()=>localStorage.getItem('pkg:orthodox-readings-days-30'))));
  await ctx.close();
  // 12d. Backup and restore
  ctx = await browser.newContext(ctxOpts); page = await ctx.newPage(); await mockApi(page, MOCK);
  const mine = { 'user:bookmarks':JSON.stringify([{b:43,c:3,v:16,s:'For God so loved',t:1}]), 'user:highlights':JSON.stringify([{b:45,c:8,v:28,s:'All things',t:2}]),
    'user:fastlog':JSON.stringify({'2026-07-22':'k','2026-07-24':'p'}), 'user:fastnotes':JSON.stringify({'2026-07-22':'With the family.'}),
    'user:favQuotes':JSON.stringify(['q001','q042']), 'reader:pos':JSON.stringify({b:43,c:3,v:16}), 'pref:lang':'par', 'pref:scale':'110', 'pref:todayHide':JSON.stringify(['notes']) };
  await page.addInitScript(s=>{ if(!sessionStorage.getItem('seeded')){ for(const k in s) localStorage.setItem(k,s[k]); sessionStorage.setItem('seeded','1'); } }, mine);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await clk(page, '#setBtn'); await clk(page, '#backupBtn');
  const bkSheet = await page.evaluate(()=>({ open:!document.getElementById('backupSheet').classList.contains('hidden'), txt:document.getElementById('backupBody').textContent }));
  check('Save a backup: says what it holds and warns that the file is private', bkSheet.open && /1 bookmark · 1 highlight · 2 fasting notes · 1 written note · 2 saved sayings/.test(bkSheet.txt) &&
    /Anyone who has the file can read them/.test(bkSheet.txt) && /does not send it anywhere/.test(bkSheet.txt));
  const [dl] = await Promise.all([ page.waitForEvent('download'), page.click('#bkDownload') ]);
  const dlPath = path.join(os.tmpdir(), 'dr-backup-test.json'); await dl.saveAs(dlPath);
  const bk = JSON.parse(fs.readFileSync(dlPath,'utf8'));
  check('the backup file: documented format and version, dated, named for the day', dl.suggestedFilename()==='daily-readings-backup-'+t0.getFullYear()+'-'+String(t0.getMonth()+1).padStart(2,'0')+'-'+String(t0.getDate()).padStart(2,'0')+'.json' &&
    bk.format==='daily-readings-backup' && bk.version===1 && bk.app===VER && !isNaN(Date.parse(bk.created)));
  check('the backup holds the reader’s records and settings — and nothing else (no saved days, no offline texts)', bk.data.bookmarks.length===1 && bk.data.highlights.length===1 &&
    Object.keys(bk.data.fastlog).length===2 && bk.data.fastnotes['2026-07-22']==='With the family.' && bk.data.savedSayings.join(',')==='q001,q042' && bk.data.reader.v===16 &&
    bk.data.settings['pref:lang']==='par' && JSON.stringify(bk.data.settings['pref:todayHide'])==='["notes"]' && !/day:julian|pkg:|nkjv:/.test(JSON.stringify(bk)));
  // Make changes on this device, then merge the backup back in
  await page.evaluate(()=>{ localStorage.setItem('user:bookmarks', JSON.stringify([{b:40,c:5,v:3,s:'Blessed',t:5}])); localStorage.setItem('user:fastlog', JSON.stringify({'2026-07-22':'p'}));
    localStorage.removeItem('user:fastnotes'); localStorage.setItem('pref:lang','en'); });
  const bkFile = { name:'daily-readings-backup.json', mimeType:'application/json', buffer: fs.readFileSync(dlPath) };
  await page.goBack().catch(()=>{}); await page.waitForTimeout(200);
  await page.setInputFiles('#restoreFile', bkFile);
  await page.waitForSelector('#restoreSheet:not(.hidden)',{timeout:5000});
  const rs = await page.evaluate(()=>({ txt:document.getElementById('restoreBody').textContent, modes:[...document.querySelectorAll('#restoreBody .opt')].map(o=>o.getAttribute('data-mode')+(o.classList.contains('active')?'*':'')).join(',') }));
  check('Restore shows the backup’s date and contents and offers Merge (chosen) or Replace', new RegExp('Backup made .* · version '+VER).test(rs.txt) && /In the backup: 1 bookmark/.test(rs.txt) && rs.modes==='merge*,replace');
  await Promise.all([ page.waitForNavigation({waitUntil:'networkidle'}), page.click('#bkRestoreGo') ]);
  await page.waitForSelector('.reading',{timeout:5000});
  const merged = await page.evaluate(()=>({ bm:JSON.parse(localStorage.getItem('user:bookmarks')).map(x=>x.b+':'+x.c+':'+x.v).join(','), fl:JSON.parse(localStorage.getItem('user:fastlog')),
    fn:JSON.parse(localStorage.getItem('user:fastnotes')), lang:localStorage.getItem('pref:lang'), toast:document.getElementById('toast').textContent, undo:!!localStorage.getItem('backup:undo') }));
  check('Merge adds what this device lacks and keeps this device’s own entries and settings', merged.bm==='40:5:3,43:3:16' && merged.fl['2026-07-22']==='p' && merged.fl['2026-07-24']==='p' &&
    merged.fn['2026-07-22']==='With the family.' && merged.lang==='en' && merged.undo);
  await clk(page, '#setBtn');
  await page.setInputFiles('#restoreFile', bkFile);
  await page.waitForSelector('#restoreSheet:not(.hidden)',{timeout:5000});
  await clk(page, '#restoreBody .opt[data-mode="replace"]'); await clk(page, '#bkRestoreGo');
  const confirmTxt = await page.$eval('#restoreBody .bkconfirm', e=>!e.classList.contains('hidden') ? e.textContent : '');
  await Promise.all([ page.waitForNavigation({waitUntil:'networkidle'}), page.click('#bkReplaceYes') ]);
  await page.waitForSelector('.reading',{timeout:5000});
  const replaced = await page.evaluate(()=>({ bm:JSON.parse(localStorage.getItem('user:bookmarks')).map(x=>x.b+':'+x.c+':'+x.v).join(','), fl:JSON.parse(localStorage.getItem('user:fastlog')),
    lang:localStorage.getItem('pref:lang'), active:document.querySelector('#langSeg button.active').getAttribute('data-lang') }));
  check('Replace asks for confirmation (naming what will be replaced), then makes this device match the backup', /On this device now: 2 bookmarks/.test(confirmTxt) && /can undo this afterwards/.test(confirmTxt) &&
    replaced.bm==='43:3:16' && replaced.fl['2026-07-22']==='k' && replaced.lang==='par' && replaced.active==='par');
  await clk(page, '#setBtn');
  const undoShown = await page.$eval('#undoRow', e=>!e.classList.contains('hidden'));
  await Promise.all([ page.waitForNavigation({waitUntil:'networkidle'}), page.click('#undoBtn') ]);
  await page.waitForSelector('.reading',{timeout:5000});
  const undone = await page.evaluate(()=>({ bm:JSON.parse(localStorage.getItem('user:bookmarks')).map(x=>x.b+':'+x.c+':'+x.v).join(','), lang:localStorage.getItem('pref:lang'), undo:localStorage.getItem('backup:undo') }));
  check('Undo puts back exactly what was there before the last restore', undoShown && undone.bm==='40:5:3,43:3:16' && undone.lang==='en' && undone.undo===null);
  const bad = await page.evaluate(()=>{ const r=window.__readBackup; return {
    other: r({format:'something-else', version:1, data:{}}).error, newer: r({format:'daily-readings-backup', version:9, data:{}}).error,
    mixed: r({format:'daily-readings-backup', version:1, data:{ bookmarks:[{b:43,c:3,v:16},{b:99,c:1,v:1},{b:43,c:30,v:1},'x'], fastlog:{'2026-07-22':'k','bad':'k','2026-07-23':'z'},
      savedSayings:['q001','<script>'], settings:{'pref:theme':'neon','pref:lang':'grc','evil':'1'} }}) }; });
  check('restore checks every entry: other files and newer versions are refused; bad entries are left out and counted',
    /not a Daily Readings backup/.test(bad.other) && /newer version/.test(bad.newer) && bad.mixed.data.bookmarks.length===1 && Object.keys(bad.mixed.data.fastlog).join(',')==='2026-07-22' &&
    bad.mixed.data.savedSayings.join(',')==='q001' && bad.mixed.data.settings['pref:lang']==='grc' && !('pref:theme' in bad.mixed.data.settings) && bad.mixed.bad===8);
  await clk(page, '#setBtn');
  await page.setInputFiles('#restoreFile', { name:'notes.json', mimeType:'application/json', buffer: Buffer.from('{"hello":') });
  await page.waitForSelector('#restoreSheet:not(.hidden)',{timeout:5000});
  check('a file that is not a backup is refused with a plain message, and nothing changes', /could not be read/.test(await page.textContent('#restoreBody')) &&
    (await page.evaluate(()=>JSON.parse(localStorage.getItem('user:bookmarks')).length))===2);
  await ctx.close();

  // ================= 14. ROCOR ALIGNMENT — fasting, colours, feasts, readings, the local date =================
  // Reference data (each source is named in the ROCOR discrepancy report):
  //   OC   orthocal.info day pages, Slavic tradition, Julian calendar, read on 28 November 2026 (62 dates, 2026–2027)
  //   T98  the Nativity Fast table published by a ROCOR parish (St Nicholas, McKinney, Texas) for 1998, a year whose
  //        weekdays fall exactly as 2026's
  //   HT   the Holy Trinity calendar that jordanville.org shows (27 Nov 2026 read directly; the Paschal-season and
  //        polyeleos samples as reported in orthocal's own audit of that calendar)
  //   ANZ  the ROCOR Diocese of Australia and New Zealand calendar for November 2026
  const OC_LIVE = {'2026-11-01':'free','2026-11-07':'free','2026-11-08':'free','2026-11-15':'free','2026-11-27':'oil','2026-11-28':'fish',
    '2026-11-30':'strict','2026-12-01':'oil','2026-12-02':'strict','2026-12-03':'oil','2026-12-04':'fish','2026-12-19':'fish',
    '2026-12-22':'oil','2026-12-24':'oil','2027-01-02':'oil','2027-01-04':'strict','2027-01-05':'oil','2027-01-06':'strict',
    '2027-01-18':'strict','2027-01-20':'fish','2027-01-27':'strict','2027-03-15':'strict','2027-03-17':'strict','2027-03-18':'strict',
    '2027-03-20':'oil','2027-03-22':'oil','2027-04-07':'fish','2027-04-15':'oil','2027-04-24':'caviar','2027-04-25':'fish',
    '2027-04-30':'strict','2027-05-01':'wine','2027-05-12':'oil','2027-05-26':'fish','2027-06-23':'free','2027-06-28':'strict',
    '2027-06-29':'oil','2027-06-30':'strict','2027-07-07':'fish','2026-08-19':'fish','2026-08-28':'fish','2026-09-11':'oil',
    '2026-09-27':'oil','2026-10-09':'fish','2026-10-14':'fish','2026-11-04':'strict','2026-12-11':'strict','2026-12-13':'fish',
    '2027-02-24':'free','2027-03-10':'meat','2027-03-09':'meat','2027-06-02':'oil','2027-06-09':'fish','2027-07-21':'strict',
    '2027-09-11':'oil','2027-09-27':'oil','2026-02-08':'free','2027-02-07':'free','2026-07-02':'oil','2026-07-17':'strict',
    '2026-12-10':'oil','2026-10-20':'free'};
  // Where ROCOR practice differs from OC, with the source
  const ROCOR_DIFF = {'2026-11-04':['fish','Kazan Icon, kept with a vigil (ANZ)'], '2026-12-10':['fish','Kursk Root Icon, vigil (ROCOR parish typikon note)'],
    '2026-12-22':['fish','Conception of the Theotokos on a Tuesday (T98)'], '2027-01-27':['fish','Leavetaking of Theophany · St Sava (HT)'],
    '2027-05-12':['fish','Paschal-season Wednesday (HT)'], '2027-06-02':['fish','Paschal-season Wednesday (HT)']};
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage();
  const dayMock = (o)=>Object.assign(clone(MOCK), {stories:[], feasts:[], saints:[], service_notes:[]}, o);
  const KAZAN = dayMock({ summary_title:'Wednesday of the 23rd week after Pentecost', titles:['Wednesday of the 23rd week after Pentecost'],
    saints:['St Abercius, Equal-to-the-Apostles','Venerable Lot of Egypt (5th c.)','Holy Seven Youths of Ephesus'], fast_level_desc:'Fast', fast_exception_desc:'',
    readings:[{source:'Epistle', display:'1 Thessalonians 2.1-8', passage:passage('1Th',1,8)}, {source:'Gospel', display:'Luke 9.44-50', passage:passage('Lk',44,50)}] });
  const JOHNK = dayMock({ summary_title:'22nd Sunday after Pentecost', titles:['22nd Sunday after Pentecost'],
    saints:['Prophet Joel','Relics Ven. John of Rila','Righteous John, Wonderworker of Kronstadt (1908).'], fast_level_desc:'No Fast', fast_exception_desc:'',
    readings:[{source:'11th Matins Gospel', display:'John 21.15-25', passage:passage('Jn',15,25)}, {source:'Epistle', display:'Galatians 6.11-18', passage:passage('Gal',11,18)},
      {source:'Gospel', display:'Luke 8.5-15', passage:passage('Lk',5,15)}] });
  const UNMERC = dayMock({ summary_title:'Synaxis of the Holy Unmercenaries', titles:['Synaxis of the Holy Unmercenaries'],
    saints:['Martyrs Acindynus, Pegasius, Aphthonius, Elpidophorus, and Anempodistus of Persia'], fast_level_desc:'No Fast', fast_exception_desc:'',
    readings:[{source:'Epistle', display:'Ephesians 2.14-22', passage:passage('Eph',14,22)}, {source:'Epistle', desc:'Unmercenaries', display:'1 Corinthians 12.27-13.8', passage:passage('1Co',27,31)},
      {source:'Gospel', display:'Luke 8.26-39', passage:passage('Lk',26,39)}, {source:'Gospel', desc:'Unmercenaries', display:'Matthew 10.1, 5-8', passage:passage('Mt',1,8)}] });
  const PHILIP = dayMock({ summary_title:'Holy Apostle Philip', titles:['Holy Apostle Philip'],
    saints:['Holy Great New Martyr Constantine of Hydra','St Gregory Palamas (1359)','Pious Emperor Justinian and His Wife Theodora (565)','Repose of Archimandrite Lazarus (Moore) (1992) (Nov. 14 OC)'],
    fast_level_desc:'Fast', fast_exception_desc:'Wine and Oil are Allowed',
    readings:[{source:'Epistle', display:'1 Timothy 4.4-8, 16', passage:passage('1Ti',4,8)}, {source:'Gospel', display:'Luke 13.31-35', passage:passage('Lk',31,35)}] });
  const KURSK = dayMock({ summary_title:'Thursday of the 28th week after Pentecost', titles:['Thursday of the 28th week after Pentecost'],
    saints:['Greatmartyr Jacob of Persia','James the Wonderworker, Bishop of Rostov'], fast_level_desc:'Nativity Fast', fast_exception_desc:'Wine and Oil are Allowed',
    readings:[{source:'Epistle', display:'Titus 1.5-2.1', passage:passage('Tit',5,16)}, {source:'Gospel', display:'Luke 18.31-34', passage:passage('Lk',31,34)}] });
  const DAYMOCKS = {'2026/11/4':KAZAN, '2026/11/1':JOHNK, '2026/11/15':UNMERC, '2026/11/27':PHILIP, '2026/12/10':KURSK};
  await page.route('**orthocal.info/api/**', r=>{ const m=r.request().url().match(/julian\/(\d+\/\d+\/\d+)\//);
    r.fulfill({status:200, contentType:'application/json', body:JSON.stringify((m && DAYMOCKS[m[1]]) || MOCK)}); });
  await page.route('**allorigins.win/**', r=>r.abort()); await page.route('**bolls.life/**', mockBolls);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  const rocor = await page.evaluate(([oc, diff])=>{
    const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    // The app's own rules (fastRuleOwn) against the earlier references. From 14 Jan 2027 to 13 Jan 2028 the app shows the
    // St. Innocent Liturgical Calendar's fast instead; that is checked in section 18, not here.
    const lv=(y,m,d)=>window.__fastRuleOwn(new Date(y,m,d)).lv;
    const ocOut=[]; let ocSame=0, ocDiff=0;
    for(const k in oc){ const p=k.split('-'), a=window.__fastRuleOwn(new Date(+p[0],+p[1]-1,+p[2])).lv, exp=diff[k] ? diff[k][0] : oc[k];
      if(a===exp){ if(diff[k]) ocDiff++; else ocSame++; } else ocOut.push(k+': app '+a+', expected '+exp); }
    // T98 applied to the Nativity Fast of 2026 (28 Nov 2026 – 6 Jan 2027)
    const t98=d=>{ const os=new Date(d.getFullYear(),d.getMonth(),d.getDate()-13), key=(os.getMonth()+1)*100+os.getDate(), w=d.getDay();
      if(key===1224) return (w===0||w===6) ? 'oil' : 'strict';
      if(w===0||w===6) return (key===1220||key===1221) ? 'oil' : 'fish';
      if({1121:1,1125:1,1204:1,1209:1}[key]) return 'fish';
      if(w===2||w===4) return 'oil';
      if({1124:1,1205:1,1212:1,1217:1}[key]) return 'oil';
      return 'strict'; };
    const tOut=[]; let tN=0;
    for(let d=new Date(2026,10,28); d<=new Date(2027,0,6); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)){
      tN++; const a=window.__fastRuleOwn(d).lv, e=t98(d); if(a!==e) tOut.push(iso(d)+': app '+a+', T98 '+e); }
    return { ocOut, ocSame, ocDiff, tOut, tN,
      ht:{ apr22:lv(2026,3,22), apr24:lv(2026,3,24), apr29:lv(2026,3,29), philip:lv(2026,10,27), sava:lv(2027,0,27),
           poly:[lv(2027,6,23),lv(2027,6,30),lv(2027,7,6),lv(2027,8,8),lv(2027,8,24)] },
      tones:[[2026,10,1],[2026,10,7],[2026,10,8],[2026,10,15],[2026,10,27]].map(a=>window.__toneOfWeek(new Date(a[0],a[1],a[2]))),
      demetrius: window.__liturgicalSeason(new Date(2026,10,7)).name, demetrius27: window.__liturgicalSeason(new Date(2027,10,6)).name,
      lentSat: window.__liturgicalSeason(new Date(2027,2,27)).detail, radonitsa: window.__liturgicalSeason(new Date(2027,4,11)).detail,
      nm:[2025,2026,2027,2028].map(y=>window.__newMartyrsSunday(y).toDateString()),
      nmAdd: window.__supplementFor(new Date(2026,1,8), []).map(s=>s.t+' | '+s.src),
      nmSkip: window.__supplementFor(new Date(2027,1,7), ['New Martyrs and Confessors of Russia; St Gregory the Theologian']).length,
      memo: [window.__isMemorialOnly('Repose of Archimandrite Lazarus (Moore) (1992) (Nov. 14 OC)'), window.__isMemorialOnly('Repose of Hieromonk Seraphim (Rose) of Platina (1982).'),
             window.__isMemorialOnly('Repose of St. John of Kronstadt'), window.__isMemorialOnly('Repose of Elder Joseph the Hesychast of Mt Athos (1959) (August 15 OC)')],
      lit:{ ordinary:window.__litKey(new Date(2026,6,14), {summary_title:'Tuesday of the 6th week after Pentecost'}), natWk:window.__litKey(new Date(2026,11,1), {summary_title:'Tuesday of the 27th week after Pentecost'}),
            nicholas:window.__litKey(new Date(2026,11,19), {summary_title:'St Nicholas the Wonderworker, Abp. of Myra in Lycia'}), kazan:window.__litKey(new Date(2026,10,4), null),
            kursk:window.__litKey(new Date(2026,11,10), null), pascha:window.__litKey(new Date(2027,4,2), null), thomasWk:window.__litKey(new Date(2027,4,12), {summary_title:'Holy Martyr Isidore'}),
            lentWk:window.__litKey(new Date(2027,2,17), {summary_title:'Ven. Somebody'}), lentSat:window.__litKey(new Date(2027,2,20), null), orthodoxy:window.__litKey(new Date(2027,2,21), null),
            cross:window.__litKey(new Date(2027,3,4), null), akathist:window.__litKey(new Date(2027,3,17), null), forty:window.__litKey(new Date(2027,2,22), null),
            gthu:window.__litKey(new Date(2027,3,29), null), gfri:window.__litKey(new Date(2027,3,30), null), exalt:window.__litKey(new Date(2026,8,27), null),
            apWk:window.__litKey(new Date(2027,5,29), null), apSun:window.__litKey(new Date(2026,5,14), null), prophet:window.__litKey(new Date(2026,6,16), {summary_title:'Holy Prophet Elias'}),
            venerable:window.__litKey(new Date(2026,9,8), {summary_title:'Repose of Ven. Sergius of Radonezh'}), martyr:window.__litKey(new Date(2026,9,20), {summary_title:'Great-martyr Artemius'}) } };
  }, [OC_LIVE, ROCOR_DIFF]);
  check('ROCOR fasting, the app’s own rules: the orthocal.info dates where ROCOR agrees ('+rocor.ocSame+') give the same allowance', rocor.ocSame===56 && rocor.ocOut.length===0 || console.log(rocor.ocOut));
  check('ROCOR fasting, the app’s own rules: the six orthocal.info dates where ROCOR differs give the ROCOR allowance (Kazan, Kursk Root, Conception, St Sava, Paschal season)', rocor.ocDiff===6);
  check('ROCOR fasting, the app’s own rules: the Nativity Fast of 2026, day by day, follows the ROCOR parish table (T98) on '+(rocor.tN-rocor.tOut.length)+' of '+rocor.tN+' days — the one difference is the Kursk Root Icon (vigil)',
    rocor.tN===40 && rocor.tOut.length===1 && rocor.tOut[0]==='2026-12-10: app fish, T98 oil' || console.log(rocor.tOut));
  check('ROCOR fasting, the app’s own rules: Holy Trinity calendar — fish on Paschal-season Wednesdays and Fridays (22, 24, 29 Apr 2026)', rocor.ht.apr22==='fish' && rocor.ht.apr24==='fish' && rocor.ht.apr29==='fish');
  check('ROCOR fasting, the app’s own rules: Holy Trinity calendar — wine and oil for a polyeleos saint on a Wednesday or Friday; fish on the Leavetaking of Theophany (St Sava)',
    rocor.ht.poly.every(x=>x==='oil') && rocor.ht.sava==='fish');
  check('ROCOR fasting, the app’s own rules: Jordanville’s daily calendar, Friday 27 Nov 2026 (Apostle Philip): “Food with Oil”, tone eight', rocor.ht.philip==='oil' && rocor.tones[4]===8);
  check('ROCOR tones: the diocesan calendar (ANZ), Nov 2026 — 1 Nov tone 5, 7 Nov tone 5, 8 Nov tone 6, 15 Nov tone 7', rocor.tones.slice(0,4).join(',')==='5,5,6,7');
  check('memorial Saturdays: Demetrius Saturday 7 Nov 2026 (ANZ) and 6 Nov 2027; Saturdays of the Departed in Lent; Radonitsa',
    /Demetrius Saturday/.test(rocor.demetrius) && /Demetrius Saturday/.test(rocor.demetrius27) && /2nd Saturday of Great Lent — Saturday of the Departed/.test(rocor.lentSat) && /^Radonitsa/.test(rocor.radonitsa));
  check('New Martyrs and Confessors: the Sunday closest to 25 Jan OS — 9 Feb 2025, 8 Feb 2026, 7 Feb 2027, 6 Feb 2028; added when the data lacks it, skipped when it has it',
    rocor.nm.join('|')==='Sun Feb 09 2025|Sun Feb 08 2026|Sun Feb 07 2027|Sun Feb 06 2028' && rocor.nmAdd.length===1 && /New Martyrs and Confessors of the Russian Church \| ROCOR calendar/.test(rocor.nmAdd[0]) && rocor.nmSkip===0);
  check('memorials of the repose of people who are not saints are recognised (and saints are not)', rocor.memo.join(',')==='true,true,false,false');
  const L=rocor.lit;
  check('colours (ROCOR handbook): gold for ordinary days · red in the Nativity Fast · St Nicholas gold · Kazan and Kursk Root blue',
    L.ordinary==='gold' && L.natWk==='red' && L.nicholas==='gold' && L.kazan==='blue' && L.kursk==='blue');
  check('colours: Pascha and its season white · Lent weekday black, weekend purple · Orthodoxy and the Cross red · Akathist blue · polyeleos weekday purple',
    L.pascha==='white' && L.thomasWk==='white' && L.lentWk==='black' && L.lentSat==='purple' && L.orthodoxy==='red' && L.cross==='red' && L.akathist==='blue' && L.forty==='purple');
  check('colours: Great Thursday red, Great Friday black · Exaltation red · Apostles’ Fast red on weekdays, gold on Sundays · prophet gold · venerable green · martyr red',
    L.gthu==='red' && L.gfri==='black' && L.exalt==='red' && L.apWk==='red' && L.apSun==='gold' && L.prophet==='gold' && L.venerable==='green' && L.martyr==='red');

  // The Kazan Icon on a weekday (4 Nov 2026), as the diocesan calendar keeps it
  await setDate(page, '2026-11-04'); await page.waitForFunction(()=>/4 November 2026/.test(document.getElementById('date').textContent),{timeout:5000});
  await page.waitForFunction(()=>/Let this mind be in you/.test((document.querySelector('#readings .reading .txt')||{}).textContent||''),{timeout:5000}).catch(()=>{});
  await clk(page, '#commemHead');
  const kz = await page.evaluate(()=>({ main:[...document.querySelectorAll('#readings .reading .ref')].map(e=>e.firstChild.textContent),
    other:[...document.querySelectorAll('#otherReadings .reading')].map(e=>e.querySelector('.src').textContent+' | '+e.querySelector('.ref').firstChild.textContent),
    text:(document.querySelector('#readings .reading .txt')||{}).textContent||'', note:document.getElementById('rocorNote').textContent, noteShown:!document.getElementById('rocorNote').classList.contains('hidden'),
    supp:[...document.querySelectorAll('#commemList li.supp')].map(e=>e.textContent), fast:document.getElementById('fastText').textContent+' · '+document.getElementById('fastExc').textContent,
    src:document.getElementById('fastSrc').textContent, srcShown:!document.getElementById('fastSrc').classList.contains('hidden'), lit:document.getElementById('litText').textContent,
    rsrc:(document.querySelector('#readings .reading .rsrc')||{}).textContent||'', summary:document.getElementById('summary').textContent }));
  check('Kazan Icon (4 Nov 2026): the feast’s Epistle and Gospel first, in the King James text, marked as from the ROCOR diocesan calendar',
    kz.main.join('|')==='Philippians 2:5-11|Luke 10:38-42, 11:27-28' && /Let this mind be in you/.test(kz.text) && /ROCOR — diocesan calendar \(Australia and New Zealand\)/.test(kz.rsrc));
  check('Kazan Icon: the weekday’s readings and the feast’s Matins Gospel are under Other readings, labelled; a note says why',
    kz.other.some(x=>/^Epistle — of the weekday \| 1 Thessalonians 2\.1-8/.test(x)) && kz.other.some(x=>/^Gospel — of the weekday \| Luke 9\.44-50/.test(x)) && kz.other.some(x=>/Matins Gospel — Kazan Icon \| Luke 1:39-49, 56/.test(x)) &&
    kz.noteShown && /ROCOR keeps the Kazan Icon with a vigil/.test(kz.note));
  check('Kazan Icon: heads the day, listed among the saints (ROCOR calendar), fish allowed on this Wednesday and why, the source calendar’s stricter line shown beneath; colour blue',
    kz.supp.some(x=>/^Kazan Icon of the Mother of God — ROCOR calendar/.test(x)) && /^Fish, wine and oil permitted · No meat, dairy or eggs · Wednesday fast, for the Kazan Icon of the Mother of God \(ROCOR: kept with a vigil\)$/.test(kz.fast) &&
    kz.srcShown && /orthocal\.info, which follows the OCA’s calendar\) gives: Fast — no wine or oil/.test(kz.src) && kz.lit==='Blue' && kz.summary==='Kazan Icon of the Mother of God');
  // St John of Kronstadt (1 Nov 2026, a Sunday)
  await setDate(page, '2026-11-01'); await page.waitForFunction(()=>/1 November 2026/.test(document.getElementById('date').textContent),{timeout:5000}); await sleep(400);
  const jk = await page.evaluate(()=>({ main:[...document.querySelectorAll('#readings .reading')].map(e=>e.querySelector('.src').textContent+' | '+e.querySelector('.ref').firstChild.textContent), note:document.getElementById('rocorNote').textContent }));
  check('St John of Kronstadt (1 Nov 2026): the Sunday’s readings, then his Epistle and Gospel from the diocesan calendar',
    jk.main.join(' / ')==='Epistle | Galatians 6.11-18 / Gospel | Luke 8.5-15 / Epistle — St John of Kronstadt | 1 John 4:7-11 / Gospel — St John of Kronstadt | Luke 6:31-36' && /St John of Kronstadt are added/.test(jk.note));
  // The OCA's Sunday Synaxis of the Unmercenaries (15 Nov 2026)
  await setDate(page, '2026-11-15'); await page.waitForFunction(()=>/15 November 2026/.test(document.getElementById('date').textContent),{timeout:5000}); await sleep(400);
  const um = await page.evaluate(()=>({ summary:document.getElementById('summary').textContent, main:[...document.querySelectorAll('#readings .reading .ref')].map(e=>e.firstChild.textContent),
    other:[...document.querySelectorAll('#otherReadings .reading .src')].map(e=>e.textContent), note:document.getElementById('rocorNote').textContent }));
  check('15 Nov 2026: the OCA’s Sunday “Synaxis of the Holy Unmercenaries” is not the headline; its readings are under Other readings, labelled; a note explains',
    !/Unmercenaries/.test(um.summary) && /Acindynus/.test(um.summary) && um.main.join('|')==='Ephesians 2.14-22|Luke 8.26-39' &&
    um.other.filter(x=>/Unmercenaries · the OCA’s Sunday transfer — not in the ROCOR calendar/.test(x)).length===2 && /1 November \(Old Style\)/.test(um.note));
  // Apostle Philip (27 Nov 2026): a memorial that is not a saint's commemoration is not listed
  await setDate(page, '2026-11-27'); await page.waitForFunction(()=>/27 November 2026/.test(document.getElementById('date').textContent),{timeout:5000}); await sleep(300);
  const ph = await page.evaluate(()=>({ li:[...document.querySelectorAll('#commemList li')].map(e=>e.textContent), hid:document.getElementById('commemHidden').textContent,
    hidShown:!document.getElementById('commemHidden').classList.contains('hidden'), fast:document.getElementById('fastText').textContent+' · '+document.getElementById('fastExc').textContent,
    srcShown:!document.getElementById('fastSrc').classList.contains('hidden') }));
  check('27 Nov 2026: “Repose of Archimandrite Lazarus (Moore)” is not listed among the saints, and a line says one entry was left out',
    !ph.li.some(x=>/Lazarus \(Moore\)/.test(x)) && ph.li.some(x=>/Gregory Palamas/.test(x)) && ph.hidShown && /Not listed: 1 entry/.test(ph.hid));
  check('27 Nov 2026: “Wine and oil permitted — Friday fast, for the Apostle Philip”, the same as the source, so no second line', ph.fast==='Wine and oil permitted · No meat, dairy, eggs or fish · Friday fast, for the Apostle Philip' && !ph.srcShown);
  // The Kursk Root Icon (10 Dec 2026)
  await setDate(page, '2026-12-10'); await page.waitForFunction(()=>/10 December 2026/.test(document.getElementById('date').textContent),{timeout:5000}); await sleep(300);
  const ku = await page.evaluate(()=>({ supp:[...document.querySelectorAll('#commemList li.supp')].map(e=>e.textContent), fast:document.getElementById('fastText').textContent+' · '+document.getElementById('fastExc').textContent, lit:document.getElementById('litText').textContent, summary:document.getElementById('summary').textContent }));
  check('Kursk Root Icon (10 Dec 2026): heads the day, in the saints (ROCOR calendar), fish allowed and why, colour blue', ku.supp.some(x=>/Kursk Root Icon/.test(x)) && /^Kursk Root Icon/.test(ku.summary) && ku.fast==='Fish, wine and oil permitted · No meat, dairy or eggs · Nativity Fast, for the Kursk Root Icon of the Mother of God (ROCOR)' && ku.lit==='Blue');
  // Settings: tradition and calendar; the pastoral note
  await tab(page,'settings');
  const stR = await page.evaluate(()=>({ trad:document.getElementById('tradVal').textContent, cal:document.getElementById('calVal').textContent,
    tradLbl:document.querySelector('#traditionCard .srow .sl').firstChild.textContent.trim(), about:document.getElementById('about').textContent }));
  check('Settings: “Liturgical tradition: ROCOR” and “Church calendar: Traditional Julian (Old Calendar)”', stR.tradLbl==='Liturgical tradition' && stR.trad==='ROCOR' && stR.cal==='Traditional Julian (Old Calendar)');
  check('About keeps the pastoral note: fasting is the general norm, to be discussed with one’s spiritual father', /general norm/.test(stR.about) && /discussed with your spiritual father/.test(stR.about));
  await ctx.close();

  // The local civil date decides the day — Australia/Sydney before dawn and late at night (not an American date)
  for(const [utc, expDay, label] of [['2026-11-27T20:00:00Z','2026/11/28','07:00 on Saturday 28 November'], ['2026-11-28T12:45:00Z','2026/11/28','23:45 on Saturday 28 November'], ['2026-11-28T13:15:00Z','2026/11/29','00:15 on Sunday 29 November']]){
    ctx = await browser.newContext({ viewport:{width:390,height:844}, timezoneId:'Australia/Sydney', serviceWorkers:'block' }); page = await ctx.newPage();
    const asked=[];
    await page.route('**orthocal.info/api/**', r=>{ asked.push(r.request().url()); r.fulfill({status:200, contentType:'application/json', body:JSON.stringify(MOCK)}); });
    await page.route('**allorigins.win/**', r=>r.abort()); await page.route('**bolls.life/**', mockBolls);
    await page.clock.install({ time: new Date(utc) });
    await page.goto(base,{waitUntil:'domcontentloaded'}); await page.waitForSelector('.reading',{timeout:8000});
    const sy = await page.evaluate(()=>({ date:document.getElementById('date').textContent, alt:document.getElementById('altdate').textContent }));
    const expD = expDay.split('/'), dObj = new Date(+expD[0], +expD[1]-1, +expD[2]);
    const expTxt = dObj.toLocaleDateString('en-AU',{weekday:'long'})+' '+dObj.toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'});
    check('Sydney time, '+label+': the app asks for and shows '+expTxt, asked.length>0 && asked[0].indexOf('/julian/'+expDay+'/')>-1 && sy.date===expTxt);
    await ctx.close();
  }

  // ================= 15. THE PRAYER BOOK (v37) =================
  // The browser checks below test the app. The checks on the texts confirm that each text in the app is complete,
  // unchanged since it was verified, and carries its source and licence; they cannot by themselves show that a text
  // is correct — that was established by comparing it with its sources (docs/PRAYER-SOURCES.md).
  const crypto = require('crypto');
  const CAT = JSON.parse(fs.readFileSync(path.join(DIR,'prayers','catalogue.json'),'utf8'));
  const LIB = JSON.parse(fs.readFileSync(path.join(DIR,'data','prayers','library.json'),'utf8'));
  const SRCS = JSON.parse(fs.readFileSync(path.join(DIR,'data','sources.json'),'utf8')).sources;
  const PASTORAL = "Personal prayer rules should be undertaken with the guidance and blessing of one's spiritual father.";
  const PS50_WORDS = '00a3aa73490da2071818930c18e2ec233c9e4c59cf60fca700c2f311d090e624';   // the words as verified on 28 Nov 2026
  // 15a. the data
  check('prayer catalogue: its format, the ten sections of the brief in order, and the pastoral note word for word', CAT.format==='daily-readings-prayer-catalogue' &&
    CAT.categories.map(c=>c.title).join('|')==='Daily Prayers|Holy Communion|Compline|Canons|Akathists|Prayers for Various Needs|Prayers for the Living and the Departed|Favourites|Saved Wisdom of the Fathers|External Orthodox Resources' &&
    CAT.pastoral===PASTORAL && LIB.pastoral===PASTORAL);
  const incl = CAT.entries.filter(e=>e.status==='included');
  check('each text in the app ships under a name carrying its checksum, and matches the checksum byte for byte', incl.map(e=>e.id).join(',')==='jesus-prayer,psalm-50' &&
    incl.every(e=>{ const b=fs.readFileSync(path.join(DIR,e.file)); return crypto.createHash('sha256').update(b).digest('hex')===e.sha256 && e.file.indexOf('.'+e.sha256.slice(0,10)+'.json')>0 && b.length===e.bytes; }));
  const docs = incl.map(e=>JSON.parse(fs.readFileSync(path.join(DIR,e.file),'utf8')));
  check('each text in the app names its edition, source (https), licence, attribution, what was checked and the clergy review', docs.every(d=>d.edition && d.tradition && /^https:\/\//.test(d.source.url) &&
    ['public-domain','not-protected','permission','licensed'].includes(d.licence.status) && d.licence.statement && d.licence.attribution && d.review.status && d.review.text && d.review.clergy && d.version && d.lang==='en'));
  const ps = docs.find(d=>d.id==='psalm-50'), psItems = ps.sections[0].items;
  check('Psalm 50 (Brenton): the title and all 19 verses, with Septuagint verse numbers 3–21 and no gap', psItems.length===20 && psItems[0].t==='title' && psItems.slice(1).every((it,i)=>it.t==='verse' && it.n===i+3));
  check('Psalm 50: the words are exactly those verified on 28 November 2026 (checksum of the words)', crypto.createHash('sha256').update(psItems.map(i=>i.x).join('\n')).digest('hex')===PS50_WORDS);
  check('Psalm 50: first and last verses, and the two places where digital copies differ, read as in the eBible.org edition', psItems[1].x.indexOf('Have mercy upon me, O God, according to thy great mercy;')===0 &&
    /then shall they offer calves upon thine altar\.$/.test(psItems[19].x) && /when he had gone in to Bersabee\.$/.test(psItems[0].x) && /remove not thy Holy Spirit from me\.$/.test(psItems[11].x) && ps.licence.status==='public-domain');
  const jp = docs.find(d=>d.id==='jesus-prayer');
  check('the Jesus Prayer: one sentence, worded and punctuated as its source gives it, and marked as wording to confirm for ROCOR', jp.sections[0].items.length===1 &&
    jp.sections[0].items[0].x==='Lord Jesus Christ, Son of God, have mercy on me a sinner.' && jp.review.status==='wording-to-confirm');
  check('every prayer not in the app says why; the complete texts it links to are on ROCOR diocesan or parish pages, over https; nothing from them is copied in',
    CAT.entries.filter(e=>e.status==='external').every(e=>e.why && !e.file && e.links.every(l=>/^https:\/\/(orthodox-europe\.org|new\.orthodox\.net)\//.test(l.url) && l.by)) &&
    CAT.entries.filter(e=>e.status==='unavailable').every(e=>e.why && !e.file && !e.links));
  check('every source named by the prayer book is in the source registry, with its licence and status', LIB.entries.every(e=>(e.sources||[]).every(id=>SRCS.some(s=>s.id===id))) &&
    ['rocor-gb-prayers','htp-prayerbook','stnicholas-mckinney','brenton','oca-jesus-prayer','shann-euchology','hapgood','ponomar','gutenberg-odp'].every(id=>{ const s=SRCS.find(x=>x.id===id); return s && s.licence && s.status; }));
  check('seasonal notes: Bright Week and Great Lent only, each quoting its ROCOR source; no text is substituted', CAT.seasons.map(s=>s.id).join(',')==='bright-week,great-lent' && CAT.seasons.every(s=>s.quote && s.by && /ROCOR/.test(s.by)));
  // the build refuses bad prayer data
  const bdir = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-pr-')); fs.mkdirSync(path.join(bdir,'data','prayers','texts'),{recursive:true});
  const tryBuild = (mut) => { const lib=JSON.parse(JSON.stringify(LIB)), ps2=JSON.parse(fs.readFileSync(path.join(DIR,'data','prayers','texts','psalm-50.json'),'utf8')), jp2=JSON.parse(fs.readFileSync(path.join(DIR,'data','prayers','texts','jesus-prayer.json'),'utf8'));
    mut(lib, ps2); fs.writeFileSync(path.join(bdir,'data','prayers','library.json'), JSON.stringify(lib)); fs.writeFileSync(path.join(bdir,'data','prayers','texts','psalm-50.json'), JSON.stringify(ps2));
    fs.writeFileSync(path.join(bdir,'data','prayers','texts','jesus-prayer.json'), JSON.stringify(jp2));
    try{ execSync(`python3 -c "import sys,json; sys.path.insert(0,'${path.join(DIR,'tools','prayers')}'); import catalogue; catalogue.build('${bdir}', set(s['id'] for s in json.load(open('${path.join(DIR,'data','sources.json')}'))['sources']))"`, {stdio:'pipe'}); return 'built'; }
    catch(e){ return String(e.stderr||e.message); } };
  const bOK = tryBuild(()=>{}), bLic = tryBuild((l,p)=>{ delete p.licence; }), bTag = tryBuild((l,p)=>{ p.sections[0].items[3].x='Wash me <b>thoroughly</b>'; }),
        bLink = tryBuild((l)=>{ l.entries.find(e=>e.id==='creed').links=[]; }), bSrc = tryBuild((l)=>{ l.entries.find(e=>e.id==='psalm-50').sources=['made-up']; });
  check('the build refuses prayer data that is incomplete: a text with no licence, markup in a text, an online entry with no link, an unregistered source',
    bOK==='built' && /licence/.test(bLic) && /markup/.test(bTag) && /link/.test(bLink) && /not in data\/sources\.json/.test(bSrc));
  fs.rmSync(bdir,{recursive:true,force:true});
  check('the built prayer files are up to date (tools/build.py --check)', (()=>{ try{ execSync('python3 tools/build.py --check',{cwd:DIR,stdio:'pipe'}); return true; }catch(e){ return false; } })());

  // 15b. library, sections, entries and Back
  ctx = await browser.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage(); await mockApi(page, MOCK);
  await page.addInitScript(()=>{ window.__wl={req:0, rel:0};
    try{ Object.defineProperty(navigator,'wakeLock',{configurable:true, value:{ request:function(){ window.__wl.req++; const l=new EventTarget(); l.release=function(){ window.__wl.rel++; return Promise.resolve(); }; return Promise.resolve(l); } }}); }catch(e){} });
  const sent=[]; page.on('request', r=>sent.push(r.url()+' '+(r.postData()||'')));
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await tab(page,'prayer'); await page.waitForSelector('#prCats1 .lrow',{timeout:5000});
  check('v39 library: search, the prayers for now, four groups and the external resources (Favourites and saved sayings appear only when there are some), and the pastoral note',
    await page.evaluate(p=>!!document.getElementById('prSearch') && !document.getElementById('prayersCard').hidden &&
    [...document.querySelectorAll('#prLibCard .lrow')].filter(r=>r.offsetParent!==null).map(r=>r.getAttribute('data-cat')).join(',')==='daily,communion,canons,needs,external' &&
    document.getElementById('prPastoral').textContent.indexOf(p)===0, PASTORAL));
  await clk(page, '#prCats1 .lrow[data-cat="daily"]'); await page.waitForSelector('#prPage .prrow');
  const daily = await page.$$eval('#prPage .prrow', n=>n.map(r=>r.getAttribute('data-entry')+':'+r.className.split(' ').pop()));
  const dailyHeads = await page.$$eval('#prPage h3.prgsec', n=>n.map(x=>x.textContent).join('|'));
  check('v39 Daily prayers: the Daily Prayers and then Compline, under their own headings; every item asked for, each marked “in the app”, “online” or “awaiting permission”', daily.join(',')===
    'morning-prayers:ext,evening-prayers:ext,trisagion-prayers:ext,lords-prayer:ext,creed:ext,jesus-prayer:in,psalm-50:in,meals-before:none,meals-after:none,before-scripture:none,work-begin:none,work-end:none,paschal-hours:ext,st-ephrem:ext,small-compline:ext,great-compline:none' &&
    dailyHeads==='Daily Prayers|Compline' || console.log(daily, dailyHeads));
  await clk(page, '#prPage .prrow[data-entry="morning-prayers"]'); await page.waitForSelector('#prPage .prol');
  const mp = await page.evaluate(()=>{ const a=document.querySelector('#prPage .pract a.btn'); return { href:a.href, tgt:a.target, rel:a.rel, items:document.querySelectorAll('#prPage .prol li').length,
    part:[...document.querySelectorAll('#prPage .prol li .linkbtn')].map(b=>b.textContent).join('|'), why:(document.querySelector('#prPage .prwhy')||{}).textContent||'',
    past:(document.querySelector('#prPage .prpast')||{}).textContent||'', st:document.querySelector('#prPage .prstat').textContent, notes:document.querySelector('#prPage .prnote').textContent }; });
  check('Morning Prayers: the complete ROCOR text opens in a new tab; the page says why it is not in the app and shows its 18 sections, with Psalm 50 in the app and your lists at their place',
    mp.href==='https://orthodox-europe.org/english/liturgics/prayers/morning-and-evening-prayers/' && mp.tgt==='_blank' && /noopener/.test(mp.rel) && mp.items===18 &&
    /In the app: Psalm 50/.test(mp.part) && /Add names/.test(mp.part) && /permission/.test(mp.why) && mp.past.indexOf(PASTORAL)===0 && /ROCOR/.test(mp.st) && /Jordanville Prayer Book/.test(mp.notes));
  await page.goBack(); await page.waitForTimeout(200);
  const backCat = await page.evaluate(()=>!!document.querySelector('#prPage .prrow[data-entry="psalm-50"]'));
  await page.goBack(); await page.waitForTimeout(200);
  check('the phone’s Back button steps back: prayer → section → library', backCat && await page.evaluate(()=>!document.getElementById('prHome').hidden && document.getElementById('prPage').hidden));
  await clk(page, '#prCats1 .lrow[data-cat="communion"]'); await page.waitForSelector('#prPage .prrow');
  const hc = await page.evaluate(()=>({ groups:[...document.querySelectorAll('#prPage .card.rows')].map(c=>(c.querySelector('.eyebrow')||{}).textContent+'='+[...c.querySelectorAll('.prrow')].map(r=>r.getAttribute('data-entry')).join('+')),
    note:[...document.querySelectorAll('#prPage .prnote')].map(p=>p.textContent).join(' ') }));
  check('Holy Communion: before (the Order of Preparation), a fuller preparation marked “not required” (the three canons; akathists), and after (thanksgiving) — with the diocese’s own words that the canons are not an obligation',
    hc.groups.join('|')==='Before Communion=communion-order|A fuller preparation — not required=communion-canons+akathist-jesus+akathist-theotokos|After Communion=communion-thanksgiving' &&
    /“is not an obligation set upon faithful in the parishes”/.test(hc.note) && /“with their spiritual father’s approval”/.test(hc.note) || console.log(hc));
  await clk(page, '#prPage .prrow[data-entry="communion-order"]'); await page.waitForSelector('#prPage .prol');
  const ord = await page.$$eval('#prPage .prol li .prolx', n=>n.map(x=>x.textContent));
  check('the Order of Preparation: psalms, the Canon of Preparation, the ten prayers before Communion and the prayers at the time of Communion, in order', ord.length===8 && /^Psalms 22, 23 and 115/.test(ord[1]) &&
    /Canon of Preparation/.test(ord[4]) && /prayers before Communion, 1–10/.test(ord[6]) && /^At the time of Communion/.test(ord[7]));
  await page.goBack(); await page.waitForTimeout(150); await page.goBack(); await page.waitForTimeout(150);
  await clk(page, '#prCats1 .lrow[data-cat="daily"]'); await clk(page, '#prPage .prrow[data-entry="small-compline"]'); await page.waitForSelector('#prPage .prol');
  const sc = await page.evaluate(()=>({ notes:[...document.querySelectorAll('#prPage .prnote')].map(p=>p.textContent).join(' '), href:document.querySelector('#prPage .pract a.btn').href }));
  check('Small Compline: the ROCOR parish text (PDF) opens online; its own canon rubric is quoted, and the app inserts no canon of its own', sc.href==='https://new.orthodox.net/services/small-compline.pdf' &&
    /“At this point, a canon is read, being for the Theotokos, from the Oktoechos, or from the Menaion\.”/.test(sc.notes) && /The app does not insert one\./.test(sc.notes) && /without a priest/.test(sc.notes));
  await page.goBack(); await page.waitForTimeout(150); await page.goBack(); await page.waitForTimeout(150);

  // 15c. the reader
  await clk(page, '#prCats1 .lrow[data-cat="daily"]'); await clk(page, '#prPage .prrow[data-entry="psalm-50"]');
  await page.waitForSelector('#prReader:not([hidden]) .prv',{timeout:5000});
  const rd = await page.evaluate(()=>({ v:document.querySelectorAll('#prText .prv').length, sup:document.querySelectorAll('#prText .prsup').length, first:document.querySelector('#prText .prv').textContent,
    t:document.getElementById('prRTitle').textContent, about:document.getElementById('prAbout').textContent, font:getComputedStyle(document.querySelector('#prText .prv')).fontFamily,
    cover:(()=>{ const r=document.getElementById('prReader').getBoundingClientRect(); return r.top===0 && Math.round(r.height)===innerHeight; })(), lock:document.documentElement.classList.contains('rdopen') }));
  check('reader: Psalm 50 complete — its title in small type and 19 verses — in the serif reading type, full screen, with source, licence and checks at the end',
    rd.v===19 && rd.sup===1 && /^Have mercy upon me/.test(rd.first) && rd.t==='Psalm 50' && /Literata/.test(rd.font) && rd.cover && rd.lock &&
    /Brenton/.test(rd.about) && /Public domain/.test(rd.about) && /Compared word for word/.test(rd.about) && rd.about.indexOf(PASTORAL)>-1);
  await clk(page, '#prText .prv:nth-of-type(3)'); await page.waitForTimeout(250);
  const calm = await page.evaluate(()=>({ on:document.getElementById('prReader').classList.contains('calm'), op:getComputedStyle(document.getElementById('prBar')).opacity }));
  await clk(page, '#prText .prv:nth-of-type(3)'); await page.waitForTimeout(250);
  check('distraction-free: a tap on the text hides the controls, another tap brings them back', calm.on && calm.op==='0' && !(await page.evaluate(()=>document.getElementById('prReader').classList.contains('calm'))));
  await clk(page, '#prTocBtn'); await page.waitForSelector('#prTocSheet:not(.hidden)');
  check('contents: the beginning, the psalm and “About this text”', (await page.$$eval('#prTocBody .arow', n=>n.map(x=>x.textContent))).join('|')==='Beginning|Psalm 50|About this text — source, licence, checks');
  await page.goBack(); await page.waitForTimeout(150);
  await clk(page, '#prAaBtn'); await page.waitForSelector('#prSetSheet:not(.hidden)');
  const lh0 = await page.evaluate(()=>{ const p=document.querySelector('#prText .prv'); return parseFloat(getComputedStyle(p).lineHeight)/parseFloat(getComputedStyle(p).fontSize); });
  await clk(page, '#prSizeSeg button[data-sz="+"]'); await clk(page, '#prLeadSeg button[data-lead="relaxed"]'); await clk(page, '#prMarginSeg button[data-margin="wide"]'); await clk(page, '#prThemeSeg button[data-prtheme="dark"]');
  await clk(page, '#prAwakeSw'); await page.waitForTimeout(200);
  const set1 = await page.evaluate(()=>{ const r=document.getElementById('prReader'), p=document.querySelector('#prText .prv');
    return { prs:r.style.getPropertyValue('--prs'), lh:parseFloat(getComputedStyle(p).lineHeight)/parseFloat(getComputedStyle(p).fontSize), pad:getComputedStyle(document.getElementById('prText')).paddingLeft,
      bg:getComputedStyle(r).backgroundColor, head:getComputedStyle(document.querySelector('#prText .prt')).color, th:r.getAttribute('data-prtheme'), store:JSON.parse(localStorage.getItem('pref:prReader')), wl:window.__wl.req }; });
  check('reading settings: larger text, relaxed line spacing, wide margins and a dark page apply at once; headings stay legible on the dark page',
    set1.prs==='1.25' && Math.abs(lh0-1.7)<0.02 && Math.abs(set1.lh-1.95)<0.02 && set1.pad==='40px' && set1.th==='dark' && set1.bg==='rgb(21, 17, 15)' && set1.head==='rgb(221, 169, 175)' ||console.log(set1, lh0));
  check('keep the screen on: asks the browser to keep the screen awake while a prayer is open', set1.wl===1 && set1.store.awake===true);
  await page.goBack(); await page.waitForTimeout(150);
  await page.evaluate(()=>{ const r=document.getElementById('prReader'), t=document.querySelector('[data-k="0.12"]'); r.scrollTop=t.offsetTop-document.getElementById('prBar').offsetHeight; r.dispatchEvent(new Event('scroll')); });
  await page.waitForTimeout(700);
  await clk(page, '#prFavBtn'); await page.waitForTimeout(100);
  const fav = await page.evaluate(()=>JSON.parse(localStorage.getItem('user:prFav')||'[]'));
  await clk(page, '#prClose'); await page.waitForTimeout(250);
  const closed = await page.evaluate(()=>({ hidden:document.getElementById('prReader').hidden, lock:document.documentElement.classList.contains('rdopen'), pos:JSON.parse(localStorage.getItem('reader:prPos')||'{}')['psalm-50'], rel:window.__wl.rel }));
  check('favourite: the heart in the reader marks the prayer', fav.join(',')==='psalm-50');
  check('closing the reader keeps the place (verse 14 of Psalm 50) and lets the screen sleep again', closed.hidden && !closed.lock && closed.pos && closed.pos.k==='0.12' && closed.rel===1 || console.log(closed));
  await page.goBack(); await page.waitForTimeout(200);
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await tab(page,'prayer'); await page.waitForSelector('#prCats1 .lrow');
  const home2 = await page.evaluate(()=>({ cont:!document.getElementById('prContinue').classList.contains('hidden') && document.getElementById('prContTitle').textContent,
    favs:[...document.querySelectorAll('#prFavList .prrow')].map(r=>r.getAttribute('data-entry')).join(',') }));
  check('after reopening the app: “Continue” returns to Psalm 50, which is in Favourites', home2.cont==='Psalm 50' && home2.favs==='psalm-50');
  await clk(page, '#prContinue'); await page.waitForSelector('#prReader:not([hidden]) .prv');
  const resumed = await page.evaluate(()=>{ const r=document.getElementById('prReader'), t=document.querySelector('[data-k="0.12"]'), bar=document.getElementById('prBar').offsetHeight;
    return { near: Math.abs((t.offsetTop - bar) - r.scrollTop) < 40, prs:r.style.getPropertyValue('--prs'), th:r.getAttribute('data-prtheme') }; });
  check('Continue opens the reader at the place left, with the reading settings remembered', resumed.near && resumed.prs==='1.25' && resumed.th==='dark' || console.log(resumed));
  await clk(page, '#prClose'); await page.waitForTimeout(200);
  // every kind of line the reader can show, with a test document (not a prayer; not part of the app's data)
  await page.evaluate(()=>{ localStorage.setItem('user:commem', JSON.stringify({living:[{name:'Xenia Testname', note:'test'}], departed:[]})); localStorage.setItem('pref:prReader', JSON.stringify({theme:'light'}));
    window.__prShowDoc({ title:'Test document', lang:'en', sections:[{ id:'a', title:'Section A', kind:'canon', items:[
      {t:'heading', x:'Test heading'}, {t:'rubric', x:'Test rubric words.'}, {t:'text', x:'Test prayer words.'}, {t:'text', who:'Reader', x:'Test words with a speaker.'},
      {t:'refrain', x:'Test refrain.'}, {t:'troparion', tone:4, x:'Test troparion.'}, {t:'kontakion', tone:8, x:'Test kontakion.'}, {t:'ikos', x:'Test ikos.'}, {t:'irmos', x:'Test irmos.'},
      {t:'commemoration', list:'living'} ].concat(Array.from({length:40}, (_, i)=>({t:'text', x:'Test line '+(i+1)+'.'}))) }, { id:'b', title:'Section B', kind:'ode', items:[{t:'text', x:'Second section.'}] }] }); });
  await page.waitForSelector('#prReader:not([hidden]) .prr');
  const kinds = await page.evaluate(()=>{ const cs=s=>getComputedStyle(document.querySelector('#prText '+s));
    return { rub:cs('.prr').fontStyle+'/'+cs('.prr').color, txt:cs('.prp').fontStyle+'/'+cs('.prp').color, head:cs('.prh').color, h3:cs('.prh3').color, ref:cs('.prref').fontStyle+'/'+cs('.prref').color,
      labs:[...document.querySelectorAll('#prText .prlab')].map(x=>x.textContent).join('|'), who:document.querySelector('#prText .prwho').textContent,
      names:document.querySelector('#prText .prcm').textContent, foot:!document.getElementById('prFoot').classList.contains('hidden') }; });
  check('the reader sets rubrics apart from the words of prayer (italic, gold) and gives headings, refrains and hymn labels their own burgundy and gold',
    kinds.rub==='italic/rgb(134, 103, 44)' && kinds.txt==='normal/rgb(48, 43, 37)' && kinds.head==='rgb(100, 30, 40)' && kinds.h3==='rgb(134, 103, 44)' && kinds.ref==='italic/rgb(100, 30, 40)' &&
    kinds.labs==='Troparion · Tone 4|Kontakion · Tone 8|Ikos|Irmos' && kinds.who==='Reader' || console.log(kinds));
  check('where a text has a place for names, your commemoration list is shown there; texts with several sections get Previous and Next', /Xenia Testname/.test(kinds.names) && kinds.foot);
  await clk(page, '#prNext'); await page.waitForTimeout(200);
  const nx = await page.evaluate(()=>({ where:document.getElementById('prRWhere').textContent, nextOff:document.getElementById('prNext').disabled }));
  check('Next goes to the next section and says where you are', /^Section B · 2 of 2$/.test(nx.where) && nx.nextOff);
  await clk(page, '#prClose'); await page.waitForTimeout(150);

  // 15d. search
  await clk(page, '#prSearch'); await page.fill('#prSearch','Macarius'); await page.waitForTimeout(500);
  const s1 = await page.$$eval('#prResults .prrow', n=>n.map(r=>r.getAttribute('data-entry')).join(','));
  await page.fill('#prSearch','hyssop'); await page.waitForTimeout(500);
  const s2 = await page.evaluate(()=>[...document.querySelectorAll('#prResults .prrow')].map(r=>r.getAttribute('data-entry')+'='+r.querySelector('.prst').textContent).join(','));
  await page.fill('#prSearch','guardian angel'); await page.waitForTimeout(400);
  const s3 = await page.$$eval('#prResults .prrow', n=>n.map(r=>r.getAttribute('data-entry')).join(','));
  await page.fill('#prSearch','qqqzzz'); await page.waitForTimeout(400);
  const s4 = await page.textContent('#prResults');
  check('search finds prayers by what they contain (Macarius → morning and evening prayers), by their words (hyssop → Psalm 50, with the line), and says when nothing matches',
    s1==='morning-prayers,evening-prayers' && /^psalm-50=“Thou shalt sprinkle me with hyssop/.test(s2) && s3.split(',').includes('communion-canons') && /No results/.test(s4) || console.log(s1, s2, s3));
  await clk(page, '#prSearchClear');

  // 15e. commemoration lists
  await page.evaluate(()=>localStorage.removeItem('user:commem'));
  await clk(page, '#prCats1 .lrow[data-cat="needs"]'); await clk(page, '#prPage .prrow[data-entry="commem-lists"]'); await page.waitForSelector('#cmAdd');
  for(const [n,note] of [['Xenia Testname','godmother'],['Ioann Testname',''],['Paisios Testname','asked for prayers']]){ await page.fill('#cmName', n); await page.fill('#cmNote', note); await clk(page, '#cmAddBtn'); await page.waitForTimeout(80); }
  await clk(page, '#cmList li:nth-child(3) .cmbtn[aria-label^="Move up"]'); await page.waitForTimeout(80);
  await clk(page, '#cmList li:nth-child(3) .cmbtn[aria-label^="Edit"]'); await page.fill('#cmList li:nth-child(3) input.cmin:not(.cmnote)', 'Ioann Testname (John)'); await clk(page, '#cmList li:nth-child(3) .btn.soft');
  await clk(page, '#cmList li:nth-child(1) .cmbtn[aria-label^="Remove"]'); await clk(page, '#cmList li:nth-child(1) .pkconfirm .btn.soft'); await page.waitForTimeout(80);
  await clk(page, '.cmseg button[data-list="departed"]'); await page.fill('#cmName','Anna Testname'); await clk(page, '#cmAddBtn'); await page.waitForTimeout(80);
  const cm = await page.evaluate(()=>JSON.parse(localStorage.getItem('user:commem')));
  check('commemoration lists: add with a note, move, edit, remove (after asking), for the living and the departed', JSON.stringify(cm)===
    JSON.stringify({living:[{name:'Paisios Testname',note:'asked for prayers'},{name:'Ioann Testname (John)',note:''}], departed:[{name:'Anna Testname',note:''}]}) || console.log(JSON.stringify(cm)));
  check('the lists say plainly that names stay on this phone, and that they are not the commemoration at the Divine Liturgy', /never sends them to any server or person/.test(await page.textContent('#prPage')) && /not the commemoration at the Divine Liturgy/.test(await page.textContent('#prPage')));
  await clk(page, '#cmRead'); await page.waitForSelector('#prReader:not([hidden]) .prp');
  check('“Read the names” shows the list large and plain for the time of prayer', (await page.$$eval('#prText .prp', n=>n.map(x=>x.textContent))).join('|')==='Anna Testname');
  await clk(page, '#prClose'); await page.waitForTimeout(150);
  await page.goBack(); await page.waitForTimeout(150); await page.goBack(); await page.waitForTimeout(150);
  await clk(page, '#prCats1 .lrow[data-cat="daily"]'); await clk(page, '#prPage .prrow[data-entry="morning-prayers"]'); await page.waitForSelector('#prPage .prcmbox');
  check('the Morning Prayers page shows your names at “For the Living” and “For the Departed”', (await page.$$eval('#prPage .prcmbox', n=>n.map(x=>x.querySelectorAll('li').length).join(',')))==='2,1');
  check('no name from the lists was ever sent over the network', sent.length>0 && sent.every(s=>!/Testname/.test(s)));
  await page.goBack(); await page.waitForTimeout(150); await page.goBack(); await page.waitForTimeout(150);

  // 15f. Today: the prayers, seasonal notes, shortcuts
  await tab(page,'today');
  const P27 = await page.evaluate(()=>{ const p=window.__paschaCivil(2027); return [p.getFullYear(), p.getMonth(), p.getDate()]; });
  const isoOf = n => { const d=new Date(P27[0],P27[1],P27[2]+n); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
  const todayPr = async iso => { await setDate(page, iso); await page.waitForSelector('.reading',{timeout:5000}); await page.waitForTimeout(250);
    return page.evaluate(()=>({ m:document.getElementById('tdMorningSub').textContent, s:document.getElementById('tdSeasonal').classList.contains('hidden') ? '' : document.getElementById('tdSeasonalTitle').textContent })); };
  const bw = await todayPr(isoOf(2)), lentWed = await todayPr(isoOf(-46)), lentSat = await todayPr(isoOf(-43)), ordinary = await todayPr(isoOf(70));
  check('Bright Week (Tuesday after Pascha 2027): the ROCOR note on the Paschal Hours, which open from Today; nothing is replaced automatically', /^Bright Week: by pious tradition the Paschal Hours are read in place of/.test(bw.m) && bw.s==='The Paschal Hours');
  check('Great Lent: the Prayer of St Ephrem on weekdays (Wednesday of the first week), not on Saturday; no seasonal row on an ordinary day', lentWed.s==='The Prayer of St Ephrem' && lentSat.s==='' && ordinary.s==='' && /ROCOR diocese/.test(ordinary.m));
  await clk(page, '#today'); await page.waitForSelector('.reading',{timeout:5000});
  await clk(page, '#tdMorning'); await page.waitForSelector('#prPage .prol');
  const fromToday = await page.evaluate(()=>({ tab:document.querySelector('.tab.active').getAttribute('data-tab'), h:document.querySelector('#prPage h2').textContent }));
  await page.goBack(); await page.waitForTimeout(200); await page.goBack(); await page.waitForTimeout(250);
  check('Morning Prayers on Today open the prayer book’s page for them; Back returns through the library to Today', fromToday.tab==='prayer' && fromToday.h==='Morning Prayers' && (await visibleView(page))==='today');
  await clk(page, '#customiseBtn'); await page.waitForSelector('#custShortcuts .switch');
  const shc = await page.$$eval('#custShortcuts .switch', n=>n.map(x=>x.getAttribute('data-shortcut')+(x.getAttribute('aria-checked')==='true'?'+':'-')).join(','));
  await clk(page, '#custShortcuts .switch[data-shortcut="small-compline"]');
  await page.goBack(); await page.waitForTimeout(200);
  const shRows = await page.$$eval('#tdShortcuts .prshort', n=>n.map(x=>x.getAttribute('data-pr')+'='+x.querySelector('.ltxt').firstChild.textContent).join(','));
  check('shortcuts on Today: Small Compline, the Order of Preparation and the Thanksgiving can be added (none at first); a chosen one appears on Today',
    shc==='communion-order-,communion-thanksgiving-,small-compline-' && shRows==='small-compline=Small Compline' && (await page.evaluate(()=>localStorage.getItem('pref:prShortcuts')))==='["small-compline"]' || console.log(shc, shRows));
  check('no counts, streaks, scores or badges anywhere in the app', !/\bstreaks?\b|\bscores?\b|\bbadges?\b|days in a row/i.test(await page.evaluate(()=>document.body.innerText)));
  await ctx.close();

  // 15g. offline: the prayer book's texts are saved only when each matches its checksum
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage(); await mockApi(page, MOCK);
  const psFile = CAT.entries.find(e=>e.id==='psalm-50').file;
  let tamper = true;
  await page.route('**/'+psFile, r=> tamper ? r.fulfill({status:200, contentType:'application/json', body: fs.readFileSync(path.join(DIR,psFile),'utf8').replace('hyssop','hysop')}) : r.continue());
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await clk(page, '#setBtn'); await page.waitForSelector('#pkg-prayers-en .pkbtn:not(.hidden)',{timeout:5000});
  await clk(page, '#pkg-prayers-en .pkbtn');
  const prFail = await waitPkg(page,'prayers-en',/^Saved 1 of 2 texts/,15000);
  const inStore1 = await page.evaluate(async()=>(await (await caches.open('orthodox-readings-prayers-1')).keys()).map(r=>r.url.split('/').pop()).sort().join(','));
  tamper = false;
  await clk(page, '#pkg-prayers-en .pkbtn');
  const prOK = await waitPkg(page,'prayers-en',/^Saved on this device/,15000);
  const inStore2 = await page.evaluate(async()=>(await (await caches.open('orthodox-readings-prayers-1')).keys()).length);
  check('saving the prayer book: a text that does not match its checksum is refused and not kept; Retry then saves both', prFail && /^jesus-prayer\.[0-9a-f]{10}\.json$/.test(inStore1) && prOK && inStore2===2 || console.log(inStore1, await pkgStat(page,'prayers-en')));
  await ctx.setOffline(true);
  await clk(page, '.tab[data-tab="prayer"]'); await page.waitForSelector('#prCats1 .lrow');
  await clk(page, '#prCats1 .lrow[data-cat="daily"]'); await page.waitForSelector('#prPage .prrow');
  const offStat = await page.$eval('#prPage .prrow[data-entry="psalm-50"] .prst', e=>e.textContent);
  await clk(page, '#prPage .prrow[data-entry="psalm-50"]'); await page.waitForSelector('#prReader:not([hidden]) .prv',{timeout:5000}).catch(()=>{});
  const offRead = await page.evaluate(()=>document.querySelectorAll('#prText .prv').length);
  check('with no connection: the prayer book opens, Psalm 50 shows as saved on this device and reads in full', offStat==='In the app · saved on this device' && offRead===19 || console.log(offStat, offRead));
  await ctx.close();

  // 15h. backup and restore of the prayer book's records
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block', acceptDownloads:true }); page = await ctx.newPage(); await mockApi(page, MOCK);
  const prSeed = { 'user:prFav':JSON.stringify(['psalm-50']), 'user:commem':JSON.stringify({living:[{name:'Xenia Testname',note:'godmother'}], departed:[{name:'Anna Testname',note:''}]}),
    'reader:prPos':JSON.stringify({'psalm-50':{k:'0.12',t:5}}), 'pref:prReader':JSON.stringify({size:3,lead:'relaxed',theme:'dark'}), 'pref:prShortcuts':JSON.stringify(['small-compline']) };
  await page.addInitScript(s=>{ if(!sessionStorage.getItem('seeded')){ for(const k in s) localStorage.setItem(k,s[k]); sessionStorage.setItem('seeded','1'); } }, prSeed);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
  await clk(page, '#setBtn'); await clk(page, '#backupBtn');
  const bkTxt = await page.textContent('#backupBody');
  check('Save a backup warns that the file holds the names in the commemoration lists', /and the 2 names in your commemoration lists\. Anyone who has the file can read them/.test(bkTxt) && /1 favourite prayer/.test(bkTxt));
  const [dl2] = await Promise.all([ page.waitForEvent('download'), page.click('#bkDownload') ]);
  const dl2Path = path.join(os.tmpdir(), 'dr-backup-prayer.json'); await dl2.saveAs(dl2Path);
  const bk2 = JSON.parse(fs.readFileSync(dl2Path,'utf8'));
  check('the backup holds favourite prayers, places, reader settings, shortcuts and both commemoration lists — as new fields in the same format version, which apps 35 and 36 ignore', bk2.version===1 && bk2.data.prayer.favourites.join(',')==='psalm-50' &&
    bk2.data.prayer.positions['psalm-50'].k==='0.12' && bk2.data.prayer.reader.lead==='relaxed' && bk2.data.prayer.shortcuts.join(',')==='small-compline' &&
    bk2.data.commemorations.living[0].name==='Xenia Testname' && bk2.data.commemorations.departed[0].name==='Anna Testname');
  const mergeT = await page.evaluate(bk=>{ const r=window.__readBackup(bk);
    localStorage.setItem('user:commem', JSON.stringify({living:[{name:'Paisios Testname',note:''},{name:'Xenia Testname',note:'godmother'}], departed:[]}));
    localStorage.setItem('user:prFav', JSON.stringify(['jesus-prayer'])); localStorage.setItem('pref:prReader', JSON.stringify({size:0}));
    const m=window.__mergeData(window.__deviceData(), r.data);
    const v1=window.__readBackup({format:'daily-readings-backup', version:1, created:'2026-01-01T00:00:00Z', app:'36', data:{bookmarks:[{b:43,c:3,v:16}], savedSayings:['q001']}});
    const m1=window.__mergeData(window.__deviceData(), v1.data);
    const badN=window.__readBackup({format:'daily-readings-backup', version:1, data:{commemorations:{living:[{name:'  '},{name:42},'x',{name:'Ok Testname'}]}, prayer:{favourites:['psalm-50','<b>'], positions:{'psalm-50':{k:'x'}}}}});
    return { bad:r.bad, living:m.commemorations.living.map(x=>x.name).join('|'), departed:m.commemorations.departed.map(x=>x.name).join('|'), favs:m.prayer.favourites.join(','), size:m.prayer.reader.size,
      v1bad:v1.bad, v1living:m1.commemorations.living.length, v1bm:m1.bookmarks.length, badN:badN.bad, okN:badN.data.commemorations.living.map(x=>x.name).join('|') }; }, bk2);
  check('merge: names in the backup that are not on this device are added (no duplicates), favourites joined, reader settings here kept',
    mergeT.bad===0 && mergeT.living==='Paisios Testname|Xenia Testname' && mergeT.departed==='Anna Testname' && mergeT.favs==='jesus-prayer,psalm-50' && mergeT.size===0 || console.log(mergeT));
  check('a backup made by app 35 or 36 still restores, and leaves the commemoration lists on this device as they are', mergeT.v1bad===0 && mergeT.v1living===2 && mergeT.v1bm===1);
  check('restore checks every name and prayer record: empty or malformed ones are left out and counted', mergeT.badN===5 && mergeT.okN==='Ok Testname' || console.log(mergeT));
  await page.goBack().catch(()=>{}); await page.waitForTimeout(150);
  await page.setInputFiles('#restoreFile', { name:'b.json', mimeType:'application/json', buffer: fs.readFileSync(dl2Path) });
  await page.waitForSelector('#restoreSheet:not(.hidden)',{timeout:5000});
  await clk(page, '#restoreBody .opt[data-mode="replace"]'); await clk(page, '#bkRestoreGo');
  await Promise.all([ page.waitForNavigation({waitUntil:'networkidle'}), page.click('#bkReplaceYes') ]); await page.waitForSelector('.reading',{timeout:5000});
  const rep = await page.evaluate(()=>({ cm:JSON.parse(localStorage.getItem('user:commem')), fav:localStorage.getItem('user:prFav'), rd:JSON.parse(localStorage.getItem('pref:prReader')) }));
  await clk(page, '#setBtn');
  await Promise.all([ page.waitForNavigation({waitUntil:'networkidle'}), page.click('#undoBtn') ]); await page.waitForSelector('.reading',{timeout:5000});
  const und = await page.evaluate(()=>({ cm:JSON.parse(localStorage.getItem('user:commem')), fav:localStorage.getItem('user:prFav') }));
  check('Replace makes the lists and prayer records match the backup; Undo puts back what was here', rep.cm.living.map(x=>x.name).join('|')==='Xenia Testname' && rep.fav==='["psalm-50"]' && rep.rd.lead==='relaxed' &&
    und.cm.living.map(x=>x.name).join('|')==='Paisios Testname|Xenia Testname' && und.fav==='["jesus-prayer"]');
  await ctx.close();

  // 15i. every prayer screen fits phones (Galaxy Fold cover and inner), tablet and desktop, light and dark
  for(const vp of [[344,882,'Fold cover'],[690,829,'Fold inner'],[768,1024,'tablet'],[1280,800,'desktop']]){
    ctx = await browser.newContext({ viewport:{width:vp[0],height:vp[1]}, colorScheme: vp[0]===344 ? 'dark' : 'light' }); page = await ctx.newPage(); await mockApi(page, MOCK);
    await page.addInitScript(()=>{ localStorage.setItem('user:commem', JSON.stringify({living:[{name:'Konstantinos Alexandropoulos-Testname', note:'a long note for the test of narrow screens'}], departed:[]})); });
    await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:5000});
    await tab(page,'prayer'); await page.waitForSelector('#prCats1 .lrow');
    const over = [];
    const ov = async label => { const o=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth); if(o>0) over.push(label+':'+o); };
    await ov('library');
    for(const [cat, entry] of [['daily','morning-prayers'],['communion','communion-canons'],['daily','small-compline'],['canons','akathist-joy'],['needs','commem-lists']]){
      await clk(page, `#prCats1 .lrow[data-cat="${cat}"]`); await page.waitForSelector('#prPage .prrow'); await ov(cat);
      await clk(page, `#prPage .prrow[data-entry="${entry}"]`); await page.waitForTimeout(250); await ov(entry);
      await page.goBack(); await page.waitForTimeout(120); await page.goBack(); await page.waitForTimeout(120);
    }
    await clk(page, '#prCats2 .lrow[data-cat="external"]'); await page.waitForTimeout(150); await ov('external'); await page.goBack(); await page.waitForTimeout(120);
    await clk(page, '#prCats1 .lrow[data-cat="daily"]'); await clk(page, '#prPage .prrow[data-entry="psalm-50"]'); await page.waitForSelector('#prReader:not([hidden]) .prv');
    const rov = await page.evaluate(()=>{ const r=document.getElementById('prReader'); return { o:r.scrollWidth - r.clientWidth, col:document.getElementById('prText').getBoundingClientRect().width }; });
    if(rov.o>0) over.push('reader:'+rov.o);
    check(`prayer book on ${vp[2]} ${vp[0]}×${vp[1]}${vp[0]===344?' (dark)':''}: library, sections, prayers, lists and reader fit without sideways scrolling; the reading column stays readable`, over.length===0 && rov.col<=680 || console.log(over, rov));
    await ctx.close();
  }

  // 15j. the review copy keeps its own saved data
  const PV = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-pv-')); execSync(`python3 "${path.join(DIR,'tools','make_preview.py')}" "${path.join(PV,'preview')}"`);
  const PVPORT = 8097, pvBase = `http://localhost:${PVPORT}/daily-readings/`;
  const pvServer = await serve(PVPORT, [['/daily-readings/preview/', path.join(PV,'preview')], ['/daily-readings/', DIR]]);
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage(); await mockApi(page, MOCK);
  const liveSeed = { 'pref:theme':'light', 'user:bookmarks':JSON.stringify([{b:43,c:3,v:16,s:'For God',t:1}]), 'user:commem':JSON.stringify({living:[{name:'Live Testname',note:''}],departed:[]}),
    [dayKey(addDays(t0,-40))]: JSON.stringify({t:1, data:MOCK}) };
  await page.goto(pvBase+'packages.json',{waitUntil:'domcontentloaded'}).catch(()=>{});     // the website, without running either app
  await page.evaluate(s=>{ localStorage.clear(); for(const k in s) localStorage.setItem(k,s[k]); }, liveSeed);
  await page.goto(pvBase+'preview/',{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  await page.evaluate(()=>{ localStorage.setItem('dr-preview:pref:theme','dark'); });
  await clk(page, '.tab[data-tab="prayer"]'); await page.waitForSelector('#prCats1 .lrow');
  await clk(page, '#prCats1 .lrow[data-cat="needs"]'); await clk(page, '#prPage .prrow[data-entry="commem-lists"]'); await page.waitForSelector('#cmAdd');
  const pvFirst = await page.$$eval('#cmList .cmname', n=>n.map(x=>x.textContent).join('|'));
  await page.fill('#cmName','Preview Testname'); await clk(page, '#cmAddBtn'); await page.waitForTimeout(100);
  await clk(page, '.tab[data-tab="calendar"]');         // version 38: a meal plan made in the review copy
  await page.evaluate(()=>{ const t=new Date(); window.__selectDay(new Date(t.getFullYear(), t.getMonth(), t.getDate()+2)); });
  await clk(page, '#mealHead'); await page.fill('#mealD','Preview supper'); await clk(page, '#dpDate'); await page.waitForTimeout(500);
  await page.waitForTimeout(4800);                       // housekeeping runs 5 seconds after opening
  const pv = await page.evaluate(k=>{ const all={}; for(let i=0;i<localStorage.length;i++){ const key=localStorage.key(i); all[key]=localStorage.getItem(key); } return { all, old:all[k] }; }, dayKey(addDays(t0,-40)));
  const liveKeysSame = Object.keys(liveSeed).every(k=>pv.all[k]===liveSeed[k]);
  const pvOwn = Object.keys(pv.all).filter(k=>!(k in liveSeed));
  check('review copy: starts with a copy of the live app’s records, then keeps everything under its own “dr-preview:” keys', /Live Testname/.test(pvFirst) &&
    JSON.parse(pv.all['dr-preview:user:commem']).living.map(x=>x.name).join('|')==='Live Testname|Preview Testname' && pvOwn.every(k=>k.indexOf('dr-preview:')===0) || console.log(pvOwn));
  check('review copy: never changes or clears the live app’s data (settings, records, names, saved days)', liveKeysSame && JSON.parse(pv.all['user:commem']).living.length===1 && pv.old===liveSeed[dayKey(addDays(t0,-40))]);
  check('v38 review copy: a meal plan made there is kept under its own “dr-preview:” key; the live app has none', /Preview supper/.test(pv.all['dr-preview:user:meals']||'') && !('user:meals' in pv.all));
  await page.goto(pvBase,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  const live2 = await page.evaluate(()=>({ theme:document.documentElement.getAttribute('data-theme'), names:JSON.parse(localStorage.getItem('user:commem')).living.length }));
  check('the live app afterwards: its own theme and its own one name, untouched by the review copy', live2.theme==='light' && live2.names===1);
  await ctx.close(); await new Promise(r=>pvServer.close(r)); fs.rmSync(PV,{recursive:true,force:true});

  // ================= 16. VERSION 38 — the core experience and the fasting planner =================
  // Fixed dates are set with the browser clock, so the layout and the plans are tested on known days.
  const D38 = (y,m,d,h) => new Date(y, m, d, h||9, 0, 0);
  const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  async function open38(opts, seed, when){
    ctx = await browser.newContext(Object.assign({ viewport:{width:390,height:844}, deviceScaleFactor:1, serviceWorkers:'block' }, opts||{}));
    page = await ctx.newPage();
    page.on('pageerror', e=>pageErrors.push('v38: '+e.message));
    await page.clock.setFixedTime(when || D38(2026,11,16));        // Wednesday 16 Dec 2026: a strict day in the Nativity Fast
    if(seed) await page.addInitScript(s=>{ if(!localStorage.getItem('__seeded')){ for(const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('__seeded','1'); } }, seed);
    await page.addInitScript(()=>{ navigator.share = (o)=>{ window.__shared=o; return Promise.resolve(); };
      Object.defineProperty(navigator,'clipboard',{value:{writeText:v=>{window.__copied=v;return Promise.resolve();}},configurable:true}); });
    await mockApi(page, MOCK);
    await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  }

  // 16a. Today, compact: the Epistle and Gospel on the first screen of a standard phone and the Galaxy Fold cover screen
  const reach = [];
  for(const [w,h,label,scheme] of [[390,844,'standard phone','light'],[344,882,'Galaxy Fold cover screen','dark'],[360,780,'smaller Android phone','light']]){
    await open38({ viewport:{width:w,height:h}, colorScheme:scheme });
    const pos = await page.evaluate(()=>{ const hs=[...document.querySelectorAll('#readings .reading .head')], tb=document.getElementById('tabs').getBoundingClientRect().top;
      return { ep:Math.round(hs[0].getBoundingClientRect().bottom), go:Math.round(hs[1].getBoundingClientRect().bottom), tabs:Math.round(tb),
        card:Math.round(document.getElementById('dayCard').getBoundingClientRect().height), over:document.documentElement.scrollWidth-window.innerWidth,
        src:hs.map(x=>x.querySelector('.src').textContent).join('|'), txt:document.getElementById('fastText').textContent }; });
    reach.push(label+': card '+pos.card+'px, Epistle heading ends '+pos.ep+', Gospel '+pos.go+', tab bar '+pos.tabs);
    if(w!==360) check(`v38 Today on a ${label} ${w}×${h}${scheme==='dark'?' (dark)':''}: the Epistle’s and the Gospel’s headings are on the first screen, above the tab bar, with no sideways scrolling`,
      pos.ep<pos.tabs && pos.go<pos.tabs && pos.over<=0 && pos.src==='Epistle|Gospel — Apostles' || console.log(pos));
    else check(`v38 Today on a ${label} ${w}×${h}: the Epistle’s heading is on the first screen and the Gospel’s starts on it (the longest fasting line, the source calendar’s second line, a two-line feast)`,
      pos.ep<pos.tabs && pos.go-68<pos.tabs && pos.over<=0 || console.log(pos));
    if(w===390){
      const card = await page.evaluate(()=>{ const q=s=>document.querySelector(s), r=s=>q(s).getBoundingClientRect().top;
        return { order: r('#date')<r('#tdSeason') && r('#tdSeason')<r('#summary') && r('#summary')<r('#fastWrap') && r('#fastWrap')<r('#readings'),
          wd:q('#date .wd').textContent, os:q('#altdate').textContent, season:q('#tdSeason').textContent, lit:q('#litText').textContent,
          code:q('#fastDot').textContent, txt:q('#fastText').textContent, exc:q('#fastExc').textContent, note:q('#fastNote').textContent,
          week:!!q('#fastMore #fastWeek'), cal:!!q('#fastMore #calBtn'), share:!!q('#fastMore #shareBtn'), ret:q('#today').classList.contains('hidden'),
          closed:q('#fastMore').classList.contains('hidden') && q('#fastInfoBtn').getAttribute('aria-expanded')==='false' && q('#fastInfoBtn').getAttribute('aria-controls')==='fastMore' }; });
      check('v39 the day, in order: the civil and Old Style dates, the season and feast, then the fast in one line (code S, in words); its details — the season, the general-rule note, this week, the calendar, sharing — open from (i), closed at first',
        card.order && card.wd==='Wednesday' && /^3 December, Old Style/.test(card.os.replace(/ /g,' ')) && /^Nativity Fast — Day 19 of 40$/.test(card.season) && card.lit==='Red' &&
        card.code==='S' && card.txt==='Strict fast — no meat, dairy, eggs, fish, wine or oil' && card.exc==='Nativity Fast' && /spiritual father/.test(card.note) &&
        card.week && card.cal && card.share && card.ret && card.closed || console.log(card));
    }
    await ctx.close();
  }
  console.log('  v38 first screen — '+reach.join(' · '));

  // 16b. Fasting in plain English, from the one engine, for every day of 2026 and 2027
  await open38();
  const eng = await page.evaluate(()=>{
    const out={ bad:[], labels:{}, perYear:{}, complete:[] }, FC=window.__FAST_CAT;
    for(let d=new Date(2026,0,1); d<=new Date(2027,11,31); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)){
      const r=window.__fastRule(d), fi=window.__fastInfo(d);
      if(fi.lv!==r.lv || !FC[fi.lv] || fi.code!==FC[fi.lv].code || !fi.label) out.bad.push(d.toDateString());
      out.labels[fi.label]=(out.labels[fi.label]||0)+1;
      if(fi.label==='Complete fast — no food') out.complete.push(d.toDateString()+' '+fi.lv+' '+fi.code+(fi.cal ? '' : ' (not from the printed calendar)'));
      const y=d.getFullYear(); out.perYear[y]=out.perYear[y]||{}; out.perYear[y][fi.lv]=(out.perYear[y][fi.lv]||0)+1;
    }
    const L=(y,m,dd)=>{ const fi=window.__fastInfo(new Date(y,m,dd)); return fi.code+' | '+window.__fastLine(fi); };
    out.samples={ nicholas:L(2026,11,19), tue:L(2026,11,15), kazan:L(2026,10,4), gsat:L(2026,3,11), lazarus:L(2026,3,4), cheese:L(2026,1,18), bright:L(2026,3,15),
      paschal:L(2026,4,13), plain:L(2026,6,28), beheading:L(2026,8,11), eve:L(2026,0,6), late:L(2027,0,2), lentSun:L(2026,2,22) };
    return out; });
  const LBL = ['Strict fast — no meat, dairy, eggs, fish, wine or oil','Wine permitted, without oil','Wine and oil permitted','Caviar, wine and oil permitted',
               'Fish, wine and oil permitted','Cheesefare — no meat; dairy, eggs and fish permitted','No fast','Fast-free'];
  // Since the St. Innocent Liturgical Calendar's fast is shown from 14 Jan 2027 (section 18), a ninth form appears on the
  // four days that calendar gives a complete fast, and nowhere else; and 2027 has wine without oil twice, as it prints.
  check('v38 fasting words: every day of 2026–2027 takes its level, code and words from the one engine, in the eight plain-English forms — and “Complete fast — no food” only on the four days the printed calendar gives one (Clean Monday, Tuesday and Thursday; Great Friday 2027)',
    eng.bad.length===0 && Object.keys(eng.labels).every(l=>LBL.includes(l) || l==='Complete fast — no food') && LBL.every(l=>eng.labels[l]>0) &&
    eng.complete.join('|')==='Mon Mar 15 2027 strict S|Tue Mar 16 2027 strict S|Thu Mar 18 2027 strict S|Fri Apr 30 2027 strict S' || console.log(eng.bad.slice(0,5), eng.labels, eng.complete));
  check('v38 fasting words keep the distinctions: caviar only on Lazarus Saturday; wine without oil only on Great Saturday in 2026, and in 2027 also on Friday 16 April, as the printed calendar gives; Cheesefare seven days',
    [2026,2027].every(y=>eng.perYear[y].caviar===1 && eng.perYear[y].meat===7) && eng.perYear[2026].wine===1 && eng.perYear[2027].wine===2 || console.log(eng.perYear));
  const S38 = eng.samples;
  check('v38 the reason for an allowance is given: St Nicholas, the Kazan Icon (vigil), Tuesday in the Nativity Fast, the weekend in Lent',
    S38.nicholas==='F | Fish, wine and oil permitted (no meat, dairy or eggs) — Nativity Fast, for St Nicholas the Wonderworker' &&
    S38.kazan==='F | Fish, wine and oil permitted (no meat, dairy or eggs) — Wednesday fast, for the Kazan Icon of the Mother of God (ROCOR: kept with a vigil)' &&
    S38.tue==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Nativity Fast, eased on Tuesdays and Thursdays' &&
    S38.lentSun==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Great Lent, eased at the weekend' || console.log(S38));
  check('v38 the appointed days in words: Great Saturday (wine, no oil), Lazarus Saturday (caviar), Cheesefare, a fast-free Wednesday, a Paschal Wednesday',
    S38.gsat==='W | Wine permitted, without oil (no meat, dairy, eggs, fish or oil) — Holy Week, Great Saturday' &&
    S38.lazarus==='C | Caviar, wine and oil permitted (no meat, dairy, eggs or fish) — Lazarus Saturday' &&
    S38.cheese==='D | Cheesefare — no meat; dairy, eggs and fish permitted — Cheesefare Week' &&
    S38.bright===' | Fast-free — Bright Week, no fast, even on a Wednesday' &&
    S38.paschal==='F | Fish, wine and oil permitted (no meat, dairy or eggs) — Wednesday fast, eased in the Paschal season' || console.log(S38));
  check('v38 single fast days and the end of the Nativity Fast in words: the Beheading, the Eve of the Nativity, no fish after 20 December (Old Style)',
    S38.beheading==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Beheading of St John the Baptist, kept as a fast day' &&
    S38.eve==='S | Strict fast — no meat, dairy, eggs, fish, wine or oil — Eve of the Nativity of Christ (practice varies)' &&      // v39: weekday Eves are marked
    S38.late==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Nativity Fast, for St Ignatius the God-bearer · St John of Kronstadt' && S38.plain===' | No fast' || console.log(S38));

  // 16c. The same fast everywhere: Today, the month, the week, the day panel and the shared text
  await tab(page,'calendar');
  const views = await page.evaluate(()=>{
    const bad=[];
    for(let m=0;m<24;m++){
      const first=new Date(2026, m, 1); window.__selectDay(first);
      document.querySelectorAll('#calGrid .cd:not(.om)').forEach(c=>{
        const d=new Date(first.getFullYear(), first.getMonth(), +c.querySelector('.n').textContent), fi=window.__fastInfo(d);
        const lv=(c.className.match(/lv-(\w+)/)||[])[1], code=(c.querySelector('.fc')||{}).textContent||'';
        if(lv!==fi.lv || code!==fi.code || c.getAttribute('aria-label').indexOf(fi.label)<0) bad.push('month '+d.toDateString());
      });
    }
    document.querySelector('#calSeg button[data-pane="week"]').click();
    for(let w=0;w<105;w++){
      const mon=new Date(2026, 0, 5+7*w); window.__selectDay(mon);
      document.querySelectorAll('#wkRows .wrow').forEach((r,i)=>{
        const d=new Date(mon.getFullYear(), mon.getMonth(), mon.getDate()+i), fi=window.__fastInfo(d);
        const lv=(r.className.match(/lv-(\w+)/)||[])[1], code=r.querySelector('.sw').textContent, wl=r.querySelector('.wl').textContent;
        if(lv!==fi.lv || code!==fi.code || wl!==(fi.lv==='free' ? fi.label : fi.short) || r.querySelector('.wmain').getAttribute('aria-label').indexOf(window.__fastLine(fi))<0) bad.push('week '+d.toDateString());
      });
    }
    const sel=new Date(2026,11,19); window.__selectDay(sel);
    const fi=window.__fastInfo(sel), panel={ pill:document.getElementById('dpPill').textContent, code:document.getElementById('dpCode').textContent, why:document.getElementById('dpWhy').textContent };
    const txt=window.__schedText('week');
    const lines=[0,1,2,3,4,5,6].map(i=>{ const d=new Date(2026,11,14+i); return window.__fastLine(window.__fastInfo(d)); });
    return { bad, panel, fi:{label:fi.label, code:fi.code, why:[fi.excl, window.__fastContext(fi)].filter(Boolean).join(' · ')}, txtOK:lines.every(l=>txt.indexOf(l)>-1) };
  });
  check('v38 the month (24 months) and the week (105 weeks) show each day’s fast exactly as the engine gives it: colour, code and words',
    views.bad.length===0 || console.log(views.bad.slice(0,6)));
  check('v38 the day panel and the shared text of a week say the same as the engine (19 Dec 2026, St Nicholas)',
    views.panel.pill===views.fi.label && views.panel.code===views.fi.code && views.panel.why===views.fi.why && views.txtOK || console.log(views));
  const todaySame = [];
  await tab(page,'today');
  for(const day of ['2026-12-19','2026-04-11','2026-04-04','2026-02-18','2026-04-15','2026-07-28','2026-11-04']){
    await setDate(page, day);
    await page.waitForFunction(dd=>{ const p=dd.split('-'); return document.querySelector('#date .dmy').textContent===new Date(+p[0],+p[1]-1,+p[2]).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'}); }, day, {timeout:5000}).catch(()=>{});
    const t = await page.evaluate(dd=>{ const p=dd.split('-'), d=new Date(+p[0],+p[1]-1,+p[2]), fi=window.__fastInfo(d);
      return { ok: document.getElementById('fastText').textContent===fi.label && document.getElementById('fastDot').textContent===fi.code &&
        document.getElementById('fastWrap').getAttribute('data-lv')===fi.lv && document.getElementById('fastExc').textContent===[fi.excl, window.__fastContext(fi)].filter(Boolean).join(' · '),
        date:document.querySelector('#date .dmy').textContent }; }, day);
    todaySame.push(t.ok);
  }
  check('v38 Today says the same as the calendar on seven test days (a saint’s allowance, Great and Lazarus Saturday, Cheesefare, Bright Week, an ordinary day, the Kazan Icon)', todaySame.every(Boolean) || console.log(todaySame));
  await ctx.close();

  // 16d. Planning meals ahead (Calendar): closed until opened, for today and the days ahead, kept apart from the fasting notes
  await open38(null, { 'user:fastlog':JSON.stringify({'2026-12-11':'k'}), 'user:fastnotes':JSON.stringify({'2026-12-11':'A quiet day'}),
                       'user:meals':JSON.stringify({'2026-12-12':{b:'Bread and olives',d:'Lentils'}}) });
  await tab(page,'calendar');
  await page.evaluate(()=>window.__selectDay(new Date(2026,11,18)));
  const m0 = await page.evaluate(()=>({ box:!document.getElementById('mealBox').classList.contains('hidden'), body:!document.getElementById('mealBody').classList.contains('hidden'),
    stat:document.getElementById('mealStat').textContent, journal:!document.getElementById('dpJournal').classList.contains('hidden') }));
  check('v38 meal plan: shown for a day ahead, closed until opened, “Nothing planned”; the fasting note (for days already lived) is not offered for that day',
    m0.box && !m0.body && m0.stat==='Nothing planned' && !m0.journal);
  await clk(page, '#mealHead');
  const m1 = await page.evaluate(()=>({ body:!document.getElementById('mealBody').classList.contains('hidden'), rule:document.getElementById('mealRule').textContent,
    labels:[...document.querySelectorAll('#mealBody .mlab')].map(l=>l.textContent).join(','), priv:document.getElementById('mealPriv').textContent }));
  check('v38 meal plan opened: Breakfast, Lunch, Dinner and Notes, with the day’s general rule beside them (Fri 18 Dec: wine and oil, for St Sabbas)',
    m1.body && m1.labels==='Breakfast,Lunch,Dinner,Notes' && /^WOWine and oil permittedNo meat, dairy, eggs or fish · Nativity Fast, for St Sabbas the Sanctified/.test(m1.rule) || console.log(m1));
  check('v38 meal plan never judges a meal: it says the app does not check what is planned, and nothing is marked as keeping or breaking the fast',
    /does not check what you plan to eat/.test(m1.priv) && !/compl|suitable|allowed meal|breaks the fast|keeps the fast/i.test(await page.textContent('#mealBox')));
  await page.fill('#mealB','Oats with water'); await page.fill('#mealL','Bean soup'); await page.fill('#mealD','Stuffed peppers'); await page.fill('#mealN','Guests at six');
  await clk(page, '#dpDate'); await page.waitForTimeout(500);
  const m2 = await page.evaluate(()=>({ meals:JSON.parse(localStorage.getItem('user:meals')), log:localStorage.getItem('user:fastlog'), notes:localStorage.getItem('user:fastnotes'),
    stat:document.getElementById('mealStat').textContent,
    cell:(()=>{ const c=[...document.querySelectorAll('#calGrid .cd:not(.om)')].find(x=>x.querySelector('.n').textContent==='18'); return { icon:!!c.querySelector('.mlk'), aria:c.getAttribute('aria-label') }; })() }));
  check('v38 a plan is saved as typed, on this device only, and marked in the month (icon and label); the fasting notes are untouched',
    JSON.stringify(m2.meals['2026-12-18'])===JSON.stringify({b:'Oats with water',l:'Bean soup',d:'Stuffed peppers',n:'Guests at six'}) && m2.meals['2026-12-12'].b==='Bread and olives' &&
    m2.log==='{"2026-12-11":"k"}' && m2.notes==='{"2026-12-11":"A quiet day"}' && m2.stat==='Breakfast · Lunch · Dinner · Notes' && m2.cell.icon && /meal plan/.test(m2.cell.aria) || console.log(m2));
  await clk(page, '#calSeg button[data-pane="week"]');
  const wk38 = await page.evaluate(()=>{ const rows=[...document.querySelectorAll('#wkRows .wrow')];
    return { n:rows.length, meal:rows[4].querySelector('.wmeal') ? rows[4].querySelector('.wmeal').textContent : '', sum:document.getElementById('wkSum').textContent,
      chips:[...document.querySelectorAll('#wkSum .wkchip')].map(c=>c.getAttribute('aria-label')).join('|'),
      mealBtn:rows[4].querySelector('.wmealbtn') ? rows[4].querySelector('.wmealbtn').textContent+' | '+rows[4].querySelector('.wmealbtn').getAttribute('aria-expanded') : '',
      mealShut:!!rows[4].querySelector('.wmeal.hidden'),
      first:rows[0].querySelector('.wd small').textContent+' '+rows[0].querySelector('.wd b').textContent, os:rows[0].querySelector('.wx small').textContent }; });
  check('v39 week planner (14–20 Dec): Monday to Sunday with civil and Old Style dates, the fast in words, a summary (codes and counts, the words in each label) with the feasts and exceptions',
    wk38.n===7 && wk38.first==='Mon 14' && /^1 December OS · Nativity Fast$/.test(wk38.os) &&
    /^This week · Nativity FastS2 daysWO2 daysF3 daysFeasts and exceptions/.test(wk38.sum) && wk38.chips==='Strict fast: 2 days|Wine & oil: 2 days|Fish, wine & oil: 3 days' &&
    /Thu, 17 Dec: Fish, wine & oil — for the Great Martyr Barbara/.test(wk38.sum) && /Sat, 19 Dec: Fish, wine & oil — for St Nicholas the Wonderworker/.test(wk38.sum) || console.log(wk38));
  await clk(page, '#wkRows .wrow:nth-child(5) .wmealbtn');
  const wkOpen = await page.evaluate(()=>{ const r=document.querySelectorAll('#wkRows .wrow')[4]; return { open:!r.querySelector('.wmeal').classList.contains('hidden'), exp:r.querySelector('.wmealbtn').getAttribute('aria-expanded') }; });
  check('v39 a day’s meal plan in the week: one short line, its details closed until tapped, then shown in place (breakfast, lunch, dinner, notes)',
    wk38.mealShut && /^Breakfast · Lunch · Dinner · Notes/.test(wk38.mealBtn) && /\| false$/.test(wk38.mealBtn) && wkOpen.open && wkOpen.exp==='true' &&
    wk38.meal==='Breakfast: Oats with waterLunch: Bean soupDinner: Stuffed peppersNotes: Guests at six' || console.log(wk38, wkOpen));
  await clk(page, '#wkMealsSw');
  const wkOff = await page.evaluate(()=>({ meals:document.querySelectorAll('#wkRows .wmeal').length, made:[...document.querySelectorAll('#wkRows .wnote')].map(x=>x.textContent).join('|'), pref:localStorage.getItem('pref:weekMeals') }));
  await clk(page, '#wkMealsSw');
  check('v38 the week’s meal plans can be hidden (each planned day then says only “Meal plan made”), and the choice is remembered', wkOff.meals===0 && /Meal plan made/.test(wkOff.made) && wkOff.pref==='0');
  // a past day: its plan can be seen, copied or cleared, not edited; a past day without a plan offers none
  await clk(page, '#calSeg button[data-pane="month"]');
  await page.evaluate(()=>window.__selectDay(new Date(2026,11,12)));
  const past = await page.evaluate(()=>({ box:!document.getElementById('mealBox').classList.contains('hidden'), stat:document.getElementById('mealStat').textContent,
    dis:[...document.querySelectorAll('#mealBody .minp')].every(i=>i.disabled), val:document.getElementById('mealB').value, copy:!document.getElementById('mealCopy').disabled, journal:!document.getElementById('dpJournal').classList.contains('hidden') }));
  await page.evaluate(()=>window.__selectDay(new Date(2026,11,10)));
  const pastNone = await page.evaluate(()=>!document.getElementById('mealBox').classList.contains('hidden'));
  check('v38 a past day: its plan shows (“Planned: …”), cannot be edited, can be copied; the fasting note is offered there; a past day with no plan offers no planner',
    past.box && past.stat==='Planned: Breakfast · Dinner' && past.dis && past.val==='Bread and olives' && past.copy && past.journal && !pastNone || console.log(past, pastNone));

  // 16e. Copying a plan to another day, and repeating it on several, with each day's rule shown
  await page.evaluate(()=>window.__selectDay(new Date(2026,11,18)));
  await clk(page, '#mealCopy'); await page.waitForSelector('#mealPickSheet:not(.hidden)');
  const pk0 = await page.evaluate(()=>{ const c=k=>document.querySelector('#mpGrid .cd[data-day="'+k+'"]');
    return { src:c('2026-12-18').disabled, past:c('2026-12-15').disabled, today:c('2026-12-16').disabled, code:c('2026-12-23').querySelector('.fc').textContent, go:document.getElementById('mpGo').disabled }; });
  await clk(page, '#mpGrid .cd[data-day="2026-12-23"]');
  const pk1 = await page.evaluate(()=>({ sel:document.getElementById('mpSel').textContent, go:document.getElementById('mpGo').textContent, conflict:!document.getElementById('mpConflict').classList.contains('hidden') }));
  check('v38 copy: the plan’s own day and past days cannot be chosen; each day shows its code; the chosen day’s rule is given in words, with a note that it is stricter than the plan’s day',
    pk0.src && pk0.past && !pk0.today && pk0.code==='S' && pk0.go && pk1.sel==='SWed, 23 Dec — Strict fast — no meat, dairy, eggs, fish, wine or oilA stricter rule than Fri, 18 Dec (wine & oil)' &&
    pk1.go==='Copy to Wed, 23 Dec' && !pk1.conflict || console.log(pk0, pk1));
  await clk(page, '#mpGo'); await page.waitForTimeout(300);
  const cp = await page.evaluate(()=>({ m:JSON.parse(localStorage.getItem('user:meals')), toast:document.getElementById('toast').textContent, sheet:!document.getElementById('mealPickSheet').classList.contains('hidden') }));
  check('v38 copy: the plan is copied exactly to that day, and nothing else changes', JSON.stringify(cp.m['2026-12-23'])===JSON.stringify(cp.m['2026-12-18']) && Object.keys(cp.m).length===3 && cp.toast==='Plan copied to 1 day' && !cp.sheet || console.log(cp));
  // a different plan on 23 Dec, then repeat 18 Dec's on 20, 23 and 25 Dec, keeping the plans already there
  await page.evaluate(()=>{ const m=JSON.parse(localStorage.getItem('user:meals')); m['2026-12-23']={d:'Soup only'}; localStorage.setItem('user:meals', JSON.stringify(m)); window.__selectDay(new Date(2026,11,18)); });
  await clk(page, '#mealRepeat'); await page.waitForSelector('#mealPickSheet:not(.hidden)');
  for(const k of ['2026-12-20','2026-12-23','2026-12-25']) await clk(page, `#mpGrid .cd[data-day="${k}"]`);
  const rp0 = await page.evaluate(()=>({ n:document.querySelectorAll('#mpSel .mps').length, conflict:!document.getElementById('mpConflict').classList.contains('hidden'), go:document.getElementById('mpGo').textContent,
    has:document.getElementById('mpSel').textContent }));
  await clk(page, '#mpConflict .opt[data-mode="keep"]'); await clk(page, '#mpGo'); await page.waitForTimeout(300);
  const rp1 = await page.evaluate(()=>({ m:JSON.parse(localStorage.getItem('user:meals')), toast:document.getElementById('toast').textContent }));
  check('v38 repeat: several days chosen; a day that already has a plan is pointed out and the reader chooses to keep it or replace it',
    rp0.n===3 && rp0.conflict && rp0.go==='Repeat on 3 days' && /Already has a plan/.test(rp0.has) || console.log(rp0));
  check('v38 repeat, keeping existing plans: 20 and 25 Dec get the plan, 23 Dec keeps its own', JSON.stringify(rp1.m['2026-12-20'])===JSON.stringify(rp1.m['2026-12-18']) &&
    JSON.stringify(rp1.m['2026-12-25'])===JSON.stringify(rp1.m['2026-12-18']) && rp1.m['2026-12-23'].d==='Soup only' && rp1.toast==='Plan copied to 2 days · 1 kept their own' || console.log(rp1));
  // version 39: plans already there are kept unless the reader chooses to replace them
  await clk(page, '#mealRepeat'); await clk(page, '#mpGrid .cd[data-day="2026-12-23"]');
  const rpDef = await page.evaluate(()=>({ shown:!document.getElementById('mpConflict').classList.contains('hidden'), first:document.querySelector('#mpConflict .opt').getAttribute('data-mode'),
    active:[...document.querySelectorAll('#mpConflict .opt.active')].map(o=>o.getAttribute('data-mode')).join(',') }));
  await clk(page, '#mpGo'); await page.waitForTimeout(250);
  const rpKeep = await page.evaluate(()=>({ m:JSON.parse(localStorage.getItem('user:meals'))['2026-12-23'], toast:document.getElementById('toast').textContent }));
  check('v39 repeat: “Keep the plans already there” comes first and is chosen; left as it is, 23 Dec keeps its own plan and the app says nothing changed',
    rpDef.shown && rpDef.first==='keep' && rpDef.active==='keep' && JSON.stringify(rpKeep.m)==='{"d":"Soup only"}' && rpKeep.toast==='Nothing changed — those days keep their plans' || console.log(rpDef, rpKeep));
  await clk(page, '#mealRepeat'); await clk(page, '#mpGrid .cd[data-day="2026-12-23"]'); await clk(page, '#mpConflict .opt[data-mode="replace"]'); await clk(page, '#mpGo'); await page.waitForTimeout(200);
  check('v39 repeat, replacing only when chosen: with “Replace them” chosen, 23 Dec now has the plan', JSON.stringify((await page.evaluate(()=>JSON.parse(localStorage.getItem('user:meals'))))['2026-12-23'])===JSON.stringify(rp1.m['2026-12-18']));
  // clearing asks a second time
  await page.evaluate(()=>window.__selectDay(new Date(2026,11,25)));
  await clk(page, '#mealClear');
  const cl0 = await page.evaluate(()=>({ txt:document.getElementById('mealClear').textContent, still:!!JSON.parse(localStorage.getItem('user:meals'))['2026-12-25'] }));
  await clk(page, '#mealClear'); await page.waitForTimeout(150);
  const cl1 = await page.evaluate(()=>({ gone:!JSON.parse(localStorage.getItem('user:meals'))['2026-12-25'], stat:document.getElementById('mealStat').textContent, others:Object.keys(JSON.parse(localStorage.getItem('user:meals'))).length }));
  check('v38 clear: the first tap asks again (“Tap again to clear”), the second clears that day only', cl0.txt==='Tap again to clear' && cl0.still && cl1.gone && cl1.stat==='Nothing planned' && cl1.others===4 || console.log(cl0, cl1));

  // 16f. Sharing and printing a week or a month
  await page.evaluate(()=>window.__selectDay(new Date(2026,11,16)));
  await clk(page, '#calSeg button[data-pane="week"]');
  await clk(page, '#weekShare'); await page.waitForSelector('#calShareSheet:not(.hidden)');
  const sh0 = await page.evaluate(()=>({ meals:document.getElementById('csMeals').getAttribute('aria-checked'), sub:document.getElementById('csMealsSub').textContent }));
  await clk(page, '#csText'); await page.waitForTimeout(200);
  const txtNo = await page.evaluate(()=>(window.__shared||{}).text||'');
  await clk(page, '#weekShare'); await clk(page, '#csMeals'); await clk(page, '#csText'); await page.waitForTimeout(200);
  const txtYes = await page.evaluate(()=>(window.__shared||{}).text||'');
  await clk(page, '#weekShare');
  const sh1 = await page.evaluate(()=>document.getElementById('csMeals').getAttribute('aria-checked'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  check('v38 sharing a week: meal plans are left out unless chosen, every time the sheet opens', sh0.meals==='false' && /Your plans for 2 days are private/.test(sh0.sub) && sh1==='false' || console.log(sh0, sh1));
  check('v38 shared text: the calendar it follows, civil and Old Style dates, each day’s rule in words, and that it is the general rule — not a personal one',
    /^☦ Fasting calendar — Week of 14 December – 20 December 2026\nROCOR · Traditional Julian \(Old\) Calendar\n/.test(txtNo) && /Wed, 16 Dec \(3 December OS\) — Strict fast — no meat, dairy, eggs, fish, wine or oil — Nativity Fast/.test(txtNo) &&
    /The Church’s general rule \(Typikon\), as kept in ROCOR — not a personal rule\. Follow your spiritual father’s guidance\./.test(txtNo) && !/Breakfast|Oats/.test(txtNo) || console.log(txtNo));
  check('v38 shared text with meal plans chosen: the plans appear under their days', /Fri, 18 Dec \(5 December OS\)[^\n]*\n   Breakfast: Oats with water\n   Lunch: Bean soup\n   Dinner: Stuffed peppers\n   Notes: Guests at six/.test(txtYes) || console.log(txtYes));
  const imgs = await page.evaluate(()=>{ const a=window.__schedImage('week',false), b=window.__schedImage('month',true); return { a:[a.width,a.height], b:[b.width,b.height] }; });
  check('v38 the week and the month as images (1080 wide, as tall as their content)', imgs.a[0]===1080 && imgs.a[1]>1400 && imgs.b[0]===1080 && imgs.b[1]>1600 || console.log(imgs));
  await page.evaluate(()=>{ window.print=()=>{ window.__printed=(window.__printed||0)+1; }; });
  await clk(page, '#weekShare'); await clk(page, '#csPrint'); await page.waitForTimeout(600);
  const pr0 = await page.evaluate(()=>({ n:window.__printed, rows:document.querySelectorAll('#printArea tbody tr').length, th:[...document.querySelectorAll('#printArea th')].map(t=>t.textContent).join('|'),
    codes:[...document.querySelectorAll('#printArea .pcode')].map(c=>c.textContent).join(''), text:document.getElementById('printArea').textContent, screen:getComputedStyle(document.getElementById('printArea')).display }));
  await page.emulateMedia({media:'print'});
  const prM = await page.evaluate(()=>({ area:getComputedStyle(document.getElementById('printArea')).display, shell:getComputedStyle(document.querySelector('.shell')).display, tabs:getComputedStyle(document.getElementById('tabs')).display }));
  await page.emulateMedia({media:'screen'});
  check('v38 print: a plain table of the week (date, Old Style, the rule with its code, the reason), the key and the general-rule note; meal plans left out',
    pr0.n===1 && pr0.rows===7 && pr0.th==='Date|Old Style|Fasting — the general rule|Feast or reason' && pr0.codes==='SWOSFWOFF' && /Key: S strict fast/.test(pr0.text) && /not a personal rule/.test(pr0.text) && !/Oats/.test(pr0.text) || console.log(pr0));
  check('v38 print layout: only the printed page is printed (the app, its tabs and sheets are hidden), and it is invisible on screen', prM.area==='block' && prM.shell==='none' && prM.tabs==='none' && pr0.screen==='none' || console.log(prM, pr0.screen));
  await clk(page, '#calSeg button[data-pane="month"]');
  await clk(page, '#monthShare'); await clk(page, '#csMeals'); await clk(page, '#csPrint'); await page.waitForTimeout(600);
  const pr1 = await page.evaluate(()=>({ rows:document.querySelectorAll('#printArea tbody tr').length, th:[...document.querySelectorAll('#printArea th')].map(t=>t.textContent).pop(), h:document.querySelector('#printArea h1').textContent, text:document.getElementById('printArea').textContent }));
  check('v38 print a month with meal plans chosen: all 31 days of December 2026, with a meal-plan column', pr1.rows===31 && pr1.th==='Meal plan' && pr1.h==='Fasting calendar — December 2026' && /Breakfast: Oats with water/.test(pr1.text) || console.log(pr1));
  // the month: legend, today, fasting periods ahead
  const mon = await page.evaluate(()=>({ tod:document.querySelectorAll('#calGrid .cd.tod').length, todN:(document.querySelector('#calGrid .cd.tod .n')||{}).textContent,
    fp:[...document.querySelectorAll('#fpList .fprow')].map(r=>r.querySelector('b').textContent+' | '+[...r.querySelectorAll('small')].map(s=>s.textContent).join(' | ')),
    fpShown:!document.getElementById('fastPeriods').classList.contains('hidden') }));
  check('v39 month: today highlighted; the fasting periods ahead, one line each, with their first and last days (Nativity Fast now, then the Eve of Theophany — wine and oil, as the printed calendar gives it — Great Lent, the Apostles’ Fast)',
    mon.tod===1 && mon.todN==='16' && mon.fpShown && mon.fp.length===4 && mon.fp[0]==='Nativity Fast | 28 Nov 2026 – 6 Jan 2027 · 40 days · now, day 19 of 40' &&
    mon.fp[1]==='Eve of Theophany | Mon, 18 Jan 2027 · Wine & oil · in 33 days' && mon.fp[2]==='Great Lent & Holy Week | 15 Mar – 1 May 2027 · 48 days · in 89 days' &&
    /^Apostles’ Fast \| 28 June – 11 July 2027 · 14 days · in \d+ days$/.test(mon.fp[3]) || console.log(mon));
  await ctx.close();

  // 16g. Customise Today: existing choices are kept; prayers and resources can be moved; the prayers can come first; the readings can open by themselves
  await open38(null, { 'pref:todayHide':'["notes"]', 'pref:prShortcuts':'["small-compline"]', 'pref:theme':'light' });
  await page.waitForTimeout(400);
  const keep = await page.evaluate(()=>({ hide:localStorage.getItem('pref:todayHide'), sc:localStorage.getItem('pref:prShortcuts'), order:localStorage.getItem('pref:todayOrder'),
    auto:localStorage.getItem('pref:autoOpen'), first:localStorage.getItem('pref:prayersFirst'), open:document.querySelectorAll('#readings .reading.open').length,
    short:document.querySelectorAll('#tdShortcuts .prshort').length, shortAfter:!!(document.getElementById('readings').compareDocumentPosition(document.getElementById('tdShortcuts')) & Node.DOCUMENT_POSITION_FOLLOWING) }));
  check('v38 keeps a v37 reader’s choices as they were (hidden sections, prayer shortcuts) and writes no new setting until one is changed; the readings start closed',
    keep.hide==='["notes"]' && keep.sc==='["small-compline"]' && keep.order===null && keep.auto===null && keep.first===null && keep.open===0 && keep.short===1 && keep.shortAfter || console.log(keep));
  await clk(page, '#customiseBtn');
  for(let i=0;i<3;i++) await clk(page, '#custList .ordbtn[data-grp="hymns"][data-move="up"]');
  const mv = await page.evaluate(()=>{ const f=(a,b)=>!!(document.getElementById(a).compareDocumentPosition(document.getElementById(b)) & Node.DOCUMENT_POSITION_FOLLOWING);
    return { pref:localStorage.getItem('pref:todayOrder'), dom:f('tdHymns','tdMorning') && f('quoteCard','tdHymns'), rows:[...document.querySelectorAll('#custList .ordrow')].map(r=>r.querySelector('.ordbtn').getAttribute('data-grp')).join(','),
      upOff:document.querySelector('#custList .ordbtn[data-grp="hymns"][data-move="up"]').disabled, focus:(document.activeElement||{}).getAttribute && document.activeElement.getAttribute('data-grp') }; });
  check('v39 Customise: troparia moved to the top of “More for today” — there they now come first, still after the day’s readings, saints and Wisdom; the order is remembered',
    mv.pref==='["hymns","others","prayers","shortcuts","notes","more"]' && mv.dom && mv.rows==='hymns,others,prayers,shortcuts,notes,more' && mv.upOff && mv.focus==='hymns' || console.log(mv));
  await clk(page, '#custList .switch[data-pref="prayersFirst"]');
  const pf = await page.evaluate(()=>{ const f=(a,b)=>!!(document.getElementById(a).compareDocumentPosition(document.getElementById(b)) & Node.DOCUMENT_POSITION_FOLLOWING);
    return { pref:localStorage.getItem('pref:prayersFirst'), before:f('tdMorning','readings') && f('tdShortcuts','readings') && f('dayCard','tdMorning'), hymnsAfter:f('quoteCard','tdHymns') }; });
  await clk(page, '#custList .switch[data-pref="prayersFirst"]');
  const pf2 = await page.evaluate(()=>({ pref:localStorage.getItem('pref:prayersFirst'), after:!!(document.getElementById('readings').compareDocumentPosition(document.getElementById('tdMorning')) & Node.DOCUMENT_POSITION_FOLLOWING) }));
  check('v38 Customise: “Prayers above the readings” puts Morning and Evening Prayers and the shortcuts straight after the date card; turned off, they return below',
    pf.pref==='1' && pf.before && pf.hymnsAfter && pf2.pref==='0' && pf2.after || console.log(pf, pf2));
  await clk(page, '#custList .switch[data-pref="autoOpen"]');
  await page.goBack(); await page.waitForTimeout(150);
  await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  const ao = await page.evaluate(()=>({ open:[...document.querySelectorAll('#readings .reading')].map(r=>r.classList.contains('open')).join(','), others:document.getElementById('otherCard').classList.contains('open'),
    pref:localStorage.getItem('pref:autoOpen'), txt:document.querySelectorAll('#readings .reading.open .body .v').length }));
  check('v38 “Open the Epistle and Gospel automatically”: after reopening, both show their text at once; the other readings stay closed', ao.pref==='1' && ao.open==='true,true' && !ao.others && ao.txt===14 || console.log(ao));
  await clk(page, '#readings .reading .head');
  await clk(page, '#langSeg button[data-lang="par"]'); await page.waitForTimeout(300);
  const ao2 = await page.evaluate(()=>[...document.querySelectorAll('#readings .reading')].map(r=>r.classList.contains('open')).join(','));
  await clk(page, '#langSeg button[data-lang="en"]');
  check('v38 with that choice on, a reading the reader closes stays closed when the language changes', ao2==='false,true' || console.log(ao2));
  await ctx.close();

  // 16h. Meal plans in a backup: saved, read, merged, replaced and undone
  await open38(null, { 'user:meals':JSON.stringify({'2026-12-18':{b:'Oats'}, '2026-12-19':{d:'Fish'}}), 'user:bookmarks':JSON.stringify([{b:43,c:3,v:16,s:'For God',t:1}]) });
  const bk38 = await page.evaluate(()=>{
    const file=JSON.parse(window.__backupText());
    const long='x'.repeat(260);
    const res=window.__readBackup({format:'daily-readings-backup', version:1, data:{ meals:{ '2026-12-19':{b:'Toast',d:'Soup'}, '2026-12-24':{b:long, n:'Eve'}, 'tomorrow':{b:'x'}, '2026-12-27':{b:'   '} },
      settings:{'pref:todayOrder':['more','hymns','bogus','more'], 'pref:autoOpen':'1', 'pref:prayersFirst':'maybe'} }});
    const dev=window.__deviceData(), merged=window.__mergeData(dev, res.data);
    const v37=window.__readBackup({format:'daily-readings-backup', version:1, app:'37', data:{ bookmarks:[{b:40,c:5,v:9,s:'Blessed',t:2}] }});
    return { fileMeals:file.data.meals, about:file.about, res:{ meals:res.data.meals, bad:res.bad, order:res.data.settings['pref:todayOrder'], auto:res.data.settings['pref:autoOpen'] },
      merged:merged.meals, v37:{ ok:!v37.error, meals:v37.data.meals, merged:window.__mergeData(dev, v37.data).meals } }; });
  check('v38 backup: the meal plans are in the file, and the file says so', JSON.stringify(bk38.fileMeals)==='{"2026-12-18":{"b":"Oats"},"2026-12-19":{"d":"Fish"}}' && /meal plans/.test(bk38.about));
  check('v38 restore reads meal plans with the same care as other records: bad dates and empty plans are left out and counted, long entries cut; the new Today settings are checked',
    JSON.stringify(Object.keys(bk38.res.meals))==='["2026-12-19","2026-12-24"]' && bk38.res.meals['2026-12-24'].b.length===200 && bk38.res.bad===3 &&
    JSON.stringify(bk38.res.order)==='["more","hymns"]' && bk38.res.auto==='1' || console.log(bk38.res));
  check('v38 merge: this device’s plan for a day is kept; the backup’s other days are added', Object.keys(bk38.merged).length===3 && JSON.stringify(bk38.merged['2026-12-19'])==='{"d":"Fish"}' &&
    JSON.stringify(bk38.merged['2026-12-18'])==='{"b":"Oats"}' && bk38.merged['2026-12-24'].n==='Eve' && bk38.merged['2026-12-24'].b.length===200 || console.log(bk38.merged));
  check('v38 a backup made by version 37 (no meal plans) still restores, and merging it keeps this device’s plans', bk38.v37.ok && JSON.stringify(bk38.v37.meals)==='{}' && Object.keys(bk38.v37.merged).length===2);
  // the whole path in the interface: replace, then undo
  const bfile = path.join(os.tmpdir(), 'dr38-backup.json');
  fs.writeFileSync(bfile, JSON.stringify({format:'daily-readings-backup', version:1, created:'2026-12-01T10:00:00.000Z', app:'38', data:{ meals:{'2027-01-05':{l:'Kutia'}}, bookmarks:[] }}));
  await tab(page,'settings'); await page.setInputFiles('#restoreFile', bfile); await page.waitForSelector('#restoreSheet:not(.hidden)');
  const rsTxt = await page.textContent('#restoreBody');
  await clk(page, '#restoreBody .opt[data-mode="replace"]'); await clk(page, '#bkRestoreGo'); await clk(page, '#bkReplaceYes');
  await page.waitForFunction(()=>!!localStorage.getItem('backup:undo'),{timeout:5000}).catch(()=>{}); await page.waitForTimeout(1200); await page.waitForSelector('.reading',{timeout:8000}).catch(()=>{});
  const afterRs = await page.evaluate(()=>({ meals:localStorage.getItem('user:meals'), undo:!!localStorage.getItem('backup:undo') }));
  await tab(page,'settings'); await clk(page, '#undoBtn'); await page.waitForTimeout(1200); await page.waitForSelector('.reading',{timeout:8000}).catch(()=>{});
  const afterUndo = await page.evaluate(()=>({ meals:localStorage.getItem('user:meals'), bm:JSON.parse(localStorage.getItem('user:bookmarks')||'[]').length }));
  check('v38 restore (replace) puts the backup’s meal plans in place of this device’s, after saying how many it holds; undo brings the device’s plans back',
    /1 day of meal plans/.test(rsTxt) && afterRs.meals==='{"2027-01-05":{"l":"Kutia"}}' && afterRs.undo && afterUndo.meals==='{"2026-12-18":{"b":"Oats"},"2026-12-19":{"d":"Fish"}}' && afterUndo.bm===1 || console.log(rsTxt, afterRs, afterUndo));
  fs.rmSync(bfile, {force:true});
  await ctx.close();

  // 16i. Everything a version 37 reader saved is still there, unchanged, after version 38 has opened and tidied up
  const v37seed = { 'pref:lang':'par', 'pref:theme':'dark', 'pref:scale':'120', 'pref:gkEd':'pt', 'pref:todayHide':'["hymns"]', 'pref:reviewQuotes':'1',
    'reader:pos':'{"b":43,"c":3,"v":16}', 'user:bookmarks':'[{"b":43,"c":3,"v":16,"s":"For God so loved","t":1}]', 'user:highlights':'[{"b":45,"c":8,"v":28,"s":"And we know","t":2}]',
    'user:fastlog':'{"2026-12-01":"k","2026-12-02":"p"}', 'user:fastnotes':'{"2026-12-01":"Kept it"}', 'user:favQuotes':'["q001"]', 'user:prFav':'["psalm-50"]',
    'user:prRecent':'[{"id":"psalm-50","t":5}]', 'reader:prPos':'{"psalm-50":{"k":"0.3","t":5}}', 'pref:prReader':'{"size":3,"lead":"relaxed"}', 'pref:prShortcuts':'["small-compline"]',
    'user:commem':'{"living":[{"name":"Maria","note":""}],"departed":[{"name":"Ioann","note":"father"}]}' };
  await open38(null, v37seed);
  await page.waitForTimeout(5400);                                     // housekeeping runs five seconds after opening
  const kept38 = await page.evaluate(s=>Object.keys(s).filter(k=>localStorage.getItem(k)!==s[k]), v37seed);
  check('v38 every record and setting a v37 reader saved survives the update unchanged (settings, reading places, bookmarks, highlights, fasting notes, favourites, shortcuts, commemoration lists)',
    kept38.length===0 || console.log('changed:', kept38));
  await ctx.close();
  check('v38: no script errors in any of the version 38 sessions', pageErrors.filter(e=>/^v38:/.test(e)).length===0 || console.log(pageErrors.filter(e=>/^v38:/.test(e))));

  // ================= 17. VERSION 39 — open questions, ROCOR saints, local dates, layout, contrast, privacy and security =================
  // These are tests of the app. The ROCOR sources behind each rule are in data/rocor/registry.json and
  // docs/ROCOR-VERIFICATION.md; passing here shows that the app does what those documents say, not that they are right.
  // 17a. Days whose ROCOR practice is an open question are marked; the allowance itself is not changed
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage(); await mockApi(page, MOCK);
  page.on('pageerror', e=>pageErrors.push('v39: '+e.message));
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  // (2026–2028, so that the year whose fast is taken from the printed calendar, 14 Jan 2027 – 13 Jan 2028, lies inside it:
  // nothing is marked in that year, because the calendar's own fast is shown; the marks resume after it)
  const oq = await page.evaluate(()=>{ const out=[]; for(let d=new Date(2026,0,1); d<=new Date(2028,11,31); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)){
      const v=window.__fastInfo(d).verify; if(v) out.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' '+v.q+' '+window.__fastRule(d).lv+' '+v.label); }
    return out; });
  const OQ = ['2026-01-06 eves strict Practice varies','2026-04-07 annunciation-holy-week strict To be confirmed','2026-06-23 apostles-poly oil To be confirmed','2026-06-29 apostles-poly strict To be confirmed',
    '2026-07-02 apostles-poly oil To be confirmed','2026-07-09 apostles-poly oil To be confirmed','2026-12-10 kursk fish To be confirmed',
    '2028-01-18 eves strict Practice varies','2028-06-29 apostles-poly oil To be confirmed','2028-11-29 matthew-andrew oil To be confirmed','2028-12-13 matthew-andrew oil To be confirmed'];
  const REG = JSON.parse(fs.readFileSync(path.join(DIR,'data','rocor','registry.json'),'utf8'));
  const regDays = REG.questions.filter(q=>q.key).flatMap(q=>q.days.map(d=>d+' '+q.key)).sort().join('|');
  check('v39 the ROCOR registry (data/rocor/registry.json) lists exactly the days the app marks, under the same questions',
    regDays===oq.map(x=>x.split(' ').slice(0,2).join(' ')).sort().join('|') || console.log(regDays));
  check('v39 the ROCOR and licensing reports in docs/ are up to date with their data files (tools/registry_docs.py --check)',
    (()=>{ try{ execSync('python3 tools/registry_docs.py --check',{cwd:DIR,stdio:'pipe'}); return true; }catch(e){ return false; } })());
  check('v39 open questions: 11 days of 2026–2028 are marked “To be confirmed” or “Practice varies” (weekday Eves, St Matthew and St Andrew on a Monday or Wednesday, the Kursk Root Icon, polyeleos saints early in the week in the Apostles’ Fast, the Annunciation in Holy Week) — none of them on a day whose fast is taken from a printed calendar (6 Jan 2027; 14 Jan 2027 – 13 Jan 2028); their allowances are unchanged',
    oq.join('|')===OQ.join('|') && !oq.some(x=>x>='2027-01-14' && x<'2028-01-14') && !oq.some(x=>/^2027-01-06/.test(x)) || console.log(oq));
  await ctx.close();
  await open38(null, null, D38(2028,10,29));                // Wednesday 29 Nov 2028: St Matthew (16 Nov OS) — after the printed calendar's year
  const oq1 = await page.evaluate(()=>({ flag:document.getElementById('fastFlag').textContent, flagShown:!document.getElementById('fastFlag').classList.contains('hidden'),
    txt:document.getElementById('fastText').textContent, ver:document.getElementById('fastVerify').textContent }));
  await tab(page,'calendar'); await clk(page, '#calSeg button[data-pane="week"]');
  const oq2 = await page.evaluate(()=>{ const r=document.querySelector('#wkRows .wrow.tod'); return { wflag:(r.querySelector('.wflag')||{}).textContent||'', label:r.querySelector('.wmain').getAttribute('aria-label'), text:window.__schedText('week') }; });
  await page.evaluate(()=>window.__selectDay(new Date(2028,10,29)));
  const oq3 = await page.evaluate(()=>document.getElementById('dpFlag').textContent);
  check('v39 Wednesday 29 Nov 2028 (St Matthew): “To be confirmed” beside the fast on Today, with the reason in its details; the week, the day panel and the shared text say so too; the allowance stays wine and oil',
    oq1.flagShown && oq1.flag==='To be confirmed' && oq1.txt==='Wine and oil permitted' && /^To be confirmed: the Typikon’s instruction followed here gives wine and oil; the source calendar \(orthocal\.info\) gives fish\./.test(oq1.ver) &&
    oq2.wflag==='To be confirmed' && /^Wednesday,? 29 November — /.test(oq2.label) && /\(to be confirmed\)/.test(oq2.label) && /Wed, 29 Nov \(16 November OS\) — Wine and oil permitted[^\n]*\(to be confirmed\)/.test(oq2.text) && /^To be confirmed: /.test(oq3) || console.log(oq1, oq2, oq3));
  await ctx.close();

  // 17b. ROCOR saints the source data places wrongly or lacks (St John of Shanghai, St Tikhon, the New Martyrs).
  // The dates are in 2026: from 14 January 2027 to 13 January 2028 the saints are the printed calendar's own (section 19),
  // and these corrections to the source data are for the days outside a printed calendar's year.
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage();
  page.on('pageerror', e=>pageErrors.push('v39: '+e.message));
  const sm39 = o=>Object.assign(clone(MOCK), {stories:[], feasts:[], saints:[], service_notes:[]}, o);
  const SAINTMOCKS = {
    '2026/7/2': sm39({summary_title:'Holy Martyr Hyacinth', titles:['Thursday of the 4th week after Pentecost'], saints:['Holy Martyr Hyacinth','St John (Maximovich), Archbishop of Shanghai and San Francisco (1966) (June 19 OC)']}),
    '2026/7/4': sm39({summary_title:'Ven. Methodius of Peshnosha', titles:['Saturday of the 4th week after Pentecost'], saints:['Ven. Methodius of Peshnosha']}),
    '2026/10/22': sm39({summary_title:'Repose of St Tikhon, Patriarch of Moscow and All Russia, Confessor (1925); Holy Apostle James', titles:[], saints:['Repose of St Tikhon, Patriarch of Moscow and All Russia, Confessor (1925)','Holy Apostle James, son of Alphaeus']}),
    '2026/10/9': sm39({summary_title:'Holy Apostle and Evangelist John the Theologian', titles:[], saints:['Repose of the Holy Apostle and Evangelist John the Theologian']}),
    '2026/2/20': sm39({summary_title:'Ven. Parthenius', titles:[], saints:['Ven. Parthenius, Bishop of Lampsacus','The Synaxis of the New Martyrs of Russia']}) };
  await page.route('**orthocal.info/api/**', r=>{ const m=r.request().url().match(/julian\/(\d+\/\d+\/\d+)\//); r.fulfill({status:200, contentType:'application/json', body:JSON.stringify((m && SAINTMOCKS[m[1]]) || MOCK)}); });
  await page.route('**bolls.life/**', mockBolls);
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  const dayView39 = async isoDay => { await setDate(page, isoDay); const p=isoDay.split('-');
    const want=new Date(+p[0],+p[1]-1,+p[2]).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'});
    await page.waitForFunction(w=>!!document.querySelector('#date .dmy') && document.querySelector('#date .dmy').textContent===w, want, {timeout:5000}).catch(()=>{}); await sleep(350);
    return page.evaluate(()=>({ summary:document.getElementById('summary').textContent, li:[...document.querySelectorAll('#commemList li')].map(e=>e.textContent),
      hid:document.getElementById('commemHidden').classList.contains('hidden') ? '' : document.getElementById('commemHidden').textContent,
      note:document.getElementById('rocorNote').classList.contains('hidden') ? '' : document.getElementById('rocorNote').textContent })); };
  const sj2 = await dayView39('2026-07-02'), sj3 = await dayView39('2026-07-04'), st22 = await dayView39('2026-10-22'), st9 = await dayView39('2026-10-09'), nm20 = await dayView39('2026-02-20');
  check('v39 St John of Shanghai and San Francisco, Thursday 2 July 2026: the source’s entry without its “(June 19 OC)” tag, and a note that ROCOR keeps his feast on Saturday 4 July',
    sj2.li.includes('St John (Maximovich), Archbishop of Shanghai and San Francisco (1966)') && /on the Saturday nearest his repose: this year, Saturday 4 July\./.test(sj2.note) || console.log(sj2));
  check('v39 St John on Saturday 4 July 2026: listed (ROCOR calendar) with a note — the Saturday nearest 19 June OS, by the Synod’s rule of 1994 (Saturday 3 July in 2027)',
    sj3.li.some(x=>x==='St John (Maximovich) of Shanghai and San Francisco, the Wonderworker (1966) — kept on the Saturday nearest his repose — ROCOR calendar') && /today, the Saturday nearest his repose/.test(sj3.note) &&
    (await page.evaluate(()=>[2026,2027,2028,2029,2030].map(y=>window.__stJohnSaturday(y).toDateString()).join('|')))==='Sat Jul 04 2026|Sat Jul 03 2027|Sat Jul 01 2028|Sat Jun 30 2029|Sat Jun 29 2030' || console.log(sj3));
  check('v39 St Tikhon: the source data’s entry on 9 October Old Style (22 Oct 2026) carries a New Style date — not listed or made the headline there, and a line says why',
    st22.summary==='Holy Apostle James' && !st22.li.some(x=>/Tikhon/.test(x)) && /St Tikhon’s glorification \(9 October, New Style\)/.test(st22.hid) || console.log(st22));
  check('v39 St Tikhon’s glorification shown on its true day, 26 September Old Style (9 Oct 2026), marked as from the source data',
    st9.li.some(x=>x==='Glorification of St Tikhon, Patriarch of Moscow and All Russia, Enlightener of North America (1989) — source data, on its true date') || console.log(st9));
  check('v39 the Synaxis of the New Martyrs of Russia, put by the source data on 7 February Old Style (20 Feb 2026), is not listed there; ROCOR keeps the Sunday nearest 25 January (shown on that Sunday)',
    !nm20.li.some(x=>/New Martyrs/.test(x)) && /Sunday nearest 25 January \(Old Style\)/.test(nm20.hid) || console.log(nm20));
  await ctx.close();

  // 17c. The local date in Australia/Sydney through daylight saving and the new year; an app left open over midnight
  for(const [utc, expDay, label] of [['2026-10-03T15:30:00Z','2026/10/4','01:30 on 4 Oct 2026, half an hour before daylight saving begins'],
      ['2026-10-04T13:30:00Z','2026/10/5','00:30 on 5 Oct 2026, the first night of daylight saving'], ['2027-04-03T13:30:00Z','2027/4/4','00:30 on 4 Apr 2027, the night daylight saving ends'],
      ['2027-04-04T14:30:00Z','2027/4/5','00:30 on 5 Apr 2027, after daylight saving'], ['2026-12-31T12:59:00Z','2026/12/31','23:59 on New Year’s Eve 2026'], ['2026-12-31T13:01:00Z','2027/1/1','00:01 on New Year’s Day 2027']]){
    ctx = await browser.newContext({ viewport:{width:390,height:844}, timezoneId:'Australia/Sydney', serviceWorkers:'block' }); page = await ctx.newPage();
    const asked=[];
    await page.route('**orthocal.info/api/**', r=>{ asked.push(r.request().url()); r.fulfill({status:200, contentType:'application/json', body:JSON.stringify(MOCK)}); });
    await page.route('**bolls.life/**', mockBolls);
    await page.clock.install({ time: new Date(utc) });
    await page.goto(base,{waitUntil:'domcontentloaded'}); await page.waitForSelector('.reading',{timeout:8000});
    const sy = await page.evaluate(()=>document.getElementById('date').textContent);
    const p=expDay.split('/'), dObj=new Date(+p[0], +p[1]-1, +p[2]);
    const expTxt = dObj.toLocaleDateString('en-AU',{weekday:'long'})+' '+dObj.toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'});
    check('v39 Sydney time, '+label+': the app asks for and shows '+expTxt, asked.length>0 && asked[0].indexOf('/julian/'+expDay+'/')>-1 && sy===expTxt || console.log(label, asked[0], sy));
    await ctx.close();
  }
  ctx = await browser.newContext({ viewport:{width:390,height:844}, timezoneId:'Australia/Sydney', serviceWorkers:'block' }); page = await ctx.newPage();
  const asked39=[];
  await page.route('**orthocal.info/api/**', r=>{ asked39.push(r.request().url()); r.fulfill({status:200, contentType:'application/json', body:JSON.stringify(MOCK)}); });
  await page.route('**bolls.life/**', mockBolls);
  await page.clock.install({ time: new Date('2026-12-31T12:59:20Z') });
  await page.goto(base,{waitUntil:'domcontentloaded'}); await page.waitForSelector('.reading',{timeout:8000});
  const nyBefore = await page.$eval('#date', e=>e.textContent);
  await page.clock.fastForward(70000);
  await page.waitForFunction(()=>/1 January 2027/.test(document.getElementById('date').textContent),{timeout:5000}).catch(()=>{});
  const nyAfter = await page.$eval('#date', e=>e.textContent);
  check('v39 left open over midnight on New Year’s Eve (Sydney), the app moves on to 1 January 2027 by itself and asks for that day',
    nyBefore==='Thursday 31 December 2026' && nyAfter==='Friday 1 January 2027' && asked39.some(u=>u.indexOf('/julian/2027/1/1/')>-1) || console.log(nyBefore, nyAfter, asked39));
  const lentDays = await page.evaluate(()=>{ const bad=[]; let prev=null;
    for(let d=new Date(2027,2,15); d<=new Date(2027,3,23); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)){ const s=window.__liturgicalSeason(d); if(prev!==null && s.day!==prev+1) bad.push(d.toDateString()+' '+s.day); prev=s.day; }
    return { bad, first:window.__liturgicalSeason(new Date(2027,2,15)).name, mid:window.__liturgicalSeason(new Date(2027,3,4)).name, last:window.__liturgicalSeason(new Date(2027,3,23)).name }; });
  check('v39 Great Lent 2027 counted through the end of daylight saving (Sydney, 4 April): Day 1 of 40 on 15 March, Day 21 on 4 April, Day 40 on 23 April — none skipped or repeated',
    lentDays.bad.length===0 && lentDays.first==='Great Lent — Day 1 of 40' && lentDays.mid==='Great Lent — Day 21 of 40' && lentDays.last==='Great Lent — Day 40 of 40' || console.log(lentDays));
  await ctx.close();

  // 17d. Today on six screen sizes (automated viewport emulation in Chromium — not physical devices)
  const lay39 = [];
  for(const [w,h,label,scheme] of [[360,780,'smaller Android phone','light'],[390,844,'standard phone','dark'],[344,882,'Galaxy Fold cover screen','light'],
                                   [690,829,'Galaxy Fold inner screen','dark'],[768,1024,'tablet','light'],[1280,800,'desktop','dark']]){
    await open38({ viewport:{width:w,height:h}, colorScheme:scheme }, null, D38(2026,0,6));      // the Eve of the Nativity 2026: the longest fast line, with its flag (the Eve of 2027 is taken from the printed calendar and has none)
    const m = await page.evaluate(()=>{
      const hs=[...document.querySelectorAll('#readings .reading .head')], tb=document.getElementById('tabs').getBoundingClientRect();
      const rail = tb.top < innerHeight/2, limit = rail ? innerHeight : tb.top;
      const fs = s=>parseFloat(getComputedStyle(document.querySelector(s)).fontSize), ff = s=>getComputedStyle(document.querySelector(s)).fontFamily;
      const vis = e=>{ const r=e.getBoundingClientRect(); if(!(r.width>0 && r.height>0)) return false; for(let n=e;n;n=n.parentElement){ const cs=getComputedStyle(n); if(cs.display==='none'||cs.visibility==='hidden') return false; } return true; };
      const small = [...document.querySelectorAll('#view-today button, #view-today a[href], #view-today summary, #tabs .tab, header button')].filter(vis)
        .map(e=>{ const r=e.getBoundingClientRect(); return (e.id||e.className)+':'+Math.round(r.width)+'×'+Math.round(r.height); }).filter(x=>{ const d=x.split(':').pop().split('×'); return Math.min(+d[0],+d[1])<24; });
      return { ep:Math.round(hs[0].getBoundingClientRect().bottom), go:Math.round(hs[1].getBoundingClientRect().bottom), limit:Math.round(limit), rail, over:document.documentElement.scrollWidth-innerWidth,
        flag:!document.getElementById('fastFlag').classList.contains('hidden'), date:fs('#date'), fast:fs('#fastText'), ref:fs('#readings .reading .ref'),
        serif:/Literata/.test(ff('#readings .reading .ref')) && /Literata/.test(ff('#quoteText')), sans:!/Literata/.test(ff('.tab span')) && !/Literata/.test(ff('#fastText')), small,
        tabs:document.querySelectorAll('#tabs .tab').length, icons:[...document.querySelectorAll('#tabs .tab')].every(t=>!!t.querySelector('svg') && t.textContent.trim().length>0) }; });
    lay39.push(label+': Epistle '+m.ep+', Gospel '+m.go+', '+(m.rail ? 'screen' : 'tab bar')+' '+m.limit);
    check(`v39 Today on the ${label} ${w}×${h} (${scheme}), on the Eve of the Nativity (the longest fast line, flagged): the Epistle and Gospel headings on the first screen; no sideways scrolling; text at full size (date ${m.date}px, fast ${m.fast}px, readings ${m.ref}px); every control at least 24 px`,
      m.ep<m.limit && m.go<m.limit && m.flag && m.over<=0 && m.date>=17 && m.fast>=14 && m.ref>=16 && m.serif && m.sans && m.small.length===0 || console.log(label, m));
    check(`v39 navigation on the ${label}: five tabs, each with an icon and its name, ${w>=960 ? 'as a rail at the side' : 'in a bar along the foot of the screen'}`,
      m.tabs===5 && m.icons && (w>=960 ? m.rail : !m.rail) || console.log(label, m.tabs, m.icons, m.rail));
    await ctx.close();
  }
  console.log('  v39 first screen — '+lay39.join(' · '));

  // 17e. Contrast (WCAG 2.2): text at 4.5:1 or more on its own background, in light and dark, for the day, the readings and every fasting colour
  for(const scheme of ['light','dark']){
    ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block', colorScheme:scheme }); page = await ctx.newPage(); await mockApi(page, MOCK);
    await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
    const cr = await page.evaluate(()=>{
      const rgb=s=>{ const m=s.match(/rgba?\(([^)]+)\)/); if(!m) return null; const p=m[1].split(',').map(x=>parseFloat(x)); return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}; };
      const lum=c=>{ const f=v=>{ v/=255; return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b); };
      const blend=(fg,bg)=>({r:fg.r*fg.a+bg.r*(1-fg.a), g:fg.g*fg.a+bg.g*(1-fg.a), b:fg.b*fg.a+bg.b*(1-fg.a), a:1});
      const bodyBg=rgb(getComputedStyle(document.body).backgroundColor);
      const bgOf=e=>{ for(let n=e;n;n=n.parentElement){ const c=rgb(getComputedStyle(n).backgroundColor); if(c && c.a>0.01) return c.a<1 ? blend(c, bgOf(n.parentElement)||bodyBg) : c; } return bodyBg; };
      const ratio=e=>{ const bg=bgOf(e), fg0=rgb(getComputedStyle(e).color), fg=fg0.a<1 ? blend(fg0,bg) : fg0, a=lum(fg), b=lum(bg); return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05); };
      const out={}; const q=s=>document.querySelector(s);
      [['date','#date'],['Old Style date','#altdate'],['season','.dseason'],['headline','#summary'],['fast','#fastText'],['Scripture heading','.rh'],['reading','#readings .reading .ref'],
       ['reading source','#readings .reading .src'],['saints','.cpeek'],['saying','#quoteText'],['saying source','#quoteBy small'],['More for today','#tdMoreSub'],['tab','.tab span']].forEach(([k,s])=>{ if(q(s)) out[k]=ratio(q(s)); });
      const box=document.createElement('div'); document.body.appendChild(box);
      ['strict','wine','oil','caviar','fish','meat','free'].forEach(lv=>{
        const f=document.createElement('div'); f.className='fastline lv-'+lv; const x=document.createElement('span'); x.className='fx'; x.textContent='Text'; f.appendChild(x); box.appendChild(f); out['fast line '+lv]=ratio(x);
        const g=document.createElement('div'); g.className='calgrid'; const c=document.createElement('button'); c.className='cd lv-'+lv; const n=document.createElement('span'); n.className='n'; n.textContent='9';
        c.appendChild(n); if(lv!=='free'){ const fc=document.createElement('span'); fc.className='fc'; fc.textContent='S'; c.appendChild(fc); } g.appendChild(c); box.appendChild(g);
        out['calendar day '+lv]=ratio(n); if(lv!=='free') out['calendar code '+lv]=ratio(c.querySelector('.fc'));
        const bd=document.createElement('span'); bd.className='fbadge lv-'+lv; bd.textContent='S'; box.appendChild(bd); out['code badge '+lv]=ratio(bd);
      });
      box.remove(); return out; });
    const low = Object.keys(cr).filter(k=>cr[k]<4.5).map(k=>k+' '+cr[k].toFixed(2));
    check(`v39 contrast in ${scheme}: all ${Object.keys(cr).length} text colours checked are at least 4.5:1 (lowest ${Math.min(...Object.values(cr)).toFixed(2)}:1)`, low.length===0 || console.log(scheme, low));
    await ctx.close();
  }

  // 17f. The Scripture reader: one quiet bar; text size, bookmarks and distraction-free reading in one menu
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage(); await mockApi(page, MOCK);
  page.on('pageerror', e=>pageErrors.push('v39: '+e.message));
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  await tab(page,'scripture'); await page.waitForSelector('#rdCard .vs .v',{timeout:8000}).catch(()=>{});
  const rd0 = await page.evaluate(()=>({ menuHidden:document.getElementById('rdMenu').classList.contains('hidden'), exp:document.getElementById('rdMenuBtn').getAttribute('aria-expanded'),
    lang:!!document.getElementById('rdLangSeg').offsetParent, font:getComputedStyle(document.querySelector('#rdCard .vs .v')||document.body).fontFamily, size:parseFloat(getComputedStyle(document.querySelector('#rdCard .vs .v')||document.body).fontSize) }));
  await clk(page, '#rdMenuBtn');
  const rd1 = await page.evaluate(()=>({ open:!document.getElementById('rdMenu').classList.contains('hidden'), exp:document.getElementById('rdMenuBtn').getAttribute('aria-expanded'),
    items:['rdSizeSeg','rdSaved','rdFocus'].every(id=>!!document.getElementById(id) && !!document.getElementById(id).offsetParent) }));
  await clk(page, '#rdFocus'); await page.waitForTimeout(200);
  const rd2 = await page.evaluate(()=>({ focus:document.documentElement.classList.contains('focus'), bar:getComputedStyle(document.querySelector('.rbar')).display, menu:document.getElementById('rdMenu').classList.contains('hidden') }));
  check('v39 Scripture reader: the language switch in view, the other controls in one closed menu (text size, bookmarks and highlights, distraction-free); the text in the serif reading type at 16 px or more',
    rd0.menuHidden && rd0.exp==='false' && rd0.lang && /Literata/.test(rd0.font) && rd0.size>=16 && rd1.open && rd1.exp==='true' && rd1.items || console.log(rd0, rd1));
  check('v39 distraction-free reading from the menu: the bar and the menu are hidden', rd2.focus && rd2.bar==='none' && rd2.menu || console.log(rd2));
  await ctx.close();

  // 17g. The web app manifest (for installing to a home screen)
  const man39 = JSON.parse(fs.readFileSync(path.join(DIR,'manifest.webmanifest'),'utf8'));
  check('v39 manifest: the name “Daily Readings”, opens standalone from the app’s own address, the palette’s colours, icons at 192 and 512 px (each file present)',
    man39.name==='Daily Readings' && man39.display==='standalone' && !!man39.start_url && !!man39.theme_color && !!man39.background_color &&
    ['192x192','512x512'].every(sz=>man39.icons.some(i=>i.sizes===sz && fs.existsSync(path.join(DIR, i.src)))) || console.log(man39));

  // 17h. Privacy and security: remote content is data, never markup; one inline script, named in the Content-Security-Policy; no third parties
  const X39='<img src=x onerror="window.__xss=(window.__xss||0)+1"><script>window.__xss=99</script>';
  const HOSTILE = clone(MOCK);
  HOSTILE.summary_title='Saint '+X39; HOSTILE.titles=['Title '+X39]; HOSTILE.saints=['Martyr '+X39, {title:'Obj '+X39}]; HOSTILE.feasts=['Feast '+X39]; HOSTILE.service_notes=['Note '+X39];
  HOSTILE.stories=[{title:'Life '+X39, story:'<p>Para one '+X39+'</p><p>Two</p>'}]; HOSTILE.fast_level_desc='Fast '+X39; HOSTILE.fast_exception_desc='Exc '+X39;
  HOSTILE.readings=HOSTILE.readings.map(r=>Object.assign({}, r, {display:r.display+' '+X39, desc:'Desc '+X39, passage:(r.passage||[]).map(v=>Object.assign({},v,{content:v.content+' '+X39}))}));
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage();
  const errs39=[]; page.on('pageerror', e=>errs39.push(e.message));
  const outside=[]; page.on('request', r=>{ const u=new URL(r.url()); if(u.hostname!=='localhost' && u.hostname!=='orthocal.info') outside.push(u.hostname); });
  await page.addInitScript(()=>{ window.__csp=[]; document.addEventListener('securitypolicyviolation', e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI)); });
  await page.route('**orthocal.info/api/**', r=>r.fulfill({status:200, contentType:'application/json', body:JSON.stringify(HOSTILE)}));
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  await clk(page, '#tdMoreHead'); await clk(page, '#commemHead'); await page.evaluate(()=>document.querySelectorAll('#readings .reading .head').forEach(h=>h.click())); await page.waitForTimeout(600);
  for(const t of ['calendar','scripture','prayer','settings','today']){ await tab(page, t); await page.waitForTimeout(250); }
  const sec39 = await page.evaluate(()=>{ const s=document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    return { xss:window.__xss||0, imgs:document.querySelectorAll('#app img').length, scripts:document.querySelectorAll('script').length, shown:document.getElementById('summary').textContent.indexOf('<img')>-1,
      csp:s ? s.getAttribute('content') : '', violations:window.__csp }; });
  const pageSrc = fs.readFileSync(path.join(DIR,'index.html'),'utf8');
  const inline = [...pageSrc.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+require('crypto').createHash('sha256').update(m[1],'utf8').digest('base64')+"'");
  check('v39 remote content is shown as text: markup in the calendar data (titles, saints, readings, Lives, notes) is displayed literally, runs nothing and loads nothing',
    sec39.xss===0 && sec39.imgs===0 && sec39.scripts===1 && sec39.shown && errs39.length===0 || console.log(sec39, errs39));
  check('v39 Content-Security-Policy: only the page’s own inline script may run (named by its hash), connections only to the app itself and orthocal.info, no plug-ins or forms; nothing was blocked in a session across all five tabs',
    inline.length===1 && sec39.csp.indexOf("script-src "+inline[0]+";")>-1 && /connect-src 'self' https:\/\/orthocal\.info;/.test(sec39.csp) && /object-src 'none'/.test(sec39.csp) && /form-action 'none'/.test(sec39.csp) &&
    sec39.violations.length===0 || console.log(sec39.csp, inline, sec39.violations));
  check('v39 no third parties: across all five tabs the app contacted only itself and orthocal.info (no analytics, fonts, proxies or trackers)', outside.length===0 || console.log(outside));
  await ctx.close();
  // when orthocal.info cannot be reached, the app does not go round it through a proxy, and says so plainly
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage();
  const tried=[]; page.on('request', r=>tried.push(new URL(r.url()).hostname));
  await page.route('**orthocal.info/api/**', r=>r.abort()); await page.route('**allorigins.win/**', r=>r.abort());
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForTimeout(1500);
  const down = await page.evaluate(()=>({ banner:(document.querySelector('.banner.show')||{}).textContent||'', loading:document.querySelectorAll('.loading').length }));
  check('v39 orthocal.info unreachable: no request goes to any proxy (the allorigins.win fallback is gone); the app says it could not load the day',
    !tried.some(h=>/allorigins/.test(h)) && down.banner.length>0 || console.log(down, [...new Set(tried)]));
  await ctx.close();
  // a write the browser refuses (storage full) is reported, and the app carries on
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage(); await mockApi(page, MOCK);
  const errs39b=[]; page.on('pageerror', e=>errs39b.push(e.message));
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  await page.evaluate(()=>{ const orig=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(/user:meals/.test(k)){ const e=new Error('The quota has been exceeded.'); e.name='QuotaExceededError'; throw e; } return orig.call(this,k,v); }; });
  await tab(page,'calendar'); await page.evaluate(()=>{ const t=new Date(); window.__selectDay(new Date(t.getFullYear(), t.getMonth(), t.getDate()+2)); });
  await clk(page, '#mealHead'); await page.fill('#mealD','A test supper'); await clk(page, '#dpDate'); await page.waitForTimeout(600);
  const full = await page.evaluate(()=>({ toast:document.getElementById('toast').textContent, shown:!document.getElementById('toast').classList.contains('hidden') }));
  await tab(page,'today'); await page.waitForTimeout(200);
  check('v39 storage full: a meal plan the browser refuses to keep is reported (“could not be saved on this device”), and the app carries on without an error',
    full.shown && /could not be saved on this device/.test(full.toast) && errs39b.length===0 && (await visibleView(page))==='today' || console.log(full, errs39b));
  await ctx.close();
  // the sayings: a condensed one is never presented as an exact quotation
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage(); await mockApi(page, MOCK);
  page.on('pageerror', e=>pageErrors.push('v39: '+e.message));
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  const adq = await page.evaluate(()=>{ const orig=window.__setFathers({quotes:[{id:'q903', q:'A condensed saying.', by:'Test Father', status:'adapted', work:'Test Work', ref:'3'}]});
    const r={ text:document.getElementById('quoteText').textContent, src:(document.querySelector('#quoteBy small')||{}).textContent||'' };
    window.__setFathers({quotes:[{id:'q904', q:'An exact saying.', by:'Test Father', status:'sourced', work:'Test Work', ref:'4'}]});
    r.text2=document.getElementById('quoteText').textContent; r.src2=(document.querySelector('#quoteBy small')||{}).textContent||''; window.__setFathers(orig); return r; });
  check('v39 a condensed (adapted) saying is never shown as an exact quotation: no quotation marks, and “Adapted from …” under the saint; an exact one keeps its marks',
    adq.text==='A condensed saying.' && adq.src==='Adapted from Test Work, 3' && adq.text2==='“An exact saying.”' && adq.src2==='Test Work, 4' || console.log(adq));
  await ctx.close();
  check('v39: no script errors in any of the version 39 sessions', pageErrors.filter(e=>/^v39:/.test(e)).length===0 || console.log(pageErrors.filter(e=>/^v39:/.test(e))));

  // ================= 18. THE PRINTED CALENDAR'S FAST — St. Innocent Liturgical Calendar, 14 Jan 2027 – 13 Jan 2028 =================
  // These tests show that the app displays the table in src/js/21-fast-calendar.js day for day, words it properly, credits
  // the calendar and changes nothing outside its dates. They cannot show that the table matches the printed calendar: the
  // calendar is not in this repository (its publisher asks that it not be copied). That check was made against the calendar
  // itself and is recorded in data/rocor/registry.json (source stinnocent-2027) and docs/ROCOR-VERIFICATION.md.
  const errs18 = pageErrors.length;
  await open38(null, null, D38(2027,9,20));                  // Wednesday 20 Oct 2027: an ordinary Wednesday on which the calendar gives fish
  const CAL_PROBE = ()=>{
    const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const T=window.__CAL_FAST, LV={N:'free',F:'fish',O:'oil',K:'caviar',W:'wine',M:'meat',X:'strict',U:'strict',C:'strict'}, KIND={X:'xero',U:'nooil',C:'none'};
    const out={ tables:T.length, id:T[0].id, from:T[0].from.join('-'), title:T[0].title, codes:T[0].codes, counts:{}, bad:[], changed:[], quiet:[], outside:[] };
    for(const ch of T[0].codes) out.counts[ch]=(out.counts[ch]||0)+1;
    for(let i=0;i<T[0].codes.length;i++){
      const d=new Date(2027,0,14+i), ch=T[0].codes[i], r=window.__fastRule(d), own=window.__fastRuleOwn(d), fi=window.__fastInfo(d), c=window.__calFast(d);
      if(!c || c.id!=='sip2027' || r.cal!=='sip2027' || r.lv!==LV[ch] || (r.kind||'')!==(KIND[ch]||'') || r.own!==own.lv || (r.lv==='free')!==(r.f===0) ||
         fi.lv!==LV[ch] || fi.kind!==(KIND[ch]||'') || fi.cal!=='sip2027' || fi.calTitle!=='St. Innocent Liturgical Calendar' || fi.verify || window.__dayRule(d).lv!==LV[ch]) out.bad.push(iso(d));
      if(own.lv!==r.lv){ out.changed.push(iso(d)+' '+own.lv+'>'+r.lv); if(!fi.notable) out.quiet.push(iso(d)); }
    }
    for(let d=new Date(2020,0,1); d<=new Date(2035,11,31); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)){
      if((d>=new Date(2027,0,14) && d<=new Date(2028,0,13)) || iso(d)==='2027-01-06') continue;          // the calendar's year, and the one day from the wall calendar
      const r=window.__fastRule(d), own=window.__fastRuleOwn(d), fi=window.__fastInfo(d);
      if(window.__calFast(d) || r.cal || r.kind || fi.cal || fi.kind || fi.kindText || r.lv!==own.lv || r.f!==own.f || r.name!==own.name || r.why!==own.why || r.season!==own.season) out.outside.push(iso(d));
    }
    out.edges=[[2027,0,13],[2027,0,14],[2028,0,13],[2028,0,14]].map(a=>!!window.__calFast(new Date(a[0],a[1],a[2]))).join(',');
    { const d=new Date(2027,0,6), c=window.__calFast(d)||{}, r=window.__fastRule(d), fi=window.__fastInfo(d);            // the one day from the wall calendar
      out.wall=[Object.keys(window.__CAL_FAST_DAYS).join(','), c.id, c.title, c.lv, r.lv, window.__fastRuleOwn(d).lv, fi.verify ? 'marked' : 'unmarked', [5,7].map(n=>!!window.__calFast(new Date(2027,0,n))).join(',')].join(' | '); }
    const week=(y,m,dd)=>{ const a=[]; for(let i=0;i<7;i++) a.push(new Date(y,m,dd+i)); return a; };
    const L=(y,m,dd)=>{ const fi=window.__fastInfo(new Date(y,m,dd)); return fi.code+' | '+window.__fastLine(fi); };
    out.S={ cleanMon:L(2027,2,15), cleanWed:L(2027,2,17), cleanFri:L(2027,2,19), friNoOil:L(2027,0,29), gfri:L(2027,3,30), gsat:L(2027,4,1), fri5:L(2027,3,16), lazarus:L(2027,3,24),
      eveTheoph:L(2027,0,18), eveNat:L(2028,0,6), eveWall:L(2027,0,6), eveAfter:L(2028,0,18), eve2026:L(2026,0,6), paschalWed:L(2027,4,12), midPent:L(2027,4,26), ascension:L(2027,5,10),
      oct20:L(2027,9,20), andrew:L(2027,11,13), matthew:L(2027,10,29), transfig:L(2027,7,19), jul30:L(2027,6,30), dec7:L(2027,11,7) };
    out.noteIn=window.__fastCalNote([new Date(2027,9,18), new Date(2027,9,24)]); out.noteEdge=window.__fastCalNote([new Date(2027,0,11), new Date(2027,0,17)]);
    out.noteOut=window.__fastCalNote(week(2026,11,14))+'|'+window.__fastCalNote(week(2028,0,14));
    out.noteWall=window.__fastCalNote(week(2027,0,4)); out.noteBoth=window.__fastCalNote([new Date(2027,0,6)].concat(week(2027,0,11)));
    out.tz=Intl.DateTimeFormat().resolvedOptions().timeZone;
    return out; };
  const cal18 = await page.evaluate(CAL_PROBE);
  const CAL_SHA = 'fd29073e071531cabb517ce138aad6ebca8ee102e67e265f1e8ee25292c7ff33';      // the table as it was when checked against the calendar (14 Dec 2026)
  const cc18 = cal18.counts;
  check('printed calendar: one table (St. Innocent Liturgical Calendar 2027) of 365 days from 14 Jan 2027 to 13 Jan 2028, one letter a day — 179 no fast, 73 wine and oil, 52 xerophagy, 32 fish, 15 food without oil, 7 Cheesefare, 4 complete fast, 2 wine without oil, 1 caviar — unchanged since it was checked against the calendar',
    cal18.tables===1 && cal18.id==='sip2027' && cal18.from==='2027-0-14' && cal18.title==='St. Innocent Liturgical Calendar' && cal18.codes.length===365 && /^[NFOKWMXUC]+$/.test(cal18.codes) &&
    cc18.N===179 && cc18.O===73 && cc18.X===52 && cc18.F===32 && cc18.U===15 && cc18.M===7 && cc18.C===4 && cc18.W===2 && cc18.K===1 && cal18.edges==='false,true,true,false' &&
    require('crypto').createHash('sha256').update(cal18.codes).digest('hex')===CAL_SHA || console.log(cal18.id, cal18.from, cal18.codes.length, cc18, cal18.edges));
  check('printed calendar: on every one of the 365 days the app shows the table’s fast and its kind of strict fast, in the engine, the words and the colour category, with no open-question mark',
    cal18.bad.length===0 || console.log(cal18.bad.slice(0,10)));
  check('printed calendar: outside those dates nothing is changed — every day of 2020–2035 before and after them gives exactly what the app’s own rules give',
    cal18.outside.length===0 || console.log(cal18.outside.slice(0,10)));
  const CHANGED18 = ['2027-01-18 strict>oil','2027-01-20 fish>oil','2027-01-27 fish>oil','2027-04-13 strict>oil','2027-04-14 strict>oil','2027-04-16 strict>wine','2027-04-19 strict>oil',
    '2027-05-12 fish>oil','2027-05-14 fish>oil','2027-05-19 fish>oil','2027-05-28 fish>oil','2027-06-02 fish>oil','2027-06-04 fish>oil','2027-06-11 fish>oil','2027-06-16 fish>oil','2027-06-18 fish>oil',
    '2027-07-06 oil>fish','2027-07-21 strict>oil','2027-07-30 oil>strict','2027-08-06 oil>fish','2027-08-26 strict>oil','2027-09-17 strict>oil','2027-09-22 strict>oil','2027-10-08 fish>oil',
    '2027-10-13 strict>oil','2027-10-20 strict>fish','2027-10-22 strict>oil','2027-11-05 strict>oil','2027-11-10 strict>fish','2027-11-19 strict>oil','2027-12-06 strict>fish','2027-12-07 fish>oil',
    '2027-12-13 oil>fish','2028-01-06 strict>oil'];
  check('printed calendar: it differs from the app’s own rules on exactly the 34 days recorded in the ROCOR registry (rule F12) — never a fast against no fast — and agrees on the other 331',
    cal18.changed.join('|')===CHANGED18.join('|') && !cal18.changed.some(x=>/free/.test(x)) && /331 of the 365 days/.test(REG.rules.find(r=>r.id==='F12').note) || console.log(cal18.changed));
  check('printed calendar: an allowance the app’s rules have no reason for is still pointed out in a week’s exceptions, unless it is the plain pattern of that weekday (the nine Paschal-season days, 30 Jul and 7 Dec 2027)',
    cal18.quiet.join(' ')==='2027-05-12 2027-05-14 2027-05-19 2027-05-28 2027-06-02 2027-06-04 2027-06-11 2027-06-16 2027-06-18 2027-07-30 2027-12-07' || console.log(cal18.quiet));
  const S18 = cal18.S, STRICT18 = 'S | Strict fast — no meat, dairy, eggs, fish, wine or oil — ';
  check('printed calendar in words: a complete fast (Clean Monday, Great Friday), xerophagy and food without oil are told apart; wine without oil on Great Saturday and on the Friday of the fifth week; caviar on Lazarus Saturday',
    S18.cleanMon==='S | Complete fast — no food — Great Lent' && S18.gfri==='S | Complete fast — no food — Holy Week' &&
    S18.cleanWed===STRICT18+'Great Lent, xerophagy (dry eating)' && S18.cleanFri===STRICT18+'Great Lent, food without oil' && S18.friNoOil===STRICT18+'Friday fast, food without oil' && S18.jul30===STRICT18+'Friday fast, food without oil' &&
    S18.gsat==='W | Wine permitted, without oil (no meat, dairy, eggs, fish or oil) — Holy Week, Great Saturday' && S18.fri5==='W | Wine permitted, without oil (no meat, dairy, eggs, fish or oil) — Great Lent' &&
    S18.lazarus==='C | Caviar, wine and oil permitted (no meat, dairy, eggs or fish) — Lazarus Saturday' || console.log(S18));
  check('printed calendar in words: where it gives an allowance the app’s rules do not, no reason is invented (20 Oct, St Andrew 13 Dec 2027); where both agree the reason stays (St Matthew, the Transfiguration); the season’s own pattern keeps its words (Paschal season, a Tuesday of the Nativity Fast); Ascension Thursday is no fast',
    S18.oct20==='F | Fish, wine and oil permitted (no meat, dairy or eggs) — Wednesday fast' && S18.andrew==='F | Fish, wine and oil permitted (no meat, dairy or eggs) — Nativity Fast' &&
    S18.matthew==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Nativity Fast, for the Apostle Matthew' && S18.transfig==='F | Fish, wine and oil permitted (no meat, dairy or eggs) — Dormition Fast, for the Transfiguration' &&
    S18.paschalWed==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Wednesday fast, eased in the Paschal season' && S18.midPent==='F | Fish, wine and oil permitted (no meat, dairy or eggs) — Wednesday fast, eased in the Paschal season' &&
    S18.dec7==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Nativity Fast, eased on Tuesdays and Thursdays' && S18.ascension===' | No fast' || console.log(S18));
  check('printed calendar: its two weekday Eves (Theophany, Mon 18 Jan 2027; the Nativity, Thu 6 Jan 2028) are wine and oil and unmarked; the Eves outside any printed calendar (6 Jan 2026, 18 Jan 2028) keep the app’s strict fast and “practice varies”',
    S18.eveTheoph==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Eve of Theophany' && S18.eveNat==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Eve of the Nativity of Christ' &&
    S18.eve2026===STRICT18+'Eve of the Nativity of Christ (practice varies)' && S18.eveAfter===STRICT18+'Eve of Theophany (practice varies)' || console.log(S18));
  check('the Eve of the Nativity on Wed 6 Jan 2027, which the 2027 Liturgical Calendar does not reach, is taken from the same press’s wall calendar: wine and oil, unmarked, and that one day only (5 and 7 Jan are the app’s own)',
    cal18.wall==='2027-01-06 | sipwall2027 | St. Innocent Press wall calendar | oil | oil | strict | unmarked | false,false' &&
    S18.eveWall==='WO | Wine and oil permitted (no meat, dairy, eggs or fish) — Eve of the Nativity of Christ' || console.log(cal18.wall, S18.eveWall));
  const NOTE18 = 'From 14 January 2027 to 13 January 2028 the fast is as given in the St. Innocent Liturgical Calendar (St. Innocent Press).';
  const NOTE18W = 'The fast on 6 January 2027 is as given in the St. Innocent Press wall calendar.';
  check('printed calendar: a shared or printed schedule that includes any of its days carries the credit, once; the week of 6 Jan 2027 credits the wall calendar for that day; a schedule wholly outside these dates carries neither',
    cal18.noteIn===NOTE18 && cal18.noteEdge===NOTE18 && cal18.noteOut==='|' && cal18.noteWall===NOTE18W && cal18.noteBoth===NOTE18W+' '+NOTE18 || console.log(cal18.noteIn, cal18.noteEdge, cal18.noteOut, cal18.noteWall, cal18.noteBoth));
  // Today on a day taken from the calendar: the fast, the credit in its note, no mark, and no comparison with the OCA's data
  const td18 = await page.evaluate(()=>({ txt:document.getElementById('fastText').textContent, exc:document.getElementById('fastExc').textContent, note:document.getElementById('fastNote').textContent,
    flag:!document.getElementById('fastFlag').classList.contains('hidden'), src:!document.getElementById('fastSrc').classList.contains('hidden'),
    lv:document.getElementById('fastWrap').getAttribute('data-lv'), code:document.getElementById('fastDot').textContent }));
  await clk(page, '#shareBtn'); await clk(page, '#shareTextBtn'); await page.waitForTimeout(200);
  const sh18 = await page.evaluate(()=>(window.__shared||{}).text||'');
  // the day as an image: how much is drawn in the strip under its footer, where the credit goes (0 = nothing)
  const TILE_INK = ()=>{ const c=window.__buildTile('day'), x=c.getContext('2d'), d=x.getImageData(240,1010,600,24).data, b=x.getImageData(100,1022,1,1).data;
    let n=0; for(let i=0;i<d.length;i+=4) if(Math.abs(d[i]-b[0])+Math.abs(d[i+1]-b[1])+Math.abs(d[i+2]-b[2])>90) n++; return n; };
  const tile18 = await page.evaluate(TILE_INK);
  check('printed calendar on Today (Wed 20 Oct 2027): “Fish, wine and oil permitted”, code F; its note names the St. Innocent Liturgical Calendar; no mark; and the OCA’s different allowance is not set beside it',
    td18.txt==='Fish, wine and oil permitted' && td18.exc==='No meat, dairy or eggs · Wednesday fast' && td18.lv==='fish' && td18.code==='F' && !td18.flag && !td18.src &&
    td18.note==='The Church’s general rule, as given in the St. Innocent Liturgical Calendar (ROCOR). For your own rule, follow your spiritual father.' || console.log(td18));
  check('printed calendar: the day shared as text says whose fast it is',
    sh18.indexOf('Fasting (the Church’s general rule, as given in the St. Innocent Liturgical Calendar, ROCOR): Fish, wine and oil permitted (no meat, dairy or eggs) — Wednesday fast\n')>-1 || console.log(sh18));
  // the week: its exceptions, its shared text and its printed page
  await tab(page,'calendar'); await clk(page, '#calSeg button[data-pane="week"]');
  const wk18 = await page.evaluate(()=>({ ex:[...document.querySelectorAll('#wkSum .wkex li')].map(l=>l.textContent), none:/No feasts or exceptions/.test(document.getElementById('wkSum').textContent),
    wed:[...document.querySelectorAll('#wkRows .wrow.tod .wx > *')].map(e=>e.textContent).join(' / '), text:window.__schedText('week') }));
  await page.evaluate(()=>{ window.print=()=>{ window.__printed=(window.__printed||0)+1; }; });
  await clk(page, '#weekShare'); await clk(page, '#csPrint'); await page.waitForTimeout(600);
  const pr18 = await page.evaluate(()=>({ notes:[...document.querySelectorAll('#printArea .pnote')].map(n=>n.textContent), row:[...document.querySelectorAll('#printArea tbody tr')].map(r=>r.textContent)[2] }));
  check('printed calendar in the week (18–24 Oct 2027): Wednesday’s fish and Friday’s wine and oil are listed under “Feasts and exceptions”; the row, the shared text and the printed page agree, and both copies carry the credit',
    wk18.ex.join('|')==='Wed, 20 Oct: Fish, wine & oil|Fri, 22 Oct: Wine & oil' && !wk18.none && wk18.wed==='Fish, wine & oil / 7 October OS · Wednesday fast' &&
    /Wed, 20 Oct \(7 October OS\) — Fish, wine and oil permitted \(no meat, dairy or eggs\) — Wednesday fast\n/.test(wk18.text) && wk18.text.indexOf('\n'+NOTE18+'\n')>-1 &&
    pr18.notes.length===2 && pr18.notes[1]===NOTE18 && /F Fish, wine and oil permitted \(no meat, dairy or eggs\)Wednesday fast/.test(pr18.row) || console.log(wk18, pr18));
  // the first week of Lent: the kinds of strict fast in the week's rows and in the day panel
  await page.evaluate(()=>window.__selectDay(new Date(2027,2,17)));
  const lent18 = await page.evaluate(()=>({ rows:[...document.querySelectorAll('#wkRows .wrow')].map(r=>r.querySelector('.wl').textContent+((r.querySelector('.wkind')||{}).textContent ? ' — '+r.querySelector('.wkind').textContent : '')),
    pill:document.getElementById('dpPill').textContent, why:document.getElementById('dpWhy').textContent, flag:!document.getElementById('dpFlag').classList.contains('hidden'), code:document.getElementById('dpCode').textContent }));
  check('printed calendar, the first week of Lent 2027 in the week view: complete fast on Monday, Tuesday and Thursday; xerophagy on Wednesday; food without oil on Friday; wine and oil at the weekend — and the day panel says the same of Wednesday',
    lent18.rows.join('|')==='Complete fast|Complete fast|Strict fast — Xerophagy (dry eating)|Complete fast|Strict fast — Food without oil|Wine & oil|Wine & oil' &&
    lent18.pill==='Strict fast — no meat, dairy, eggs, fish, wine or oil' && lent18.why==='Great Lent, xerophagy (dry eating)' && lent18.code==='S' && !lent18.flag || console.log(lent18));
  // the week in which the calendar's year begins (11–17 Jan 2027), and the week before it
  await page.evaluate(()=>window.__selectDay(new Date(2027,0,13)));
  const edge18 = await page.evaluate(()=>window.__schedText('week'));
  await page.evaluate(()=>window.__selectDay(new Date(2027,0,6)));
  const before18 = await page.evaluate(()=>window.__schedText('week'));
  check('printed calendar: the week in which its year begins (11–17 Jan 2027) carries the credit; the week before (4–10 Jan 2027) credits the wall calendar for the Eve of the Nativity alone, which reads wine and oil; its other days are the app’s own',
    edge18.indexOf(NOTE18)>-1 && before18.indexOf(NOTE18)<0 && before18.indexOf('\n'+NOTE18W+'\n')>-1 &&
    /Wed, 6 Jan \(24 December OS\) — Wine and oil permitted \(no meat, dairy, eggs or fish\) — Eve of the Nativity of Christ\n/.test(before18) &&
    /Mon, 4 Jan \(22 December OS\) — Strict fast — no meat, dairy, eggs, fish, wine or oil — Nativity Fast/.test(before18) || console.log(edge18, before18));
  await ctx.close();
  // the same table, day for day, wherever the phone is: Sydney (daylight saving ends 4 Apr and begins 3 Oct 2027) and New York
  const tz18 = [];
  for(const zone of ['Australia/Sydney','America/New_York']){
    await open38({ timezoneId:zone }, null, D38(2027,9,20));
    const z = await page.evaluate(CAL_PROBE);
    tz18.push(z.tz+': '+(z.bad.length===0 && z.outside.length===0 && z.changed.join('|')===CHANGED18.join('|') && JSON.stringify(z.S)===JSON.stringify(S18) ? 'same' : 'DIFFERENT '+z.bad.slice(0,3)+' '+z.outside.slice(0,3)));
    await ctx.close();
  }
  check('printed calendar: the same 365 days, the same 34 differences and the same words with the phone set to Sydney time (through both daylight-saving changes of 2027) and to New York time',
    tz18.join(' · ')==='Australia/Sydney: same · America/New_York: same' || console.log(tz18));
  // the narrowest screen: the week's extra line does not push anything sideways
  await open38({ viewport:{width:344,height:882} }, null, D38(2027,2,17));
  await tab(page,'calendar'); await clk(page, '#calSeg button[data-pane="week"]');
  const nar18 = await page.evaluate(()=>({ over:document.documentElement.scrollWidth-innerWidth, kinds:document.querySelectorAll('#wkRows .wkind').length,
    clipped:[...document.querySelectorAll('#wkRows .wrow .wx, #wkRows .wrow .wx small')].filter(e=>e.scrollWidth>e.clientWidth+1).length }));
  check('printed calendar on the Galaxy Fold cover screen (344 px): the first week of Lent in the week view, with its kinds of strict fast, has no sideways scrolling and no clipped text',
    nar18.over<=0 && nar18.kinds===2 && nar18.clipped===0 || console.log(nar18));
  await ctx.close();
  // a day the calendar does not cover (Wed 16 Dec 2026): the app's own rule, its Typikon note, and the comparison with the OCA's data as before
  await open38();
  const un18 = await page.evaluate(()=>({ txt:document.getElementById('fastText').textContent, note:document.getElementById('fastNote').textContent,
    src:document.getElementById('fastSrc').classList.contains('hidden') ? '' : document.getElementById('fastSrc').textContent, cal:window.__fastInfo(new Date()).cal }));
  const tileUn18 = await page.evaluate(TILE_INK);
  check('printed calendar: the day shared as an image carries a line of credit under its footer; the image of a day outside the calendar’s dates has nothing there',
    tile18>150 && tileUn18===0 || console.log(tile18, tileUn18));
  check('outside the printed calendar’s dates (Wed 16 Dec 2026) Today is as before: the app’s own rule, the Typikon note, and the OCA’s different allowance shown beneath, labelled as the OCA’s',
    un18.txt==='Strict fast — no meat, dairy, eggs, fish, wine or oil' && un18.cal==='' && un18.note==='The Church’s general rule (Typikon, as kept in ROCOR). For your own rule, follow your spiritual father.' &&
    /^The calendar data this app reads \(orthocal\.info, which follows the OCA’s calendar\) gives: .+\. The app shows the ROCOR rule\.$/.test(un18.src) || console.log(un18));
  // what the app says about it: Settings → Sources and the calendar's own note
  await tab(page,'settings'); await page.waitForTimeout(500); await clk(page, '#about summary'); await page.waitForTimeout(400);
  const src18 = await page.evaluate(()=>{ const d=[...document.querySelectorAll('#sourcesList .srcitem')].find(x=>x.querySelector('.stitle').textContent==='St. Innocent Liturgical Calendar');
    return { tag:d ? d.querySelector('.stag').textContent : '', text:d ? d.textContent : '', limits:document.getElementById('limitsList').textContent, about:document.getElementById('about').textContent,
      calNote:document.querySelector('#view-calendar p.note').textContent }; });
  check('printed calendar in Settings → Sources: the St. Innocent Liturgical Calendar is listed as in use for the fast and the main commemorations from 14 January 2027 to 13 January 2028, with the blessing it is used under and the credit; the limitations and the Calendar’s note say which days are taken from it',
    src18.tag==='In use — the day’s fast and main commemorations, 14 January 2027 to 13 January 2028' && /Attribution: St\. Innocent Liturgical Calendar, St\. Innocent Press/.test(src18.text) && /blessing/.test(src18.text) &&
    /pages, its full lists of saints and its service instructions are not reproduced/.test(src18.text) && /names of its main commemorations/.test(src18.text) && /On the days covered by the St\. Innocent Liturgical Calendar/.test(src18.limits) && /as given in the St\. Innocent Liturgical Calendar/.test(src18.about) &&
    /On the days covered by the St\. Innocent Liturgical Calendar/.test(src18.calNote) || console.log(src18.tag, src18.calNote));
  await ctx.close();
  // the calendar itself stays out of the repository and out of the app
  const strayPdf = (function walk(dir){ let out=[]; for(const f of fs.readdirSync(dir,{withFileTypes:true})){ if(f.name==='node_modules' || f.name==='.git') continue;
      const q=path.join(dir,f.name); if(f.isDirectory()) out=out.concat(walk(q)); else if(/\.pdf$/i.test(f.name)) out.push(path.relative(DIR,q)); } return out; })(DIR);
  const built18 = fs.readFileSync(path.join(DIR,'index.html'),'utf8');
  const OWN_PDF = ['DailyReadings-handout.pdf','Parish-Supplement-Review.pdf'];          // the project's own two documents
  check('the calendar’s file is not in this repository, and of its text the app holds only one letter a day for the fast and the names of the main commemorations: no PDF but the project’s own two documents; none of the calendar’s fasting phrases, service instructions or Scripture references in the built page',
    strayPdf.filter(f=>!OWN_PDF.includes(f)).length===0 && !/We consume wine but not oil|No meat products|Fast: Xerophagy|Fast: Food without oil/.test(built18) &&
    !/Lord, I have cried|Blessed is the man|Aposticha|Kathisma|Prokimenon|Great Vespers|Divine Liturgy of St\. John Chrysostom for|§/.test(built18) || console.log(strayPdf));
  check('printed calendar: no script errors in any of these sessions', pageErrors.slice(errs18).length===0 || console.log(pageErrors.slice(errs18)));

  // ================= 19. THE PRINTED CALENDAR'S SAINTS — St. Innocent Liturgical Calendar 2027, 14 Jan 2027 – 13 Jan 2028 =================
  // These tests show that the app displays the table in src/js/22-saints-calendar.js day for day — the line under the date
  // and the list under Saints of the Day — credits the calendar, adds only the parish supplement beside it, and changes
  // nothing outside its dates. They cannot show that the table matches the printed calendar, which is not in this
  // repository: that check was made against the calendar itself (every name read twice by machine, by two programs; 55 days
  // by eye) and is recorded in data/rocor/registry.json (rule S1) and docs/ROCOR-VERIFICATION.md.
  const errs19 = pageErrors.length;
  const SUM19 = '#summary', CREDIT19 = 'The day’s main commemorations, named as in the St. Innocent Liturgical Calendar 2027 (St. Innocent Press), with the press’s blessing. The printed calendar lists every saint of the day.';
  const TABLE19 = ()=>{
    const T=window.__CAL_SAINTS[0], bad=[];
    const days=T.days.map(a=>{ const n=a.slice(1), h=typeof a[0]==='string' ? a[0] : a[0].map(k=>n[k]).join('; '); return [h].concat(n); });
    days.forEach((r,i)=>{ if(r.length<2) bad.push('no name on day '+i);
      r.forEach(t=>{ if(typeof t!=='string' || !t.trim() || /[\[\]§!🕀🕁🕂🕃]|\d:\d|^\s|\s$|\s{2}|\sTone \d/.test(t)) bad.push(i+': '+t); }); });
    const same=days.every((r,i)=>{ const c=window.__calSaints(new Date(2027,0,14+i)); return !!c && c.h===r[0] && c.s.join('|')===r.slice(1).join('|') && c.id==='sip2027'; });
    return { n:days.length, names:days.reduce((a,r)=>a+r.length-1,0), most:Math.max.apply(null, days.map(r=>r.length-1)), json:JSON.stringify(days), bad:bad, same:same,
      from:T.from.join('-'), title:T.title, tables:window.__CAL_SAINTS.length, tz:Intl.DateTimeFormat().resolvedOptions().timeZone,
      edges:[[2027,0,13],[2027,0,14],[2028,0,13],[2028,0,14]].map(a=>!!window.__calSaints(new Date(a[0],a[1],a[2]))).join(',') }; };
  const SHA19 = '8f0659d71bf46f03c135fbeb39156acde3e8497f6d5d39b688024f46a0e08883';
  const sha19 = t=>require('crypto').createHash('sha256').update(t,'utf8').digest('hex');
  // Friday 15 Jan 2027. The day's data is the suite's usual mock (Ss. Cyrus and John …) on every date but those below, whose
  // data carries the entries the app corrects on days outside the calendar: none of it may show on the calendar's days.
  await open38(null, null, D38(2027,0,15));
  const MOCK19 = {
    '2027/7/2': sm39({summary_title:'Holy Martyr Hyacinth', titles:['Friday of the 3rd week after Pentecost'], saints:['Holy Martyr Hyacinth','St John (Maximovich), Archbishop of Shanghai and San Francisco (1966) (June 19 OC)']}),
    '2027/10/22': sm39({summary_title:'Repose of St Tikhon, Patriarch of Moscow and All Russia, Confessor (1925); Holy Apostle James', titles:[], saints:['Repose of St Tikhon, Patriarch of Moscow and All Russia, Confessor (1925)','Holy Apostle James, son of Alphaeus']}),
    '2027/2/20': sm39({summary_title:'Ven. Parthenius', titles:[], saints:['Ven. Parthenius, Bishop of Lampsacus','The Synaxis of the New Martyrs of Russia','Repose of Fr Seraphim']}),
    '2027/11/4': sm39({summary_title:'Thursday of the 20th week after Pentecost', titles:['Thursday of the 20th week after Pentecost'], saints:['St Abercius of Hierapolis']}) };
  await page.route('**orthocal.info/api/**', r=>{ const m=r.request().url().match(/julian\/(\d+\/\d+\/\d+)\//); r.fulfill({status:200, contentType:'application/json', body:JSON.stringify((m && MOCK19[m[1]]) || MOCK)}); });
  const tab19 = await page.evaluate(TABLE19);
  check('calendar saints, the table: 365 days from 14 January 2027, 693 names, one to five a day; its checksum is the one recorded when it was read from the calendar; no Scripture reference, bracket, rank sign, tone or stray character in any name; the app returns each day’s row unchanged, and nothing for the day before or the day after',
    tab19.n===365 && tab19.names===693 && tab19.most===5 && tab19.tables===1 && sha19(tab19.json)===SHA19 && tab19.bad.length===0 && tab19.same && tab19.from==='2027-0-14' &&
    tab19.title==='St. Innocent Liturgical Calendar 2027' && tab19.edges==='false,true,true,false' || console.log(tab19.n, tab19.names, tab19.most, sha19(tab19.json), tab19.bad.slice(0,5), tab19.same, tab19.edges));
  const VIEW19 = ()=>({ summary:document.getElementById('summary').textContent, li:[...document.querySelectorAll('#commemList li')].map(e=>e.textContent),
    count:document.getElementById('commemCount').textContent, peek:document.getElementById('commemPeek').textContent,
    credit:document.getElementById('commemCal').classList.contains('hidden') ? '' : document.getElementById('commemCal').textContent,
    supp:document.getElementById('commemSuppNote').classList.contains('hidden') ? '' : document.getElementById('commemSuppNote').textContent,
    hid:document.getElementById('commemHidden').classList.contains('hidden') ? '' : document.getElementById('commemHidden').textContent,
    note:document.getElementById('rocorNote').classList.contains('hidden') ? '' : document.getElementById('rocorNote').textContent,
    shown:!document.getElementById('commemCard').classList.contains('hidden'), link:document.getElementById('commemLink').textContent });
  const day19 = async isoDay => { await setDate(page, isoDay); const p=isoDay.split('-');
    const want=new Date(+p[0],+p[1]-1,+p[2]).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'});
    await page.waitForFunction(w=>!!document.querySelector('#date .dmy') && document.querySelector('#date .dmy').textContent===w, want, {timeout:5000}).catch(()=>{}); await sleep(350);
    return page.evaluate(VIEW19); };
  const eq19 = (a,b)=>a.length===b.length && a.every((x,i)=>x===b[i]);
  const d0115 = await page.evaluate(VIEW19);
  check('calendar saints on Today (Fri 15 Jan 2027): the line under the date is the forefeast and the saint the calendar ranks highest; the list is the calendar’s four main commemorations in its order and wording; the count, the closed card’s first line and the credit to St. Innocent Press are right; nothing from the day’s general data is listed; the link to a complete list stays',
    d0115.summary==='Forefeast of Theophany; Repose (†1833) and Second Finding of the Relics (1991), of Venerable Seraphim, Wonderworker of Sarov' &&
    eq19(d0115.li, ['Forefeast of Theophany','St. Sylvester, pope of Rome (†335)','Repose (†1833) and Second Finding of the Relics (1991), of Venerable Seraphim, Wonderworker of Sarov','Righteous Juliana of Lazarevo (†1604)']) &&
    d0115.count==='4' && d0115.peek==='Forefeast of Theophany …' && d0115.credit===CREDIT19 && d0115.supp==='' && d0115.hid==='' && d0115.shown && /^The complete list of the day’s saints/.test(d0115.link) || console.log(d0115));
  await clk(page, '#shareBtn'); await clk(page, '#shareTextBtn'); await page.waitForTimeout(200);
  const sh19 = await page.evaluate(()=>(window.__shared||{}).text||'');
  check('calendar saints: the day shared as text carries the calendar’s line for the day', sh19.indexOf('Forefeast of Theophany; Repose (†1833) and Second Finding of the Relics (1991), of Venerable Seraphim, Wonderworker of Sarov\n')>-1 || console.log(sh19));
  const d0114 = await day19('2027-01-14'), d1219 = await day19('2027-12-19'), d0502 = await day19('2027-05-02'), d0610 = await day19('2027-06-10'), d0113 = await day19('2028-01-13');
  check('calendar saints, feasts and Sundays: the Circumcision (14 Jan 2027, the first day) with St Basil; St Nicholas on a Sunday (19 Dec 2027) named beside the Sunday; Pascha (2 May 2027) and the Ascension (10 Jun 2027) under the calendar’s own titles, the Ascension without the “afterfeast” its paragraph opens with; the last day (13 Jan 2028)',
    d0114.summary==='Circumcision of the Lord & Thursday of the 33rd Week after Pentecost' && eq19(d0114.li, ['Circumcision of the Lord','St. Basil the Great, archbishop of Caesarea in Cappadocia (†379)']) &&
    d1219.summary==='26th Sunday after Pentecost; St. Nicholas the wonderworker, archbishop of Myra in Lycia (†342)' && eq19(d1219.li, ['St. Nicholas the wonderworker, archbishop of Myra in Lycia (†342)']) && d1219.peek==='St. Nicholas the wonderworker, archbishop of Myra in Lycia (†342)' &&
    d0502.summary==='PASCHA: The Bright and Glorious Resurrection of our Lord, God and Savior Jesus Christ' && d0502.li.length===2 &&
    d0610.summary==='Ascension of our Lord, God and Savior Jesus Christ & Thursday of the Sixth Week after Pascha' && eq19(d0610.li, ['St. Nicetas the Confessor, bishop of Chalcedon (9th C)']) &&
    d0113.summary==='Apodosis of the Nativity of Christ; Venerable Melania of Rome (†439)' && d0113.credit===CREDIT19 || console.log(d0114, d1219, d0502, d0610, d0113));
  const d0227 = await day19('2027-02-27'), d0320 = await day19('2027-03-20'), d1106 = await day19('2027-11-06'), d0117 = await day19('2027-01-17');
  check('calendar saints, hand decisions recorded in the registry: Great Martyr Theodore the Recruit is not shown on Sat 27 Feb 2027 (the calendar’s own lead-in puts him on the first Saturday of Lent) but on Sat 20 Mar; Demetrius Saturday (6 Nov 2027) heads its day; the Seventy Apostles (17 Jan) are listed in full while the closed card’s line is cut short',
    !d0227.li.some(x=>/Theodore the Recruit/.test(x)) && d0227.summary==='Saturday of the Fast-free Week; Repose of St. Cyril (Constantine in the schema), Equal-to-the-Apostles and Teacher of the Slavs (†869)' &&
    d0320.summary==='Saturday of St. Theodore the Recruit' && d0320.li.includes('St. Theodore Saturday: Great Martyr Theodore the Recruit (†c.306)') &&
    d1106.summary==='Demetrius Saturday: Commemoration of the Departed; ‘Joy of All Who Sorrow’ Icon of the Mother of God (1688)' && d1106.li.includes('Demetrius Saturday: Commemoration of the Departed') &&
    d0117.summary==='Sunday before Theophany: 33rd Sunday after Pentecost' && d0117.li.length===2 && /^Synaxis of the Seventy Apostles: James, the Brother of the Lord, .+ Symeon Niger \(1st–2nd C\)$/.test(d0117.li[1]) && d0117.li[1].length===788 &&
    d0117.peek==='Forefeast of Theophany …' || console.log(d0227, d0320, d1106, d0117.summary, d0117.li.length, d0117.peek));
  const d0702 = await day19('2027-07-02'), d0703 = await day19('2027-07-03'), d0207 = await day19('2027-02-07'), d1009 = await day19('2027-10-09'), d1022 = await day19('2027-10-22'), d0220 = await day19('2027-02-20');
  check('calendar saints and the corrections to the source data: St John of Shanghai is the calendar’s entry on Fri 2 Jul 2027 (“transferred to Saturday”, not in the line under the date) and heads Sat 3 Jul, with no second entry added; the New Martyrs head Sun 7 Feb without a second entry; nothing is moved in from the source data (9 Oct) and its misdated entries (22 Oct, 20 Feb) are simply not there, with no line about them',
    d0702.summary==='Holy Apostle Jude, the Brother of the Lord (†c.80); St. Job, patriarch of Moscow (†1607)' && d0702.li.includes('St. John, archbishop of Shanghai and San Francisco (†1966) (transferred to Saturday)') && d0702.li.length===3 &&
    /on the Saturday nearest his repose: this year, Saturday 3 July\./.test(d0702.note) &&
    d0703.summary==='St. John, archbishop of Shanghai and San Francisco (†1966) (transferred from June 19)' && d0703.li.length===3 && !d0703.li.some(x=>/ROCOR calendar|Maximovich/.test(x)) &&
    d0207.summary==='36th Sunday after Pentecost; Holy New Martyrs and Confessors of Russia' && d0207.li.length===3 && d0207.li[2]==='Holy New Martyrs and Confessors of Russia' &&
    eq19(d1009.li, ['Repose of the Holy Apostle and Evangelist John the Theologian (2nd C)']) && d1009.supp==='' &&
    d1022.summary==='Holy Apostle James, son of Alphaeus (1st C)' && eq19(d1022.li, ['Holy Apostle James, son of Alphaeus (1st C)']) && d1022.hid==='' &&
    d0220.summary==='Afterfeast of the Meeting of the Lord; Venerable Parthenius, bishop of Lampsacus (4th C)' && d0220.li.length===2 && d0220.hid==='' || console.log(d0702, d0703, d0207, d1009, d1022, d0220));
  const d1104 = await day19('2027-11-04'), d1210 = await day19('2027-12-10'), d1124 = await day19('2027-11-24'), d0712 = await day19('2027-07-12');
  check('calendar saints and the supplement: a ROCOR feast the calendar itself names (the Kazan Icon, 4 Nov 2027; the Kursk Root Icon, 10 Dec) is not added a second time and does not replace the calendar’s line; a parish-supplement saint the calendar’s main list lacks is added after it, labelled, with a note that says so (Montreal Iveron Icon, 24 Nov; St Paisios, 12 Jul)',
    d1104.summary==='Kazan Icon of the Most Holy Theotokos, commemorating the deliverance from the Poles (1612)' && d1104.li.length===2 && d1104.supp==='' &&
    d1210.summary==='Kursk-Root (1295) and Novgorod (1170) Icons of the Mother of God ‘of the Sign’' && d1210.li.length===3 && d1210.supp==='' &&
    d1124.li.length===6 && d1124.li[5]==='Myrrh-streaming “Montreal” Iveron Icon of the Theotokos (1982) — parish supplement' && d1124.count==='6' &&
    d1124.supp==='✦ Not among the calendar’s main commemorations above: added from the parish supplement (to be confirmed by Fr Dionysios), or from the ROCOR diocesan calendar.' &&
    d0712.summary==='Sts. Peter and Paul & Monday of the Fourth Week after Pentecost' && eq19(d0712.li, ['Holy, Glorious and All-Praised Leaders of the Apostles, Peter and Paul','St Paisios the Athonite (1994) — parish supplement']) || console.log(d1104, d1210, d1124, d0712));
  // outside the table the saints come from the day's data, exactly as before
  const out19a = await day19('2027-01-13'), out19b = await day19('2028-01-14');
  check('outside the calendar’s dates (Wed 13 Jan 2027, Fri 14 Jan 2028) Saints of the Day is as before: the line under the date and the list come from the day’s data, there is no credit to the calendar, and the supplement note keeps its wording',
    [out19a, out19b].every(o=>o.summary==='Ss. Cyrus and John; Ss. Sergius and Herman of Valaam' && o.credit==='' && o.li.length>=4 && o.li[0]==='Translation of the relics of Ss. Cyrus and John the Unmercenaries (412)' &&
      (o.supp==='' || o.supp==='✦ Not in the daily data: added from the ROCOR calendar, or from the parish supplement (to be confirmed by Fr Dionysios).')) || console.log(out19a, out19b));
  await ctx.close();
  // without a connection: a day of the calendar still has its line and its saints; a day outside it has neither, as before
  ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block' }); page = await ctx.newPage();
  page.on('pageerror', e=>pageErrors.push('s19: '+e.message));
  await page.clock.setFixedTime(D38(2027,1,26));            // Friday 26 Feb 2027
  await page.route('**orthocal.info/**', r=>r.abort()); await page.route('**allorigins.win/**', r=>r.abort()); await page.route('**bolls.life/**', r=>r.abort());
  await page.goto(base,{waitUntil:'networkidle'}); await page.waitForSelector('#offlineDay',{timeout:8000});
  const OFF19 = ()=>Object.assign({ off:(document.getElementById('offlineDay')||{}).textContent||'', readings:document.querySelectorAll('#readings .reading').length }, (VIEW19)());
  const off19 = await page.evaluate(new Function('const VIEW19='+VIEW19.toString()+'; return ('+OFF19.toString()+')();'));
  await setDate(page, '2027-01-13'); await page.waitForFunction(()=>document.querySelector('#date .dmy').textContent==='13 January 2027', null, {timeout:5000}).catch(()=>{}); await sleep(350);
  const off19b = await page.evaluate(new Function('const VIEW19='+VIEW19.toString()+'; return ('+OFF19.toString()+')();'));
  check('calendar saints without a connection (Fri 26 Feb 2027, a day never opened): the calendar’s line, its saint and the parish supplement are shown with the credit, and the notice asks for a connection for the readings only; a day outside the calendar (13 Jan 2027) shows no saints and the notice as before',
    off19.summary==='Friday of the Fast-free Week' && eq19(off19.li, ['Venerable Martinian (†422)','St Seraphim (Sobolev), archbishop of Bogucharsk (1950) — parish supplement']) && off19.credit===CREDIT19 && off19.readings===0 && off19.shown &&
    /^ReadingsThe readings of this day need a connection the first time\./.test(off19.off) &&
    off19b.summary==='' && off19b.li.length===0 && !off19b.shown && /^Readings and saintsThe readings, saints and fast of this day need a connection the first time\./.test(off19b.off) || console.log(off19, off19b));
  await ctx.close();
  // the same table, day for day, wherever the phone is
  const tz19 = [];
  for(const zone of ['Australia/Sydney','America/New_York']){
    await open38({ timezoneId:zone }, null, D38(2027,11,19));
    const z = await page.evaluate(TABLE19), v = await page.evaluate(VIEW19);
    tz19.push(z.tz+': '+(z.n===365 && z.same && sha19(z.json)===SHA19 && z.edges==='false,true,true,false' && v.summary==='26th Sunday after Pentecost; St. Nicholas the wonderworker, archbishop of Myra in Lycia (†342)' ? 'same' : 'DIFFERENT '+v.summary));
    await ctx.close();
  }
  check('calendar saints: the same 365 days and the same day on screen with the phone set to Sydney time and to New York time', tz19.join(' | ')==='Australia/Sydney: same | America/New_York: same' || console.log(tz19));
  // a long line under the date on the narrowest screen (Sun 18 Jul 2027: the Sunday and three ranked saints)
  await open38({ viewport:{width:344,height:882} }, null, D38(2027,6,18));
  await clk(page, '#commemHead'); await page.waitForTimeout(250);
  const nar19 = await page.evaluate(()=>{ const s=document.getElementById('summary'), c=document.getElementById('commemCard');
    return { over:document.documentElement.scrollWidth-window.innerWidth, sum:s.scrollWidth-s.clientWidth, card:c.scrollWidth-c.clientWidth, len:s.textContent.length, items:document.querySelectorAll('#commemList li').length,
      credit:document.getElementById('commemCal').getBoundingClientRect().height>0 }; });
  check('calendar saints on the Galaxy Fold cover screen (344 px): the longest line under the date (282 characters) and the open list with its credit have no sideways scrolling and no clipped text',
    nar19.over<=0 && nar19.sum<=0 && nar19.card<=0 && nar19.len===282 && nar19.items===3 && nar19.credit || console.log(nar19));
  await ctx.close();
  check('calendar saints: no script errors in any of these sessions', pageErrors.slice(errs19).length===0 || console.log(pageErrors.slice(errs19)));

  await browser.close();
  await new Promise(r=>server.close(r));

  // ================= 13. OFFLINE APP, UPDATE FROM v34, AND THE REVIEW COPY (service workers, GitHub Pages layout) =================
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-test-'));
  const V34 = path.join(tmp, 'v34'), PREV = path.join(tmp, 'preview');
  let haveV34 = false;
  // version 34 as published: the backup branch, or (in a fresh clone, as in GitHub Actions) its remote copy or the v34 tag
  fs.mkdirSync(V34);
  for(const ref of ['backup-v34', 'origin/backup-v34', 'v34']){
    try { execSync(`git -C "${DIR}" archive ${ref} | tar -x -C "${V34}"`, {stdio:'pipe'}); haveV34 = fs.existsSync(path.join(V34,'sw.js')); } catch(e) {}
    if(haveV34) break;
  }
  execSync(`python3 "${path.join(DIR,'tools','make_preview.py')}" "${PREV}"`);
  const pvF = JSON.parse(fs.readFileSync(path.join(PREV,'fathers.json'),'utf8')), pvHtml = fs.readFileSync(path.join(PREV,'index.html'),'utf8');
  check('v39 the review copy redistributes nothing with an unresolved licence: only public-domain sayings, each checked against two copies ('+pvF.quotes.length+'); no parish bank details; search engines asked not to index it',
    pvF.quotes.length>=6 && pvF.quotes.every(q=>q.licence==='Public domain' && q.verified && q.verified.against.length>=2) && !/032-695|id="supportOverlay"/.test(pvHtml) &&
    /<meta name="robots" content="noindex, nofollow">/.test(pvHtml) || console.log(pvF.quotes.length));
  check('the review copy carries the two support links (the monastery’s donation page, the press’s shop) and, as before, nothing of the parish’s bank details',
    /id="supportHtm" href="https:\/\/jordanville\.org\/donate\/"/.test(pvHtml) && /id="supportSip" href="https:\/\/www\.stinnocentpress\.com\/collections\/all"/.test(pvHtml) &&
    !/id="supportLink"|id="supportLink2"|Westpac|458 013/.test(pvHtml));
  // The site as it is published (tools/make_site.py), with the parish's support details, as the live site carries them:
  // complete (everything the service worker keeps and every offline package is in it), consistent with itself, and
  // holding nothing but the site.
  const SITE = path.join(tmp, 'site');
  execSync(`python3 "${path.join(DIR,'tools','make_site.py')}" "${SITE}" --edition personal`);
  const siteHtml = fs.readFileSync(path.join(SITE,'index.html'),'utf8'), siteSw = fs.readFileSync(path.join(SITE,'sw.js'),'utf8');
  const siteAssets = [...siteSw.slice(siteSw.indexOf('var ASSETS = ['), siteSw.indexOf('];', siteSw.indexOf('var ASSETS = ['))).matchAll(/"\.\/([^"]*)"/g)].map(m=>m[1]||'index.html');
  const sitePkgFiles = JSON.parse(fs.readFileSync(path.join(SITE,'packages.json'),'utf8')).packages.flatMap(q=>q.files);
  const siteMissing = [...new Set(siteAssets.concat(sitePkgFiles))].filter(f=>!fs.existsSync(path.join(SITE,f)));
  const siteTop = fs.readdirSync(SITE).sort().join(' ');
  const siteMeta = { build:(siteHtml.match(/APP_BUILD = "([0-9a-f]{10})"/)||[])[1], edition:(siteHtml.match(/APP_EDITION = "(\w+)"/)||[])[1], cache:(siteSw.match(/var CACHE = PREFIX \+ "([^"]+)"/)||[])[1] };
  check('the live site as packaged (tools/make_site.py --edition personal): every file the service worker keeps ('+siteAssets.length+') and every offline package file ('+sitePkgFiles.length+') is in it; the page and its service worker carry the same build; nothing but the site is in it (no sources, tools, tests, documents or review copy)',
    siteAssets.length>=10 && sitePkgFiles.length>300 && siteMissing.length===0 && siteMeta.edition==='personal' && siteMeta.cache==='v'+VER+'-'+siteMeta.build &&
    siteTop==='apple-touch-icon.png data fathers.json favicon-32.png fonts greek greek-pt icon-192.png icon-512.png index.html kjv manifest.webmanifest packages.json prayers sw.js' &&
    !/class="preview"/.test(siteHtml) || console.log(siteMissing.slice(0,5), siteMeta, siteTop));
  check('the live site as packaged keeps the parish’s support details, as the live version 34 has them, and adds the two support links; the public edition in this folder and the review copy still leave the bank details out',
    /id="supportLink"/.test(siteHtml) && /id="supportOverlay"/.test(siteHtml) && /Westpac/.test(siteHtml) && /id="supportHtm" href="https:\/\/jordanville\.org\/donate\/"/.test(siteHtml) && /id="supportSip"/.test(siteHtml) &&
    !/Westpac|id="supportOverlay"/.test(fs.readFileSync(path.join(DIR,'index.html'),'utf8')) && !/Westpac|id="supportOverlay"/.test(pvHtml));
  // "This version", for the service-worker tests below: this folder (the public edition) unless DR_LIVE_DIR names a packaged
  // site, so that the very files about to go live can be put through the same installing, updating and rolling back.
  const LIVE = process.env.DR_LIVE_DIR ? path.resolve(process.env.DR_LIVE_DIR) : DIR;
  const LIVE_CACHE = 'orthodox-readings-' + fs.readFileSync(path.join(LIVE,'sw.js'),'utf8').match(/var CACHE = PREFIX \+ "([^"]+)"/)[1];
  if(LIVE!==DIR) console.log('  service-worker tests run against the packaged site in '+LIVE+' ('+LIVE_CACHE+')');
  let liveRoot = LIVE;
  const SWPORT = 8098, swBase = `http://localhost:${SWPORT}/daily-readings/`;
  const swServer = await serve(SWPORT, [['/daily-readings/preview/', PREV], ['/daily-readings/', ()=>liveRoot]]);
  const browser2 = await chromium.launch({ executablePath: EXE });
  const swReady = p => p.waitForFunction(()=>navigator.serviceWorker && navigator.serviceWorker.controller, null, {timeout:15000}).then(()=>true).catch(()=>false);
  const cacheKeys = p => p.evaluate(()=>caches.keys());
  const PREVIEW_CACHE = APP_CACHE.replace('orthodox-readings-','dr-preview-');

  // 13a. This version alone: installs, keeps itself offline, repairs a damaged copy
  ctx = await browser2.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage(); await mockApi(ctx, MOCK);
  await page.goto(swBase,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
  const ctl = await swReady(page);
  const keys1 = await cacheKeys(page);
  const pre = await page.evaluate(async n=>{ const c=await caches.open(n); return (await c.keys()).map(r=>new URL(r.url).pathname); }, LIVE_CACHE);
  check('service worker installs (cache named for version and build) and keeps the app, fonts, sayings, package list and source registry',
    ctl && keys1.includes(LIVE_CACHE) && new RegExp('^orthodox-readings-v'+VER+'-[0-9a-f]{10}$').test(LIVE_CACHE) && ['index.html','fathers.json','packages.json','data/sources.json','fonts/literata-latin-400-normal.woff2'].every(f=>pre.some(p=>p==='/daily-readings/'+f)));
  await clk(page, '#setBtn'); await page.waitForSelector('#pkg-nt-kjv .pkbtn:not(.hidden)',{timeout:8000});
  await clk(page, '#pkg-nt-kjv .pkbtn'); await clk(page, '#pkg-nt-rp .pkbtn');
  const swSaved = (await waitPkg(page,'nt-kjv',/^Saved on this device/,60000)) && (await waitPkg(page,'nt-rp',/^Saved on this device/,90000));
  const ntCounts = await page.evaluate(async()=>({ t:(await (await caches.open('orthodox-readings-texts-1')).keys()).length, g:(await (await caches.open('orthodox-readings-greek-1')).keys()).length }));
  check('with the service worker in charge: the New Testament in English and Greek saved in full (27 books, 260 chapters)', swSaved && ntCounts.t>=27 && ntCounts.g===260);
  await page.evaluate(async()=>{ const c=await caches.open('orthodox-readings-greek-1');
    await c.put(new URL('greek/43/3.json', location.href).href, new Response('{"1":"Ἦν δὲ ἄνθρωπος', {headers:{'Content-Type':'application/json'}})); });
  await page.evaluate(()=>window.__openReader(43,3,1)); await page.evaluate(()=>document.querySelector('#rdLangSeg button[data-lang="par"]').click());
  await page.waitForSelector('#rdBody[data-ch="43:3"][data-mode="par:rp"]',{timeout:8000}).catch(()=>{});
  await page.waitForTimeout(600);
  const repaired = await page.evaluate(async()=>{ const hit=await (await caches.open('orthodox-readings-greek-1')).match(new URL('greek/43/3.json', location.href).href);
    let ok=false; try{ ok=!!JSON.parse(await hit.text())['16']; }catch(e){}
    return { gk:document.querySelectorAll('#rdBody .vs .gk').length, ok }; });
  check('a damaged chapter in the offline store is noticed, fetched again and repaired (John 3 reads in Greek)', repaired.gk===36 && repaired.ok);
  await ctx.unroute('**orthocal.info/api/**'); await ctx.route('**orthocal.info/**', r=>r.abort()); await ctx.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'}); await page.waitForSelector('.tabs',{timeout:8000}).catch(()=>{});
  await page.waitForSelector('.reading',{timeout:8000}).catch(()=>{});
  await page.waitForSelector('#offlineBanner.show',{timeout:8000}).catch(()=>{});
  const offApp = await page.evaluate(()=>({ tabs:!!document.querySelector('.tabs'), reading:document.querySelectorAll('.reading').length, banner:document.getElementById('offlineBanner').classList.contains('show'),
    btxt:document.getElementById('offlineBanner').textContent, chip:!document.getElementById('netChip').classList.contains('hidden') }));
  await page.evaluate(()=>window.__openReader(40,5,1));
  await page.waitForSelector('#rdBody[data-ch="40:5"][data-mode="par:rp"]',{timeout:8000}).catch(()=>{});
  const offRd = await page.evaluate(()=>({ en:document.querySelectorAll('#rdBody .vs .v').length, gk:document.querySelectorAll('#rdBody .vs .gk').length }));
  check('with no connection: the app opens, today’s saved readings show with an “offline” notice, the New Testament reads in both languages',
    offApp.tabs && offApp.reading===3 && offApp.banner && /^You’re offline\. Showing the copy of /.test(offApp.btxt) && offApp.chip && offRd.en===48 && offRd.gk===48);
  // version 38: the calendar, the week planner and meal plans need no connection, and a plan made offline is kept
  await clk(page, '.tab[data-tab="calendar"]'); await page.waitForTimeout(200);
  const offCal = await page.evaluate(()=>{ const t=new Date(), d=new Date(t.getFullYear(), t.getMonth(), t.getDate()+3); window.__selectDay(d);
    return { cells:document.querySelectorAll('#calGrid .cd').length, lv:document.querySelectorAll('#calGrid .cd[class*="lv-"]').length, legend:document.querySelectorAll('#calLegend .lgi').length,
      meal:!document.getElementById('mealBox').classList.contains('hidden'), k:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0') }; });
  await clk(page, '#mealHead'); await page.fill('#mealB','Porridge (planned offline)'); await clk(page, '#dpDate'); await page.waitForTimeout(500);
  await page.reload({waitUntil:'domcontentloaded'}); await page.waitForSelector('.tabs',{timeout:8000}).catch(()=>{});
  await clk(page, '.tab[data-tab="calendar"]'); await page.waitForTimeout(200);
  const offMeal = await page.evaluate(k=>{ const p=k.split('-'); window.__selectDay(new Date(+p[0],+p[1]-1,+p[2])); document.querySelector('#calSeg button[data-pane="week"]').click();
    return { saved:(JSON.parse(localStorage.getItem('user:meals')||'{}')[k]||{}).b, week:[...document.querySelectorAll('#wkRows .wmeal')].map(x=>x.textContent).join('|'), rows:document.querySelectorAll('#wkRows .wrow').length }; }, offCal.k);
  check('v38 with no connection: the month and the week work out every day’s fast on the device, and a meal plan made offline is kept after reopening',
    offCal.cells===42 && offCal.lv===42 && offCal.legend===10 && offCal.meal && offMeal.saved==='Porridge (planned offline)' && /Porridge \(planned offline\)/.test(offMeal.week) && offMeal.rows===7 || console.log(offCal, offMeal));
  await ctx.close();

  if(haveV34){
    // 13b. A phone with v34 installed receives this version on its next open, and keeps everything it saved.
    liveRoot = V34;
    ctx = await browser2.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage(); await mockApi(ctx, MOCK);
    await page.goto(swBase,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000});
    await swReady(page);
    await page.waitForFunction(()=>document.querySelectorAll('.reading .ver').length && [...document.querySelectorAll('.reading .ver')].every(b=>b.textContent==='NKJV'),{timeout:6000}).catch(()=>{});
    await clk(page, '#langSeg button[data-lang="par"]');
    await page.evaluate(()=>{ localStorage.setItem('user:bookmarks', JSON.stringify([{b:43,c:3,v:16,s:'For God',t:1}])); localStorage.setItem('user:fastlog', JSON.stringify({'2026-07-22':'k'})); localStorage.setItem('pref:theme','dark'); });
    await clk(page, '#setBtn'); await clk(page, '#ntOffBtn');
    await page.waitForFunction(()=>/^Saved —/.test(document.getElementById('ntOffLbl').textContent),{timeout:60000}).catch(()=>{});
    const before = await page.evaluate(()=>{ const o={}; for(const k of Object.keys(localStorage)) o[k]=localStorage.getItem(k); return o; });
    const k34 = await cacheKeys(page);
    liveRoot = LIVE;                                                     // "deploy" this version
    await page.reload({waitUntil:'networkidle'}); await page.waitForSelector('.tabs',{timeout:8000}).catch(()=>{});
    let k35 = []; for(let i=0;i<40;i++){ k35 = await cacheKeys(page); if(k35.includes(LIVE_CACHE) && !k35.includes('orthodox-readings-v34')) break; await sleep(250); }
    await page.waitForTimeout(5500);                                     // housekeeping
    const after = await page.evaluate(()=>{ const o={}; for(const k of Object.keys(localStorage)) o[k]=localStorage.getItem(k); return o; });
    const ui = await page.evaluate(()=>({ v35:!!document.getElementById('tdSeason'), lang:(document.querySelector('#langSeg button.active')||{}).getAttribute?.('data-lang'),
      theme:document.documentElement.getAttribute('data-theme'), badges:[...document.querySelectorAll('.reading .ver')].map(b=>b.textContent).join(',') }));
    check('v34 phone: one open of the app shows v'+VER+' (page is network-first)', ui.v35===true);
    check('v34 phone: old app copy removed; Greek and text stores carried over; v'+VER+' in place', k34.includes('orthodox-readings-v34') && k34.includes('orthodox-readings-greek-1') &&
      k35.includes(LIVE_CACHE) && !k35.includes('orthodox-readings-v34') && k35.includes('orthodox-readings-greek-1') && k35.includes('orthodox-readings-texts-1'));
    const personalKeys = Object.keys(before).filter(k=>/^(pref|user|reader):/.test(k));
    check('v34 phone: every preference and personal record kept and honoured (Parallel, dark theme, bookmark, fasting note)',
      personalKeys.length>=5 && personalKeys.every(k=>after[k]===before[k]) && ui.lang==='par' && ui.theme==='dark' || console.log(personalKeys.filter(k=>after[k]!==before[k])));
    check('v34 phone: the NKJV gives way to the KJV, and the NKJV copies v34 kept are cleared', ui.badges==='KJV,KJV,KJV' && Object.keys(before).some(k=>/^nkjv:/.test(k)) && !Object.keys(after).some(k=>/^nkjv:/.test(k)));
    await clk(page, '#setBtn'); await page.waitForTimeout(1500);
    check('v34 phone: the New Testament saved by v34 is recognised as on this device — nothing to download again', /^On this device|^Saved on this device/.test(await pkgStat(page,'nt-kjv')) && /^On this device|^Saved on this device/.test(await pkgStat(page,'nt-rp')));
    await ctx.setOffline(true); await page.reload({waitUntil:'domcontentloaded'}); await page.waitForSelector('.tabs',{timeout:8000}).catch(()=>{});
    await page.waitForSelector('.reading',{timeout:8000}).catch(()=>{});
    check('v34 phone after the update: v'+VER+' opens with no connection', await page.evaluate(()=>!!document.getElementById('tdSeason') && document.querySelectorAll('.reading').length===3));
    await ctx.close();

    // 13c. The review copy at /daily-readings/preview/ beside the live v34 app on the same phone
    liveRoot = V34;
    ctx = await browser2.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage(); await mockApi(ctx, MOCK);
    await page.goto(swBase,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000}); await swReady(page);
    await page.waitForTimeout(1500);
    const liveKeys = (await cacheKeys(page)).filter(k=>k.startsWith('orthodox-readings-')).sort().join(',');
    const nkjvLive = await page.evaluate(()=>Object.keys(localStorage).filter(k=>/^nkjv:/.test(k)).length);
    await page.goto(swBase+'preview/',{waitUntil:'networkidle'}); await page.waitForSelector('.tabs',{timeout:8000});
    const tag = await page.evaluate(()=>!!document.querySelector('.top .preview') && document.title==='Daily Readings (Preview)');
    await sleep(6000);                                                   // the repair runs 2.5 s after load; housekeeping at 5 s
    const iso = await page.evaluate(async()=>{
      const live=await caches.open('orthodox-readings-v34'); const hit=await live.match(new URL('../index.html', location.href).href);
      const regs=(await navigator.serviceWorker.getRegistrations()).map(r=>new URL(r.scope).pathname).sort();
      return { liveIsLive: hit ? !(await hit.text()).includes('class="preview"') : false, keys: await caches.keys(), regs,
        nkjv: Object.keys(localStorage).filter(k=>/^nkjv:/.test(k)).length, ver: (document.getElementById('verLbl')||{}).textContent };
    });
    check('review copy shows a Preview tag and has its own service worker and caches', tag && iso.regs.join(',')==='/daily-readings/,/daily-readings/preview/' && iso.keys.includes(PREVIEW_CACHE));
    check('review copy leaves the live app’s caches in place and restores its offline page', iso.liveIsLive && iso.keys.filter(k=>k.startsWith('orthodox-readings-')).sort().join(',')===liveKeys && liveKeys.includes('orthodox-readings-v34'));
    check('review copy does not clear the live app’s NKJV copies (it keeps its own saved data apart)', nkjvLive>0 && iso.nkjv===nkjvLive);
    await ctx.setOffline(true);
    await page.goto(swBase,{waitUntil:'domcontentloaded'}).catch(()=>{}); await page.waitForTimeout(800);
    const liveOff = await page.evaluate(()=>!!document.querySelector('.tabs') && !document.getElementById('tdSeason') && !document.querySelector('.top .preview'));
    await page.goto(swBase+'preview/',{waitUntil:'domcontentloaded'}).catch(()=>{}); await page.waitForTimeout(800);
    const prevOff = await page.evaluate(()=>!!document.querySelector('.top .preview') && !!document.getElementById('tdSeason'));
    check('offline afterwards: the live address still opens live v34; the preview address opens the v'+VER+' preview', liveOff && prevOff);
    await ctx.close();

    // 13d. Once this version is live, its service worker leaves /preview/ alone
    liveRoot = LIVE;
    ctx = await browser2.newContext({ viewport:{width:390,height:844} }); page = await ctx.newPage(); await mockApi(ctx, MOCK);
    await page.goto(swBase,{waitUntil:'networkidle'}); await page.waitForSelector('.reading',{timeout:8000}); await swReady(page);
    await page.goto(swBase+'preview/',{waitUntil:'networkidle'}); await sleep(600);
    const liveCopy = await page.evaluate(async n=>{ const hit=await (await caches.open(n)).match(new URL('../index.html', location.href).href); return hit ? !(await hit.text()).includes('class="preview"') : false; }, LIVE_CACHE);
    check('live v'+VER+' never stores the review copy as its own page', liveCopy===true);
    await ctx.close();
  } else {
    check('v34 backup branch available for the update tests (git branch backup-v34)', false);
  }
  await browser2.close();
  await new Promise(r=>swServer.close(r));
  fs.rmSync(tmp, {recursive:true, force:true});

  console.log('\n================ TEST RESULTS ================');
  results.forEach(r=>console.log(r));
  const fails = results.filter(r=>r.startsWith('FAIL')).length;
  console.log('=============================================');
  console.log(fails===0 ? 'ALL PASSED ('+results.length+')' : (fails+' FAILED of '+results.length));
  process.exit(fails===0?0:1);
})().catch(e=>{ console.error('HARNESS ERROR', e); process.exit(2); });
