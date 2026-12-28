/* Entertainment fork: a service-independent preview. ES5 syntax for TV WebViews. */
(function (root) {
  "use strict";
  var routes = [["home","Home"],["movies","Movies"],["shows","Shows"],["discover","Discover"],["photos","Photos"],["cast","Cast"]];
  var icons = {
    home:'<path d="M3 10 12 3l9 7v10H15v-6H9v6H3z"/>',
    movies:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16m10-16v16M3 9h4m-4 6h4m10-6h4m-4 6h4"/>',
    shows:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8m-4-4v4"/>',
    discover:'<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2 5.2-5.2 2 2-5.2z"/>',
    photos:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 6-5 4 4 3-3 5 4"/>',
    cast:'<path d="M3 8V5h18v14H10M3 12a7 7 0 0 1 7 7M3 16a3 3 0 0 1 3 3M3 19h.01"/>',
    ai:'<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8"/>'
  };
  function icon(id) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[id] || "") + '</svg>'; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  var fixture = [
    ["far-shore","movie","The Far Shore",2025,"Science fiction",132,"tile-0","available","An explorer reaches a frozen planet on the edge of known space."],
    ["abyss","movie","Beneath the Tide",2024,"Thriller",113,"tile-1","requestable","A research team loses contact with the surface."],
    ["citadel","movie","The Last Citadel",2023,"Adventure",154,"tile-2","available","A traveler crosses a forgotten desert kingdom."],
    ["midnight","movie","Midnight Signal",2025,"Mystery",108,"tile-3","pending","A detective follows a signal into a decades-old case."],
    ["northbound","movie","Northbound",2024,"Drama",96,"tile-4","available","Two strangers share a journey aboard the last train."],
    ["beacon","movie","The Beacon",2026,"Mystery",117,"tile-5","acquiring","A lighthouse keeper receives messages from a vanished ship."],
    ["glass","show","The Glass Division",2025,"Thriller",48,"tile-6","partial","Four strangers unravel the mystery of an organization."],
    ["city","show","City of Echoes",2024,"Crime drama",46,"tile-7","available","A journalist investigates forgotten stories."],
    ["deep","show","Deep Current",2026,"Science fiction",42,"tile-1","requestable","A crew makes a discovery at the deepest station."]
  ].map(function(x){return {id:x[0],kind:x[1],title:x[2],year:x[3],genre:x[4],minutes:x[5],art:x[6],state:x[7],description:x[8]};});
  var statuses = {available:["✓","In library"],requestable:["+","Not in library"],pending:["◷","Requested"],acquiring:["↓","Acquiring"],partial:["◐","Partially available"],unknown:["?","Unknown"]};
  function status(item) { return statuses[item.state] || statuses.unknown; }
  function filter(catalog, kind, tab, saved) {
    return catalog.filter(function(x){return (!kind || x.kind===kind) &&
      (tab!=="Library" || x.state==="available" || x.state==="partial") &&
      (tab!=="Watchlist" || saved.indexOf(x.id)>=0);});
  }
  function dockItems(){return routes.map(function(r){return {kind:"entertainment",id:r[0],name:r[1]};});}
  function dockHTML(it){return '<div class="tile app ent-route" data-ent-route="'+esc(it.id)+'" aria-label="'+esc(it.name)+'"><div class="face tool">'+icon(it.id)+'<span>'+esc(it.name)+'</span></div></div>';}
  var state = null, panel, rows = [], ri = 0, ci = 0, onClose, memory = {}, saved = [];
  function element(){return document.getElementById("entertainment-page");}
  function art(name){return "entertainment-art/"+name+".jpg";}
  function title(route){var found=routes.filter(function(r){return r[0]===route;})[0];return found?found[1]:"Assistant";}
  function button(key,label,cls){return '<button type="button" data-key="'+esc(key)+'" class="ent-control '+(cls||"")+'">'+esc(label)+'</button>';}
  function row(items, cls){return '<div class="ent-row '+(cls||"")+'">'+items.join("")+'</div>';}
  function poster(item){var s=status(item);return '<button type="button" class="ent-poster ent-control" data-key="item:'+esc(item.id)+'" aria-label="'+esc(item.title+", "+s[1])+'"><div class="ent-poster-art"><img src="'+art(item.art)+'" alt="" loading="lazy"><span class="ent-status '+esc(item.state)+'" title="'+esc(s[1])+'">'+esc(s[0])+'</span></div><strong>'+esc(item.title)+'</strong><small>'+esc(s[1])+'</small></button>';}
  function catalog(){return state.mock?fixture:[];}
  function item(id){return catalog().filter(function(x){return x.id===id;})[0];}
  function selected(){return state.detail?item(state.detail):item(state.featured);}
  function header(){return '<header class="ent-head"><h1>'+esc(title(state.route))+'</h1><span>'+(state.mock?"Demo catalog":"Server not connected")+'</span></header>';}
  function notes(){return '<p class="ent-note" aria-live="polite">'+esc(state.note||"")+'</p>';}
  function hero(m){if(!m)return '';return '<section class="ent-hero" style="background-image:linear-gradient(90deg,#101216 4%,rgba(16,18,22,.85) 40%,rgba(16,18,22,.15) 100%),linear-gradient(0deg,#101216,transparent 30%),url('+art(m.art)+')"><div><div class="ent-meta">'+m.year+' · '+esc(m.genre)+' · '+m.minutes+' min'+(m.kind==="show"?" / episode":"")+'</div><h2>'+esc(m.title)+'</h2><p>'+esc(m.description)+'</p><span class="ent-availability">'+esc(status(m)[0]+" "+status(m)[1])+'</span></div></section>';}
  function draw(){
    var m=selected(), content="";
    if(state.detail && m){
      content=hero(m)+row([button("back","Back"),button("service",m.state==="available"?"Play (demo)":m.state==="requestable"?"Request (demo)":"View status"),button("save",saved.indexOf(m.id)>=0?"Remove from watchlist":"Add to watchlist")],"ent-actions")+notes();
      if(m.kind==="show")content+='<p class="ent-muted">Season and episode browsing will use verified Jellyfin data.</p>';
    }else if(state.route==="movies"||state.route==="shows"||state.route==="discover"){
      var kind=state.route==="movies"?"movie":state.route==="shows"?"show":null;
      var list=filter(catalog(),kind,state.tab,saved);
      if(state.route==="discover"){
        content='<section class="ent-intro"><h2>What are you in the mood for?</h2><p>Explore the catalog. Cloud recommendations will be connected later.</p></section>';
      }else if(m)content=hero(m);
      else content='<section class="ent-intro"><h2>'+esc(title(state.route))+'</h2><p>Connect Jellyfin and a catalog provider to browse real titles.</p></section>';
      var tabs=state.route==="discover"?["For You","Library","Watchlist"]:["For You","Library","Watchlist","Collections"];
      content+=row(tabs.map(function(t){return button("tab:"+t,t,state.tab===t?"selected":"");}).concat([button("back","Home")]),"ent-tabs");
      if(state.tab==="Collections"){content+='<p class="ent-muted">Collections will appear when the catalog service is connected.</p>';}
      else if(list.length){content+='<h3>'+esc(state.route==="discover"?"Explore":state.tab==="Library"?"In your library":state.tab==="Watchlist"?"Your watchlist":"Recommended")+'</h3>'+row(list.map(poster),"ent-posters");}
      else content+='<p class="ent-muted">'+(state.mock?"No titles in this view.":"No catalog data yet. Your library status is unknown.")+'</p>';
      content+=notes();
    }else if(state.route==="photos"){
      content='<section class="ent-intro"><h2>Your photos, on the big screen.</h2><p>'+(state.mock?"Sample scenery only. No personal photos are used.":"Connect Immich to browse your authorized albums and videos.")+'</p></section>';
      if(state.mock)content+=row(["tile-8","tile-9","tile-10","wallpaper"].map(function(x,i){return '<button type="button" class="ent-control ent-photo" data-key="photo:'+x+'" aria-label="View sample photo '+(i+1)+'"><img src="'+art(x)+'" alt=""></button>';}),"ent-photos");
      if(state.photo)content='<div class="ent-fullphoto"><img src="'+art(state.photo)+'" alt="Sample landscape"></div>';
      content+=row([button("back",state.photo?"Back":"Home")],"ent-actions")+notes();
    }else if(state.route==="cast"){
      content='<section class="ent-intro"><div class="ent-cast-icon">'+icon("cast")+'</div><h2>Casting</h2><p>Receiver status is not verified. On compatible Google TV hardware, choose the TV in your casting app while connected to the same network.</p><p class="ent-muted">Google Cast, AirPlay and session controls require device testing.</p></section>'+row([button("back","Home")],"ent-actions");
    }else{
      content='<section class="ent-intro"><div class="ent-cast-icon">'+icon("ai")+'</div><h2>Entertainment assistant</h2><p>Cloud voice, movie suggestions and push-to-talk will be connected to the server. The microphone is not active.</p></section>'+row([button("back","Home")],"ent-actions");
    }
    panel.innerHTML=header()+content;
    rows=Array.prototype.map.call(panel.querySelectorAll(".ent-row"),function(r){return Array.prototype.slice.call(r.querySelectorAll("[data-key]"));}).filter(function(r){return r.length;});
    ri=Math.max(0,Math.min(ri,rows.length-1));ci=Math.max(0,Math.min(ci,rows[ri].length-1));paint();
  }
  function paint(){
    if(!state||!rows.length)return;
    rows.forEach(function(r,i){r.forEach(function(b,j){var yes=i===ri&&j===ci;b.classList.toggle("focus",yes);b.tabIndex=yes?0:-1;});});
    var focus=rows[ri][ci];if(focus){focus.focus();if(focus.scrollIntoView)focus.scrollIntoView({block:"nearest",inline:"nearest"});}
  }
  function open(route,mock,close){
    if(route==="home")return false;
    panel=element();if(!panel)return false;
    onClose=close;state={route:route,mock:!!mock,tab:"For You",featured:null,detail:null,note:""};
    var prev=memory[route];ri=prev?prev.ri:0;ci=prev?prev.ci:0;
    if(prev)state.tab=prev.tab;
    var first=filter(catalog(),route==="movies"?"movie":route==="shows"?"show":null,state.tab,saved)[0];
    state.featured=first&&first.id;
    panel.hidden=false;
    document.documentElement.classList.add("ent-page-open");
    draw();return true;
  }
  function close(){
    if(!state)return;
    memory[state.route]={tab:state.tab,ri:ri,ci:ci};
    panel.hidden=true;panel.innerHTML="";document.documentElement.classList.remove("ent-page-open");state=null;rows=[];
    var cb=onClose;onClose=null;if(cb)cb();
  }
  function back(){
    if(!state)return;
    if(state.detail){state.detail=null;state.note="";ri=state.returnRi;ci=state.returnCi;draw();return;}
    if(state.photo){state.photo=null;ri=0;ci=state.returnCi;draw();return;}
    close();
  }
  function move(dx,dy){
    if(!state||!rows.length)return;
    if(dy){ri=Math.max(0,Math.min(ri+dy,rows.length-1));ci=Math.min(ci,rows[ri].length-1);}
    if(dx)ci=Math.max(0,Math.min(ci+dx,rows[ri].length-1));
    var key=rows[ri][ci].getAttribute("data-key");
    if(key.indexOf("item:")===0&&!state.detail&&state.route!=="discover"&&state.featured!==key.slice(5)){state.featured=key.slice(5);draw();}
    else paint();
  }
  function choose(key){
    if(!state)return;
    if(key==="back"){back();return;}
    if(key.indexOf("tab:")===0){
      state.tab=key.slice(4);state.note="";
      var first=filter(catalog(),state.route==="movies"?"movie":state.route==="shows"?"show":null,state.tab,saved)[0];state.featured=first&&first.id;draw();return;
    }
    if(key.indexOf("item:")===0){state.returnRi=ri;state.returnCi=ci;state.detail=key.slice(5);state.note="";ri=0;ci=1;draw();return;}
    if(key.indexOf("photo:")===0){state.returnCi=ci;state.photo=key.slice(6);ri=0;ci=0;draw();return;}
    if(key==="save"){var id=state.detail, i=saved.indexOf(id);if(i<0)saved.push(id);else saved.splice(i,1);state.note="Demo watchlist updated for this session.";draw();return;}
    if(key==="service"){state.note="Demo only — no playback, request or download was started.";draw();}
  }
  function activate(){if(state&&rows[ri]&&rows[ri][ci])choose(rows[ri][ci].getAttribute("data-key"));}
  if(typeof document!=="undefined")document.addEventListener("click",function(e){
    if(!state)return;var b=e.target;
    while(b&&b!==panel&&!b.hasAttribute("data-key"))b=b.parentNode;
    if(b&&b!==panel&&panel.contains(b)){e.preventDefault();e.stopPropagation();rows.forEach(function(r,i){var j=r.indexOf(b);if(j>=0){ri=i;ci=j;}});choose(b.getAttribute("data-key"));}
  },true);
  root.Entertainment={dockItems:dockItems,dockHTML:dockHTML,icon:icon,open:open,close:close,back:back,move:move,paint:paint,activate:activate,status:status,filter:filter,fixture:fixture};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.Entertainment;
}(typeof window!=="undefined"?window:this));
