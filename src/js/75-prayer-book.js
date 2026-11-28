  // ---------- The prayer book: library, entries, commemoration lists, Today links ----------
  // prayers/catalogue.json is made by tools/build.py from data/prayers/ and ships with the app, so the library
  // always opens offline. Each entry is one of:
  //   included     the full text is in the app (prayers/texts/<id>.<hash>.json), with its source and licence
  //   external     the complete text is on its publisher's website and opens there; the app shows what it contains
  //   unavailable  not yet in the app, and no approved text has been found that the app may use or link to
  //   tool         a personal tool (the commemoration lists)
  // Nothing in the prayer book is written by the app: prayer words come only from the texts, and every note
  // about a text comes from data/prayers/library.json, where each one gives its source.
  var PR = { cat:null, byId:{}, wait:null, present:{}, texts:{}, stack:[], homeScroll:0, sources:null, sWait:null };
  var PR_ICON = { candle:"#i-candle", cross:"#i-cross", moon:"#i-moon", scroll:"#i-scroll", note:"#i-note", pen:"#i-pen",
                  list:"#i-list", heart:"#i-heart", book:"#i-book", ext:"#i-ext" };
  function prLoad(){
    if(PR.cat) return Promise.resolve(PR.cat);
    if(PR.wait) return PR.wait;
    PR.wait = fetchJSONWithRepair("prayers/catalogue.json").then(function(j){
      if(!j || j.format!=="daily-readings-prayer-catalogue" || !Array.isArray(j.entries) || !Array.isArray(j.categories)) throw new Error("catalogue");
      PR.cat=j; PR.byId={};
      j.entries.forEach(function(e){ PR.byId[e.id]=e; });
      return j;
    });
    PR.wait.catch(function(){ PR.wait=null; });
    return PR.wait;
  }
  function prE(id){ return PR.byId[id] || null; }
  function prCat(id){ return PR.cat ? (PR.cat.categories.filter(function(c){ return c.id===id; })[0] || null) : null; }
  function prIn(catId){ return PR.cat ? PR.cat.entries.filter(function(e){ return e.cat===catId || (e.also||[]).indexOf(catId)>-1; }) : []; }
  function prSourcesLoad(){
    if(PR.sources) return Promise.resolve(PR.sources);
    if(!PR.sWait) PR.sWait = fetchJSONWithRepair("data/sources.json").then(function(j){
      PR.sources={}; ((j && j.sources) || []).forEach(function(s){ PR.sources[s.id]=s; }); return PR.sources;
    }).catch(function(){ PR.sWait=null; return {}; });
    return PR.sWait;
  }

  // ----- the reader's own records (all on this device; see 87-backup.js for what a backup holds) -----
  function prIdOK(x){ return typeof x==="string" && /^[a-z0-9-]{1,60}$/.test(x); }
  function prFavs(){ var a=jget("user:prFav", []); return Array.isArray(a) ? a.filter(prIdOK) : []; }
  function prIsFav(id){ return prFavs().indexOf(id)>-1; }
  function prToggleFav(id){
    var a=prFavs(), i=a.indexOf(id);
    if(i>-1) a.splice(i,1); else a.push(id);
    jset("user:prFav", a); return i<0;
  }
  function prRecents(){ var a=jget("user:prRecent", []); return Array.isArray(a) ? a.filter(function(r){ return r && prIdOK(r.id) && typeof r.t==="number"; }) : []; }
  function prTouch(id){
    var a=prRecents().filter(function(r){ return r.id!==id; });
    a.unshift({id:id, t:Date.now()}); jset("user:prRecent", a.slice(0,8));
  }
  function prPositions(){ var m=jget("reader:prPos", {}); return (m && typeof m==="object" && !Array.isArray(m)) ? m : {}; }
  function prPos(id){ var p=prPositions()[id]; return (p && typeof p.k==="string" && /^\d+\.\d+$/.test(p.k)) ? p : null; }
  function prSetPos(id, k){
    var m=prPositions(); m[id]={k:k, t:Date.now()};
    var ks=Object.keys(m);
    if(ks.length>100){ ks.sort(function(a,b){ return (m[a].t||0)-(m[b].t||0); }); delete m[ks[0]]; }
    jset("reader:prPos", m);
  }
  function prShortcuts(){ var a=jget("pref:prShortcuts", []); return Array.isArray(a) ? a.filter(prIdOK) : []; }

  // ----- private commemoration lists: names stay on this device; the app never sends them anywhere -----
  var CM_MAX=500, CM_NAME=80, CM_NOTE=120;
  function cmClean(a){
    return (Array.isArray(a) ? a : []).filter(function(x){ return x && typeof x.name==="string" && x.name.trim(); }).slice(0, CM_MAX)
      .map(function(x){ return { name:x.name.trim().slice(0,CM_NAME), note:(typeof x.note==="string" ? x.note.trim().slice(0,CM_NOTE) : "") }; });
  }
  function cmLists(){
    var o=jget("user:commem", null), ok=(o && typeof o==="object" && !Array.isArray(o));
    return { living: cmClean(ok ? o.living : []), departed: cmClean(ok ? o.departed : []) };
  }
  function cmSave(o){ jset("user:commem", {living:cmClean(o.living), departed:cmClean(o.departed)}); }
  function cmCount(){ var o=cmLists(); return o.living.length+o.departed.length; }

  // ----- seasons: notes taken from ROCOR sources (library.json); nothing is substituted automatically -----
  function prDaysFromPascha(d){ var t=dayOnly(d); return Math.round((t - paschaCivil(t.getFullYear()))/86400000); }
  function prSeasonsOn(d){
    if(!PR.cat) return [];
    var diff=prDaysFromPascha(d), dow=dayOnly(d).getDay();
    return (PR.cat.seasons||[]).filter(function(s){
      return diff>=s.from && diff<=s.to && (!s.weekdays || !s.weekdays.length || s.weekdays.indexOf(dow)>-1);
    });
  }

  // ----- what is on this device -----
  function prCheckPresent(){
    if(!PR.cat || !cachesOK()) return Promise.resolve();
    return caches.open(PRAYER_CACHE).then(function(c){
      return Promise.all(PR.cat.entries.filter(function(e){ return e.file; }).map(function(e){
        return c.match(absURL(e.file)).then(function(h){ PR.present[e.id]=!!h; });
      }));
    }).catch(function(){});
  }
  // Copies of earlier versions of a text (each text's file name carries a hash of its words) are removed
  function prunePrayerCache(){
    if(!cachesOK()) return Promise.resolve();
    return prLoad().then(function(cat){
      var keep={}; cat.entries.forEach(function(e){ if(e.file) keep[absURL(e.file)]=1; });
      return caches.open(PRAYER_CACHE).then(function(c){
        return c.keys().then(function(reqs){
          return Promise.all(reqs.filter(function(r){ return !keep[r.url.split("?")[0]]; }).map(function(r){ return c.delete(r); }));
        });
      });
    }).catch(function(){});
  }

  // ----- a text in the app: read from the device (or fetched once), checked against its hash -----
  function prBytesText(buf){
    var t=decodeUTF8(buf);
    return t!==null ? Promise.resolve(t) : new Response(buf).text();
  }
  function prLoadText(e){
    if(PR.texts[e.id]) return Promise.resolve(PR.texts[e.id]);
    // From the offline store first when there is one (the service worker does the same; this also covers a page
    // the service worker does not yet control), then from the network. Every copy is checked against the hash in
    // the catalogue before it is shown; a copy that fails is removed and fetched again, never shown.
    function fromStore(){
      if(!cachesOK()) return Promise.reject(new Error("no store"));
      return caches.open(PRAYER_CACHE).then(function(c){ return c.match(absURL(e.file)); }).then(function(hit){
        if(!hit) throw new Error("not stored"); return hit;
      });
    }
    function get(fresh){
      var src = fresh ? fetch(e.file, FRESH) : fromStore().catch(function(){ return fetch(e.file); });
      var text;
      return src.then(function(r){
        if(!r.ok) throw new Error("HTTP "+r.status);
        return r.arrayBuffer();
      }).then(function(buf){
        return sha256hex(buf).then(function(h){
          if(h && e.sha256 && h!==e.sha256) throw new Error("checksum");
          return prBytesText(buf);
        });
      }).then(function(t){
        text=t;
        var doc=JSON.parse(t);
        if(!doc || doc.format!=="daily-readings-prayer" || doc.id!==e.id || !Array.isArray(doc.sections)) throw new Error("format");
        if(fresh && cachesOK()) caches.open(PRAYER_CACHE).then(function(c){
          return c.put(absURL(e.file), new Response(text, {headers:{"Content-Type":"application/json"}}));
        }).catch(function(){});
        return doc;
      });
    }
    return get(false).catch(function(){
      return dropCached(e.file).then(function(){ return get(true); });
    }).then(function(doc){ PR.texts[e.id]=doc; setTimeout(prCheckPresent, 1500); return doc; });
  }

  // ----- small builders -----
  function prIconUse(name){ var s=document.createElementNS("http://www.w3.org/2000/svg","svg"); s.setAttribute("class","i");
    var u=document.createElementNS("http://www.w3.org/2000/svg","use"); u.setAttribute("href", PR_ICON[name]||"#i-book"); s.appendChild(u); return s; }
  function prLicon(name){ var s=mk("span","licon"); s.appendChild(prIconUse(name)); return s; }
  function prStatusText(e){
    if(e.status==="included") return PR.present[e.id] ? "In the app · saved for offline use" : "In the app";
    if(e.status==="external") return "Online · "+(e.links && e.links[0] ? e.links[0].by : "another website");
    if(e.status==="tool"){ var n=cmCount(); return n ? plural(n,"name")+" · on this phone only" : "Kept on this phone only"; }
    return "Awaiting permission";
  }
  function prMark(e){ return e.status==="included" ? "in" : (e.status==="external" ? "ext" : (e.status==="tool" ? "tool" : "none")); }
  function prEntryRow(e, extra){
    var c=prCat(e.cat), row=mk("button","lrow prrow "+prMark(e)); row.setAttribute("data-entry", e.id);
    row.appendChild(prLicon(e.status==="external" ? "ext" : (c ? c.icon : "book")));
    var t=mk("span","ltxt"); t.appendChild(document.createTextNode(e.title));
    if(prIsFav(e.id)){ var h=mk("span","prfavmark","♡"); h.setAttribute("aria-label","favourite"); t.appendChild(h); }
    t.appendChild(mk("small","prst", extra || prStatusText(e)));
    row.appendChild(t); row.appendChild(mk("span","larr","›"));
    row.addEventListener("click", function(){ prOpenEntry(e.id); });
    return row;
  }
  function prBack(label){
    var b=mk("button","linkbtn prback","‹ "+(label||"Prayer book"));
    b.addEventListener("click", function(){ closeLayer(); });
    return b;
  }
  function prPastoral(){
    var p=mk("p","note prpast");
    if(PR.cat){ p.appendChild(mk("span","",PR.cat.pastoral)); p.appendChild(document.createTextNode(" ")); p.appendChild(mk("span","",PR.cat.aid)); }
    return p;
  }

  // ----- pages inside the Prayer tab: each one is a layer, so the phone's Back button returns from it -----
  function prShowOnly(which){
    el("prHome").hidden = which!=="home"; el("prPage").hidden = which!=="page"; el("prExternal").hidden = which!=="external";
  }
  function prPush(render){
    if(PR.stack.length) PR.stack[PR.stack.length-1].scroll = window.pageYOffset||0; else PR.homeScroll = window.pageYOffset||0;
    PR.stack.push({render:render, scroll:0});
    render(); window.scrollTo(0,0);
    pushLayer(prPop, "prpage");
  }
  function prPop(){
    PR.stack.pop();
    if(PR.stack.length){ var top=PR.stack[PR.stack.length-1]; top.render(); window.scrollTo(0, top.scroll||0); }
    else { prShowOnly("home"); prRenderHome(); window.scrollTo(0, PR.homeScroll||0); }
  }
  function prHome(){
    if(PR.stack.length) dropLayers(["prpage"], true);
    PR.stack=[]; prShowOnly("home"); prRenderHome();
  }
  function prPage(){ prShowOnly("page"); var pg=el("prPage"); pg.innerHTML=""; return pg; }

  // ----- the library (Prayer tab home) -----
  function prRenderHome(){
    renderPrayersLink();
    renderSavedQuotesSub();
    if(!PR.cat){
      prLoad().then(function(){ prCheckPresent().then(prRenderHome); renderTodayPrayers(); },
        function(){ el("prCats1").innerHTML=""; el("prCats1").appendChild(mk("p","empty","The prayer book’s contents could not be opened. Connect to the internet once, then try again.")); });
      return;
    }
    // Continue: the text read most recently in the reader
    var cont=null;
    prRecents().some(function(r){ var e=prE(r.id); if(e && e.status==="included" && prPos(e.id)){ cont=e; return true; } return false; });
    var cb=el("prContinue");
    show(cb, !!cont);
    if(cont){
      el("prContTitle").textContent = cont.title;
      el("prContSub").textContent = "Continue where you left off"+(PR.present[cont.id] ? " · saved on this device" : "");
      cb.setAttribute("data-entry", cont.id);
    }
    // Favourites and recently opened
    var favs=prFavs().map(prE).filter(Boolean), fl=el("prFavList"); fl.innerHTML="";
    favs.forEach(function(e){ fl.appendChild(prEntryRow(e)); });
    show(el("prFavCard"), favs.length>0);
    var rec=prRecents().map(function(r){ return prE(r.id); }).filter(function(e){ return e && favs.indexOf(e)<0; }).slice(0,4), rl=el("prRecentList"); rl.innerHTML="";
    rec.forEach(function(e){ rl.appendChild(prEntryRow(e)); });
    show(el("prRecentCard"), rec.length>0);
    // Version 39: four groups of prayers, each opening on its sections; then what is yours (favourites, saved sayings —
    // shown only when there is something in them) and the external resources
    var c1=el("prCats1"), c2=el("prCats2"); c1.innerHTML=""; c2.innerHTML="";
    PR_GROUPS.forEach(function(g){
      var row=mk("button","lrow prcat"); row.setAttribute("data-cat", g.id);
      row.appendChild(prLicon(g.icon));
      var t=mk("span","ltxt",g.title); t.appendChild(mk("small","",prGroupLine(g))); row.appendChild(t);
      row.appendChild(mk("span","larr","›"));
      row.addEventListener("click", function(){ prOpenGroup(g.id); });
      c1.appendChild(row);
    });
    PR.cat.categories.forEach(function(c){
      if(c.special!=="favourites" && c.special!=="external") return;
      if(c.special==="favourites" && !prFavs().filter(prE).length) return;
      var row=mk("button","lrow prcat"); row.setAttribute("data-cat", c.id);
      row.appendChild(prLicon(c.icon));
      var t=mk("span","ltxt",c.title); t.appendChild(mk("small","",prCatLine(c))); row.appendChild(t);
      row.appendChild(mk("span","larr","›"));
      row.addEventListener("click", function(){ prOpenCategory(c.id); });
      c2.appendChild(row);
    });
    show(el("savedQuotesLink"), favQuotes().length>0);
    el("prPastoral").textContent = PR.cat.pastoral+" "+PR.cat.aid;
  }
  // The groups on the Prayer home; each opens on its sections (the catalogue's categories, unchanged)
  var PR_GROUPS = [
    {id:"daily", title:"Daily prayers", cats:["daily","compline"], icon:"candle"},
    {id:"communion", title:"Holy Communion", cats:["communion"], icon:"cross"},
    {id:"canons", title:"Canons and akathists", cats:["canons","akathists"], icon:"scroll"},
    {id:"needs", title:"Needs, the living and the departed", cats:["needs","commem"], icon:"pen"}
  ];
  function prGroupOf(catId){ return PR_GROUPS.filter(function(g){ return g.id===catId || g.cats.indexOf(catId)>-1; })[0] || null; }
  function prGroupLine(g){
    var es=[], seen={};
    g.cats.forEach(function(id){ prIn(id).forEach(function(e){ if(!seen[e.id] && e.status!=="tool"){ seen[e.id]=1; es.push(e); } }); });
    var inn=es.filter(function(e){ return e.status==="included"; }).length, ext=es.filter(function(e){ return e.status==="external"; }).length;
    var bits=[];
    if(g.cats.indexOf("commem")>-1){ var n=cmCount(); bits.push(n ? plural(n,"name")+" in your lists" : "Your commemoration lists"); }
    if(inn) bits.push(inn+" in the app");
    if(ext) bits.push(ext+" online");
    return bits.join(" · ");
  }
  function prOpenGroup(id){
    if(!PR.cat){ prLoad().then(function(){ prOpenGroup(id); }).catch(function(){ toast("The prayer book could not be opened"); }); return; }
    var g=prGroupOf(id); if(!g) return;
    prPush(function(){ prRenderGroup(g); });
  }
  function prRenderGroup(g){
    var pg=prPage();
    pg.appendChild(prBack());
    pg.appendChild(mk("h2","vtitle",g.title));
    g.cats.forEach(function(cid){
      var c=prCat(cid); if(!c) return;
      if(g.cats.length>1) pg.appendChild(mk("h3","prgsec",c.title));
      prCategoryBody(pg, c);
    });
    pg.appendChild(prKey());
    pg.appendChild(prPastoral());
  }
  // What the marks beside each prayer mean, said once at the foot of a page
  function prKey(){ return mk("p","note prkey","In the app: the text opens here. Online: the complete text opens on a ROCOR website. Awaiting permission: not yet in the app — its publisher’s permission is needed."); }
  function prCatLine(c){
    if(c.special==="favourites"){ var n=prFavs().filter(prE).length; return n ? plural(n,"prayer")+" marked" : c.sub; }
    if(c.special==="external") return c.sub;
    var es=prIn(c.id).filter(function(e){ return e.status!=="tool"; });
    var inn=es.filter(function(e){ return e.status==="included"; }).length, ext=es.filter(function(e){ return e.status==="external"; }).length;
    var bits=[];
    if(inn) bits.push(inn+" in the app");
    if(ext) bits.push(ext+" online");
    if(es.length-inn-ext) bits.push((es.length-inn-ext)+" not yet available");
    if(c.id==="commem"){ var n=cmCount(); bits.unshift(n ? plural(n,"name")+" in your lists" : "Your lists are empty"); }
    return bits.join(" · ") || c.sub;
  }

  // ----- a category -----
  function prOpenCategory(id){
    if(!PR.cat){ prLoad().then(function(){ prOpenCategory(id); }).catch(function(){ toast("The prayer book could not be opened"); }); return; }
    var c=prCat(id); if(!c) return;
    if(c.special==="wisdom"){ el("savedQuotesLink").click(); return; }
    if(!c.special && prGroupOf(id)){ prOpenGroup(id); return; }
    prPush(function(){ prRenderCategory(c); });
  }
  function prRenderCategory(c){
    if(c.special==="external"){ prShowOnly("external"); return; }
    var pg=prPage();
    pg.appendChild(prBack());
    pg.appendChild(mk("h2","vtitle",c.title));
    if(c.special==="favourites"){
      var favs=prFavs().map(prE).filter(Boolean), card=mk("section","card rows");
      if(!favs.length) card.appendChild(mk("p","empty","No favourites yet. Tap ♡ Favourite on any prayer to keep it here."));
      favs.forEach(function(e){ card.appendChild(prEntryRow(e)); });
      pg.appendChild(card); pg.appendChild(prPastoral()); return;
    }
    prCategoryBody(pg, c);
    pg.appendChild(prKey());
    pg.appendChild(prPastoral());
  }
  // A section's notes and its prayers, in its own groups (Holy Communion: before, a fuller preparation, after)
  function prCategoryBody(pg, c){
    (c.notes||[]).forEach(function(n){ pg.appendChild(mk("p","prnote",n)); });
    var list=prIn(c.id);
    var groups = (c.groups && c.groups.length) ? c.groups : [{id:null, title:""}];
    groups.forEach(function(g){
      var es=list.filter(function(e){ return g.id===null || e.group===g.id; });
      if(!es.length) return;
      var card=mk("section","card rows");
      if(g.title) card.appendChild(mk("p","eyebrow",g.title));
      es.forEach(function(e){ card.appendChild(prEntryRow(e)); });
      pg.appendChild(card);
    });
    if(c.id==="commem") pg.appendChild(mk("p","note","These lists are for your own prayers at home. They are not the commemoration at the Divine Liturgy: to ask for names to be remembered there, give them to the priest in the way your parish does."));
  }

  // ----- an entry -----
  function prOpenEntry(id, viaToday){
    if(!PR.cat){ prLoad().then(function(){ prOpenEntry(id, viaToday); }).catch(function(){ toast("The prayer book could not be opened"); }); return; }
    var e=prE(id); if(!e) return;
    prTouch(e.id);
    if(e.status==="included"){ openPrayer(e); return; }
    if(e.status==="tool"){ prPush(function(){ cmRender(); }); return; }
    prPush(function(){ prRenderEntry(e); });
  }
  function prOpenFromToday(id){ showTab("prayer"); prOpenEntry(id, true); }
  function prFavButton(e){
    var b=mk("button","btn ghost prfav"), on=prIsFav(e.id);
    function paint(){ on=prIsFav(e.id); b.textContent = on ? "♥ In favourites" : "♡ Favourite"; b.setAttribute("aria-pressed", on ? "true" : "false"); }
    paint();
    b.addEventListener("click", function(){ var now=prToggleFav(e.id); paint(); toast(now ? "Added to your favourite prayers" : "Removed from your favourites"); });
    return b;
  }
  function prRenderEntry(e){
    var pg=prPage(), c=prCat(e.cat);
    pg.appendChild(prBack(c ? c.title : "Prayer book"));
    pg.appendChild(mk("h2","vtitle",e.title));
    if(e.sub) pg.appendChild(mk("p","vsub",e.sub));
    var st=mk("p","prstat "+prMark(e), prStatusText(e)); pg.appendChild(st);

    // Seasonal notes, when one applies today
    prSeasonsOn(startOfToday()).forEach(function(s){
      if(s.entry!==e.id && (s.applies||[]).indexOf(e.id)<0) return;
      var box=mk("section","card prseason");
      box.appendChild(mk("p","eyebrow",s.title));
      box.appendChild(mk("p","prq","“"+s.quote+"”"));
      box.appendChild(mk("p","prby","— "+s.by));
      if(s.entry!==e.id && prE(s.entry)){
        var go=mk("button","linkbtn","Open "+prE(s.entry).title+" ›");
        go.addEventListener("click", function(){ prOpenEntry(s.entry); }); box.appendChild(go);
      }
      box.appendChild(mk("p","note","The app does not change the order of prayers for the season; this note is for your guidance."));
      pg.appendChild(box);
    });

    var act=mk("section","card pract");
    if(e.status==="external"){
      (e.links||[]).forEach(function(l, i){
        var a=mk("a","btn"+(i ? " ghost" : ""), i ? l.label : "Open the complete text"); a.href=l.url; a.target="_blank"; a.rel="noopener noreferrer"; a.setAttribute("referrerpolicy","no-referrer");
        a.appendChild(prIconUse("ext")); act.appendChild(a);
        act.appendChild(mk("p","prby",l.label+" · "+l.by+" · needs a connection"));
      });
    }
    act.appendChild(prFavButton(e));
    pg.appendChild(act);

    if(e.why) pg.appendChild(mk("p","prwhy",e.why));
    (e.notes||[]).forEach(function(n){ pg.appendChild(mk("p","prnote",n)); });

    if(e.scripture && e.scripture.length){
      var sc=mk("section","card rows");
      sc.appendChild(mk("p","eyebrow","In the Gospel"));
      e.scripture.forEach(function(r){
        var row=mk("button","lrow"); row.appendChild(prLicon("book"));
        var t=mk("span","ltxt",r.ref); t.appendChild(mk("small","","Opens in the app’s Scripture reader · King James Version")); row.appendChild(t);
        row.appendChild(mk("span","larr","›"));
        row.addEventListener("click", function(){ openReader(r.b, r.c, r.v, true); });
        sc.appendChild(row);
      });
      pg.appendChild(sc);
    }

    if(e.outline){
      var ol=mk("section","card proutline");
      ol.appendChild(mk("p","eyebrow","What it contains"));
      ol.appendChild(mk("p","note",e.outline.by));
      var list=mk("ol","prol");
      e.outline.items.forEach(function(it){
        var li=mk("li"); li.appendChild(mk("span","prolx",it.x));
        if(it.part && prE(it.part)){
          var pb=mk("button","linkbtn","In the app: "+prE(it.part).title+" ›");
          pb.addEventListener("click", function(){ prOpenEntry(it.part); }); li.appendChild(pb);
        }
        if(it.commem) li.appendChild(cmInline(it.commem));
        list.appendChild(li);
      });
      ol.appendChild(list);
      pg.appendChild(ol);
    }

    if(e.related && e.related.length){
      var rel=mk("section","card rows"); rel.appendChild(mk("p","eyebrow","See also"));
      e.related.map(prE).filter(Boolean).forEach(function(r){ rel.appendChild(prEntryRow(r)); });
      pg.appendChild(rel);
    }
    if(e.sources && e.sources.length){
      var src=mk("details","card prsrc"); src.appendChild(mk("summary","","Sources and permissions"));
      var holder=mk("div"); src.appendChild(holder); pg.appendChild(src);
      prSourcesLoad().then(function(S){
        e.sources.forEach(function(id){
          var s=S[id]; if(!s) return;
          var b=mk("div","prsrcitem"); b.appendChild(mk("b","",s.title));
          if(s.author) b.appendChild(mk("p","",s.author));
          if(s.licence) b.appendChild(mk("p","","Licence: "+s.licence));
          if(s.status) b.appendChild(mk("p","","In this app: "+s.status));
          holder.appendChild(b);
        });
      });
    }
    pg.appendChild(prPastoral());
  }

  // ----- commemoration lists -----
  var CM = { list:"living", edit:-1, confirm:-1 };
  function cmInline(which){
    var o=cmLists()[which], box=mk("div","prcmbox");
    if(o.length){
      var ul=mk("ul","prcmnames"); o.forEach(function(x){ var li=mk("li","",x.name); if(x.note) li.appendChild(mk("small","",x.note)); ul.appendChild(li); });
      box.appendChild(ul);
    } else box.appendChild(mk("p","note", which==="living" ? "Your list of the living is empty." : "Your list of the departed is empty."));
    var b=mk("button","linkbtn", o.length ? "Your list · edit ›" : "Add names ›");
    b.addEventListener("click", function(){ CM.list=which; prPush(function(){ cmRender(); }); });
    box.appendChild(b);
    return box;
  }
  function cmRender(){
    var pg=prPage(), lists=cmLists(), arr=lists[CM.list];
    pg.appendChild(prBack());
    pg.appendChild(mk("h2","vtitle","My Commemoration Lists"));
    pg.appendChild(mk("p","vsub","The names you remember in prayer"));
    pg.appendChild(mk("p","warn","These names stay on this phone. Daily Readings never sends them to any server or person. They leave the phone only in a backup file, if you choose to save one."));
    var seg=mk("div","seg wide cmseg"); seg.setAttribute("role","group"); seg.setAttribute("aria-label","Which list");
    [["living","The living ("+lists.living.length+")"],["departed","The departed ("+lists.departed.length+")"]].forEach(function(x){
      var b=mk("button",x[0]===CM.list ? "active" : "",x[1]); b.setAttribute("data-list",x[0]);
      b.addEventListener("click", function(){ CM.list=x[0]; CM.edit=-1; CM.confirm=-1; cmRender(); });
      seg.appendChild(b);
    });
    pg.appendChild(seg);
    var card=mk("section","card cmcard"), ol=mk("ol","cmlist"); ol.id="cmList";
    if(!arr.length) card.appendChild(mk("p","empty", CM.list==="living" ? "No names yet. Add the living you pray for: family, godparents, your spiritual father, those who asked for your prayers." : "No names yet. Add the departed you pray for."));
    arr.forEach(function(x, i){
      var li=mk("li","cmrow");
      if(CM.edit===i){
        var n=mk("input","cmin"); n.value=x.name; n.maxLength=CM_NAME; n.setAttribute("aria-label","Name");
        var t=mk("input","cmin cmnote"); t.value=x.note; t.maxLength=CM_NOTE; t.placeholder="Note (optional)"; t.setAttribute("aria-label","Note");
        var sv=mk("button","btn soft","Save"), cn=mk("button","btn ghost","Cancel");
        sv.addEventListener("click", function(){ var v=n.value.trim(); if(!v){ n.focus(); return; } arr[i]={name:v, note:t.value.trim()}; cmSave(lists); CM.edit=-1; cmRender(); });
        cn.addEventListener("click", function(){ CM.edit=-1; cmRender(); });
        li.appendChild(n); li.appendChild(t); var acts=mk("div","cmacts"); acts.appendChild(sv); acts.appendChild(cn); li.appendChild(acts);
      } else {
        var nm=mk("span","cmname",x.name); if(x.note) nm.appendChild(mk("small","",x.note)); li.appendChild(nm);
        var a=mk("div","cmacts");
        var btn=function(label, aria, fn, dis){ var b=mk("button","cmbtn",label); b.setAttribute("aria-label", aria+" — "+x.name); if(dis) b.disabled=true; b.addEventListener("click", fn); a.appendChild(b); };
        btn("↑","Move up", function(){ var y=arr[i-1]; arr[i-1]=arr[i]; arr[i]=y; cmSave(lists); cmRender(); }, i===0);
        btn("↓","Move down", function(){ var y=arr[i+1]; arr[i+1]=arr[i]; arr[i]=y; cmSave(lists); cmRender(); }, i===arr.length-1);
        btn("Edit","Edit", function(){ CM.edit=i; CM.confirm=-1; cmRender(); });
        btn("Remove","Remove", function(){ CM.confirm=i; cmRender(); });
        li.appendChild(a);
        if(CM.confirm===i){
          var cf=mk("div","pkconfirm"); cf.appendChild(mk("span","","Remove “"+x.name+"” from this list?"));
          var y=mk("button","btn soft","Remove"), k=mk("button","btn ghost","Keep");
          y.addEventListener("click", function(){ arr.splice(i,1); cmSave(lists); CM.confirm=-1; cmRender(); toast("Removed from your list"); });
          k.addEventListener("click", function(){ CM.confirm=-1; cmRender(); });
          cf.appendChild(y); cf.appendChild(k); li.appendChild(cf);
        }
      }
      ol.appendChild(li);
    });
    card.appendChild(ol);
    var add=mk("form","cmadd"); add.id="cmAdd";
    var an=mk("input","cmin"); an.id="cmName"; an.maxLength=CM_NAME; an.placeholder= CM.list==="living" ? "Name (e.g. as at baptism)" : "Name"; an.setAttribute("aria-label","Name to add"); an.autocomplete="off";
    var ad=mk("input","cmin cmnote"); ad.id="cmNote"; ad.maxLength=CM_NOTE; ad.placeholder="Note (optional — just for you)"; ad.setAttribute("aria-label","Note"); ad.autocomplete="off";
    var ab=mk("button","btn","Add to the list"); ab.type="submit"; ab.id="cmAddBtn";
    add.appendChild(an); add.appendChild(ad); add.appendChild(ab);
    add.addEventListener("submit", function(ev){
      ev.preventDefault();
      var v=an.value.trim(); if(!v){ an.focus(); return; }
      if(arr.length>=CM_MAX){ toast("This list is full ("+CM_MAX+" names)"); return; }
      arr.push({name:v, note:ad.value.trim()}); cmSave(lists); cmRender();
      var again=el("cmName"); if(again) again.focus();
    });
    card.appendChild(add);
    pg.appendChild(card);
    if(arr.length){
      var rd=mk("button","btn ghost cmread","Read the names"); rd.id="cmRead";
      rd.addEventListener("click", function(){ openNamesReader(CM.list); });
      pg.appendChild(rd);
    }
    pg.appendChild(mk("p","note","These lists are for your own prayers at home. They are not the commemoration at the Divine Liturgy: to ask for names to be remembered there, give them to the priest in the way your parish does."));
    pg.appendChild(mk("p","note","Where a prayer in the app has a place for names, your list is shown there. In the Morning Prayers they belong at “For the Living” and “For the Departed”."));
  }

  // ----- search: titles, what each entry contains, and the words of the texts in the app -----
  function prNorm(s){
    s=String(s||"").toLowerCase();
    try{ s=s.normalize("NFD").replace(/[̀-ͯ]/g,""); }catch(e){}
    return s.replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g," ").trim();
  }
  function prHay(e){
    var c=prCat(e.cat), bits=[e.title, e.sub, c && c.title, e.why].concat(e.notes||[]);
    if(e.outline) e.outline.items.forEach(function(i){ bits.push(i.x); });
    (e.also||[]).forEach(function(a){ var k=prCat(a); if(k) bits.push(k.title); });
    return prNorm(bits.filter(Boolean).join(" "));
  }
  var prSearchT=null, prTextsAsked=false;
  function prSearch(){
    var q=prNorm(el("prSearch").value), box=el("prResults");
    show(el("prSearchClear"), q.length>0);
    if(!q || !PR.cat){ box.innerHTML=""; show(box,false); return; }
    var words=q.split(" "), out=[];
    PR.cat.entries.forEach(function(e){
      var hay=prHay(e), snip=null;
      var doc=PR.texts[e.id];
      if(doc){
        var all=[];
        doc.sections.forEach(function(s){ all.push(s.title); s.items.forEach(function(it){ if(it.x) all.push(it.x); }); });
        hay+=" "+prNorm(all.join(" "));
        all.some(function(line){ var n=prNorm(line); if(words.every(function(w){ return n.indexOf(w)>-1; }) && line!==e.title){ snip=line; return true; } return false; });
      }
      if(words.every(function(w){ return hay.indexOf(w)>-1; })) out.push({e:e, snip:snip});
    });
    box.innerHTML="";
    box.appendChild(mk("p","eyebrow", out.length ? (out.length===1 ? "1 result" : out.length+" results") : "No results"));
    if(!out.length) box.appendChild(mk("p","empty","Nothing in the prayer book matches “"+el("prSearch").value.trim()+"”."));
    out.slice(0,25).forEach(function(r){ box.appendChild(prEntryRow(r.e, r.snip ? "“"+(r.snip.length>90 ? r.snip.slice(0,88)+"…" : r.snip)+"”" : null)); });
    show(box, true);
  }
  el("prSearch").addEventListener("input", function(){ clearTimeout(prSearchT); prSearchT=setTimeout(prSearch, 120); });
  el("prSearch").addEventListener("focus", function(){
    prLoad().then(function(cat){
      if(prTextsAsked) return; prTextsAsked=true;
      Promise.all(cat.entries.filter(function(e){ return e.file; }).map(function(e){ return prLoadText(e).catch(function(){}); })).then(prSearch);
    }).catch(function(){});
  });
  el("prSearch").addEventListener("keydown", function(ev){ if(ev.key==="Escape" && el("prSearch").value){ ev.stopPropagation(); el("prSearch").value=""; prSearch(); } });
  el("prSearchClear").addEventListener("click", function(){ el("prSearch").value=""; prSearch(); el("prSearch").focus(); });
  el("prContinue").addEventListener("click", function(){ var id=el("prContinue").getAttribute("data-entry"); if(id) prOpenEntry(id); });
  el("prExtBack").addEventListener("click", function(){ closeLayer(); });

  // ----- the prayers for this time of day: on the Prayer tab and on Today -----
  function renderPrayersLink(){
    var evening = new Date().getHours() >= 16;
    var first = evening ? "evening-prayers" : "morning-prayers", second = evening ? "morning-prayers" : "evening-prayers";
    el("prayersTitle").textContent = evening ? "Prayers Before Sleep" : "Morning Prayers";
    el("prayersLink").setAttribute("data-pr", first);
    el("prayersLink").querySelector("use").setAttribute("href", evening ? "#i-moon" : "#i-candle");
    el("prayersAltTitle").textContent = evening ? "Morning Prayers" : "Prayers Before Sleep";
    el("prayersAltLink").setAttribute("data-pr", second);
    el("prayersAltLink").querySelector("use").setAttribute("href", evening ? "#i-candle" : "#i-moon");
    var sr=el("prSeasonRows"); sr.innerHTML="";
    prSeasonsOn(startOfToday()).forEach(function(s){
      var e=prE(s.entry); if(!e) return;
      var row=mk("button","lrow"); row.appendChild(prLicon("candle"));
      var t=mk("span","ltxt",e.title); t.appendChild(mk("span","tag",s.title)); t.appendChild(mk("small","","“"+s.quote+"” — "+s.by)); row.appendChild(t);
      row.appendChild(mk("span","larr","›"));
      row.addEventListener("click", function(){ prOpenEntry(e.id); });
      sr.appendChild(row);
    });
    renderTodayPrayers();
  }
  function renderTodayPrayers(){
    var ss=prSeasonsOn(state.date);
    var bright=ss.filter(function(s){ return (s.applies||[]).indexOf("morning-prayers")>-1; })[0];
    el("tdMorningSub").textContent = bright ? bright.short : "Prayer book · the complete text from the ROCOR diocese";
    el("tdEveningSub").textContent = bright ? bright.short : "Prayers before sleep · prayer book";
    var row=el("tdSeasonal"), s=ss[0], e=s ? prE(s.entry) : null;
    row.setAttribute("data-has", e ? "1" : "");
    if(e){ el("tdSeasonalTitle").textContent=e.title; el("tdSeasonalSub").textContent=s.title+" · "+(e.status==="included" ? "in the prayer book" : "the text opens online"); row.setAttribute("data-pr", e.id); }
    var box=el("tdShortcuts"); box.innerHTML="";
    prShortcuts().map(prE).filter(Boolean).forEach(function(x){
      var b=mk("button","card erow prshort"); b.setAttribute("data-pr", x.id);
      var ic=prLicon(x.cat==="compline" ? "moon" : "cross"); b.appendChild(ic);
      var t=mk("span","ltxt",x.title); t.appendChild(mk("small","","Prayer book shortcut")); b.appendChild(t);
      b.appendChild(mk("span","larr","›"));
      b.addEventListener("click", function(){ prOpenFromToday(x.id); });
      box.appendChild(b);
    });
    box.setAttribute("data-has", box.childNodes.length ? "1" : "");
    show(box, box.childNodes.length>0);
  }
  ["prayersLink","prayersAltLink","tdMorning","tdEvening","tdSeasonal"].forEach(function(id){
    el(id).addEventListener("click", function(){
      var pr=el(id).getAttribute("data-pr"); if(!pr) return;
      if(/^td/.test(id)) prOpenFromToday(pr); else prOpenEntry(pr);
    });
  });
  // Customise Today: shortcuts to prayers the reader uses often (none until chosen; no counts, streaks or scores)
  function prCustomise(box){
    prLoad().then(function(cat){
      var list=cat.entries.filter(function(e){ return e.shortcut; });
      box.innerHTML="";
      if(!list.length) return;
      var wrap=mk("div","prshortchoices");
      wrap.appendChild(mk("p","eyebrow","Prayer book shortcuts on Today"));
      list.forEach(function(e){
        var row=mk("div","srow"), lab=mk("span","sl",e.title); lab.appendChild(mk("small","",e.sub||""));
        var sw=mk("button","switch"); sw.setAttribute("role","switch"); sw.setAttribute("aria-label", "Shortcut on Today: "+e.title);
        sw.setAttribute("data-shortcut", e.id); sw.setAttribute("aria-checked", prShortcuts().indexOf(e.id)>-1 ? "true" : "false"); sw.appendChild(mk("span"));
        sw.addEventListener("click", function(){
          var a=prShortcuts().filter(function(x){ return x!==e.id; }), on=sw.getAttribute("aria-checked")!=="true";
          if(on) a.push(e.id);
          jset("pref:prShortcuts", a); sw.setAttribute("aria-checked", on ? "true" : "false");
          renderTodayPrayers(); applyTodayLayoutSafe();
        });
        row.appendChild(lab); row.appendChild(sw); wrap.appendChild(row);
      });
      box.appendChild(wrap);
    }).catch(function(){});
  }
  // The catalogue is small and part of the app: load it early so Today can show seasonal notes and shortcuts
  setTimeout(function(){ prLoad().then(function(){ renderTodayPrayers(); applyTodayLayoutSafe(); }).catch(function(){}); }, 0);
