  // ---------- Year at a glance ----------
  var FEASTS_FIXED=[
    [9,8,"Nativity of the Theotokos","blue"],
    [9,14,"Exaltation of the Cross","red"],
    [11,21,"Entry of the Theotokos","blue"],
    [12,25,"Nativity of Christ","white"],
    [1,6,"Theophany of the Lord","white"],
    [2,2,"Meeting of the Lord","blue"],
    [3,25,"Annunciation","blue"],
    [8,6,"Transfiguration","white"],
    [8,15,"Dormition of the Theotokos","blue"]
  ];
  function addD(d,n){ return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n); }
  function yearEvents(y){
    var o=calOffsetDays(), feasts=[], fasts=[];
    for(var yy=y-1; yy<=y; yy++){
      FEASTS_FIXED.forEach(function(f){
        var d=new Date(yy, f[0]-1, f[1]+o);
        if(d.getFullYear()===y) feasts.push({d:d, name:f[2], lit:f[3]});
      });
    }
    var P=paschaCivil(y);
    feasts.push({d:addD(P,-7), name:"Palm Sunday — Entry into Jerusalem", lit:"green"});
    feasts.push({d:P, name:"PASCHA — the Resurrection of Christ", lit:"white", pascha:true});
    feasts.push({d:addD(P,39), name:"Ascension of the Lord", lit:"white"});
    feasts.push({d:addD(P,49), name:"Pentecost — Day of the Holy Trinity", lit:"green"});
    feasts.sort(function(a,b){ return a.d-b.d; });
    for(var y2=y-1; y2<=y; y2++){
      var Py=paschaCivil(y2);
      [ {name:"Great Lent & Holy Week", s:addD(Py,-48), e:addD(Py,-1)},
        {name:"Apostles’ Fast",         s:addD(Py,57),  e:new Date(y2,5,28+o)},
        {name:"Dormition Fast",         s:new Date(y2,7,1+o),  e:new Date(y2,7,14+o)},
        {name:"Nativity Fast",          s:new Date(y2,10,15+o), e:new Date(y2,11,24+o)}
      ].forEach(function(r){
        if(r.e<r.s) return;                                        // NS years can lose the Apostles' Fast
        if(r.e.getFullYear()>=y && r.s.getFullYear()<=y) fasts.push(r);
      });
    }
    fasts.sort(function(a,b){ return a.s-b.s; });
    return {feasts:feasts, fasts:fasts};
  }
  var yearShown=null;
  function fmtYD(d){ return d.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"}); }
  function fmtYR(r){
    var days=Math.round((r.e-r.s)/86400000)+1, opt={day:"numeric",month:"short"};
    var s=r.s.toLocaleDateString("en-AU",opt)+(r.s.getFullYear()!==yearShown? " "+r.s.getFullYear() : "");
    var e=r.e.toLocaleDateString("en-AU",opt)+(r.e.getFullYear()!==yearShown? " "+r.e.getFullYear() : "");
    return s+" – "+e+" · "+days+" days";
  }

  // ---------- Calendar view: month · week · year, a day panel and the fasting notes ----------
  var calMonth=null, calSel=null, calPane="month", calSyncedTo=null;
  function fastLog(){ return jget("user:fastlog", {}) || {}; }
  function syncCalToDay(force){
    // The calendar opens on the day being read; if that day has not changed, the reader's place is kept.
    if(force || !calSel || calSyncedTo!==state.date.getTime()){
      calSel=dayOnly(state.date); calMonth=new Date(calSel.getFullYear(), calSel.getMonth(), 1);
      calSyncedTo=state.date.getTime(); yearShown=calSel.getFullYear();
    }
  }
  function openCalendar(){
    syncCalToDay(true);
    if(state.tab==="calendar") renderCalendar(); else showTab("calendar");
  }
  function openDay(d){
    state.date=dayOnly(d); syncTodayBtn();
    showTab("today"); window.scrollTo(0,0); load();
  }
  function selectDay(d, reveal){
    calSel=dayOnly(d);
    if(!calMonth || calSel.getMonth()!==calMonth.getMonth() || calSel.getFullYear()!==calMonth.getFullYear())
      calMonth=new Date(calSel.getFullYear(), calSel.getMonth(), 1);
    renderCalendar();
    if(reveal) revealPanel();
  }
  function revealPanel(){
    var p=el("dayPanel"); if(p.classList.contains("hidden")) return;
    var r=p.getBoundingClientRect(), bottom=window.innerHeight-(el("tabs").offsetHeight||62);
    if(r.top > bottom-110){
      var smooth=!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
      try{ p.scrollIntoView({block:"nearest", behavior: smooth ? "smooth" : "auto"}); }catch(e){ p.scrollIntoView(false); }
    }
  }
  function renderCalendar(){
    if(!calSel) syncCalToDay(true);
    each("#calSeg button", function(b){ b.classList.toggle("active", b.getAttribute("data-pane")===calPane); });
    show(el("calMonthPane"), calPane==="month"); show(el("calWeekPane"), calPane==="week"); show(el("calYearPane"), calPane==="year");
    if(calPane==="month") renderCal();
    if(calPane==="week") renderWeek();
    if(calPane==="year"){ if(!yearShown) yearShown=calMonth.getFullYear(); renderYear(); }
    show(el("fastPeriods"), calPane==="month");
    show(el("dayPanel"), calPane!=="year");
    renderDayPanel(); renderFastCard();
  }
  each("#calSeg button", function(b){ b.addEventListener("click", function(){
    calPane=b.getAttribute("data-pane"); if(calPane==="year") yearShown=calMonth.getFullYear(); renderCalendar();
  }); });

  // A day's cell: the colour and code of its fast, a cross for a great feast, the liturgical colour of a feast or of
  // Lent and the Paschal season, a mark for the reader's own fasting note, and one for a meal plan
  function renderCal(){
    var y=calMonth.getFullYear(), mo=calMonth.getMonth();
    el("calTitle").textContent = calMonth.toLocaleDateString("en-AU",{month:"long"});
    el("calYearBtn").textContent = String(y);
    var first=new Date(y,mo,1);
    var startOffset=(first.getDay()+6)%7;                            // Monday-start grid
    var start=new Date(y,mo,1-startOffset);
    var today=startOfToday(), log=fastLog(), meals=mealsAll();
    var grid=el("calGrid"); grid.innerHTML="";
    ["M","T","W","T","F","S","S"].forEach(function(wd){ grid.appendChild(mk("div","cwd",wd)); });
    for(var i=0;i<42;i++){
      var d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);
      var fi=fastInfo(d), dr=dayRule(d), r=fi.rule;
      var cell=mk("button","cd lv-"+fi.lv+(r.f===1?" f1":"")+(r.f===2?" f2":"")+(dr.cat!=="free"?" cat-"+dr.cat:"")+
        (d.getMonth()!==mo?" om":"")+(sameDay(d,today)?" tod":"")+(sameDay(d,calSel)?" sel":""));
      var li=litInfo(d, null);
      cell.appendChild(mk("span","n",String(d.getDate())));
      if(fi.code) cell.appendChild(mk("span","fc",fi.code));
      if(r.feast) cell.appendChild(mk("span","mk","✚"));
      // A dot for the colour of a feast, of Great Lent and of the Paschal season (ordinary gold days and the red of the
      // other fasts are left plain, so that the fasting colours stay readable)
      if(LIT_DOT[li.key] && (li.basis==="feast" || (li.basis==="season" && li.key!=="red" && li.key!=="gold"))){
        var dot=mk("span","ld"+(li.key==="black"?" blk":"")); dot.style.background=LIT_DOT[li.key]; cell.appendChild(dot);
      }
      var note=log[isoKey(d)], plan=meals[isoKey(d)];
      if(note || plan){
        var mks=mk("span","marks");
        if(note) mks.appendChild(mk("span","kept", note==="k" ? "✓" : "½"));
        if(plan) mks.appendChild(mealIcon("mlk"));
        cell.appendChild(mks);
      }
      cell.setAttribute("aria-label", d.toLocaleDateString("en-AU",{weekday:"long",day:"numeric",month:"long"})+" — "+fi.label+
        (fi.verify ? " ("+fi.verify.label.toLowerCase()+")" : "")+(r.feast?" — "+r.feast:"")+(plan?" — meal plan":"")+(note ? " — your note: "+(note==="k" ? "kept" : "kept in part") : ""));
      if(r.feast) cell.title=r.feast;
      (function(dd){ cell.addEventListener("click", function(){
        if(sameDay(dd,calSel)) openDay(dd); else selectDay(dd, true);   // first tap selects, second opens
      }); })(d);
      grid.appendChild(cell);
    }
    renderLegend(el("calLegend"));
    renderPeriods();
  }
  function mealIcon(cls){
    var NS="http://www.w3.org/2000/svg", sv=document.createElementNS(NS,"svg"), u=document.createElementNS(NS,"use");
    sv.setAttribute("class","i "+(cls||"")); sv.setAttribute("aria-hidden","true"); u.setAttribute("href","#i-meal"); sv.appendChild(u);
    return sv;
  }
  // The key: every fasting level with its colour, code and words, then the marks
  function renderLegend(box){
    var chips=el("calKeyChips"); chips.innerHTML="";
    FAST_CAT_ORDER.forEach(function(lv){ if(FAST_CAT[lv].code) chips.appendChild(mk("i","lg lv-"+lv, FAST_CAT[lv].code)); });
    chips.appendChild(mk("b","lgk","✚")); chips.appendChild(mealIcon("lgm"));
    box.innerHTML="";
    FAST_CAT_ORDER.forEach(function(lv){
      var c=FAST_CAT[lv], it=mk("span","lgi");
      it.appendChild(mk("i","lg lv-"+lv, c.code));
      it.appendChild(document.createTextNode(lv==="free" ? "No fast" : c.short));
      box.appendChild(it);
    });
    var f=mk("span","lgi"); f.appendChild(mk("b","lgk","✚")); f.appendChild(document.createTextNode("Great feast")); box.appendChild(f);
    var m=mk("span","lgi"); m.appendChild(mealIcon("lgm")); m.appendChild(document.createTextNode("Meal plan")); box.appendChild(m);
    var t=mk("span","lgi"); t.appendChild(mk("i","lg lgt","1")); t.appendChild(document.createTextNode("Today")); box.appendChild(t);
  }
  // The fasting seasons and the single fast days still to come, from the month shown (or from today in this month)
  function fastPeriods(from){
    var out=[], seen={}, o=calOffsetDays();
    [from.getFullYear(), from.getFullYear()+1].forEach(function(y){
      yearEvents(y).fasts.forEach(function(f){ var k=f.name+f.s.getTime(); if(!seen[k]){ seen[k]=1; out.push({name:f.name, s:f.s, e:f.e}); } });
      [[0,5,"Eve of Theophany"],[7,29,"Beheading of St John the Baptist"],[8,14,"Exaltation of the Cross"]].forEach(function(x){
        var d=new Date(y, x[0], x[1]+o), k=x[2]+d.getTime();
        if(!seen[k]){ seen[k]=1; out.push({name:x[2], s:d, e:d, one:true}); }
      });
    });
    return out.filter(function(p){ return p.e>=from; }).sort(function(a,b){ return a.s-b.s; });
  }
  function renderPeriods(){
    var today=startOfToday(), first=new Date(calMonth.getFullYear(), calMonth.getMonth(), 1);
    var last=new Date(calMonth.getFullYear(), calMonth.getMonth()+1, 0);
    var from = (today>=first && today<=last) ? today : first;
    var box=el("fpList"); box.innerHTML="";
    var opt={weekday:"short",day:"numeric",month:"short",year:"numeric"};
    fastPeriods(from).slice(0,4).forEach(function(p){
      var row=mk("button","fprow");
      var days=Math.round((p.e-p.s)/86400000)+1, o1={day:"numeric",month:"short"}, o2={day:"numeric",month:"short",year:"numeric"};
      var t=mk("span","fpx"); t.appendChild(mk("b","",p.name));
      var when = p.one ? p.s.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short",year:"numeric"})+" · "+fastInfo(p.s).short
                       : p.s.toLocaleDateString("en-AU", p.s.getFullYear()===p.e.getFullYear() ? o1 : o2)+" – "+p.e.toLocaleDateString("en-AU",o2)+" · "+days+" days";
      var st="";
      if(today>=p.s && today<=p.e) st = p.one ? "today" : "now, day "+(Math.round((today-p.s)/86400000)+1)+" of "+days;
      else if(p.s>today){ var n=Math.round((p.s-today)/86400000); st = n===1 ? "begins tomorrow" : "in "+n+" days"; }
      var sm=mk("small","",when); if(st) sm.appendChild(mk("span","fpst"," · "+st));
      t.appendChild(sm);
      row.appendChild(t); row.appendChild(mk("span","larr","›"));
      row.setAttribute("aria-label", p.name+", "+when+(st ? ", "+st : "")+". Show it in the calendar");
      row.addEventListener("click", function(){ selectDay(p.s<today && p.e>=today ? today : p.s, true); });
      box.appendChild(row);
    });
  }
  function calNav(n){ calMonth=new Date(calMonth.getFullYear(), calMonth.getMonth()+n, 1); renderCalendar(); }

  function weekStart(d){ var t=dayOnly(d); return new Date(t.getFullYear(), t.getMonth(), t.getDate()-((t.getDay()+6)%7)); }
  // The week as a planner: Monday to Sunday, each day's civil and Old Style dates, its fast in words with the reason for
  // any allowance, a great feast, the reader's own note, and the meal plan when there is one
  var weekMeals = store.getItem("pref:weekMeals")!=="0";
  var weekOpen = {};                 // which days' meal plans are open in the week (for this visit only)
  function weekDays(d){ var s=weekStart(d), out=[]; for(var i=0;i<7;i++) out.push(addD(s,i)); return out; }
  function renderWeek(){
    var days=weekDays(calSel), s=days[0], e=days[6], today=startOfToday(), log=fastLog(), meals=mealsAll();
    var o1={day:"numeric",month:"short"}, o2={day:"numeric",month:"short",year:"numeric"};
    el("wkTitle").textContent = s.toLocaleDateString("en-AU",o1)+" – "+e.toLocaleDateString("en-AU",o2);
    renderWeekSummary(days);
    el("wkMealsSw").setAttribute("aria-checked", weekMeals ? "true" : "false");
    var box=el("wkRows"); box.innerHTML="";
    days.forEach(function(d){
      var fi=fastInfo(d), k=isoKey(d);
      var row=mk("div","wrow lv-"+fi.lv+(sameDay(d,today)?" tod":"")+(sameDay(d,calSel)?" sel":""));
      var main=mk("button","wmain");
      var wd=mk("span","wd"); wd.appendChild(mk("small","",d.toLocaleDateString("en-AU",{weekday:"short"}))); wd.appendChild(mk("b","",String(d.getDate())));
      main.appendChild(wd);
      var wx=mk("span","wx");
      wx.appendChild(mk("span","wl", fi.label==="Fast-free" || fi.lv==="free" ? fi.label : fi.short));
      var sub=[tMonthDay(menaionOf(d))+" OS"]; if(fi.name) sub.push(fi.name);
      wx.appendChild(mk("small","",sub.join(" · ")));
      if(fi.feast) wx.appendChild(mk("small","wfeast","✚ "+fi.feast));
      if(fi.reason && !(fi.feast && fi.reason.indexOf(fi.feast)>-1)) wx.appendChild(mk("small","wwhy", fi.reason.charAt(0).toUpperCase()+fi.reason.slice(1)));
      // the kind of strict fast, on a day taken from the printed calendar: xerophagy, or food without oil
      if(fi.kindText) wx.appendChild(mk("small","wwhy wkind", fi.kindText.charAt(0).toUpperCase()+fi.kindText.slice(1)));
      if(fi.verify) wx.appendChild(mk("small","wflag", fi.verify.label));
      var note=log[k]; if(note) wx.appendChild(mk("small","wnote", note==="k" ? "Your note: kept" : "Your note: kept in part"));
      var plan=meals[k];
      if(plan && !weekMeals) wx.appendChild(mk("small","wnote","Meal plan made"));
      main.appendChild(wx);
      var sw=mk("span","sw fbadge lv-"+fi.lv+" cat-"+dayRule(d).cat, fi.code); sw.setAttribute("aria-hidden","true"); main.appendChild(sw);
      main.setAttribute("aria-label", d.toLocaleDateString("en-AU",{weekday:"long",day:"numeric",month:"long"})+" — "+fastLine(fi)+(fi.feast?" — "+fi.feast:"")+(plan?" — meal plan":""));
      (function(dd){ main.addEventListener("click", function(){ if(sameDay(dd,calSel)) openDay(dd); else selectDay(dd, true); }); })(d);
      row.appendChild(main);
      if(plan && weekMeals){
        // The plan in one short line; its details open in place
        var open=!!weekOpen[k];
        var mb=mk("button","wmealbtn"); mb.setAttribute("aria-expanded", open ? "true" : "false");
        mb.appendChild(mealIcon("wmi")); mb.appendChild(mk("span","wms", mealSummary(plan))); mb.appendChild(mk("span","chev","▼"));
        var mm=mk("span","wmeal"+(open ? "" : " hidden"));
        var mt=mk("span","wmt");
        ["b","l","d","n"].forEach(function(f){ if(plan[f]){ var ln=mk("span","wml"); ln.appendChild(mk("b","",MEAL_NAMES[f]+": ")); ln.appendChild(document.createTextNode(plan[f])); mt.appendChild(ln); } });
        mm.appendChild(mt);
        (function(kk, btn, box){ btn.addEventListener("click", function(){
          weekOpen[kk]=!weekOpen[kk]; btn.setAttribute("aria-expanded", weekOpen[kk] ? "true" : "false"); show(box, !!weekOpen[kk]);
        }); })(k, mb, mm);
        row.appendChild(mb); row.appendChild(mm);
      }
      box.appendChild(row);
    });
  }
  // How a day that differs from the usual pattern is described (the week's summary and shared copies of a month)
  var SEASON_NAMES = /^(Great Lent|Holy Week|Apostles’ Fast|Dormition Fast|Nativity Fast|Cheesefare Week|Christmastide|Bright Week|Trinity Week|Week of the Publican and the Pharisee)$/;
  function notableText(fi){
    var special = fi.name && !/ fast$/.test(fi.name) && !SEASON_NAMES.test(fi.name) && fi.name!==fi.feast;
    var rs = (fi.reason && !(fi.feast && fi.reason.indexOf(fi.feast)>-1)) ? fi.reason : "";
    var tail = [special ? fi.name : "", rs].filter(Boolean).join(", ");
    return (fi.feast ? "✚ "+fi.feast+" — " : "")+fi.short+(tail ? " — "+tail : "");
  }
  // The week in brief: how many days of each kind, and the days that differ from the usual pattern (feasts, allowances
  // for a saint, single fast days)
  function renderWeekSummary(days){
    var box=el("wkSum"); box.innerHTML="";
    var n={}, notable=[], seasons=[];
    days.forEach(function(d){
      var fi=fastInfo(d), r=fi.rule;
      n[fi.lv]=(n[fi.lv]||0)+1;
      if(fi.notable) notable.push({d:d, fi:fi});
      if(/^(lent|apostles|dormition|nativity|cheesefare|free)$/.test(r.season) && !/^(Lazarus|Palm|Eve of|Theophany$)/.test(r.name) && seasons.indexOf(r.name)<0) seasons.push(r.name);
    });
    box.appendChild(mk("p","eyebrow","This week"+(seasons.length ? " · "+seasons.join(", ") : "")));
    var chips=mk("div","wkchips");
    FAST_CAT_ORDER.forEach(function(lv){
      if(!n[lv]) return;
      // A code and a count ("S 2 days"); the words are in each day's row and in the key
      var c=mk("span","wkchip"), words=(lv==="free" ? "No fast" : FAST_CAT[lv].short);
      c.appendChild(mk("span","fbadge lv-"+lv, FAST_CAT[lv].code));
      c.appendChild(document.createTextNode(n[lv]+(n[lv]===1 ? " day" : " days")));
      c.setAttribute("title", words); c.setAttribute("aria-label", words+": "+n[lv]+(n[lv]===1 ? " day" : " days"));
      chips.appendChild(c);
    });
    box.appendChild(chips);
    if(notable.length){
      box.appendChild(mk("p","wkexh","Feasts and exceptions"));
      var ul=mk("ul","wkex");
      notable.forEach(function(x){
        var li=mk("li");
        li.appendChild(mk("b","",x.d.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"})+": "));
        li.appendChild(document.createTextNode(notableText(x.fi)));
        ul.appendChild(li);
      });
      box.appendChild(ul);
    } else box.appendChild(mk("p","wkexh","No feasts or exceptions this week."));
  }
  function renderYear(){
    el("yrTitle").textContent=String(yearShown);
    var ev=yearEvents(yearShown), b=el("yrBody"); b.innerHTML="";
    b.appendChild(mk("p","eyebrow","The Great Feasts"));
    ev.feasts.forEach(function(f){
      var r=mk("button","yrow"+(f.pascha?" pascha":""));
      var dot=mk("span","ydot ydot-"+f.lit); dot.style.background=LIT_DOT[f.lit]||LIT_DOT.gold; r.appendChild(dot);
      r.appendChild(mk("span","ynm",f.name));
      r.appendChild(mk("span","ydt",fmtYD(f.d)));
      r.addEventListener("click", function(){ openDay(f.d); });
      b.appendChild(r);
    });
    b.appendChild(mk("p","eyebrow","The Fasting Seasons"));
    ev.fasts.forEach(function(f){
      var r=mk("div","yfast");
      r.appendChild(mk("span","ynm",f.name));
      r.appendChild(mk("span","ydt2",fmtYR(f)));
      b.appendChild(r);
    });
  }
  function renderDayPanel(){
    var fi=fastInfo(calSel), dr=dayRule(calSel), tone=toneOfWeek(calSel);
    el("dpDate").textContent = fmtDate(calSel);
    el("dpSub").textContent = tMonthDay(menaionOf(calSel)) + ", Old Style" + (tone ? " · Tone " + tone : "");
    var code=el("dpCode"); code.className="fbadge lv-"+fi.lv; code.textContent=fi.code;
    var pill=el("dpPill"); pill.className="lv-"+fi.lv+" cat-"+dr.cat; pill.textContent=fi.label;
    el("dpWhy").textContent = [fi.excl, fastContext(fi)].filter(Boolean).join(" · ");
    el("dpFlag").textContent = fi.verify ? fi.verify.label+": "+fi.verify.text : "";
    show(el("dpFlag"), !!fi.verify);
    el("dpFeast").textContent = fi.feast ? "✚ "+fi.feast : ""; show(el("dpFeast"), !!fi.feast);
    show(el("dpJournal"), fi.f>0 && calSel<=startOfToday());   // a note can be made on the day or afterwards
    var cur=fastLog()[isoKey(calSel)] || "";
    each("#logSeg button", function(b){ b.classList.toggle("active", b.getAttribute("data-log")===cur); });
    var ta=el("fastNoteText");
    if(document.activeElement!==ta){ ta.setAttribute("data-day", isoKey(calSel)); ta.value = fastNotes()[isoKey(calSel)] || ""; }
    renderMealBox();
  }
  // A private written note for a fast day (user:fastnotes), kept on this device only
  function fastNotes(){ var o=jget("user:fastnotes", {}); return (o && typeof o==="object" && !Array.isArray(o)) ? o : {}; }
  var noteT=null;
  function saveFastNote(){
    clearTimeout(noteT);
    var ta=el("fastNoteText"), o=fastNotes(), k=ta.getAttribute("data-day") || isoKey(calSel), v=ta.value.slice(0,500);
    if(v.trim()) o[k]=v; else delete o[k];
    jset("user:fastnotes", o);
  }
  el("fastNoteText").addEventListener("input", function(){ clearTimeout(noteT); noteT=setTimeout(saveFastNote, 400); });
  el("fastNoteText").addEventListener("blur", saveFastNote);
  each("#logSeg button", function(b){ b.addEventListener("click", function(){
    var log=fastLog(), k=isoKey(calSel), v=b.getAttribute("data-log");
    if(v) log[k]=v; else delete log[k];
    jset("user:fastlog", log); renderCalendar();
  }); });
  function renderFastCard(){
    var so=seasonOf(calSel);
    show(el("seasonBox"), !!so);
    if(so){
      el("seasonText").textContent = so.name+" — day "+so.day+" of "+so.len;
      el("seasonBar").style.width = Math.round(so.day/so.len*100)+"%";
    }
    var y=calSel.getFullYear(), mo=calSel.getMonth(), log=fastLog(), fastDays=0, kept=0, part=0;
    for(var d=new Date(y,mo,1); d.getMonth()===mo; d=addD(d,1)){
      if(fastRule(d).f>0) fastDays++;
      var n=log[isoKey(d)]; if(n==="k") kept++; else if(n==="p") part++;
    }
    var mname=calSel.toLocaleDateString("en-AU",{month:"long",year:"numeric"});
    var s=mname+": "+fastDays+(fastDays===1?" fast day":" fast days")+" by the general rule";
    if(kept||part) s+=". Your notes: "+kept+" kept"+(part ? ", "+part+" kept in part" : "");
    el("logSum").textContent = s+".";
  }
  el("calPrev").addEventListener("click", function(){ calNav(-1); });
  el("calNext").addEventListener("click", function(){ calNav(1); });
  el("wkPrev").addEventListener("click", function(){ selectDay(addD(calSel,-7)); });
  el("wkNext").addEventListener("click", function(){ selectDay(addD(calSel,7)); });
  el("dpOpen").addEventListener("click", function(){ openDay(calSel); });
  el("calYearBtn").addEventListener("click", function(){ calPane="year"; yearShown=calMonth.getFullYear(); renderCalendar(); });
  el("yrPrev").addEventListener("click", function(){ if(yearShown>1901){ yearShown--; renderYear(); } });
  el("yrNext").addEventListener("click", function(){ if(yearShown<2098){ yearShown++; renderYear(); } });
  el("yrShare").addEventListener("click", function(){ shareCanvas(buildYearTile(), "church-year-"+yearShown+".png"); });
  el("calTitle").addEventListener("click", function(){
    var dp=el("datePick"); dp.value = isoKey(calSel);
    if(dp.showPicker){ try{ dp.showPicker(); }catch(e){ dp.click(); } } else { dp.click(); }
  });
  el("datePick").addEventListener("change", function(){
    var v=el("datePick").value; if(!v) return;
    var p=v.split("-");
    selectDay(new Date(parseInt(p[0],10), parseInt(p[1],10)-1, parseInt(p[2],10)), true);
  });
  // From Today's fasting box straight to the week planner
  el("fastWeek").addEventListener("click", function(){ calPane="week"; openCalendar(); });
  el("wkMealsSw").addEventListener("click", function(){
    weekMeals = !weekMeals; store.setItem("pref:weekMeals", weekMeals ? "1" : "0"); renderWeek();
  });
  el("weekShare").addEventListener("click", function(){ openSchedShare("week"); });
  el("monthShare").addEventListener("click", function(){ openSchedShare("month"); });
