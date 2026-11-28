  // ---------- Meal plans (version 38) ----------
  // Breakfast, lunch, dinner and a note for a day, planned ahead in the Calendar. Kept only on this device, in
  // user:meals as {"YYYY-MM-DD": {b, l, d, n}}; included in a backup; never sent anywhere. A plan is for today or a day
  // ahead — the record of a fast already kept is the separate fasting note (user:fastlog, user:fastnotes). The app shows
  // the day's general fasting rule beside a plan; it never judges whether a meal keeps the fast.
  var MEAL_FIELDS = ["b","l","d","n"], MEAL_MAX = {b:200, l:200, d:200, n:500};
  var MEAL_NAMES = {b:"Breakfast", l:"Lunch", d:"Dinner", n:"Notes"};
  function cleanMeal(m){
    if(!m || typeof m!=="object" || Array.isArray(m)) return null;
    var o={}, any=false;
    MEAL_FIELDS.forEach(function(f){
      if(typeof m[f]==="string"){ var v=m[f].slice(0, MEAL_MAX[f]); if(v.trim()){ o[f]=v; any=true; } }
    });
    return any ? o : null;
  }
  function mealsAll(){
    var o=jget("user:meals", {});
    return (o && typeof o==="object" && !Array.isArray(o)) ? o : {};
  }
  function mealOf(k){ return cleanMeal(mealsAll()[k]); }
  function setMeal(k, m){
    var all=mealsAll(), c=cleanMeal(m);
    if(c) all[k]=c; else delete all[k];
    jset("user:meals", all);
  }
  function mealSummary(m){ return m ? MEAL_FIELDS.filter(function(f){ return m[f]; }).map(function(f){ return MEAL_NAMES[f]; }).join(" · ") : ""; }

  // ----- the meal plan in the Calendar's day panel: closed until the reader opens it -----
  var mealOpen=false, mealT=null;
  function mealInputs(){ return [el("mealB"), el("mealL"), el("mealD"), el("mealN")]; }
  function renderMealBox(){
    var k=isoKey(calSel), m=mealOf(k), past=calSel<startOfToday(), fi=fastInfo(calSel);
    // A past day keeps a plan made for it (to look at, copy or clear); a new plan is for today or a day ahead
    show(el("mealBox"), !past || !!m);
    el("mealStat").textContent = m ? (past ? "Planned: " : "")+mealSummary(m) : "Nothing planned";
    el("mealHead").setAttribute("aria-expanded", mealOpen ? "true" : "false");
    el("mealBox").classList.toggle("open", mealOpen);
    show(el("mealBody"), mealOpen);
    var rl=el("mealRule"); rl.innerHTML=""; rl.className="mrule lv-"+fi.lv;
    rl.appendChild(mk("span","fbadge lv-"+fi.lv, fi.code));
    var t=mk("span","mrt"); t.appendChild(mk("b","", fi.label));
    var sub=[fi.excl, fastContext(fi)].filter(Boolean).join(" · "); if(sub) t.appendChild(mk("small","",sub));
    t.appendChild(mk("small","mrg","The general rule for "+calSel.toLocaleDateString("en-AU",{weekday:"long",day:"numeric",month:"long"})+"."));
    rl.appendChild(t);
    mealInputs().forEach(function(inp){
      if(document.activeElement===inp && inp.getAttribute("data-day")===k) return;     // never disturb what is being typed
      inp.setAttribute("data-day", k);
      inp.value = (m && m[inp.getAttribute("data-f")]) || "";
      inp.disabled = past;
    });
    el("mealCopy").disabled = !m; el("mealRepeat").disabled = !m;
    show(el("mealClear"), !!m); disarmClear();
    el("mealPriv").textContent = past ? "This day has passed, so its plan is kept as it was. You can copy it to a day ahead, or clear it."
      : "Your plan stays on this device. The app shows the day’s general rule beside it but does not check what you plan to eat.";
  }
  function saveMealNow(){
    clearTimeout(mealT);
    var ins=mealInputs(), k=ins[0].getAttribute("data-day");
    if(!k || ins[0].disabled) return;
    var m={}; ins.forEach(function(inp){ m[inp.getAttribute("data-f")]=inp.value; });
    var before=JSON.stringify(mealOf(k)); setMeal(k, m);
    if(JSON.stringify(mealOf(k))!==before) refreshMealMarks();
  }
  // Redraws the calendar's marks and the panel's line without touching what is being typed
  function refreshMealMarks(){
    if(state.tab!=="calendar") return;
    if(calPane==="month") renderCal(); else if(calPane==="week") renderWeek();
    renderMealBox();
  }
  el("mealHead").addEventListener("click", function(){ mealOpen=!mealOpen; renderMealBox(); });
  mealInputs().forEach(function(inp, i){
    inp.addEventListener("input", function(){ clearTimeout(mealT); mealT=setTimeout(saveMealNow, 400); });
    inp.addEventListener("blur", saveMealNow);
    if(inp.tagName==="INPUT") inp.addEventListener("keydown", function(e){
      if(e.key==="Enter"){ e.preventDefault(); var next=mealInputs()[i+1]; if(next) next.focus(); }
    });
  });
  // Clearing asks once more on the same button, so a plan is not lost by a stray tap
  var clearT=null;
  function disarmClear(){ clearTimeout(clearT); var b=el("mealClear"); b.removeAttribute("data-armed"); b.textContent="Clear this plan"; }
  el("mealClear").addEventListener("click", function(){
    var b=el("mealClear"), k=isoKey(calSel);
    if(!b.hasAttribute("data-armed")){
      b.setAttribute("data-armed","1"); b.textContent="Tap again to clear";
      clearTimeout(clearT); clearT=setTimeout(disarmClear, 4000); return;
    }
    disarmClear(); clearTimeout(mealT);
    setMeal(k, null);
    mealInputs().forEach(function(inp){ inp.value=""; });
    refreshMealMarks(); toast("Meal plan cleared");
  });

  // ----- copying a plan to another day, or repeating it on several -----
  // Each day in the picker shows its general fasting rule (colour, code and, once chosen, in words), so the reader can
  // see where a plan may not suit the day. The plan itself is copied exactly as it is.
  var MP={mode:"copy", src:"", month:null, sel:[], conflict:"replace"};
  function openMealPick(mode){
    saveMealNow();
    var k=isoKey(calSel); if(!mealOf(k)) return;
    var today=startOfToday(), from = calSel<today ? today : calSel;
    MP.mode=mode; MP.src=k; MP.sel=[]; MP.conflict="keep";          // version 39: existing plans are kept unless replacing is chosen
    MP.month=new Date(from.getFullYear(), from.getMonth(), 1);
    el("mpTitle").textContent = mode==="copy" ? "Copy this plan to another day" : "Repeat this plan on other days";
    el("mpIntro").textContent = (mode==="copy" ? "Choose the day." : "Tap each day you want.")+
      " Each day shows the Church’s general fasting rule. The plan is copied as it is: the app does not change or check it.";
    each("#mpConflict .opt", function(o){ o.classList.toggle("active", o.getAttribute("data-mode")==="keep"); });
    renderMealPick(); openSheet("mealPickSheet");
  }
  function renderMealPick(){
    var y=MP.month.getFullYear(), mo=MP.month.getMonth(), today=startOfToday(), meals=mealsAll();
    var srcDay=parseISODay(MP.src), srcFi=fastInfo(srcDay);
    el("mpMonth").textContent = MP.month.toLocaleDateString("en-AU",{month:"long",year:"numeric"});
    el("mpPrev").disabled = (y*12+mo) <= (today.getFullYear()*12+today.getMonth());
    var grid=el("mpGrid"); grid.innerHTML="";
    ["M","T","W","T","F","S","S"].forEach(function(wd){ grid.appendChild(mk("div","cwd",wd)); });
    var off=(new Date(y,mo,1).getDay()+6)%7;
    for(var i=0;i<off;i++){ var bl=mk("span","cd blank"); bl.setAttribute("aria-hidden","true"); grid.appendChild(bl); }
    for(var d=new Date(y,mo,1); d.getMonth()===mo; d=addD(d,1)){
      var k=isoKey(d), fi=fastInfo(d), past=d<today, src=(k===MP.src), on=MP.sel.indexOf(k)>-1;
      var c=mk("button","cd lv-"+fi.lv+(on?" picked":"")+(past||src?" om":"")+(sameDay(d,today)?" tod":""));
      c.appendChild(mk("span","n",String(d.getDate())));
      if(fi.code) c.appendChild(mk("span","fc",fi.code));
      if(meals[k]){ var mks=mk("span","marks"); mks.appendChild(mealIcon("mlk")); c.appendChild(mks); }
      c.disabled = past || src;
      c.setAttribute("aria-pressed", on ? "true" : "false");
      c.setAttribute("data-day", k);
      c.setAttribute("aria-label", d.toLocaleDateString("en-AU",{weekday:"long",day:"numeric",month:"long"})+" — "+fi.label+
        (meals[k] ? " — already has a plan" : "")+(src ? " — the plan’s own day" : ""));
      (function(kk){ c.addEventListener("click", function(){
        var at=MP.sel.indexOf(kk);
        if(MP.mode==="copy") MP.sel = at>-1 ? [] : [kk];
        else if(at>-1) MP.sel.splice(at,1); else MP.sel.push(kk);
        MP.sel.sort(); renderMealPick();
      }); })(k);
      grid.appendChild(c);
    }
    // The chosen days, each with its rule in words, and where a day's rule is stricter than the plan's own day
    var box=el("mpSel"); box.innerHTML="";
    var clash=0;
    if(!MP.sel.length) box.appendChild(mk("p","note", MP.mode==="copy" ? "No day chosen yet." : "No days chosen yet."));
    MP.sel.forEach(function(k){
      var dd=parseISODay(k), fi=fastInfo(dd), row=mk("div","mps");
      row.appendChild(mk("span","fbadge lv-"+fi.lv, fi.code));
      var t=mk("span","mpt");
      t.appendChild(mk("b","", dd.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"})+" — "+fi.label));
      var notes=[];
      if(FAST_LV[fi.lv] < FAST_LV[srcFi.lv]) notes.push("A stricter rule than "+srcDay.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"})+" ("+srcFi.short.toLowerCase()+")");
      if(meals[k]){ notes.push("Already has a plan"); clash++; }
      if(notes.length) t.appendChild(mk("small","", notes.join(" · ")));
      row.appendChild(t); box.appendChild(row);
    });
    show(el("mpConflict"), clash>0);
    var go=el("mpGo"); go.disabled = !MP.sel.length;
    go.textContent = MP.mode==="copy" ? (MP.sel.length ? "Copy to "+parseISODay(MP.sel[0]).toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"}) : "Copy")
      : (MP.sel.length ? "Repeat on "+plural(MP.sel.length,"day") : "Repeat");
  }
  function parseISODay(k){ var p=String(k).split("-"); return new Date(+p[0], +p[1]-1, +p[2]); }
  function applyMealPick(){
    var m=mealOf(MP.src); if(!m || !MP.sel.length) return;
    var all=mealsAll(), done=0, kept=0;
    MP.sel.forEach(function(k){
      if(cleanMeal(all[k]) && MP.conflict==="keep"){ kept++; return; }
      all[k]=JSON.parse(JSON.stringify(m)); done++;
    });
    jset("user:meals", all);
    closeLayer(); renderCalendar();
    toast(done ? "Plan copied to "+plural(done,"day")+(kept ? " · "+kept+" kept their own" : "") : "Nothing changed — those days keep their plans");
  }
  el("mealCopy").addEventListener("click", function(){ openMealPick("copy"); });
  el("mealRepeat").addEventListener("click", function(){ openMealPick("repeat"); });
  el("mpPrev").addEventListener("click", function(){ MP.month=new Date(MP.month.getFullYear(), MP.month.getMonth()-1, 1); renderMealPick(); });
  el("mpNext").addEventListener("click", function(){ MP.month=new Date(MP.month.getFullYear(), MP.month.getMonth()+1, 1); renderMealPick(); });
  each("#mpConflict .opt", function(o){ o.addEventListener("click", function(){
    MP.conflict=o.getAttribute("data-mode");
    each("#mpConflict .opt", function(x){ x.classList.toggle("active", x===o); });
  }); });
  el("mpGo").addEventListener("click", applyMealPick);
