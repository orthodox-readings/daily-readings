  // ---------- Sharing or printing a week or a month of the fasting calendar (version 38) ----------
  // Text, an image or a printed page. Each copy names the calendar (ROCOR, Old Calendar), gives every day's civil and Old
  // Style dates and its general rule from fastInfo(), and says that this is general guidance, not a personal rule. Meal
  // plans are private: they are left out unless the reader turns them on for that copy.
  var SCHED = {kind:"week", meals:false};
  var SCHED_TRAD = "ROCOR · Traditional Julian (Old) Calendar";
  var SCHED_KEY = "Key: S strict fast — no meat, dairy, eggs, fish, wine or oil · W wine, without oil · WO wine and oil · "+
                  "C caviar, wine and oil · F fish, wine and oil · D Cheesefare — no meat · no code: no fast.";
  // The light palette of 00-base.css, for images and prints (they are always light, whatever the app's theme)
  var FAST_HEX = { strict:["#E9CBCF","#641E28"], wine:["#EAD8E1","#74385A"], oil:["#F2E5C7","#7A5C1F"], caviar:["#E7E8CF","#5B5A20"],
                   fish:["#DAE6F1","#2D5677"], meat:["#DEEBDA","#3E6946"], free:["#FAF7EF","#8C857A"] };
  function schedDays(kind){
    if(kind==="week") return weekDays(calSel);
    var out=[], y=calMonth.getFullYear(), mo=calMonth.getMonth();
    for(var d=new Date(y,mo,1); d.getMonth()===mo; d=addD(d,1)) out.push(d);
    return out;
  }
  function schedTitle(kind, days){
    if(kind==="month") return calMonth.toLocaleDateString("en-AU",{month:"long",year:"numeric"});
    return "Week of "+days[0].toLocaleDateString("en-AU",{day:"numeric",month:"long"})+" – "+days[6].toLocaleDateString("en-AU",{day:"numeric",month:"long",year:"numeric"});
  }
  function lcFirst(s){ return s ? s.charAt(0).toLowerCase()+s.slice(1) : s; }
  function openSchedShare(kind){
    SCHED.kind=kind; SCHED.meals=false;                         // off every time: including plans is a deliberate choice
    var days=schedDays(kind), meals=mealsAll(), n=days.filter(function(d){ return cleanMeal(meals[isoKey(d)]); }).length;
    el("csTitle").textContent = kind==="week" ? "Share or print this week" : "Share or print this month";
    var sw=el("csMeals"); sw.setAttribute("aria-checked","false"); sw.disabled = !n;
    el("csMealsSub").textContent = n ? "Your plans for "+plural(n,"day")+" are private. They are left out unless you turn this on."
                                     : "There are no meal plans in this "+kind+".";
    openSheet("calShareSheet");
  }
  el("csMeals").addEventListener("click", function(){
    if(this.disabled) return;
    SCHED.meals=!SCHED.meals; this.setAttribute("aria-checked", SCHED.meals ? "true" : "false");
  });
  el("csText").addEventListener("click", function(){ var t=schedText(SCHED.kind, SCHED.meals); closeLayer(); shareText(t, "Fasting calendar"); });
  el("csImage").addEventListener("click", function(){
    var k=SCHED.kind, m=SCHED.meals; closeLayer();
    try{ shareCanvas(schedImage(k, m), "fasting-"+k+"-"+isoKey(schedDays(k)[0])+".png"); }catch(e){}
  });
  el("csPrint").addEventListener("click", function(){ var k=SCHED.kind, m=SCHED.meals; closeLayer(); setTimeout(function(){ schedPrint(k, m); }, 350); });

  // ----- as text -----
  function schedText(kind, withMeals){
    var days=schedDays(kind), meals=mealsAll(), L=[];
    L.push("☦ Fasting calendar — "+schedTitle(kind, days));
    L.push(SCHED_TRAD);
    L.push("");
    days.forEach(function(d){
      var fi=fastInfo(d);
      L.push(d.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"})+" ("+tMonthDay(menaionOf(d))+" OS) — "+fastLine(fi));
      if(fi.feast) L.push("   ✚ "+fi.feast);
      var m=cleanMeal(meals[isoKey(d)]);
      if(withMeals && m) MEAL_FIELDS.forEach(function(f){ if(m[f]) L.push("   "+MEAL_NAMES[f]+": "+m[f]); });
    });
    L.push("");
    L.push(FAST_GENERAL);
    var calNote=fastCalNote(days); if(calNote) L.push(calNote);          // credit to the printed calendar, where used
    L.push("Daily Readings · "+appURL());
    return L.join("\n");
  }

  // ----- as an image -----
  function cText(x, text, px, weight, family, colour, align){
    x.font=(weight||"400")+" "+px+"px "+(family||T_SANS); x.fillStyle=colour; x.textAlign=align||"left";
  }
  function cWrap(x, text, maxW, maxLines){
    var lines=tWrap(x, text, maxW);
    if(maxLines && lines.length>maxLines){ lines=lines.slice(0,maxLines); lines[maxLines-1]=lines[maxLines-1].replace(/\s*\S*$/,"")+" …"; }
    return lines;
  }
  function cBadge(x, lv, code, cx, cy, h){
    var c=FAST_HEX[lv]||FAST_HEX.free;
    x.font="700 "+Math.round(h*0.48)+"px "+T_SANS;
    var w=Math.max(h*1.25, x.measureText(code||"").width+h*0.6);
    if(lv==="free"){ x.strokeStyle="#CFC7B8"; x.lineWidth=2; tRoundRect(x, cx-w/2, cy-h/2, w, h, h*0.3); x.stroke(); return w; }
    x.fillStyle=c[1]; tRoundRect(x, cx-w/2, cy-h/2, w, h, h*0.3); x.fill();
    x.fillStyle="#FFFDF8"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(code, cx, cy+1);
    return w;
  }
  function schedImage(kind, withMeals){
    var W=1080, days=schedDays(kind), meals=mealsAll(), P=TP.light;
    // measure first, then draw: the image is as tall as its content
    var mc=document.createElement("canvas").getContext("2d");
    var rows=[], H=0;
    var titleFont='700 {px}px '+T_SERIF;
    var tf=tFit(mc, schedTitle(kind, days), 900, 2, 54, 40, titleFont);
    var head = 300 + tf.lines.length*tf.px*1.2;
    if(kind==="week"){
      days.forEach(function(d){
        var fi=fastInfo(d), m=withMeals ? cleanMeal(meals[isoKey(d)]) : null;
        mc.font="400 25px "+T_SANS;
        var ctx=fastContext(fi), sub=cWrap(mc, [fi.excl, ctx].filter(Boolean).join(" · "), 640, 2);
        var ml=[]; if(m){ mc.font="400 24px "+T_SANS; MEAL_FIELDS.forEach(function(f){ if(m[f]) cWrap(mc, MEAL_NAMES[f]+": "+m[f], 640, 2).forEach(function(l){ ml.push(l); }); }); }
        var h=Math.max(128, 34+40+sub.length*34+(fi.feast?36:0)+(ml.length ? 12+ml.length*32 : 0)+18);
        rows.push({d:d, fi:fi, sub:sub, ml:ml, h:h}); H+=h;
      });
    } else {
      var off=(days[0].getDay()+6)%7, nrows=Math.ceil((off+days.length)/7);
      H += 44 + nrows*124 + 30;                                               // weekday heads and the grid
      // the days that differ from the usual pattern, and the reader's plans if chosen: each up to two lines
      mc.font="400 24px "+T_SANS;
      var notable=days.map(function(d){ var fi=fastInfo(d); return {d:d, fi:fi, lines:fi.notable ? cWrap(mc, notableText(fi), 720, 2) : []}; }).filter(function(x){ return x.fi.notable; });
      rows.notable=notable; H += notable.length ? 70 + notable.reduce(function(a,x){ return a+38+(x.lines.length-1)*30; }, 0) : 0;
      if(withMeals){
        var mm=days.map(function(d){ var m=cleanMeal(meals[isoKey(d)]);
          return {d:d, m:m, lines:m ? cWrap(mc, MEAL_FIELDS.filter(function(f){ return m[f]; }).map(function(f){ return MEAL_NAMES[f]+": "+m[f]; }).join(" · "), 720, 3) : []}; }).filter(function(x){ return x.m; });
        rows.meals=mm; H += mm.length ? 70 + mm.reduce(function(a,x){ return a+38+(x.lines.length-1)*30; }, 0) : 0;
      }
    }
    mc.font="400 23px "+T_SANS;
    var calNoteI=fastCalNote(days);                                             // credit to the printed calendar, where used
    var keyLines=cWrap(mc, SCHED_KEY, 900), noteLines=cWrap(mc, FAST_GENERAL+(calNoteI ? " "+calNoteI : ""), 900);
    var foot = 40 + (keyLines.length+noteLines.length)*32 + 130;
    var c=document.createElement("canvas"); c.width=W; c.height=Math.round(head+H+foot);
    var x=c.getContext("2d"); tBase(x, false, W, c.height);
    tCross(x, W/2, 128, 56, "#C5A46D");
    tSpaced(x, "Fasting calendar", W/2, 206, 24, P.gold, "700", 6);
    x.textBaseline="middle"; cText(x, "", tf.px, "700", T_SERIF, P.ink, "center");
    tf.lines.forEach(function(L,i){ x.fillText(L, W/2, 262+i*tf.px*1.2); });
    var y = 262 + (tf.lines.length-1)*tf.px*1.2 + 52;
    cText(x, "", 26, "400", T_SANS, P.muted, "center"); x.fillText(SCHED_TRAD, W/2, y);
    y = head;
    if(kind==="week"){
      rows.forEach(function(r){
        x.strokeStyle="rgba(197,164,109,.45)"; x.lineWidth=1.5; x.beginPath(); x.moveTo(84,y); x.lineTo(W-84,y); x.stroke();
        var fb=(FAST_HEX[r.fi.lv]||FAST_HEX.free)[0];
        if(r.fi.lv!=="free"){ x.fillStyle=fb; tRoundRect(x, 84, y+10, W-168, r.h-20, 16); x.fill(); }
        x.textBaseline="alphabetic"; x.textAlign="center";
        tSpaced(x, r.d.toLocaleDateString("en-AU",{weekday:"short"}), 168, y+48, 20, P.gold, "700", 4);
        cText(x, "", 38, "700", T_SERIF, P.ink, "center"); x.fillText(String(r.d.getDate())+" "+r.d.toLocaleDateString("en-AU",{month:"short"}), 168, y+90);
        cText(x, "", 19, "400", T_SANS, P.muted, "center"); x.fillText(tMonthDay(menaionOf(r.d))+" OS", 172, y+120);
        cBadge(x, r.fi.lv, r.fi.code, 300, y+46, 38);
        x.textBaseline="alphabetic";
        var ty=y+56;
        cText(x, "", 31, "700", T_SANS, P.ink); x.fillText(r.fi.lv==="free" ? r.fi.label : r.fi.short, 348, ty);
        ty+=36;
        cText(x, "", 25, "400", T_SANS, "#4E463D"); r.sub.forEach(function(L){ x.fillText(L, 348, ty); ty+=34; });
        if(r.fi.feast){ cText(x, "", 25, "600", T_SANS, "#641E28"); x.fillText("✚ "+r.fi.feast, 348, ty); ty+=36; }
        if(r.ml.length){ ty+=6; cText(x, "", 24, "400", T_SANS, P.ink); r.ml.forEach(function(L){ x.fillText(L, 348, ty); ty+=32; }); }
        y+=r.h;
      });
    } else {
      var cw=(W-168-6*6)/7, ch=118, gx=84;
      x.textBaseline="middle"; x.textAlign="center";
      ["MON","TUE","WED","THU","FRI","SAT","SUN"].forEach(function(n,i){ tSpaced(x, n, gx+i*(cw+6)+cw/2, y+18, 18, P.gold, "700", 3); });
      y+=44;
      var off2=(days[0].getDay()+6)%7, today=startOfToday();
      days.forEach(function(d,i){
        var p=off2+i, col=p%7, row=Math.floor(p/7), cx=gx+col*(cw+6), cy=y+row*(ch+6), fi=fastInfo(d), hx=FAST_HEX[fi.lv]||FAST_HEX.free;
        x.fillStyle = fi.lv==="free" ? "#FFFFFF" : hx[0]; tRoundRect(x, cx, cy, cw, ch, 12); x.fill();
        x.strokeStyle = sameDay(d,today) ? "#641E28" : "rgba(48,43,37,.12)"; x.lineWidth = sameDay(d,today) ? 3 : 1.5; tRoundRect(x, cx, cy, cw, ch, 12); x.stroke();
        x.textBaseline="alphabetic";
        cText(x, "", 34, "700", T_SERIF, P.ink, "left"); x.fillText(String(d.getDate()), cx+12, cy+42);
        cText(x, "", 18, "400", T_SANS, P.muted, "right"); x.fillText(String(menaionOf(d).getDate()), cx+cw-10, cy+ch-14);
        if(fi.code){ cText(x, "", 22, "800", T_SANS, hx[1], "left"); x.fillText(fi.code, cx+12, cy+ch-14); }
        if(fi.feast){ cText(x, "", 24, "700", T_SANS, "#641E28", "right"); x.fillText("✚", cx+cw-10, cy+34); }
      });
      var nr=Math.ceil((off2+days.length)/7);
      y += nr*(ch+6) + 24;
      cText(x, "", 19, "400", T_SANS, P.muted, "left"); x.textBaseline="alphabetic";
      x.fillText("Large number: civil date · small number: Old Style date · ✚ great feast", 84, y); y+=22;
      if(rows.notable.length){
        y+=30; x.textBaseline="middle"; x.textAlign="left"; tSpacedLeft(x, "Feasts and exceptions", 84, y, 20, P.gold); y+=26;
        rows.notable.forEach(function(n){
          y+=38; x.textBaseline="alphabetic";
          cText(x, "", 24, "700", T_SANS, P.ink); x.fillText(n.d.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"}), 84, y);
          cText(x, "", 24, "400", T_SANS, "#4E463D");
          n.lines.forEach(function(L,i){ if(i) y+=30; x.fillText(L, 262, y); });
        });
      }
      if(rows.meals && rows.meals.length){
        y+=56; x.textBaseline="middle"; tSpacedLeft(x, "My meal plans", 84, y, 20, P.gold); y+=26;
        rows.meals.forEach(function(n){
          y+=38; x.textBaseline="alphabetic";
          cText(x, "", 24, "700", T_SANS, P.ink); x.fillText(n.d.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"}), 84, y);
          cText(x, "", 24, "400", T_SANS, P.ink);
          n.lines.forEach(function(L,i){ if(i) y+=30; x.fillText(L, 262, y); });
        });
      }
      y+=10;
    }
    // footer: the key, the note that this is the general rule, the app's name
    y += 40; x.textBaseline="alphabetic";
    cText(x, "", 23, "400", T_SANS, P.muted, "left");
    keyLines.forEach(function(L){ x.fillText(L, 90, y); y+=32; });
    cText(x, "", 23, "600", T_SANS, "#4E463D", "left");
    noteLines.forEach(function(L){ x.fillText(L, 90, y); y+=32; });
    x.textAlign="center"; x.textBaseline="middle";
    tSpaced(x, "Daily Readings · Old Calendar", W/2, c.height-84, 22, P.muted, "500", 4);
    return c;
  }
  function tSpacedLeft(x, text, lx, y, px, colour){
    x.fillStyle=colour; x.textAlign="left";
    try{ x.letterSpacing="4px"; }catch(e){}
    x.font="700 "+px+"px "+T_SANS; x.fillText(String(text).toUpperCase(), lx, y);
    try{ x.letterSpacing="0px"; }catch(e){}
  }

  // ----- as a printed page (black and white; the codes carry the meaning without colour) -----
  function schedPrint(kind, withMeals){
    var days=schedDays(kind), meals=mealsAll(), box=el("printArea"); box.innerHTML="";
    box.appendChild(mk("h1","","Fasting calendar — "+schedTitle(kind, days)));
    box.appendChild(mk("p","ptrad", SCHED_TRAD+" · the Church’s general rule (Typikon)"));
    var tb=mk("table","ptable"), th=mk("thead"), hr=mk("tr");
    ["Date","Old Style","Fasting — the general rule","Feast or reason"].concat(withMeals ? ["Meal plan"] : []).forEach(function(t){ hr.appendChild(mk("th","",t)); });
    th.appendChild(hr); tb.appendChild(th);
    var body=mk("tbody");
    days.forEach(function(d){
      var fi=fastInfo(d), r=mk("tr","lv-"+fi.lv);
      r.appendChild(mk("td","pd", d.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"})));
      r.appendChild(mk("td","pos", tMonthDay(menaionOf(d))));
      var f=mk("td","pf"); f.appendChild(mk("span","pcode", fi.code || "–"));
      f.appendChild(document.createTextNode(" "+fi.label+(fi.excl ? " ("+lcFirst(fi.excl)+")" : ""))); r.appendChild(f);
      r.appendChild(mk("td","pr", [fi.feast ? "✚ "+fi.feast : "", fastContext(fi), fi.verify ? fi.verify.label : ""].filter(Boolean).join(" · ")));
      if(withMeals){
        var m=cleanMeal(meals[isoKey(d)]), mc=mk("td","pm");
        if(m) MEAL_FIELDS.forEach(function(k){ if(m[k]){ var p=mk("div"); p.appendChild(mk("b","",MEAL_NAMES[k]+": ")); p.appendChild(document.createTextNode(m[k])); mc.appendChild(p); } });
        r.appendChild(mc);
      }
      body.appendChild(r);
    });
    tb.appendChild(body); box.appendChild(tb);
    box.appendChild(mk("p","pkey", SCHED_KEY));
    box.appendChild(mk("p","pnote", FAST_GENERAL));
    var calNoteP=fastCalNote(days); if(calNoteP) box.appendChild(mk("p","pnote", calNoteP));   // credit to the printed calendar
    box.appendChild(mk("p","pfoot","Daily Readings · printed "+fmtDate(new Date())));
    var done=function(){ window.removeEventListener("afterprint", done); setTimeout(function(){ box.innerHTML=""; }, 500); };
    window.addEventListener("afterprint", done);
    try{ window.print(); }catch(e){ done(); }
  }
