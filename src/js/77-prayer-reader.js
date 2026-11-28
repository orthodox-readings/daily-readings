  // ---------- The prayer reader ----------
  // A quiet full-screen page for one text: serif type, the reader's own size, spacing, margins and light or dark,
  // headings and rubrics set apart from the words of the prayer, contents, previous and next section, the place
  // remembered, and the screen kept awake if asked. Nothing scrolls by itself.
  var RD_SIZES=[90,100,112,125,140,160], RD_LEADS={compact:1.45, normal:1.7, relaxed:1.95}, RD_MARGINS={narrow:12, normal:22, wide:40};
  var RD = { open:false, entry:null, doc:null, plain:false, wake:null, saveT:null, cur:0, lastK:"" };
  var HYMN_LABEL = { troparion:"Troparion", kontakion:"Kontakion", ikos:"Ikos", irmos:"Irmos", theotokion:"Theotokion", sessional:"Sessional hymn" };
  function rdPrefs(){
    var p=jget("pref:prReader", {}); if(!p || typeof p!=="object") p={};
    return {
      size: (typeof p.size==="number" && p.size>=0 && p.size<RD_SIZES.length) ? Math.floor(p.size) : 2,
      lead: RD_LEADS[p.lead] ? p.lead : "normal",
      margin: RD_MARGINS[p.margin] ? p.margin : "normal",
      theme: (p.theme==="light" || p.theme==="dark") ? p.theme : "app",
      awake: p.awake===true
    };
  }
  function rdSetPref(k, v){ var p=rdPrefs(); p[k]=v; jset("pref:prReader", p); rdApply(); }
  function rdApply(){
    var p=rdPrefs(), box=el("prReader");
    box.style.setProperty("--prs", String(RD_SIZES[p.size]/100));
    box.style.setProperty("--prlh", String(RD_LEADS[p.lead]));
    box.style.setProperty("--prpad", RD_MARGINS[p.margin]+"px");
    if(p.theme==="app") box.removeAttribute("data-prtheme"); else box.setAttribute("data-prtheme", p.theme);
    el("prSizeLbl").textContent = RD_SIZES[p.size]+"%";
    each("#prLeadSeg button", function(b){ b.classList.toggle("active", b.getAttribute("data-lead")===p.lead); });
    each("#prMarginSeg button", function(b){ b.classList.toggle("active", b.getAttribute("data-margin")===p.margin); });
    each("#prThemeSeg button", function(b){ b.classList.toggle("active", b.getAttribute("data-prtheme")===p.theme); });
    var canWake = ("wakeLock" in navigator);
    el("prAwakeSw").setAttribute("aria-checked", p.awake && canWake ? "true" : "false");
    el("prAwakeSw").disabled = !canWake;
    el("prAwakeLbl").textContent = canWake ? "While a prayer is open, the screen stays on." : "This browser cannot keep the screen on.";
    if(RD.open) rdWake(p.awake);
    var fsOK = !!(document.fullscreenEnabled && box.requestFullscreen);
    show(el("prFsRow"), fsOK);
    el("prFsBtn").textContent = document.fullscreenElement ? "Leave full screen" : "Full screen";
  }
  function rdWake(on){
    if(!("wakeLock" in navigator)) return;
    if(on && !RD.wake && document.visibilityState==="visible"){
      RD.wake = "asking";
      navigator.wakeLock.request("screen").then(function(lock){
        if(!RD.open || !rdPrefs().awake){ lock.release().catch(function(){}); RD.wake=null; return; }
        RD.wake=lock; lock.addEventListener("release", function(){ if(RD.wake===lock) RD.wake=null; });
      }).catch(function(){ RD.wake=null; });
    } else if(!on && RD.wake && RD.wake!=="asking"){
      try{ RD.wake.release(); }catch(e){}
      RD.wake=null;
    }
  }
  document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="visible" && RD.open && rdPrefs().awake){ RD.wake=null; rdWake(true); } });

  // ----- rendering a text: the words exactly as in the file; the app adds only labels for its structure -----
  function rdItem(it){
    if(it.t==="heading") return mk("h3","prh3",it.x);
    if(it.t==="commemoration") return rdNames(it.list);
    var cls = {text:"prp", verse:"prv", title:"prsup", rubric:"prr", refrain:"prref"}[it.t] || (HYMN_LABEL[it.t] ? "prhy" : "prp");
    var p=mk("p",cls);
    if(HYMN_LABEL[it.t]) p.appendChild(mk("span","prlab", HYMN_LABEL[it.t]+(it.tone ? " · Tone "+it.tone : "")));
    if(it.who) p.appendChild(mk("span","prwho", it.who));
    p.appendChild(document.createTextNode(it.x));
    return p;
  }
  function rdNames(which){
    var o=cmLists()[which], box=mk("div","prcm");
    box.appendChild(mk("p","prcmh", which==="living" ? "Your list: the living" : "Your list: the departed"));
    if(o.length){ var ul=mk("ul","prcmnames"); o.forEach(function(x){ var li=mk("li","",x.name); if(x.note) li.appendChild(mk("small","",x.note)); ul.appendChild(li); }); box.appendChild(ul); }
    else box.appendChild(mk("p","prr","Your list is empty. Add names in Prayer → Prayers for the Living and the Departed."));
    return box;
  }
  function rdAbout(doc, e){
    var d=mk("section","prabout"); d.id="prAbout";
    d.appendChild(mk("h2","prh","About this text"));
    function line(k, v){ if(!v) return; var p=mk("p","prabl"); p.appendChild(mk("b","",k+": ")); p.appendChild(document.createTextNode(v)); d.appendChild(p); }
    line("Edition", doc.edition); line("Translator", doc.translator); line("Tradition", doc.tradition); line("Numbering", doc.numbering);
    if(doc.source){
      var p=mk("p","prabl"); p.appendChild(mk("b","","Source: "));
      var a=mk("a","",doc.source.name); a.href=doc.source.url; a.target="_blank"; a.rel="noopener noreferrer"; p.appendChild(a); d.appendChild(p);
    }
    if(doc.licence){ line("Licence", doc.licence.statement); line("Attribution", doc.licence.attribution); }
    if(doc.review){ line("Checked", doc.review.text); line("Clergy review", doc.review.clergy); }
    (doc.notes||[]).forEach(function(n){ d.appendChild(mk("p","prabl",n)); });
    if(doc.version) line("Version", doc.version + (e && e.sha256 ? " · file "+e.sha256.slice(0,10) : ""));
    if(PR.cat) d.appendChild(mk("p","prabl prpastr", PR.cat.pastoral+" "+PR.cat.aid));
    return d;
  }
  function rdRender(doc, e){
    var box=el("prText"); box.innerHTML="";
    box.setAttribute("lang", doc.lang||"en");
    var hd=mk("header","prhead"); hd.appendChild(mk("h1","prt",doc.title));
    if(doc.subtitle && !RD.plain) hd.appendChild(mk("p","prsub",doc.subtitle));
    box.appendChild(hd);
    var single = doc.sections.length===1 && doc.sections[0].title===doc.title;
    doc.sections.forEach(function(s, si){
      var sec=mk("section","prsec k-"+s.kind); sec.id="prs-"+si; sec.setAttribute("data-s", String(si));
      if(!single) sec.appendChild(mk("h2","prh", s.title));
      s.items.forEach(function(it, ii){ var n=rdItem(it); n.setAttribute("data-k", si+"."+ii); sec.appendChild(n); });
      box.appendChild(sec);
    });
    box.appendChild(mk("p","prend","✣"));
    if(!RD.plain) box.appendChild(rdAbout(doc, e));
    var many = doc.sections.length>1;
    show(el("prFoot"), many);
    show(el("prTocBtn"), many || !RD.plain);
  }
  function rdSections(){ return Array.prototype.slice.call(el("prText").querySelectorAll(".prsec")); }
  function rdBarH(){ var b=el("prBar"); return el("prReader").classList.contains("calm") ? 0 : b.getBoundingClientRect().height; }
  function rdWhere(){
    var sc=el("prReader"), top=sc.scrollTop + rdBarH() + 4, items=el("prText").querySelectorAll("[data-k]"), k="", si=0;
    for(var i=0;i<items.length;i++){
      if(items[i].offsetTop + items[i].offsetHeight > top){ k=items[i].getAttribute("data-k"); break; }
    }
    if(!k && items.length) k=items[items.length-1].getAttribute("data-k");
    si = k ? parseInt(k.split(".")[0],10) : 0;
    // At the very end, a short last section cannot reach the top of the screen: it counts as the current one
    // once it is in view
    if(sc.scrollTop>0 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2){
      rdSections().forEach(function(sec, i){ if(sec.offsetTop < sc.scrollTop + sc.clientHeight - 40) si=Math.max(si, i); });
    }
    return {k:k, s:si};
  }
  function rdPaint(){
    if(!RD.doc) return;
    var w=rdWhere(), n=RD.doc.sections.length;
    RD.cur=w.s;
    el("prRWhere").textContent = n>1 ? RD.doc.sections[w.s].title+" · "+(w.s+1)+" of "+n : (RD.doc.subtitle||"");
    el("prPrev").disabled = (w.s===0 && el("prReader").scrollTop<4);
    el("prNext").disabled = (w.s>=n-1);
    if(!RD.plain && RD.entry && w.k && w.k!==RD.lastK){
      RD.lastK=w.k; clearTimeout(RD.saveT);
      var id=RD.entry.id, k=w.k;
      RD.saveT=setTimeout(function(){ prSetPos(id, k); }, 300);
    }
  }
  el("prReader").addEventListener("scroll", function(){ if(!RD.paintQ){ RD.paintQ=true; requestAnimationFrame(function(){ RD.paintQ=false; rdPaint(); }); } }, {passive:true});
  function rdGoSection(i){
    var secs=rdSections(); if(!secs.length) return;
    i=Math.max(0, Math.min(secs.length-1, i));
    var sc=el("prReader");
    sc.scrollTop = i===0 && RD.cur===0 ? 0 : Math.max(0, secs[i].offsetTop - rdBarH() - 6);
    rdPaint();
  }
  el("prPrev").addEventListener("click", function(){
    var secs=rdSections(), sc=el("prReader"), w=rdWhere();
    var startOfCur = secs[w.s] ? secs[w.s].offsetTop - rdBarH() - 6 : 0;
    if(sc.scrollTop > startOfCur + 30) rdGoSection(w.s); else rdGoSection(w.s-1);
  });
  el("prNext").addEventListener("click", function(){ rdGoSection(rdWhere().s+1); });

  // ----- opening and closing -----
  function rdShow(doc, e, opts){
    opts=opts||{};
    RD.open=true; RD.doc=doc; RD.entry=e||null; RD.plain=!!opts.plain; RD.lastK="";
    var box=el("prReader");
    box.classList.remove("calm");
    el("prRTitle").textContent = doc.title;
    show(el("prFavBtn"), !!e && !RD.plain);
    if(e) rdPaintFav();
    rdApply(); rdRender(doc, e);
    box.hidden=false; document.documentElement.classList.add("rdopen");
    box.scrollTop=0;
    var pos = (!RD.plain && e) ? prPos(e.id) : null;
    if(pos){
      var t=el("prText").querySelector('[data-k="'+pos.k+'"]');
      if(t){ box.scrollTop = Math.max(0, t.offsetTop - rdBarH() - 8); RD.lastK=pos.k; if(pos.k!=="0.0") toast("Continuing where you left off"); }
    }
    rdPaint();
    if(rdPrefs().awake) rdWake(true);
    pushLayer(rdClose, "reader");
    try{ el("prText").focus({preventScroll:true}); }catch(err){}
  }
  function rdClose(){
    if(RD.entry && !RD.plain){ var w=rdWhere(); if(w.k) prSetPos(RD.entry.id, w.k); }
    clearTimeout(RD.saveT);
    RD.open=false; rdWake(false);
    if(document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function(){});
    el("prReader").hidden=true; document.documentElement.classList.remove("rdopen");
    if(state.tab==="prayer" && !PR.stack.length) prRenderHome();
  }
  function openPrayer(e){
    var box=el("prReader");
    prLoadText(e).then(function(doc){ rdShow(doc, e); }).catch(function(){
      toast(navigator.onLine===false ? "“"+e.title+"” is not on this device yet. Save the prayer book in Settings → Offline reading." : "“"+e.title+"” could not be opened. Try again.");
    });
    return box;
  }
  // The names in a commemoration list, large and plain, for the time of prayer
  function openNamesReader(which){
    var o=cmLists()[which];
    var title = which==="living" ? "For the Living" : "For the Departed";
    var doc={ title:title, lang:"en", sections:[{ id:"n", title:title, kind:"commemoration",
      items:o.map(function(x){ return {t:"text", x:x.name + (x.note ? " — "+x.note : "")}; }) }] };
    rdShow(doc, null, {plain:true});
  }
  el("prClose").addEventListener("click", function(){ closeLayer(); });
  // A tap on the text hides or shows the controls (distraction-free); links and buttons keep working
  el("prText").addEventListener("click", function(ev){
    if(ev.target.closest && ev.target.closest("a,button,input,summary")) return;
    var sel = window.getSelection ? String(window.getSelection()) : "";
    if(sel) return;
    el("prReader").classList.toggle("calm");
  });

  // ----- favourites, contents, reading settings -----
  function rdPaintFav(){
    var on=RD.entry && prIsFav(RD.entry.id), b=el("prFavBtn");
    b.classList.toggle("on", !!on); b.setAttribute("aria-pressed", on ? "true" : "false");
    b.setAttribute("aria-label", on ? "Remove from favourite prayers" : "Add to favourite prayers");
  }
  el("prFavBtn").addEventListener("click", function(){
    if(!RD.entry) return;
    var on=prToggleFav(RD.entry.id); rdPaintFav();
    toast(on ? "Added to your favourite prayers" : "Removed from your favourites");
  });
  el("prTocBtn").addEventListener("click", function(){
    var body=el("prTocBody"); body.innerHTML="";
    var w=rdWhere();
    var top=mk("button","arow first"); top.appendChild(mk("span","","Beginning"));
    top.addEventListener("click", function(){ closeLayer(); el("prReader").scrollTop=0; rdPaint(); });
    body.appendChild(top);
    RD.doc.sections.forEach(function(s, i){
      var b=mk("button","arow"+(i===w.s ? " cur" : "")); b.appendChild(mk("span","",s.title));
      if(i===w.s) b.setAttribute("aria-current","true");
      b.addEventListener("click", function(){ closeLayer(); rdGoSection(i); });
      body.appendChild(b);
    });
    if(!RD.plain){
      var ab=mk("button","arow"); ab.appendChild(mk("span","","About this text — source, licence, checks"));
      ab.addEventListener("click", function(){ closeLayer(); var a=el("prAbout"); if(a) el("prReader").scrollTop=Math.max(0,a.offsetTop-rdBarH()-6); rdPaint(); });
      body.appendChild(ab);
    }
    openSheet("prTocSheet");
  });
  el("prAaBtn").addEventListener("click", function(){ rdApply(); openSheet("prSetSheet"); });
  each("#prSizeSeg button", function(b){ b.addEventListener("click", function(){
    var p=rdPrefs(); rdSetPref("size", Math.max(0, Math.min(RD_SIZES.length-1, p.size + (b.getAttribute("data-sz")==="+" ? 1 : -1))));
  }); });
  each("#prLeadSeg button", function(b){ b.addEventListener("click", function(){ rdSetPref("lead", b.getAttribute("data-lead")); }); });
  each("#prMarginSeg button", function(b){ b.addEventListener("click", function(){ rdSetPref("margin", b.getAttribute("data-margin")); }); });
  each("#prThemeSeg button", function(b){ b.addEventListener("click", function(){ rdSetPref("theme", b.getAttribute("data-prtheme")); }); });
  el("prAwakeSw").addEventListener("click", function(){ if(!("wakeLock" in navigator)) return; rdSetPref("awake", !rdPrefs().awake); });
  el("prFsBtn").addEventListener("click", function(){
    var box=el("prReader");
    if(document.fullscreenElement){ if(document.exitFullscreen) document.exitFullscreen().catch(function(){}); }
    else if(box.requestFullscreen){ box.requestFullscreen().catch(function(){ toast("Full screen is not available here"); }); }
    setTimeout(rdApply, 300);
  });
  document.addEventListener("fullscreenchange", function(){ if(RD.open) rdApply(); });
