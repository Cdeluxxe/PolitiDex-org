/* ═══════════════════════════════════════════════════════════════════════════
   align-board.js — the Best-Matches board, shared (window.openAlignBoard).
   ───────────────────────────────────────────────────────────────────────────
   WHAT WAS WRONG. The board lived inline in index.html, so it only existed on
   the homepage. /tracker's "Rank these politicians by my values" button and
   the alignment FAB call window.openAlignBoard, found nothing, and did nothing.

   WHAT THIS IS. The homepage's board, moved into one file that /, /tracker and
   /align all load. It computes nothing of its own: every number is
   _calcAlignmentScore / _calcAlignmentBreakdown from alignment-tool.js, the
   one match brain. Three changes from the inline copy:
     · no party label on any row (a match is issues against the record);
     · a pick made in the board's picker goes through My Stances
       (PDXStances), the same store /align and the profile write;
     · PDXAlignBoard.mountInline(id) paints the same ranking into a page
       section, which is how /align shows "Your best matches".
   ═══════════════════════════════════════════════════════════════════════════ */
(function(){
  if (window.__ambInit) return; window.__ambInit = true;

  function _e(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  // Trailing party-state tag on an office title, display only. Same rule as
  // align-page.js cleanOffice: "(D-NY)" and "(I)" come off; "(Appointed 2025)" stays.
  function cleanOffice(s){ return String(s==null?'':s).replace(/\s*\([A-Z](?:-[A-Z]{2})?\)\s*$/, ''); }
  function D(pid){ try { return (typeof CMP_DATA!=='undefined' && CMP_DATA) ? CMP_DATA[pid] : null; } catch(e){ return null; } }
  function IM(){ return window._alignIssueMap || {}; }
  function ISS(){ return window._alignIssues || new Set(); }
  function nIssues(){ var s=ISS(); return (s&&s.size)||0; }
  function status(d){ return (typeof window._pdxOfficeStatus==='function') ? window._pdxOfficeStatus(d) : 'office'; }
  function scoreOf(pid){ try { return (typeof window._calcAlignmentScore==='function') ? window._calcAlignmentScore(pid) : null; } catch(e){ return null; } }
  function bdOf(pid){ try { return (typeof window._calcAlignmentBreakdown==='function') ? window._calcAlignmentBreakdown(pid) : null; } catch(e){ return null; } }
  function col(s){ return (typeof window._alignScoreColor==='function') ? window._alignScoreColor(s) : (s>=70?'#4ade80':s>=50?'#f5c842':'#f87171'); }
  function onTeam(pid){ return (typeof window._pdxIsOnTeam==='function') ? window._pdxIsOnTeam(pid) : false; }

  var SCOPES = [
    { key:'ballot',     label:'Your Ballot',     ico:'🗳️', sub:'On your ballot' },
    { key:'candidates', label:'2026 Candidates', ico:'🚀', sub:'New names' },
    { key:'all',        label:'All Politicians', ico:'🏛️', sub:'Everyone' }
  ];
  var _scope='ballot', _adjust=false, _q='', _strongOnly=false;
  // When the board is launched from a specific browsing surface (the filtered
  // All-Politicians list, or one office's field in the district tree), the
  // caller hands us the exact set to rank. That becomes a "focused" tab so the
  // board ranks precisely what the visitor was looking at — not the whole DB.
  var _focus=null; // { pids:[], label:'', sub:'', ico:'' }

  function scopePids(scope){
    var out=[], seen={};
    function add(p){ if(p && D(p) && !seen[p]){ seen[p]=1; out.push(p); } }
    try {
      if(scope==='__focus'){ ((_focus&&_focus.pids)||[]).forEach(add); }
      else if(scope==='all'){ Object.keys(CMP_DATA).forEach(add); }
      else if(scope==='candidates'){ Object.keys(CMP_DATA).forEach(function(p){ var d=D(p); if(d && status(d)==='candidate') add(p); }); }
      else { // ballot — the location-personalised races (incumbents + challengers + statewide)
        var kr=(typeof window.keyRacesRelevantData==='function')?window.keyRacesRelevantData():null;
        if(kr){
          Object.keys(kr.byRace||{}).forEach(function(k){ ((kr.byRace[k]&&kr.byRace[k].pids)||[]).forEach(add); });
          Object.keys(kr.statewide||{}).forEach(function(k){ (kr.statewide[k]||[]).forEach(add); });
        }
      }
    } catch(e){}
    return out;
  }

  // NO PARTY LABEL. The homepage copy of this board printed a party name in a
  // party colour under every row. A match is the reader's issues against the
  // record; a party label is neither, so it is not printed here.
  function party(){ return {l:'',c:'#9fb4d4'}; }

  function avatar(pid,d,c,small){
    var url=(typeof window._getPhotoUrl==='function')?window._getPhotoUrl(pid):'';
    var ico=(d&&d.icon)||'🏛';
    if(url){ return '<div class="amb-av" style="border-color:'+c+'66;"><img loading="lazy" decoding="async" src="'+_e(url)+'" alt="'+_e(d.name)+'" onerror="this.parentElement.classList.add(\'amb-av-ico\');this.parentElement.innerHTML=\''+ico+'\'"></div>'; }
    return '<div class="amb-av amb-av-ico" style="border-color:'+c+'66;">'+ico+'</div>';
  }

  function badges(d){
    var b='';
    try {
      if(typeof window._pdxStatusBadge==='function') b+=(window._pdxStatusBadge(d,{size:'sm'})||'');
      if(typeof window._pdxDepthBadge==='function') b+=(window._pdxDepthBadge(d,{size:'sm'})||'');
    } catch(e){}
    return b;
  }

  function issChip(k,on){ var d=IM()[k]; if(!d) return ''; return '<button type="button" class="amb-chip'+(on?' on':'')+'" aria-pressed="'+(on?'true':'false')+'" onclick="ambToggleIssue(\''+k+'\')"><span>'+(on?'✓':'+')+'</span>'+_e(d.label)+'</button>'; }

  function pickResultsHtml(){
    var im=IM(), iss=ISS();
    var q=(_q||'').trim().toLowerCase();
    var list;
    if(q){
      list=Object.keys(im).filter(function(k){
        var d=im[k]; if(!d) return false;
        var hay=(d.label+' '+(d.keywords?d.keywords.join(' '):'')+' '+(d.chip||'')).toLowerCase();
        return hay.indexOf(q)!==-1;
      }).slice(0,40);
    } else {
      var sel=[]; iss.forEach(function(k){ if(im[k]) sel.push(k); });
      var qp=(window._alignQuickPicks||[]).filter(function(k){ return im[k] && !iss.has(k); });
      list=sel.concat(qp);
    }
    var chips=list.map(function(k){ return issChip(k, iss.has(k)); }).join('');
    var total=Object.keys(im).length;
    return '<div class="amb-chips">'+(chips||'<span class="amb-nochip">No issues match that search — try a broader word like taxes, climate, or guns.</span>')+'</div>'+
      (q?'':'<div class="amb-pickhint">Popular issues shown — search to reach any of '+total+'+ positions. Tap to add or remove. Officeholders and 2026 candidates are both matched on their documented stances.</div>');
  }

  function pickerHtml(){
    return '<div class="amb-picker">'+
      '<div class="amb-search"><span>🔍</span><input id="amb-search" type="text" placeholder="Search issues — taxes, climate, guns, housing…" value="'+_e(_q)+'" oninput="ambSearch(this.value)" autocomplete="off" aria-label="Search alignment issues"><button type="button" onclick="ambSearch(\'\')" aria-label="Clear search">✕</button></div>'+
      '<div id="amb-pick-results">'+pickResultsHtml()+'</div>'+
    '</div>';
  }

  function summaryHtml(){
    var n=nIssues(), iss=ISS(), im=IM();
    var title=n
      ? '<span class="amb-sum-t">Ranking by your <b>'+n+'</b> issue'+(n===1?'':'s')+'</span>'
      : '<span class="amb-sum-t">Pick the issues you care about</span>';
    var btn='<button type="button" class="amb-adjbtn" onclick="ambToggleAdjust()">'+(_adjust?'▲ Hide':(n?'⚙ Adjust':'＋ Pick'))+'</button>';
    var chips='';
    if(n){ var arr=[]; iss.forEach(function(k){ if(im[k]) arr.push(im[k].label); });
      chips='<div class="amb-selchips">'+arr.slice(0,5).map(function(l){return '<span class="amb-selchip">'+_e(l)+'</span>';}).join('')+(arr.length>5?'<span class="amb-selmore">+'+(arr.length-5)+' more</span>':'')+'</div>'; }
    return '<div class="amb-summary"><div class="amb-sum-row">'+title+btn+'</div>'+chips+(_adjust?pickerHtml():'')+'</div>';
  }

  function rowHtml(pid, rank){
    var d=D(pid); if(!d) return '';
    var s=scoreOf(pid), bd=bdOf(pid);
    var c=col(s==null?0:s), pm=party(d.party);
    var office=cleanOffice(d.office);
    var topChips='', clash='', matchCount=0, total=0, directCount=0;
    if(bd && bd.issues){
      total=bd.issues.length;
      var sorted=bd.issues.slice().sort(function(a,b){return b.score-a.score;});
      sorted.forEach(function(it){ if(it.score>=60) matchCount++; if(it.direct) directCount++; });
      topChips=sorted.slice(0,3).map(function(it){ var ic=col(it.score); return '<span class="amb-iss" style="border-color:'+ic+'55;color:'+ic+';">'+(it.direct?'📍 ':'')+_e(it.label)+' '+it.score+'%</span>'; }).join('');
      var worst=sorted[sorted.length-1];
      if(worst && worst.score<40 && total>1){ clash='<span class="amb-iss amb-iss-clash">⚠ differs on '+_e(worst.label)+'</span>'; }
    }
    var rankBadge = rank<=3 ? ['🥇','🥈','🥉'][rank-1] : '#'+rank;
    var ot=onTeam(pid);
    var teamBtn='<button type="button" class="amb-add'+(ot?' on':'')+'" onclick="event.stopPropagation();ambToggleTeam(\''+pid+'\')" aria-label="'+(ot?'Remove '+_e(d.name)+' from your ballot':'Add '+_e(d.name)+' to your ballot')+'">'+(ot?'✓ Your pick':'⭐ Add')+'</button>';
    var bigNum=(s==null)?'<span class="amb-na">—</span>':'<span class="amb-pct" style="color:'+c+';">'+s+'<i>%</i></span>';
    var meter=(s==null)?'':'<div class="amb-meter"><div style="width:'+s+'%;background:linear-gradient(90deg,'+c+'88,'+c+');"></div></div>';
    var matchLine=(s==null)
      ? '<span class="amb-lim">Limited record — tap to see stated positions</span>'
      : '<span class="amb-matchline">Matches you on <b style="color:'+c+';">'+matchCount+'</b> of '+total+' issue'+(total===1?'':'s')+(directCount?' · <span style="color:#86efac;">'+directCount+' stated</span>':'')+'</span>';
    return '<div class="amb-row" onclick="ambBreakdown(\''+pid+'\')">'+
      '<div class="amb-rank">'+rankBadge+'</div>'+
      avatar(pid,d,c)+
      '<div class="amb-main">'+
        '<div class="amb-name">'+_e(d.name)+'</div>'+
        '<div class="amb-subline">'+(pm.l?'<span style="color:'+pm.c+';">'+pm.l+'</span>':'')+(office?(pm.l?' · ':'')+_e(office):'')+'</div>'+
        (badges(d)?'<div class="amb-badges">'+badges(d)+'</div>':'')+
        ((topChips||clash)?'<div class="amb-isswrap">'+topChips+clash+'</div>':'')+
        matchLine+
      '</div>'+
      '<div class="amb-right">'+bigNum+meter+teamBtn+'<span class="amb-bd">Breakdown ›</span></div>'+
    '</div>';
  }

  // Sort the ranked field into plain-language match tiers so a long list reads
  // at a glance as "who actually fits me" rather than an undifferentiated column
  // of numbers. Tiers use the score alone (same thresholds as every card), so
  // they stay honest for thin 2026 records — anyone we can't score lands in the
  // separate "limited record" bucket, never a tier.
  var _TIERS=[
    { key:'strong',  min:70, label:'Strong matches', ico:'🟢' },
    { key:'partial', min:50, label:'Partial matches', ico:'🟡' },
    { key:'weak',    min:0,  label:'Weaker matches',  ico:'🔴' }
  ];
  function tierOf(s){ return s>=70?'strong':(s>=50?'partial':'weak'); }

  // The single best match, lifted out as a clear recommendation the visitor can
  // act on in one tap — the most direct bridge from "compare" to "build my team".
  function heroHtml(pid){
    var d=D(pid); if(!d) return '';
    var s=scoreOf(pid); var c=col(s==null?0:s); var ot=onTeam(pid);
    var pm=party(d.party); var office=cleanOffice(d.office);
    var sub=(pm.l?'<span style="color:'+pm.c+';">'+pm.l+'</span>':'')+(office?(pm.l?' · ':'')+_e(office):'');
    var addBtn='<button type="button" class="amb-hero-add'+(ot?' on':'')+'" onclick="event.stopPropagation();ambToggleTeam(\''+pid+'\')" aria-label="'+(ot?'Remove '+_e(d.name)+' from your ballot':'Add '+_e(d.name)+' to your ballot')+'">'+(ot?'✓ Your pick':'⭐ Add to ballot')+'</button>';
    var pct=(s==null)?'—':s+'<i>%</i>';
    return '<div class="amb-hero" style="border-color:'+c+'66;box-shadow:0 0 24px '+c+'22, inset 0 1px 0 rgba(255,255,255,0.04);" onclick="ambBreakdown(\''+pid+'\')">'+
        '<span class="amb-hero-tag">🏆 Your top match</span>'+
        '<div class="amb-hero-row">'+
          avatar(pid,d,c)+
          '<div class="amb-hero-main"><div class="amb-hero-name">'+_e(d.name)+'</div>'+
            (sub?'<div class="amb-hero-sub">'+sub+'</div>':'')+'</div>'+
          '<div class="amb-hero-pct" style="color:'+c+';">'+pct+'</div>'+
        '</div>'+
        '<div class="amb-hero-actions">'+addBtn+'<span class="amb-hero-bd">See the issue-by-issue breakdown ›</span></div>'+
      '</div>';
  }

  // Compact filter row above the results — lets the visitor cut a long field
  // down to just the people who genuinely fit them. Only shown once there's a
  // field big enough for the cut to matter.
  function controlsHtml(scored){
    if(scored.length<3) return '';
    var strong=0; scored.forEach(function(o){ if(o.s>=70) strong++; });
    return '<div class="amb-controls">'+
      '<button type="button" class="amb-strongtoggle'+(_strongOnly?' on':'')+'" aria-pressed="'+(_strongOnly?'true':'false')+'" onclick="ambToggleStrong()">'+
        '<span aria-hidden="true">'+(_strongOnly?'✓':'🟢')+'</span> Strong matches only'+(strong?' <b>'+strong+'</b>':'')+
      '</button>'+
    '</div>';
  }

  // ── INLINE HOST (/align) ─────────────────────────────────────────────
  // The same ranking, painted into a page section instead of the overlay.
  // It shares the scope tabs, the tiers, the rows and the limited-record
  // bucket with the overlay; it omits the overlay's own issue picker
  // because /align sets positions above it, and it caps the rows so a long
  // field ends in a "See all" button that opens the overlay.
  var _inline=null; // { id, scope, limit }
  function renderBody(){
    var host=document.getElementById('amb-body');
    if(host) paintBody(host, false);
    if(_inline){ var ih=document.getElementById(_inline.id); if(ih) paintInline(ih); }
  }
  function paintInline(ih){
    var save={scope:_scope, focus:_focus, strong:_strongOnly, adjust:_adjust};
    _scope=_inline.scope; _focus=null; _adjust=false; _strongOnly=false;
    try { paintBody(ih, true); } finally { _scope=save.scope; _focus=save.focus; _strongOnly=save.strong; _adjust=save.adjust; }
  }
  function inlineTabsHtml(){
    return '<div class="amb-tabs amb-tabs-inline" role="group" aria-label="Who to rank">'+SCOPES.map(function(sc){
      return '<button type="button" class="amb-tab'+(sc.key===_inline.scope?' on':'')+'" aria-pressed="'+(sc.key===_inline.scope?'true':'false')+'" onclick="ambInlineScope(\''+sc.key+'\')">'+
        '<span class="amb-tab-ico">'+sc.ico+'</span><span class="amb-tab-lab">'+_e(sc.label)+'</span><span class="amb-tab-sub">'+_e(sc.sub)+'</span></button>';
    }).join('')+'</div>';
  }
  function paintBody(host, inline){
    var n=nIssues();
    if(n===0 && inline){
      host.innerHTML='<div class="amb-empty"><div class="amb-empty-ico">🎯</div>'+
        '<div class="amb-empty-t">Set a few stances above</div>'+
        '<div class="amb-empty-s">Your best matches show up here as soon as you take a side on an issue. No party labels.</div></div>';
      return;
    }
    if(n===0){
      host.innerHTML='<div class="amb-summary"><div class="amb-sum-row"><span class="amb-sum-t">Pick the issues you care about</span></div></div>'+
        '<div class="amb-empty"><div class="amb-empty-ico">🎯</div>'+
          '<div class="amb-empty-t">Compare everyone by what <i>you</i> believe</div>'+
          '<div class="amb-empty-s">Pick a few issues and we’ll rank these politicians by how well their record matches yours — then add your best matches to your ballot. No party labels.</div>'+
          pickerHtml()+
        '</div>';
      return;
    }
    var pids=scopePids(_scope);
    if(_scope==='__focus' && pids.length===0){
      host.innerHTML=(inline?inlineTabsHtml():summaryHtml())+'<div class="amb-empty"><div class="amb-empty-ico">🔍</div>'+
        '<div class="amb-empty-t">Nothing to rank in this view</div>'+
        '<div class="amb-empty-s">This group is empty right now. See how everyone matches you instead:</div>'+
        '<button type="button" class="amb-cta" onclick="ambSetScope(\'all\')">Rank all politicians →</button></div>';
      return;
    }
    if(_scope==='ballot' && pids.length===0){
      host.innerHTML=(inline?inlineTabsHtml():summaryHtml())+'<div class="amb-empty"><div class="amb-empty-ico">📍</div>'+
        '<div class="amb-empty-t">Set your location to rank your ballot</div>'+
        '<div class="amb-empty-s">Choose your area in “Relevant to Me” and we’ll rank the exact races on your ballot. Meanwhile, see how everyone matches you:</div>'+
        '<button type="button" class="amb-cta" onclick="ambSetScope(\'all\')">Rank all politicians →</button></div>';
      return;
    }
    var scored=[], unscored=[];
    pids.forEach(function(p){ var s=scoreOf(p); if(s==null) unscored.push(p); else scored.push({p:p,s:s}); });
    scored.sort(function(a,b){ return b.s-a.s; });
    var rankOf={}; scored.forEach(function(o,i){ rankOf[o.p]=i+1; });
    var _focusTag=(_scope==='__focus' && _focus && _focus.label) ? ' from <b style="color:#fff;">'+_e(_focus.label)+'</b>' : '';
    var head='<div class="amb-resulthead">Showing <b>'+scored.length+'</b> of '+pids.length+_focusTag+' ranked by your <b>'+n+' issue'+(n===1?'':'s')+'</b> · best match first</div>';

    // A clear, one-tap recommendation up top — but only when there's a field to
    // rank, so it reads as "the best of these" rather than a lone profile.
    var hero=(scored.length>=2)?heroHtml(scored[0].p):'';
    var controls=controlsHtml(scored);

    // Group the scored field into match tiers (optionally narrowed to strong
    // matches) so the list scans as decisions, not a wall of percentages.
    var shown=_strongOnly ? scored.filter(function(o){ return o.s>=70; }) : scored;
    var rowsHtml='';
    if(_strongOnly && !shown.length){
      rowsHtml='<div class="amb-nostrong">No strong matches (70%+) in this group yet — the closest fits are still worth a look. '+
        '<button type="button" onclick="ambToggleStrong()">Show all matches</button></div>';
    } else {
      _TIERS.forEach(function(t){
        var arr=shown.filter(function(o){ return tierOf(o.s)===t.key; });
        if(!arr.length) return;
        if(inline){ arr=arr.filter(function(o){ return rankOf[o.p]<=_inline.limit; }); if(!arr.length) return; }
        rowsHtml+='<div class="amb-tierhead amb-tier-'+t.key+'"><span>'+t.ico+' '+t.label+'</span><b>'+arr.length+'</b></div>'+
          '<div class="amb-rows">'+arr.map(function(o){ return rowHtml(o.p, rankOf[o.p]); }).join('')+'</div>';
      });
    }

    var uns='';
    if(unscored.length){
      uns='<div class="amb-unscored"><div class="amb-unscored-h">🌱 '+unscored.length+' candidate'+(unscored.length===1?'':'s')+' with a limited record on your issues — no score invented</div>'+
        '<div class="amb-unscored-sub">Many 2026 challengers haven’t built a documented record yet. Open one to read whatever positions they’ve stated.</div>'+
        unscored.map(function(p){ var d=D(p); return '<button type="button" class="amb-unrow" onclick="ambBreakdown(\''+p+'\')">'+avatar(p,d,'#9fb4d4')+'<span class="amb-unname">'+_e(d.name)+'</span><span class="amb-unsee">See positions ›</span></button>'; }).join('')+'</div>';
    }
    if(inline){
      var more=(scored.length>_inline.limit)?'<button type="button" class="amb-seeall" onclick="openAlignBoard(\''+_inline.scope+'\')">See all '+scored.length+' ranked →</button>':'';
      var unsN=unscored.length?'<div class="amb-unscored-sub">🌱 '+unscored.length+' more with a limited record on your issues — no score invented. They are listed in the full board.</div>':'';
      host.innerHTML=inlineTabsHtml()+head+hero+rowsHtml+more+unsN;
      return;
    }
    host.innerHTML=summaryHtml()+head+hero+controls+rowsHtml+uns;
  }

  function renderTabs(){
    var host=document.getElementById('amb-tabs'); if(!host) return;
    var tabs=SCOPES.slice();
    if(_focus){ tabs=[{ key:'__focus', label:(_focus.label||'These picks'), ico:(_focus.ico||'🎯'), sub:(_focus.sub||'What you’re browsing') }].concat(tabs); }
    host.innerHTML=tabs.map(function(sc){
      return '<button type="button" class="amb-tab'+(sc.key===_scope?' on':'')+'" onclick="ambSetScope(\''+sc.key+'\')">'+
        '<span class="amb-tab-ico">'+sc.ico+'</span><span class="amb-tab-lab">'+_e(sc.label)+'</span><span class="amb-tab-sub">'+_e(sc.sub)+'</span></button>';
    }).join('');
  }

  function ensureShell(){
    if(document.getElementById('amb-overlay')) return;
    var ov=document.createElement('div');
    ov.id='amb-overlay';
    ov.setAttribute('role','dialog');
    ov.setAttribute('aria-modal','true');
    ov.setAttribute('aria-label','Best matches — rank politicians by your values');
    ov.innerHTML=
      '<div class="amb-sheet" role="document">'+
        '<div class="amb-head">'+
          '<div class="amb-eyebrow">🏆 Values Match</div>'+
          '<h2 class="amb-title">Your Best Matches</h2>'+
          '<p class="amb-tagline">Rank these politicians by how their record lines up with the issues <em>you</em> care about — then add your top fits to your ballot.</p>'+
          '<button type="button" class="amb-x" onclick="closeAlignBoard()" aria-label="Close">✕</button>'+
          '<div class="amb-tabs" id="amb-tabs"></div>'+
        '</div>'+
        '<div class="amb-body" id="amb-body"></div>'+
        '<div class="amb-foot">'+
          '<span class="amb-foot-note">Your picks save to <b style="color:#cbd9ec;">your ballot</b> and your match shows on every card.</span>'+
          '<button type="button" class="amb-done" onclick="ambDone()">Done</button>'+
        '</div>'+
      '</div>';
    ov.addEventListener('click', function(e){ if(e.target===ov) closeAlignBoard(); });
    document.body.appendChild(ov);
    document.addEventListener('keydown', function(e){ if(e.key==='Escape'){ var o=document.getElementById('amb-overlay'); if(o && o.style.display==='flex') closeAlignBoard(); } });
  }

  window.openAlignBoard=function(scope, ctx){
    ensureShell();
    // A focused launch hands us the exact set being browsed — rank just those,
    // but keep the standard tabs so the visitor can widen to ballot/all.
    if(ctx && ctx.pids && ctx.pids.length){
      _focus={ pids:ctx.pids.slice(), label:(ctx.label||'These picks'), sub:(ctx.sub||''), ico:(ctx.ico||'🎯') };
      _scope='__focus';
    } else {
      _focus=null;
      var ballotHas=scopePids('ballot').length>0;
      _scope=scope || (ballotHas?'ballot':'all');
      if(_scope==='ballot' && !ballotHas && scope!=='ballot') _scope='all';
    }
    _adjust=(nIssues()===0);
    _q='';
    _strongOnly=false;
    renderTabs();
    renderBody();
    var ov=document.getElementById('amb-overlay');
    ov.style.display='flex';
    document.body.style.overflow='hidden';
    requestAnimationFrame(function(){ ov.style.opacity='1'; });
  };

  window.closeAlignBoard=function(){
    var ov=document.getElementById('amb-overlay'); if(!ov) return;
    ov.style.opacity='0';
    setTimeout(function(){
      ov.style.display='none';
      var others=['modal-overlay','compare-overlay','auth-overlay','kr-align-overlay','kr-spot-overlay'];
      var any=others.some(function(id){var el=document.getElementById(id); return el&&el.style.display&&el.style.display!=='none';});
      if(!any) document.body.style.overflow='';
    },200);
  };

  window.ambSetScope=function(scope){ _scope=scope; renderTabs(); renderBody(); var b=document.getElementById('amb-body'); if(b) b.scrollTop=0; };
  window.ambToggleStrong=function(){ _strongOnly=!_strongOnly; renderBody(); };
  window.ambToggleAdjust=function(){ _adjust=!_adjust; renderBody(); };
  // ONE STORE. A pick made on the board goes through My Stances
  // (pdx_my_stances_v1), which projects it into the engine, so the board,
  // /align and the profile hold the same positions. Only a document without
  // my-stances.js falls back to the engine's own toggle.
  window.ambToggleIssue=function(k){
    var S=window.PDXStances;
    if(S && typeof S.set==='function' && typeof S.get==='function'){
      try { if(S.get(k)) S.remove(k); else S.set(k,'support'); } catch(e){}
    } else if(typeof window.alignToggleIssue==='function') window.alignToggleIssue(k);
    _adjust=true; renderBody();
  };
  window.ambSearch=function(v){ _q=v; var r=document.getElementById('amb-pick-results'); if(r){ r.innerHTML=pickResultsHtml(); } else { renderBody(); } };
  window.ambToggleTeam=function(pid){ if(typeof window.mypolToggle==='function') window.mypolToggle(pid); renderBody(); };
  window.ambBreakdown=function(pid){ if(typeof window.keyRacesAlignQuickView==='function') window.keyRacesAlignQuickView(pid); };
  window.ambDone=function(){ closeAlignBoard(); };

  // Keep an open board in sync if issues change from any surface (e.g. a chip
  // toggled elsewhere). Cheap no-op while the board is closed.
  window._ambSync=function(){ var o=document.getElementById('amb-overlay'); if((o && o.style.display==='flex') || _inline) renderBody(); };

  window.ambInlineScope=function(scope){ if(!_inline) return; _inline.scope=scope; renderBody(); };
  window.PDXAlignBoard={
    open: function(scope, ctx){ return window.openAlignBoard(scope, ctx); },
    // Paint the ranking into a page element. Default scope: the reader's
    // ballot when their location resolves one, else everyone.
    mountInline: function(id, opts){
      opts=opts||{};
      var sc=opts.scope || (scopePids('ballot').length ? 'ballot' : 'all');
      _inline={ id:id, scope:sc, limit:Math.max(3, opts.limit||10) };
      renderBody();
    },
    refresh: function(){ renderBody(); },
    scopePids: scopePids,
    cleanOffice: cleanOffice
  };
  // alignment-tool.js announces every pass that can move a match number —
  // a stance change, a mode switch, a vote pack landing — with this event.
  try { document.addEventListener('pdx-align-refresh', function(){ window._ambSync(); }); } catch(e){}
})();
