  // ---------- The fast as a printed ROCOR calendar gives it, day by day ----------
  // From 14 January 2027 to 13 January 2028 (1 January – 31 December 2027, Old Style) the fast shown is the one printed
  // for each day in the St. Innocent Liturgical Calendar 2027 (St. Innocent Press; published with the blessing of
  // Metropolitan Nicholas, First Hierarch of ROCOR), used with the press's blessing of 14 December 2026
  // (docs/PERMISSIONS.md). Fr Dionysios asked that the app follow the Jordanville calendar, whose format this one follows.
  //   Only the LEVEL of each day's fast is recorded: one letter a day, in date order. No text of the calendar is
  //   reproduced, and its pages and service instructions must never be added here.
  //     N no fast · F fish, wine and oil · O wine and oil · K wine, oil and caviar · W wine, but not oil
  //     M no meat (Cheesefare week) · X xerophagy · U food without oil · C complete fast (no food)
  //   The engine's own rules (fastRuleOwn in 20-engines.js) still give the season and the day's name, and decide every
  //   date outside these tables. Before this table was added they already agreed with the calendar on 331 of its 365
  //   days; the 34 that differed, always in how strict the fast is, are listed in data/rocor/registry.json (rule F12).
  //   Each year a table is added from that year's calendar; an older table is kept, so past days do not change.
  //   Days before 14 January 2027 are not in this edition (they belong to the 2026 one) and keep the engine's rules,
  //   but for the one day in CAL_FAST_DAYS below.
  var CAL_FAST = [
    { id:"sip2027", from:[2027,0,14], title:"St. Innocent Liturgical Calendar", codes:
      "NNNNONONONNNNONUNN" +   // Jan 2027 (18)
      "NNXNXNNNNUNFNNNNXNXNNNNNNNNN" +   // Feb 2027 (28)
      "NNXNXNNMMMMMMMCCXCUOOOXXXXOOXXX" +   // Mar 2027 (31)
      "XXOOXOFOXOOXOOOWOOOXXXXKFXXXOC" +   // Apr 2027 (30)
      "WNNNNNNNNNNONONNNNONFNNNNFNONNN" +   // May 2027 (31)
      "NONONNNNFNONNNNONONNNNNNNNNXOX" +   // Jun 2027 (30)
      "OOFFXFFOOFFNNUNONNNNONONNNNFNUN" +   // Jul 2027 (31)
      "NNNUNFNNNNXNUOOXUXFXOOXUXOXNNNN" +   // Aug 2027 (31)
      "XNUNNNNONOONNNXNONNNNONONNONUN" +   // Sep 2027 (30)
      "XNNNNONONNNNONUNNNNFNONNNNUNXNN" +   // Oct 2027 (31)
      "NNUNONNNNFNXNNNNXNONNNNUNFNFOO" +   // Nov 2027 (30)
      "XOXFFFOOOFFFFOXOOFFXOOOXFFXOXFX" +   // Dec 2027 (31)
      "FOXOXONNNNNNN"     // Jan 2028 (13)
    }
  ];
  // One day from the same press's wall calendar, for a date its Liturgical Calendar for 2027 does not reach: the Eve of
  // the Nativity on Wednesday 6 January 2027 — wine and oil. JK decided on 15 December 2026 that where there is a
  // question the app follows the St. Innocent calendars. The wall calendar's January 2027 page was read from a
  // photograph; its Liturgical Calendar gives the same for this Eve on 6 January 2028 and for the Eve of Theophany on
  // 18 January 2027 (data/rocor/registry.json, question Q1).
  var CAL_FAST_DAYS = { "2027-01-06": { code:"O", id:"sipwall2027", title:"St. Innocent Press wall calendar" } };
  var CAL_FAST_LV   = { N:"free", F:"fish", O:"oil", K:"caviar", W:"wine", M:"meat", X:"strict", U:"strict", C:"strict" };
  var CAL_FAST_KIND = { X:"xero", U:"nooil", C:"none" };
  // The calendar's fast for a civil date: {lv, kind, id, title}, or null where no calendar table covers the day.
  function calFast(d){
    var t=dayOnly(d), one=CAL_FAST_DAYS[isoKey(t)];
    if(one) return { lv:CAL_FAST_LV[one.code], kind:CAL_FAST_KIND[one.code]||"", id:one.id, title:one.title };
    for(var i=0;i<CAL_FAST.length;i++){
      var c=CAL_FAST[i], n=Math.round((t-new Date(c.from[0], c.from[1], c.from[2]))/86400000);
      if(n>=0 && n<c.codes.length){
        var ch=c.codes.charAt(n);
        return { lv:CAL_FAST_LV[ch], kind:CAL_FAST_KIND[ch]||"", id:c.id, title:c.title };
      }
    }
    return null;
  }
  // The first and last civil dates a table covers, for the notes on shared and printed schedules
  function calFastSpan(id){
    for(var i=0;i<CAL_FAST.length;i++){
      var c=CAL_FAST[i];
      if(c.id===id) return { from:new Date(c.from[0], c.from[1], c.from[2]), to:new Date(c.from[0], c.from[1], c.from[2]+c.codes.length-1), title:c.title };
    }
    return null;
  }
