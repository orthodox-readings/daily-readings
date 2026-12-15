
  // ---------- rendering the day ----------
  // Liturgical colours (ROCOR Liturgical Handbook): names and the dots that show them
  var LIT_NAME = { gold:"Gold", red:"Red", white:"White", blue:"Blue", green:"Green", purple:"Purple", black:"Black" };
  var LIT_DOT  = { burgundy:"#641E28", gold:"#C5A46D", red:"#A3262A", white:"#F3EEDF", blue:"#2F4F86", green:"#2F6B3F", purple:"#5B3A86", black:"#26211E" };

  // The appointed Epistle and Gospel of the Liturgy are shown first and in full; other readings of the day
  // (Matins Gospel, Vespers readings, the Hours) are listed below them.
  function isLiturgyReading(r){ return !r.demoted && /^(epistle|gospel)$/i.test(String(r.source||"").split(",")[0].trim()); }

  function render(data, opts){
    opts = opts || {};
    var adj = rocorAdjust(data, state.date);            // ROCOR corrections to the day's data (see 40-day-links.js)
    data = adj.data;
    var dkey = keyOf(state.cal, state.date), keepOpen = [], livesOpen = [], othersOpen = false;
    var again = !!(lastRender && lastRender.key===dkey);
    if(again){                                         // same day again (fresh data, or a reading setting changed)
      each("#readings .reading, #otherReadings .reading", function(r,i){ if(r.classList.contains("open")) keepOpen.push(i); });
      each("#livesList .life", function(d,i){ if(d.open) livesOpen.push(i); });
      othersOpen = el("otherCard").classList.contains("open");
    }
    state.renderSeq++;                       // invalidates any in-flight NKJV/Greek swaps from a previous day
    lastRender = { data: data, opts: opts, key: dkey }; // lets the reading controls re-render instantly
    var t0 = dayOnly(state.date);
    var dEl=el("date"); dEl.textContent="";            // weekday as a small line above the date
    dEl.appendChild(mk("span","wd",state.date.toLocaleDateString("en-AU",{weekday:"long"})));
    dEl.appendChild(document.createTextNode(" "));
    dEl.appendChild(mk("span","dmy",state.date.toLocaleDateString("en-AU",{day:"numeric",month:"long",year:"numeric"})));
    var tone = toneOfWeek(state.date);
    // non-breaking spaces keep "Old Style" and "Tone 8" whole on narrow screens
    el("altdate").textContent = tMonthDay(menaionOf(state.date)).replace(" ", " ") + ", Old Style" + (tone ? " · Tone " + tone : "");

    // Season: worked out from the Paschalion and the Old Style date (the same engines as the Calendar).
    var season = liturgicalSeason(t0);
    el("tdSeason").textContent = season.name;
    el("tdSeasonSub").textContent = season.detail || "";

    // Without the day's data the app shows only what it can work out exactly — the dates, the tone, the
    // season, a great feast and the fasting rule. Readings and saints are never guessed.
    // On the days a printed ROCOR calendar covers (the St. Innocent Liturgical Calendar, 22-saints-calendar.js) the line
    // under the date and the saints are that calendar's own, so they are shown with or without a connection.
    var rule = dayRule(t0), fi = fastInfo(t0), cs = calSaints(t0);
    el("summary").textContent = cs ? cs.h : (data ? cleanHeadline((data.summary_title || (data.titles && data.titles[0])) || "", state.date) : (rule.feast || ""));

    // Fast — in plain words (fastInfo in 20-engines.js), with the reason for any allowance. On the days a printed ROCOR
    // calendar covers (the St. Innocent Liturgical Calendar, 21-fast-calendar.js) it is that calendar's fast, and the note
    // names it. On other days it is the ROCOR rule (Typikon) worked out on the device; the day's source data follows the
    // OCA, and where that gives a different allowance it is shown beneath, so nothing from another tradition is passed off
    // as ROCOR's.
    var fdesc = (data && (data.fast_level_desc || data.fast_level_description)) || "";
    var fw = el("fastWrap");
    fw.className = "fastline lv-"+fi.lv;
    fw.setAttribute("data-lv", fi.lv); fw.setAttribute("data-cat", rule.cat);
    var fb = el("fastDot"); fb.className = "fbadge lv-"+fi.lv; fb.textContent = fi.code;
    el("fastDay").textContent = "";
    el("fastKey").textContent = "Fasting";
    el("fastText").textContent = fi.label;
    // The reasons, the notes and the source calendar's own view wait behind the (i) button
    el("fastExc").textContent = [fi.excl, fastContext(fi)].filter(Boolean).join(" · ");
    el("fastNote").textContent = fastGeneralShort(fi);
    // Where ROCOR practice for the day is an open question, the fast is marked "to be confirmed" and the question given
    show(el("fastFlag"), !!fi.verify);
    el("fastFlag").textContent = fi.verify ? fi.verify.label : "";
    el("fastVerify").textContent = fi.verify ? fi.verify.label+": "+fi.verify.text : "";
    show(el("fastVerify"), !!fi.verify);
    // (not on a day taken from the printed ROCOR calendar: there the comparison with the OCA's data has no purpose)
    var srcF = sourceFast(data), fsEl = el("fastSrc");
    if(srcF && srcF.lv!==rule.lv && !fi.cal){ fsEl.textContent = "The calendar data this app reads (orthocal.info, which follows the OCA’s calendar) gives: " + srcF.text + ". The app shows the ROCOR rule."; show(fsEl, true); }
    else { fsEl.textContent = ""; show(fsEl, false); }

    // Commemorations. On a day the printed calendar covers: its main commemorations, in its order and wording. On other
    // days the FULL list of the day's data: union of titles + feasts + saints (deduped), minus the headline
    var summary = el("summary").textContent;
    var seen = {}, list = [];
    function addCommem(v){
      if(v==null) return;
      v = String(v).trim(); if(!v) return;
      // Data hygiene: some feed entries arrive with the same text doubled
      // ("X X" — e.g. Righteous Anna, 23 Jul OS 2026). Collapse exact self-repeats.
      var half = Math.floor(v.length/2);
      if(half>3 && v.slice(0,half).trim() === v.slice(half).trim()) v = v.slice(0,half).trim();
      var k = v.toLowerCase();
      if(seen[k]) return; seen[k] = 1;
      if(v === summary) return;         // already shown as the headline
      list.push(v);
    }
    var hidden = 0, moved = [];
    if(cs) list = cs.s.slice();
    else {
      (data && Array.isArray(data.titles) ? data.titles : []).forEach(addCommem);
      ["feasts","saints"].forEach(function(k){
        if(data && Array.isArray(data[k])) data[k].forEach(function(x){
          addCommem(typeof x === "string" ? x : (x && (x.title || x.name || x.feast_name)));
        });
      });
      // Memorials of the repose of revered people who are not commemorated among the saints are not listed (see rocorAdjust),
      // nor entries the source data places on the wrong date (see MISDATED); the "(June 19 OC)" tags are left off
      hidden = list.filter(isMemorialOnly).length;
      moved = list.map(function(t){ return misdatedOn(state.date, t); }).filter(Boolean);
      list = list.filter(function(t){ return !isMemorialOnly(t) && !misdatedOn(state.date, t); }).map(cleanSaintName);
    }
    var ul = el("commemList"); ul.innerHTML="";
    list.forEach(function(t){ ul.appendChild(mk("li", "", t)); });
    // ROCOR commemorations the upstream data lacks, and the parish supplement (see SUPPLEMENT). Beside the printed
    // calendar's list only what that list does not already name is added, and nothing that concerns the source data.
    var supp = (data || cs) ? supplementFor(state.date, [summary].concat(list)) : [];
    if(cs) supp = supp.filter(function(x){ return x.src!==SUPP_SRC.moved; });
    supp.forEach(function(s){ var li=mk("li", "supp", s.t); li.appendChild(mk("small","sref"," — "+s.src)); ul.appendChild(li); });
    // A ROCOR feast the data lacks heads the day when the data has only the weekday's name (e.g. the Kazan Icon)
    var rocorFeast = supp.filter(function(x){ return x.feast; })[0];
    if(!cs && rocorFeast && /\bweek after Pentecost\b|^(monday|tuesday|wednesday|thursday|friday|saturday|sunday) of /i.test(summary)) el("summary").textContent = rocorFeast.t;
    el("commemSuppNote").textContent = cs ? "✦ Not among the calendar’s main commemorations above: added from the parish supplement (to be confirmed by Fr Dionysios), or from the ROCOR diocesan calendar."
      : "✦ Not in the daily data: added from the ROCOR calendar, or from the parish supplement (to be confirmed by Fr Dionysios).";
    show(el("commemSuppNote"), supp.length>0);
    // The credit the press asked for, on the days its calendar supplies the names
    el("commemCal").textContent = cs ? "The day’s main commemorations, named as in the "+cs.title+" (St. Innocent Press), with the press’s blessing. The printed calendar lists every saint of the day." : "";
    show(el("commemCal"), !!cs);
    el("commemHidden").textContent = [hidden ? (hidden===1 ? "Not listed: 1 entry in the source data is a memorial of the repose of a revered person, not the commemoration of a saint."
      : "Not listed: "+hidden+" entries in the source data are memorials of the repose of revered people, not commemorations of saints.") : "",
      moved.map(function(m){ return "Not listed here: "+m.why+"."; }).join(" ")].filter(Boolean).join(" ");
    show(el("commemHidden"), hidden>0 || moved.length>0);
    el("commemLink").setAttribute("href", orthoChristianURL(state.date));
    el("commemCount").textContent = String(list.length+supp.length);
    // The closed card shows the first name; a very long one (a commemoration that lists its companions) is cut short there
    var peek = list.filter(function(t){ return !/^begin/i.test(t); });
    var pk = peek[0] || list[0] || (supp[0] && supp[0].t) || "", pkCut = pk.length>120;
    if(pkCut) pk = pk.slice(0, pk.lastIndexOf(" ", 118)).replace(/[,;:]$/, "");
    el("commemPeek").textContent = pk + ((pkCut || (list.length+supp.length)>1) ? " …" : "");

    // Service notes
    var notes = data && data.service_notes;
    if(Array.isArray(notes)) notes = notes.filter(Boolean).join(" · ");
    el("notesText").textContent = notes || "";

    // Readings: the Liturgy Epistle and Gospel first, then the day's other readings
    var wrap = el("readings"), others = el("otherReadings");
    wrap.innerHTML=""; others.innerHTML="";
    wrap.className = "lang-"+state.lang; others.className = "cbody lang-"+state.lang;
    var readings = (data && data.readings) || [];
    if(!data){
      var off=mk("div","card"); off.id="offlineDay";
      off.appendChild(mk("p","eyebrow", cs ? "Readings" : "Readings and saints"));
      var op=mk("p","note",(cs ? "The readings of this day need a connection the first time." : "The readings, saints and fast of this day need a connection the first time.")+" Days you have opened, and the days you save in Settings → Offline reading, are kept on this device. The New Testament can be read in the Scripture tab.");
      op.style.margin="8px 0 0"; off.appendChild(op);
      wrap.appendChild(off);
    } else if(readings.length===0){
      var none=mk("div","card","No readings are listed for this day."); none.style.color="var(--muted2)";
      wrap.appendChild(none);
    }
    var main = readings.filter(isLiturgyReading), rest = readings.filter(function(r){ return !isLiturgyReading(r); });
    if(!main.length){ main = rest; rest = []; }          // a day without a Liturgy (e.g. Great Friday): show what is appointed
    var idx = 0;
    main.concat(rest).forEach(function(r){
      var i = idx++;
      // Open if it was open a moment ago; on a day's first showing, the Epistle and Gospel open by themselves when the reader
      // has chosen that (Customise Today)
      var isOpen = keepOpen.indexOf(i)>-1 || (!again && state.autoOpen && i<main.length);
      var card=mk("div","reading"+(isOpen ? " open" : "")+(i<main.length ? " primary" : ""));
      var head=mk("div","head"), h=mk("div","h");
      // Full lectionary label: e.g. "Vespers", "6th Matins Gospel", "Epistle — Apostles"
      var qual = String(r.desc || r.description || r.commemorated || "").trim();
      var srcLabel = String(r.source || "").trim();
      if(srcLabel.indexOf(",") > -1 && !qual){
        var sp = srcLabel.split(/,\s*/); srcLabel = sp[0]; qual = sp.slice(1).join(", ");
      }
      var fullLabel = srcLabel + (qual ? " — " + qual : "") + (r.demotedNote ? (qual ? " · " : " — ") + r.demotedNote : "");
      if(fullLabel) h.appendChild(mk("div","src",fullLabel));
      if(r.supp) h.appendChild(mk("div","rsrc","ROCOR — "+r.suppSrc));
      var disp = r.display||r.short_display||"";
      var ref=mk("div","ref", disp||"Reading");
      var badge=mk("span","ver","KJV");
      ref.appendChild(badge); h.appendChild(ref); head.appendChild(h);
      head.appendChild(mk("span","chev","▼"));
      head.setAttribute("role","button"); head.setAttribute("tabindex","0");
      head.setAttribute("aria-expanded", isOpen ? "true" : "false");
      function toggle(){ card.classList.toggle("open"); head.setAttribute("aria-expanded", card.classList.contains("open") ? "true":"false"); syncOpenAll(); }
      head.addEventListener("click", toggle);
      head.addEventListener("keydown", function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); toggle(); } });
      card.appendChild(head);

      var body=mk("div","body"), txt=mk("div","txt");
      if(r.supp && !(r.passage && r.passage.length)) fillPassageKJV(txt, r, state.renderSeq);
      else renderPassageKJV(txt, r);
      body.appendChild(txt);
      var pr = parseRef(disp);
      if(pr && pr.book>=40){
        var more=mk("button","linkbtn more","Read all of "+ntInfo(pr.book)[1]+" "+pr.segs[0].c+" →");
        more.addEventListener("click", function(){ openReader(pr.book, pr.segs[0].c, pr.segs[0].a, true); });
        body.appendChild(more);
      }
      card.appendChild(body);
      (i<main.length ? wrap : others).appendChild(card);

      if(state.lang!=="en") applyGreek(txt, disp, state.renderSeq);
      if(NKJV_ENABLED && state.txt==="nkjv") applyNKJV(txt, badge, disp, state.renderSeq);
    });
    el("otherCount").textContent = rest.length ? String(rest.length) : "";
    // What was adjusted for ROCOR on this day, said plainly
    el("rocorNote").textContent = adj.notes.join(" ");
    show(el("rocorNote"), adj.notes.length>0);
    el("otherCard").classList.toggle("open", othersOpen);
    el("otherHead").setAttribute("aria-expanded", othersOpen ? "true" : "false");

    // Reading tools: language and size sit with the readings; open-all only when several
    show(el("readingsCtl"), readings.length>0);
    show(el("openAllBtn"), main.length>1);
    syncOpenAll();
    var gn=el("gkEdNote");
    gn.textContent = "Greek text: " + GK_ED[state.gkEd].cite + ".";
    show(gn, readings.length>0 && state.lang!=="en");

    // Liturgical colour, lives, tracker, links, quote, St Theophan
    applyLit(litInfo(state.date, data));
    renderLives(data);
    each("#livesList .life", function(d,i){ if(livesOpen.indexOf(i)>-1) d.open=true; });
    renderTracker(fdesc);
    renderPrayersLink();
    el("studyFor").textContent = "For " + state.date.toLocaleDateString("en-AU",{weekday:"long",day:"numeric",month:"long"});
    el("troparLink").setAttribute("href", htmURL(state.date));
    el("tdHymns").setAttribute("href", htmURL(state.date));
    el("prologueLink").setAttribute("href", prologueURL(state.date));
    renderAzbyka();
    renderQuote();
    renderTheophan(readings);

    // What is shown depends on the day's content and on the reader's own choice (Customise Today)
    el("commemCard").setAttribute("data-has", (list.length+supp.length)>0 ? "1" : "");
    el("notesCard").setAttribute("data-has", notes ? "1" : "");
    el("otherCard").setAttribute("data-has", rest.length ? "1" : "");
    applyTodayLayout();

    var stamp = !data ? "Not connected" : (opts.cached ? ("Saved copy" + (opts.when? " · "+opts.when : "")) : ("Updated " + new Date().toLocaleTimeString("en-AU",{hour:"numeric",minute:"2-digit"})));
    el("stamp").textContent = stamp;

    show(el("content"), true);
    el("loading").classList.add("hidden");
  }
  function syncOpenAll(){
    var rs=document.querySelectorAll("#readings .reading");
    var anyClosed=Array.prototype.some.call(rs, function(r){ return !r.classList.contains("open"); });
    el("openAllBtn").textContent = anyClosed ? "Open all" : "Close all";
  }

  // ---------- Customise Today: what appears, and in what order ----------
  // The dates, season, fast and the Epistle and Gospel always come first. The other readings, the saints and the saying
  // of the Fathers follow in that order and can each be turned off. Prayers, hymns and resources come last, in the order
  // the reader chooses (pref:todayOrder); the prayers can be placed above the readings instead (pref:prayersFirst).
  // A section with nothing to show for the day (no service notes, say) stays hidden whatever the choice.
  var TODAY_SECTIONS = [
    {id:"others",  name:"Other readings of the day", sub:"Matins Gospel, Vespers readings and others"},
    {id:"saints",  name:"Saints of the Day", sub:"Commemorations and Lives of the Saints"},
    {id:"wisdom",  name:"Wisdom of the Fathers", sub:"A saying for the day"},
    {id:"tracker", name:"Next feast and Pascha", sub:"A countdown, with the details of the day’s fast"},
    {id:"prayers", name:"Morning and evening prayers", sub:"From the prayer book, with seasonal notes"},
    {id:"hymns",   name:"Troparia and kontakia", sub:"Link to the day’s hymns"},
    {id:"notes",   name:"Service notes", sub:"When the calendar gives them"},
    {id:"more",    name:"More for this day", sub:"St Theophan, the Prologue, service texts"}
  ];
  var SUPP_IDS = ["others","prayers","shortcuts","hymns","notes","more"];
  function sectionInfo(id){
    if(id==="shortcuts") return {id:id, name:"Prayer book shortcuts", sub:"The prayers you choose below"};
    return TODAY_SECTIONS.filter(function(t){ return t.id===id; })[0];
  }
  // The reader's order, with any section it does not mention put back in its usual place (version 38 orders had no
  // "others": the other readings were not yet under More for today)
  function suppOrder(){
    var a=(state.todayOrder||[]).filter(function(x,i,arr){ return SUPP_IDS.indexOf(x)>-1 && arr.indexOf(x)===i; });
    SUPP_IDS.forEach(function(x, i){ if(a.indexOf(x)<0) a.splice(Math.min(i, a.length), 0, x); });
    return a;
  }
  function sectionOn(id){ return state.todayHide.indexOf(id)<0; }
  function placeSupp(){
    var box=el("tdSupp"), content=el("content"), head=el("scriptureHead");
    suppOrder().forEach(function(id){
      var g=content.querySelector('.sgrp[data-grp="'+id+'"]'); if(!g) return;
      if(state.prayersFirst && (id==="prayers" || id==="shortcuts")) content.insertBefore(g, head);
      else box.appendChild(g);
    });
  }
  function applyTodayLayout(){
    placeSupp();
    each("#view-today [data-sec]", function(n){
      var id=n.getAttribute("data-sec"), on=sectionOn(id);
      if(n.hasAttribute("data-has") && !n.getAttribute("data-has")) on=false;
      if(id==="wisdom" && !currentQuote) on=false;
      show(n, on);
    });
    // "More for today" names what it holds, and is left out when it holds nothing
    var names={others:"Other readings", prayers:"Prayers", shortcuts:"Shortcuts", hymns:"Troparia", notes:"Service notes", more:"Resources"}, has=[];
    suppOrder().forEach(function(id){
      var g=document.querySelector('#tdSupp .sgrp[data-grp="'+id+'"]'); if(!g) return;
      if(Array.prototype.some.call(g.children, function(n){ return !n.classList.contains("hidden"); })) has.push(names[id]);
    });
    el("tdMoreSub").textContent = has.join(" · ");
    show(el("tdMore"), has.length>0 || !!state.moreOpen);
    paintMore();
  }
  // More for today opens and closes on request; the choice is remembered on this device
  function paintMore(){
    var open=!!state.moreOpen;
    el("tdMoreHead").setAttribute("aria-expanded", open ? "true" : "false");
    el("tdMore").classList.toggle("open", open);
    show(el("tdSupp"), open);
  }
  el("tdMoreHead").addEventListener("click", function(){
    state.moreOpen=!state.moreOpen; store.setItem("pref:moreOpen", state.moreOpen ? "1" : "0"); paintMore();
  });
  // The (i) beside the fast: its reason, notes and the general rule
  el("fastInfoBtn").addEventListener("click", function(){
    var open=el("fastMore").classList.contains("hidden");
    show(el("fastMore"), open); el("fastInfoBtn").setAttribute("aria-expanded", open ? "true" : "false");
  });
  // Reading options (language and text size), out of the way until wanted
  el("readOptBtn").addEventListener("click", function(){
    var open=el("readOpts").classList.contains("hidden");
    show(el("readOpts"), open); el("readOptBtn").setAttribute("aria-expanded", open ? "true" : "false");
  });
  function custSwitch(label, sub, on, attrs, onChange){
    var row=mk("div","srow"), lab=mk("span","sl",label); if(sub) lab.appendChild(mk("small","",sub));
    var sw=mk("button","switch"); sw.setAttribute("role","switch"); sw.setAttribute("aria-label", label);
    sw.setAttribute("aria-checked", on ? "true" : "false");
    Object.keys(attrs||{}).forEach(function(k){ sw.setAttribute(k, attrs[k]); });
    sw.appendChild(mk("span"));
    sw.addEventListener("click", function(){
      var v = sw.getAttribute("aria-checked")!=="true";
      sw.setAttribute("aria-checked", v ? "true" : "false");
      onChange(v);
    });
    row.appendChild(lab); row.appendChild(sw);
    return {row:row, sw:sw, lab:lab};
  }
  function sectionSwitch(s){
    return custSwitch(s.name, s.sub, sectionOn(s.id), {"data-sec-id":s.id}, function(on){
      state.todayHide = state.todayHide.filter(function(x){ return x!==s.id; });
      if(!on) state.todayHide.push(s.id);
      jset("pref:todayHide", state.todayHide);
      applyTodayLayout();
    });
  }
  function moveSupp(id, dir){
    var a=suppOrder(), i=a.indexOf(id), j=i+dir;
    if(i<0 || j<0 || j>=a.length) return;
    a.splice(i,1); a.splice(j,0,id);
    state.todayOrder=a; jset("pref:todayOrder", a);
    applyTodayLayout(); renderCustomise();
    var b=document.querySelector('#custList .ordbtn[data-grp="'+id+'"][data-move="'+(dir<0 ? "up" : "down")+'"]');
    if(b && !b.disabled) b.focus(); else { b=document.querySelector('#custList .ordbtn[data-grp="'+id+'"]:not([disabled])'); if(b) b.focus(); }
  }
  function renderCustomise(){
    var box=el("custList"); box.innerHTML="";
    function head(t, note){ box.appendChild(mk("p","eyebrow custh",t)); if(note) box.appendChild(mk("p","note custn",note)); }
    head("Readings");
    box.appendChild(custSwitch("Open the Epistle and Gospel automatically", "Their full text shows as soon as a day opens", state.autoOpen,
      {"data-pref":"autoOpen"}, function(on){ state.autoOpen=on; store.setItem("pref:autoOpen", on ? "1" : "0"); }).row);
    head("After the Gospel");
    ["saints","wisdom","tracker"].forEach(function(id){ box.appendChild(sectionSwitch(sectionInfo(id)).row); });
    head("More for today", "Closed until you open it. The arrows change the order.");
    var order=suppOrder();
    order.forEach(function(id, i){
      var s=sectionInfo(id), row;
      if(id==="shortcuts"){ row=mk("div","srow"); var lab=mk("span","sl",s.name); lab.appendChild(mk("small","",s.sub)); row.appendChild(lab); }
      else row=sectionSwitch(s).row;
      row.classList.add("ordrow");
      var mv=mk("span","ordbtns");
      [["up","↑",-1],["down","↓",1]].forEach(function(m){
        var b=mk("button","ordbtn",m[1]); b.setAttribute("data-grp", id); b.setAttribute("data-move", m[0]);
        b.setAttribute("aria-label", "Move "+s.name+(m[2]<0 ? " up" : " down"));
        if((m[2]<0 && i===0) || (m[2]>0 && i===order.length-1)) b.disabled=true;
        b.addEventListener("click", function(){ moveSupp(id, m[2]); });
        mv.appendChild(b);
      });
      row.insertBefore(mv, row.firstChild);
      box.appendChild(row);
    });
    box.appendChild(custSwitch("Prayers above the readings", "Morning and evening prayers and your shortcuts come first, always open", state.prayersFirst,
      {"data-pref":"prayersFirst"}, function(on){ state.prayersFirst=on; store.setItem("pref:prayersFirst", on ? "1" : "0"); applyTodayLayout(); }).row);
    prCustomise(el("custShortcuts"));     // shortcuts to the prayer book (75-prayer-book.js)
  }
  function openCustomise(){ renderCustomise(); openSheet("customiseSheet"); }
