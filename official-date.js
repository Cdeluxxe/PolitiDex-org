
/* Shared display dates for official records. Calendar dates stay as written;
   timestamped official actions use the time zone of the government that recorded them. */
(function (root) {
  'use strict';
  var E = 'America/New_York', C = 'America/Chicago', M = 'America/Denver', P = 'America/Los_Angeles';
  var states = {
    AL:['alabama',C], AK:['alaska','America/Anchorage'], AZ:['arizona','America/Phoenix'],
    AR:['arkansas',C], CA:['california',P], CO:['colorado',M], CT:['connecticut',E],
    DE:['delaware',E], FL:['florida',E], GA:['georgia',E], HI:['hawaii','Pacific/Honolulu'],
    ID:['idaho','America/Boise'], IL:['illinois',C], IN:['indiana','America/Indiana/Indianapolis'],
    IA:['iowa',C], KS:['kansas',C], KY:['kentucky',E], LA:['louisiana',C],
    ME:['maine',E], MD:['maryland',E], MA:['massachusetts',E], MI:['michigan','America/Detroit'],
    MN:['minnesota',C], MS:['mississippi',C], MO:['missouri',C], MT:['montana',M],
    NE:['nebraska',C], NV:['nevada',P], NH:['new hampshire',E], NJ:['new jersey',E],
    NM:['new mexico','America/Denver'], NY:['new york',E], NC:['north carolina',E],
    ND:['north dakota',C], OH:['ohio',E], OK:['oklahoma',C], OR:['oregon',P],
    PA:['pennsylvania',E], RI:['rhode island',E], SC:['south carolina',E], SD:['south dakota',C],
    TN:['tennessee',C], TX:['texas',C], UT:['utah',M], VT:['vermont',E], VA:['virginia',E],
    WA:['washington',P], WV:['west virginia',E], WI:['wisconsin',C], WY:['wyoming',M],
    DC:['district of columbia',E], PR:['puerto rico','America/Puerto_Rico']
  };
  var aliases = [
    ['akleg.gov','AK'],['akleg.org','AK'],['legis.la.gov','LA'],['nysenate.gov','NY'],
    ['nyassembly.gov','NY'],['capitol.state.tx','TX'],['texas.gov','TX'],['mass.gov','MA'],
    ['malegislature.gov','MA'],['njleg.state.nj.us','NJ'],['njleg.org','NJ'],
    ['ncleg.gov','NC'],['nc.gov','NC'],['flsenate.gov','FL'],['myflorida.com','FL'],
    ['house.myflorida.net','FL'],['leg.state.fl.us','FL'],['fl.gov','FL'],
    ['oregonlegislature.gov','OR'],['oregon.gov','OR'],['legis.wisconsin.gov','WI'],
    ['wisconsindoc.gov','WI'],['wisconsin.gov','WI'],['revisor.mn.gov','MN'],
    ['mn.gov','MN'],['ilga.gov','IL'],['illinois.gov','IL'],['il.gov','IL'],
    ['legis.ga.gov','GA'],['georgia.gov','GA'],['ga.gov','GA'],['legis.iowa.gov','IA'],
    ['iowa.gov','IA'],['kslegislature.gov','KS'],['kslegislature.org','KS'],['ks.gov','KS'],
    [' legislature.in.gov','IN'],['iga.in.gov','IN'],['in.gov','IN'],
    ['palegis.us','PA'],['state.pa.us','PA'],['pa.gov','PA'],
    ['legislature.mi.gov','MI'],['michigan.gov','MI'],['legislature.ohio.gov','OH'],
    ['ohio.gov','OH'],['lis.virginia.gov','VA'],['virginia.gov','VA'],
    ['gov.ky.gov','KY'],['legislature.ky.gov','KY'],['ky.gov','KY'],
    ['governor.hawaii.gov','HI'],['capitol.hawaii.gov','HI'],['hawaii.gov','HI'],
    ['nebraskalegislature.gov','NE'],['nebraska.gov','NE'],['wvlegislature.gov','WV'],
    ['wv.gov','WV'],['scstatehouse.gov','SC'],['sc.gov','SC'],['rilegislature.gov','RI'],
    ['ri.gov','RI'],['leg.wa.gov','WA'],['washingtonlegislature.gov','WA'],['wa.gov','WA'],
    ['governor.wa.gov','WA'],['legislature.idaho.gov','ID'],['gov.idaho.gov','ID'],
    ['azleg.gov','AZ'],['azgovernor.gov','AZ'],['az.gov','AZ'],['nmlegis.gov','NM'],
    ['gov.nm.gov','NM'],['leg.state.nv.us','NV'],['leg.state.nv','NV'],['nv.gov','NV'],
    ['oklegislature.gov','OK'],['oklahoma.gov','OK'],['alabamalegislature.gov','AL'],
    ['legislature.alabama.gov','AL'],['alabama.gov','AL'],['ark.org','AR'],
    ['arkleg.state.ar.us','AR'],['arkansas.gov','AR'],['cga.ct.gov','CT'],['ct.gov','CT'],
    ['legis.delaware.gov','DE'],['delaware.gov','DE'],['legislature.maine.gov','ME'],
    ['maine.gov','ME'],['mgaleg.maryland.gov','MD'],['maryland.gov','MD'],
    ['legislature.ms.gov','MS'],['ms.gov','MS'],['house.mo.gov','MO'],['senate.mo.gov','MO'],
    ['mo.gov','MO'],['leg.mt.gov','MT'],['mt.gov','MT'],['gencourt.state.nh.us','NH'],
    ['nh.gov','NH'],['ndlegis.gov','ND'],['nd.gov','ND'],['sdlegislature.gov','SD'],
    ['sd.gov','SD'],['capitol.tn.gov','TN'],['tn.gov','TN'],['legislature.vermont.gov','VT'],
    ['vermont.gov','VT'],['wyoleg.gov','WY'],['wyo.gov','WY'],['in.gov','IN']
  ];
  var names = Object.keys(states).sort(function (a,b) { return states[b][0].length - states[a][0].length; });
  var cache = {};
  function str(v) { return v == null ? '' : String(v).trim(); }
  function matchState(v, prefix) {
    var s = str(v).toLowerCase().replace(/[_-]+/g,' ');
    if (!s) return '';
    var code = s.toUpperCase();
    if (Object.prototype.hasOwnProperty.call(states,code)) return code;
    if (!prefix && Object.prototype.hasOwnProperty.call(states,s.toUpperCase())) return s.toUpperCase();
    for (var i=0;i<names.length;i++) {
      var k=names[i], n=states[k][0];
      if (s===n || (prefix && s.indexOf(n+' ')===0)) return k;
    }
    return '';
  }
  function hostState(url) {
    var m = /^(?:https?:)?\/\/([^/?#]+)/i.exec(str(url));
    if (!m) return '';
    var h=m[1].toLowerCase().replace(/:\d+$/,'');
    var suffix=/\.([a-z]{2})\.us$/.exec(h);
    if (suffix && states[suffix[1].toUpperCase()]) return suffix[1].toUpperCase();
    for (var i=0;i<aliases.length;i++) {
      var a=aliases[i][0].trim();
      if(h===a || h.endsWith('.'+a)) return aliases[i][1];
    }
    var parts=h.split('.');
    for (var j=0;j<names.length;j++) {
      var k=names[j], n=states[k][0].replace(/ /g,''), low=k.toLowerCase();
      var base=parts[parts.length-2], tld=parts[parts.length-1];
      if ((tld==='gov' || tld==='us') && (base===n || base===low || base==='gov'+low || base==='gov'+n)) return k;
    }
    return '';
  }
  function urls(r) {
    var out=[];
    if(!r || typeof r!=='object')return out;
    if(typeof r.source==='string')out.push(r.source);
    else if(r.source && typeof r.source==='object')out.push(r.source.url || r.source.link);
    out.push(r.sourceUrl,r.url,r.docUrl,r.link,r.rcSourceUrl);
    if(r.measureIdent)out.push(r.measureIdent.billUrl,r.measureIdent.readFromUrl);
    if(Array.isArray(r.sources))r.sources.slice(0,1).forEach(function(s){out.push(typeof s==='string'?s:s&&s.url);});
    return out.filter(Boolean);
  }
  function detect(r) {
    if(!r || typeof r!=='object')return '';
    var direct=urls(r);
    for(var q=0;q<direct.length;q++){
      if(/^(?:https?:)?\/\/(?:(?:www\.|www2\.|api\.)?senate\.gov|clerk\.house\.gov|(?:www\.|api\.)?congress\.gov)\//i.test(str(direct[q])))return E;
    }
    var jurisdiction=[r.jurisdiction,r.stateCode,r.state,r.stateName];
    for(var i=0;i<jurisdiction.length;i++){
      if(typeof jurisdiction[i]!=='string')continue;
      var v=jurisdiction[i].toLowerCase().trim();
      if(v==='us'||v==='usa'||v==='federal'||v==='united states')return E;
      var s=matchState(v,false);
      if(s)return states[s][1];
    }
    var labels=[r.chamber,r.chamberLabel,r.originChamber];
    for(var j=0;j<labels.length;j++){
      var c=matchState(labels[j],true);
      if(c)return states[c][1];
    }
    var us=urls(r);
    for(var k=0;k<us.length;k++){
      var h=hostState(us[k]);
      if(h)return states[h][1];
    }
    if(r.item && r.item!==r){var nested=detect(r.item);if(nested)return nested;}
    if(r.rc && r.rc!==r){var roll=detect(r.rc);if(roll)return roll;}
    if(r.instrument && r.instrument!==r){var ins=detect(r.instrument);if(ins)return ins;}
    return '';
  }
  function zone(record) { return detect(record) || E; }
  function calendar(v) {
    if(typeof v!=='string')return false;
    return /^\d{4}-\d{2}-\d{2}(?:[T ]00:00(?::00(?:\.0+)?)?(?:Z|[+-]00(?::?00)?))?$/.test(v.trim());
  }
  function dateZone(v,record) {
    if(calendar(v))return 'UTC';
    if(record===false)return '';
    return zone(record);
  }
  function format(v,record,options,locale) {
    var d=new Date(v);
    var opts=Object.assign({},options || {year:'numeric',month:'short',day:'numeric'});
    var z=dateZone(v,record);
    if(z)opts.timeZone=z;
    return d.toLocaleDateString(locale,opts);
  }
  function parts(v,record) {
    var d=new Date(v);
    if(isNaN(d.getTime()))return null;
    var z=dateZone(v,record);
    if(!z)return {year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()};
    if(!cache[z])cache[z]=new Intl.DateTimeFormat('en-US',{timeZone:z,year:'numeric',month:'numeric',day:'numeric'});
    var out={};
    cache[z].formatToParts(d).forEach(function(p){
      if(p.type==='year'||p.type==='month'||p.type==='day')out[p.type]=Number(p.value);
    });
    return out;
  }
  function day(v,record) {
    if(v==null || v==='')return '';
    var p=parts(v,record);
    if(!p)return '';
    return String(p.year).padStart(4,'0')+'-'+String(p.month).padStart(2,'0')+'-'+String(p.day).padStart(2,'0');
  }
  function isCalendar(v){return calendar(v);}
  var api={zone:zone,format:format,parts:parts,day:day,isCalendar:isCalendar};
  root.PDXOfficialDate=api;
  if(typeof module!=='undefined' && module.exports)module.exports=api;
})(typeof window!=='undefined'?window:typeof globalThis!=='undefined'?globalThis:this);
