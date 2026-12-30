/* Entertainment fork: a service-independent preview. ES5 syntax for TV WebViews. */
(function (root) {
  "use strict";
  // Couch TV Studio export selected by the owner. The native renderer applies this design.
  var design = {"v":1,"home":{"dock":"classic"},"elements":{"clock":{"at":"scene","behind":true}},"apps":{"tiles":{}}};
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
  function dockHTML(it){return '<div class="tile app dock-ic ent-route" data-pkg="entertainment.'+esc(it.id)+'" data-ent-route="'+esc(it.id)+'" aria-label="'+esc(it.name)+'"><div class="face tool">'+icon(it.id)+'</div><div class="label"><span>'+esc(it.name)+'</span></div></div>';}
  statuses.unreleased=["◷","Unreleased"];
  var state=null,panel,rows=[],ri=0,ci=0,onClose,memory={},saved=[],generation=0,video=null,progressTimer=null,progressId=null,health={},voiceActive=false;
  var api=root.EntertainmentServices;
  var mockPhotos=["tile-8","tile-9","tile-10","wallpaper"];
  var demoEpisodes=[
    {id:"glass-1",title:"The Introduction",season:1,episode:1,minutes:48,state:"available",type:"Episode",kind:"show",art:"tile-6"},
    {id:"glass-2",title:"Out of Place",season:1,episode:2,minutes:46,state:"available",type:"Episode",kind:"show",art:"tile-6"},
    {id:"glass-3",title:"Unwritten Rules",season:2,episode:1,minutes:48,state:"requestable",type:"Episode",kind:"show",art:"tile-6"}
  ];
  function element(){return document.getElementById("entertainment-page");}
  function art(name){return /^[a-z0-9-]+$/.test(name||"")?"entertainment-art/"+name+".jpg":"";}
  function localUrl(url){return typeof url==="string"&&/^\/ent-api\/(?:art|photo|photo-video|stream)\/[A-Za-z0-9_./?=&-]+$/.test(url)&&url.indexOf("..")<0?url:"";}
  function artwork(m,wide){return (wide?localUrl(m.backdrop):localUrl(m.poster))||art(m.art)||"";}
  function title(route){var found=routes.filter(function(r){return r[0]===route;})[0];return found?found[1]:"Assistant";}
  function button(key,label,cls){return '<button type="button" data-key="'+esc(key)+'" class="ent-control '+(cls||"")+'">'+esc(label)+'</button>';}
  function row(items,cls){return '<div class="ent-row '+(cls||"")+'">'+items.join("")+'</div>';}
  function poster(item){var s=status(item),src=artwork(item,false);return '<button type="button" class="ent-poster ent-control" data-key="item:'+esc(item.id)+'" aria-label="'+esc(item.title+", "+s[1])+'"><div class="ent-poster-art">'+(src?'<img src="'+esc(src)+'" alt="" loading="lazy">':'<span class="ent-noart">'+esc(item.title)+'</span>')+'<span class="ent-status '+esc(item.state)+'" title="'+esc(s[1])+'">'+esc(s[0])+'</span></div><strong>'+esc(item.title)+'</strong><small>'+esc(s[1])+'</small></button>';}
  function catalog(){return state.mock?fixture:state.items||[];}
  function kind(){return state.route==="movies"?"movie":state.route==="shows"?"show":"all";}
  function visible(){
    var list=state.mock?filter(fixture,kind()==="all"?null:kind(),state.tab,saved):catalog();
    if(state.mock&&state.query)list=list.filter(function(x){return x.title.toLowerCase().indexOf(state.query.toLowerCase())>=0;});
    if(state.available)list=list.filter(function(x){return x.state==="available"||x.state==="partial";});
    if(state.genre!=="All genres")list=list.filter(function(x){return (x.genre||"").indexOf(state.genre)>=0;});
    return list;
  }
  function item(id){return catalog().concat(state.episodes||[]).filter(function(x){return x.id===id;})[0];}
  function selected(){return state.detail?state.detail: item(state.featured);}
  function header(){return '<header class="ent-head"><h1>'+esc(title(state.route))+'</h1><span>'+(state.mock?"Demo mode":state.connected?"Home server":"Server not connected")+'</span></header>';}
  function notes(){return '<p class="ent-note" role="status">'+esc(state.note||"")+'</p>';}
  function hero(m){
    if(!m)return '';
    var src=artwork(m,true)||artwork(m,false);
    var meta=[m.year,m.genre,m.minutes?m.minutes+" min":null].filter(Boolean).join(" · ");
    return '<section class="ent-hero"'+(src?' style="background-image:linear-gradient(90deg,#101216 5%,rgba(16,18,22,.86) 39%,rgba(16,18,22,.12) 100%),linear-gradient(0deg,#101216,transparent 38%),url('+esc(src)+')"':'')+'><div><div class="ent-meta">'+esc(meta)+'</div><h2>'+esc(m.title)+'</h2><p>'+esc(m.description||"")+'</p><span class="ent-availability">'+esc(status(m)[0]+" "+status(m)[1])+'</span></div></section>';
  }
  function reconnect(){return row([button("pair","Connect server"),button("retry","Retry"),button("back","Home")],"ent-actions");}
  function textEntry(){return '<section class="ent-entry"><h2>'+esc(state.entry.label)+'</h2><p class="ent-entry-value" aria-live="polite">'+esc(state.entry.secret?Array(state.entry.value.length+1).join("•"):state.entry.value||"Type using the remote or keyboard")+'</p>'+
    ["1234567890","qwertyuiop","asdfghjkl","zxcvbnm-_.","ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(function(chars){return row(chars.split("").map(function(ch){return button("key:"+ch,ch);}),"ent-keyboard");}).join("")+
    row([button("key: ","Space"),button("erase","Delete"),button("clear","Clear"),button("submit","Done","selected"),button("back","Cancel")],"ent-actions")+'</section>';}
  function detailView(m){
    var action=m.state==="available"&&m.type!=="Series"&&m.kind==="movie"?"Play":m.kind==="show"&&m.jellyfinId?"Episodes":m.state==="requestable"&&m.kind==="movie"?"Request":m.state==="requestable"&&m.kind==="show"?"Request seasons":"View status";
    if(state.mock&&m.kind==="show")action="Episodes";
    if(state.mock&&m.kind==="movie"&&["Play","Request"].indexOf(action)>=0)action+=" (demo)";
    var content=hero(m)+row([button("back","Back"),button("service",action,"selected"),button("save",saved.indexOf(m.id)>=0?"Remove from watchlist":"Add to watchlist")],"ent-actions");
    if(state.episodes&&state.episodes.length){
      var seasons=state.episodes.map(function(x){return x.season||1;}).filter(function(x,i,a){return a.indexOf(x)===i;}).sort(function(a,b){return a-b;});
      if(!state.season)state.season=seasons[0];
      content+=row(seasons.map(function(n){return button("season:"+n,"Season "+n,state.season===n?"selected":"");}),"ent-tabs");
      content+='<h3>Episodes</h3>'+row(state.episodes.filter(function(x){return (x.season||1)===state.season;}).map(function(x){return button("episode:"+x.id,"E"+x.episode+"  "+x.title+"  "+status(x)[0]);}),"ent-episodes");
    }
    if(state.requestSeasons)content+='<h3>Select seasons to request</h3>'+row(state.requestSeasons.map(function(x){return button("request-season:"+x.number,(state.chosenSeasons.indexOf(x.number)>=0?"✓ ":"")+x.name);}),"ent-episodes")+row([button("request-review","Review request")],"ent-actions");
    if(state.confirm)content+='<section class="ent-confirm"><h3>Request '+esc(m.title)+'?</h3><p>This sends a real request to Seerr. It may start an acquisition if your server auto-approves requests.</p>'+row([button("cancel-request","Cancel"),button("confirm-request","Confirm request","selected")])+'</section>';
    return content+notes();
  }
  function draw(){
    if(!state||!panel)return;
    var m=selected(),content="";
    if(state.entry)content=textEntry();
    else if(state.player)content='<section class="ent-player"><h2>'+esc(state.player.title)+'</h2><div id="ent-video-host"></div>'+row([button("back","Exit"),button("rewind","−30 s"),button("pause","Play / pause"),button("forward","+30 s")],"ent-actions")+'</section>'+notes();
    else if(state.detail&&m)content=detailView(m);
    else if(state.route==="movies"||state.route==="shows"||state.route==="discover"){
      var list=visible();
      if(state.route==="discover")content='<section class="ent-discover"><h2>Find something worth watching.</h2>'+row([button("ask-entry","Ask about movies"),button("search","Search catalog")],"ent-actions")+(state.answer?'<p class="ent-answer">'+esc(state.answer)+'</p>':"")+'</section>';
      else if(m)content=hero(m);
      else content='<section class="ent-intro"><h2>'+esc(title(state.route))+'</h2><p>'+(state.loading?"Loading your catalog…":state.connected?"No titles in this view.":"Connect your home server to browse real titles.")+'</p></section>';
      var tabs=state.route==="discover"?["For You","Library","Watchlist"]:["For You","Library","Watchlist","Collections"];
      content+=row(tabs.map(function(t){return button("tab:"+t,t,state.tab===t?"selected":"");}).concat([button("search",state.query?"Search: "+state.query:"Search"),button("genre",state.genre),button("available",state.available?"In library only":"All availability")]),"ent-tabs");
      if(!state.connected&&!state.mock)content+=reconnect();
      else if(state.tab==="Collections"){
        var genres=list.map(function(x){return x.genre;}).filter(function(x,i,a){return x&&a.indexOf(x)===i;});
        content+='<h3>Browse by genre</h3>'+row((genres.length?genres:["All genres"]).map(function(x){return button("collection:"+x,x);}),"ent-episodes")+'<p class="ent-muted">Groups use the current catalog page. Franchise collections will be added when supported by the catalog.</p>';
      }else if(list.length){
        content+='<div class="ent-list-head"><h3>'+esc(state.tab==="Library"?"In your library":state.tab==="Watchlist"?"Your watchlist":"Browse titles")+'</h3><span>'+list.length+' titles'+(state.query?" · "+esc(state.query):"")+'</span></div>'+row(list.map(poster),"ent-posters");
      }else content+='<p class="ent-muted">'+(state.loading?"Loading…":"No titles in this view.")+'</p>';
      if(state.next||state.page>1)content+=row([button("prev","Previous page"),button("next","Next page"),button("back","Home")],"ent-actions");else if(state.connected||state.mock)content+=row([button("back","Home")],"ent-actions");
      content+=notes();
    }else if(state.route==="photos"){
      if(state.photo)content='<div class="ent-fullphoto"><img src="'+esc(state.photo)+'" alt="Selected photo"></div>'+row([button("back","Back"),button("photo-prev","Previous"),button("photo-next","Next")],"ent-actions");
      else {
        content='<section class="ent-intro"><h2>Your photos, on the big screen.</h2><p>'+(state.mock?"Sample scenery only.":state.connected?"Only explicitly shared albums are shown.":"Connect Immich through your home server.")+'</p></section>';
        if(state.mock||state.album)content+=row((state.mock?mockPhotos.map(function(x){return {url:art(x),title:"Sample photo"};}):state.photos||[]).map(function(x,i){return '<button type="button" class="ent-control ent-photo" data-key="photo:'+i+'" aria-label="'+esc(x.title)+'"><img src="'+esc(state.mock?x.url:localUrl(x.url))+'" alt=""></button>';}),"ent-photos");
        else if(state.albums)content+=row(state.albums.map(function(x){return button("album:"+x.id,x.title+" · "+x.count+" items");}),"ent-episodes");
        content+=state.connected||state.mock?row([button("back",state.album?"Back":"Home"),button("retry","Refresh")],"ent-actions"):reconnect();
      }
      content+=notes();
    }else if(state.route==="cast"){
      content='<section class="ent-intro"><div class="ent-cast-icon">'+icon("cast")+'</div><h2>Cast to your TV</h2><p>Use the Cast icon in a supported app on your phone while connected to the same network.</p><p class="ent-muted">Receiver and session status are unverified until Google TV hardware is connected. AirPlay is not enabled.</p></section>'+row([button("back","Home")],"ent-actions");
    }else{
      content='<section class="ent-intro"><div class="ent-cast-icon">'+icon("ai")+'</div><h2>Entertainment assistant</h2><p>Ask for a recommendation, compare movies, or find something to watch. Voice responses are AI-generated.</p>'+(state.answer?'<p class="ent-answer">'+esc(state.answer)+'</p>':'')+'</section>'+
      row([button("ask-entry","Type a question"),button("voice",voiceActive?"Stop & send":"Push to talk","selected"),button("stop-voice","End voice"),button("back","Home")],"ent-actions")+(state.connected?row([button("unpair","Disconnect server")],"ent-actions"):state.mock?"":reconnect())+notes();
    }
    // Keep the media element when only controls or the status line change.
    if(video&&video.parentNode)video.parentNode.removeChild(video);
    panel.innerHTML=header()+content;
    if(video&&state.player){var host=document.getElementById("ent-video-host");if(host)host.appendChild(video);}
    rows=Array.prototype.map.call(panel.querySelectorAll(".ent-row"),function(r){return Array.prototype.slice.call(r.querySelectorAll("[data-key]"));}).filter(function(r){return r.length;});
    if(rows.length){ri=Math.max(0,Math.min(ri,rows.length-1));ci=Math.max(0,Math.min(ci,rows[ri].length-1));paint();}
  }
  function paint(){
    if(!state||!rows.length)return;
    rows.forEach(function(r,i){r.forEach(function(b,j){var yes=i===ri&&j===ci;b.classList.toggle("focus",yes);b.tabIndex=yes?0:-1;});});
    var focus=rows[ri][ci];if(focus){focus.focus();if(focus.scrollIntoView)focus.scrollIntoView({block:"nearest",inline:"nearest"});}
  }
  function failure(e){if(!state)return;state.loading=false;state.note=e&&e.message?e.message:"Service unavailable.";if(e&&e.status===401)state.connected=false;draw();}
  function work(p,fn){var g=generation;return p.then(function(v){if(state&&generation===g)fn(v);}).catch(function(e){if(state&&generation===g)failure(e);});}
  function refreshFeatured(){var list=visible();if(!list.some(function(x){return x.id===state.featured;}))state.featured=list[0]&&list[0].id;}
  function fetchCatalog(){
    if(!api||state.mock){refreshFeatured();draw();return;}
    state.loading=true;state.note="";draw();
    var tab=state.tab==="Library"?"library":state.tab==="Watchlist"?"watchlist":"all";
    work(api.call("/catalog?kind="+kind()+"&tab="+tab+"&page="+state.page+"&q="+encodeURIComponent(state.query)),function(r){
      state.items=r.items||[];saved=r.watchlist||[];state.next=!!r.next;state.loading=false;
      state.note=!r.libraryChecked?"Jellyfin library not fully verified. Unknown availability is not a requestable title.":!r.catalogConnected&&tab==="all"?"Catalog unavailable. Showing local library.":"";
      refreshFeatured();draw();
    });
  }
  function load(){
    if(!state||state.mock||!api)return;
    state.loading=true;draw();
    work(api.call("/health"),function(h){
      health=h;state.connected=true;state.loading=false;state.note="";
      if(["movies","shows","discover"].indexOf(state.route)>=0)fetchCatalog();
      else if(state.route==="photos")work(api.call("/albums"),function(r){state.albums=r.items||[];draw();});
      else draw();
    });
  }
  function open(route,mock,close,initial){
    if(route==="home")return false;
    if(state)closePage();
    panel=element();if(!panel)return false;
    generation++;onClose=close;state={route:route,mock:!!mock,connected:false,tab:"For You",featured:null,detail:null,note:"",query:"",genre:"All genres",available:false,page:1,items:[]};
    var prev=memory[route];ri=prev?prev.ri:0;ci=prev?prev.ci:0;if(prev)state.tab=prev.tab;
    refreshFeatured();panel.hidden=false;document.documentElement.classList.add("ent-page-open");draw();
    if(initial){state.detail=initial;state.returnRi=0;state.returnCi=0;if(!mock)state.connected=true;if(initial.type==="Episode"&&!mock)startVideo(initial);else{ri=0;ci=1;draw();}}
    else if(!mock)load();return true;
  }
  function voiceStop(){if(api)api.voice.stop();voiceActive=false;}
  function reportProgress(event){
    if(!api||!video||!progressId||!isFinite(video.currentTime))return;
    api.call("/progress",{id:progressId,position:video.currentTime,event:event,paused:video.paused}).catch(function(){});
  }
  function stopVideo(){
    clearInterval(progressTimer);progressTimer=null;
    if(video){reportProgress("stop");video.pause();video.removeAttribute("src");video.load();if(video.parentNode)video.parentNode.removeChild(video);}
    video=null;progressId=null;
  }
  function startVideo(m){
    if(!m.jellyfinId&&!localUrl(m.video)){state.note="Playback unavailable for this title.";draw();return;}
    if(m.jellyfinId&&!/^[a-fA-F0-9-]{16,64}$/.test(m.jellyfinId))return;
    state.player=m;state.note="Direct-play test. Codec and HDR support depend on your device.";ri=0;ci=2;draw();
    video=document.createElement("video");video.src=m.jellyfinId?"/ent-api/stream/"+m.jellyfinId:localUrl(m.video);video.playsInline=true;video.preload="metadata";video.controls=false;progressId=m.jellyfinId;
    var started=false;
    video.addEventListener("loadedmetadata",function(){if(video&&m.progress&&isFinite(video.duration)&&m.progress<.98)video.currentTime=m.progress*video.duration;});
    video.addEventListener("playing",function(){if(!started){started=true;reportProgress("start");}});
    video.addEventListener("error",function(){if(state){state.note="This format could not direct-play. Try the native Jellyfin player.";draw();}});
    video.addEventListener("ended",function(){reportProgress("stop");});
    var host=document.getElementById("ent-video-host");if(host)host.appendChild(video);
    video.play().catch(function(){if(state){state.note="Select Play to start video.";draw();}});
    progressTimer=setInterval(function(){if(started)reportProgress("progress");},15000);
  }
  function closePage(){
    if(!state)return;generation++;voiceStop();stopVideo();memory[state.route]={tab:state.tab,ri:ri,ci:ci};panel.hidden=true;panel.innerHTML="";document.documentElement.classList.remove("ent-page-open");state=null;rows=[];
    var cb=onClose;onClose=null;if(cb)cb();
  }
  function back(){
    if(!state)return;
    if(state.entry){state.entry=null;ri=0;ci=0;draw();return;}
    if(state.player){stopVideo();state.player=null;ri=0;ci=1;draw();return;}
    if(state.confirm){state.confirm=false;ri=0;ci=1;draw();return;}
    if(state.detail){state.detail=null;state.episodes=null;state.season=null;state.requestSeasons=null;state.chosenSeasons=[];state.note="";ri=state.returnRi;ci=state.returnCi;refreshFeatured();draw();return;}
    if(state.photo){state.photo=null;ri=0;ci=state.returnCi;draw();return;}
    if(state.album){state.album=null;state.photos=null;ri=0;ci=0;draw();return;}
    closePage();
  }
  function move(dx,dy){
    if(!state||!rows.length)return;
    if(dy){ri=Math.max(0,Math.min(ri+dy,rows.length-1));ci=Math.min(ci,rows[ri].length-1);}
    if(dx)ci=Math.max(0,Math.min(ci+dx,rows[ri].length-1));
    var key=rows[ri][ci].getAttribute("data-key");
    if(key.indexOf("item:")===0&&!state.detail&&state.route!=="discover"&&state.featured!==key.slice(5)){state.featured=key.slice(5);draw();}else paint();
  }
  function entry(type,label,secret){state.entry={type:type,label:label,secret:secret,value:type==="search"?state.query:""};ri=0;ci=0;draw();}
  function answer(text){state.answer=text;state.note="";draw();}
  function submitEntry(){
    var e=state.entry;if(!e)return;state.entry=null;ri=0;ci=0;draw();
    if(e.type==="search"){state.query=e.value.trim();state.page=1;fetchCatalog();}
    if(e.type==="pair"){if(!api||!e.value)return;work(api.call("/session",{token:e.value}),function(){load();});}
    if(e.type==="ask"){
      if(!e.value.trim())return;
      if(state.mock){answer("Demo only: try The Far Shore for science fiction or Northbound for a quieter drama.");return;}
      if(!health.assistant){state.note="Enable cloud AI on the server first.";draw();return;}
      state.note="Asking cloud AI…";draw();work(api.call("/ask",{query:e.value,candidates:visible().slice(0,20).map(function(x){return x.id;})}),function(r){answer(r.text);});
    }
  }
  function photoAt(i){var photos=state.mock?mockPhotos.map(function(x){return {url:art(x)};}):state.photos||[];if(!photos.length)return;state.photoIndex=(i+photos.length)%photos.length;var selected=photos[state.photoIndex];if(selected.type==="VIDEO"&&localUrl(selected.video)){startVideo(selected);return;}state.photo=state.mock?selected.url:localUrl(selected.url);draw();}
  function choose(key){
    if(!state)return;
    if(key==="back"){back();return;}
    if(state.entry){
      if(key.indexOf("key:")===0&&state.entry.value.length<256)state.entry.value+=key.slice(4);
      if(key==="erase")state.entry.value=state.entry.value.slice(0,-1);
      if(key==="clear")state.entry.value="";
      if(key==="submit"){submitEntry();return;}draw();return;
    }
    if(key==="pair"){entry("pair","Enter your server pairing token",true);return;}
    if(key==="retry"){load();return;}
    if(key==="unpair"&&state.connected){voiceStop();work(api.call("/logout",{}),function(){state.connected=false;health={};saved=[];resumeItems=[];resumeAt=0;state.note="TV disconnected.";draw();});return;}
    if(key==="search"){entry("search","Search movies and shows",false);return;}
    if(key==="ask-entry"){entry("ask","Ask the assistant (sent to cloud if connected)",false);return;}
    if(key==="available"){state.available=!state.available;refreshFeatured();draw();return;}
    if(key==="genre"){
      var genres=["All genres"].concat(catalog().map(function(x){return x.genre;}).filter(function(x,i,a){return x&&a.indexOf(x)===i;}));
      state.genre=genres[(genres.indexOf(state.genre)+1)%genres.length];refreshFeatured();draw();return;
    }
    if(key.indexOf("collection:")===0){state.genre=key.slice(11);state.tab="For You";refreshFeatured();draw();return;}
    if(key==="prev"||key==="next"){if(key==="prev"&&state.page>1)state.page--;else if(key==="next"&&state.next)state.page++;else return;ri=0;ci=0;fetchCatalog();return;}
    if(key.indexOf("tab:")===0){state.tab=key.slice(4);state.page=1;state.note="";fetchCatalog();return;}
    if(key.indexOf("item:")===0){state.returnRi=ri;state.returnCi=ci;state.detail=item(key.slice(5));state.note="";ri=0;ci=1;draw();
      if(!state.mock&&state.detail&&/^(movie|show):[0-9]+$/.test(state.detail.id)){
        var wanted=state.detail.id;work(api.call("/title/"+encodeURIComponent(wanted)),function(r){if(state.detail&&state.detail.id===wanted){state.detail=r.item;state.seasonOptions=r.seasons||[];draw();}});
      }return;}
    if(key.indexOf("album:")===0){state.album=key.slice(6);state.note="";work(api.call("/albums/"+encodeURIComponent(state.album)),function(r){state.photos=r.items||[];state.note=r.videoNote||"";ri=0;ci=0;draw();});return;}
    if(key.indexOf("photo:")===0){state.returnCi=ci;ri=0;ci=0;photoAt(+key.slice(6));return;}
    if(key==="photo-prev"||key==="photo-next"){photoAt(state.photoIndex+(key==="photo-next"?1:-1));return;}
    if(key.indexOf("season:")===0){state.season=+key.slice(7);draw();return;}
    if(key.indexOf("episode:")===0){var ep=item(key.slice(8));if(ep&&ep.state==="available"&&!state.mock)startVideo(ep);else{state.note=state.mock?"Demo only — no playback, request or download was started.":"Episode unavailable.";draw();}return;}
    if(key==="save"){var id=state.detail.id,i=saved.indexOf(id);
      if(state.mock){if(i<0)saved.push(id);else saved.splice(i,1);state.note="Demo watchlist updated.";draw();}
      else work(api.call("/watchlist",{id:id,saved:i<0}),function(r){saved=r.watchlist||[];draw();});return;
    }
    if(key.indexOf("request-season:")===0){var n=+key.slice(15),i=state.chosenSeasons.indexOf(n);if(i>=0)state.chosenSeasons.splice(i,1);else state.chosenSeasons.push(n);draw();return;}
    if(key==="request-review"){if(!state.chosenSeasons.length){state.note="Select at least one season.";draw();return;}state.confirm=true;draw();ri=rows.length-1;ci=0;paint();return;}
    if(key==="service"){
      var m=state.detail;
      if(m.kind==="show"&&(state.mock||m.jellyfinId)){
        if(state.mock){state.episodes=demoEpisodes.map(function(e){var copy={};for(var k in e)copy[k]=e[k];if(m.id!=="glass"){copy.id=m.id+"-"+e.episode+"-"+e.season;copy.title="Episode "+e.episode;copy.art=m.art;copy.state=m.state==="requestable"?"requestable":"available";}return copy;});draw();return;}
        work(api.call("/episodes/"+encodeURIComponent(m.jellyfinId)),function(r){state.episodes=r.items||[];state.note=r.truncated?"Episode results limited to 500.":state.episodes.length?"":"No available episodes.";draw();});return;
      }
      if(state.mock){state.note="Demo only — no playback, request or download was started.";draw();return;}
      if(m.kind==="movie"&&m.state==="available"){startVideo(m);return;}
      if(m.state==="requestable"&&health.requests){
        if(m.kind==="show"){state.requestSeasons=state.seasonOptions||[];state.chosenSeasons=[];state.note=state.requestSeasons.length?"":"Season information unavailable. Open Seerr to review requests.";draw();return;}
        state.confirm=true;draw();ri=rows.length-1;ci=0;paint();return;
      }
      state.note=m.kind==="show"?"Request missing seasons in Seerr.":"Current state: "+status(m)[1]+". Requests must be enabled on the server.";draw();return;
    }
    if(key==="cancel-request"){state.confirm=false;ri=0;ci=1;draw();return;}
    if(key==="confirm-request"){if(!state.confirm)return;state.confirm=false;var target=state.detail;work(api.call("/request",{id:target.id,confirm:true,seasons:state.chosenSeasons||null}),function(r){target.state=r.state;state.items.forEach(function(x){if(x.id===target.id)x.state=r.state;});state.requestSeasons=null;state.chosenSeasons=[];state.note="Request sent to Seerr.";draw();});return;}
    if(key==="pause"&&video){if(video.paused)video.play().catch(function(){});else video.pause();return;}
    if((key==="rewind"||key==="forward")&&video&&isFinite(video.duration)){video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+(key==="forward"?30:-30)));return;}
    if(key==="stop-voice"){voiceStop();state.note="Voice ended. Microphone off.";draw();return;}
    if(key==="voice"){
      if(state.mock||!health.voice){state.note="Cloud voice is not connected. Microphone is off.";draw();return;}
      if(voiceActive){api.voice.finish(function(t){if(state){state.note=t;draw();}});return;}
      voiceActive=true;var g=generation;
      api.voice.start(function(t){if(state&&g===generation){state.note=t;if(/finished|ended|timed out|error|microphone off/i.test(t))voiceActive=false;draw();}}).catch(function(e){if(state&&g===generation){voiceActive=false;failure(e);}});draw();
    }
  }
  function activate(){if(state&&rows[ri]&&rows[ri][ci])choose(rows[ri][ci].getAttribute("data-key"));}
  if(typeof document!=="undefined")document.addEventListener("click",function(e){
    if(!state)return;var b=e.target;
    while(b&&b!==panel&&(!b.hasAttribute||!b.hasAttribute("data-key")))b=b.parentNode;
    if(b&&b!==panel&&panel.contains(b)){e.preventDefault();e.stopPropagation();rows.forEach(function(r,i){var j=r.indexOf(b);if(j>=0){ri=i;ci=j;}});choose(b.getAttribute("data-key"));}
  },true);
  if(typeof document!=="undefined")document.addEventListener("visibilitychange",function(){
    if(!document.hidden||!state)return;
    voiceStop();
    if(video){video.pause();reportProgress("progress");}
  });
  // A keyboard is optional; the onscreen grid also works with D-pad.
  if(typeof document!=="undefined")document.addEventListener("keydown",function(e){
    if(!state||!state.entry||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==="Backspace"){e.preventDefault();e.stopImmediatePropagation();choose("erase");}
    else if(e.key&&e.key.length===1&&e.key!==" "&&e.key!=="Enter"){e.preventDefault();e.stopImmediatePropagation();choose("key:"+e.key);}
  },true);
  var resumeItems=[],resumeAt=0,resumeBusy=false;
  function resume(mock,done){
    if(mock)return [fixture[0],fixture[2],fixture[6]].map(function(m,i){var x={};for(var k in m)x[k]=m[k];x.progress=[.43,.24,.68][i];return x;});
    if(api&&!resumeBusy&&Date.now()-resumeAt>45000){
      resumeBusy=true;resumeAt=Date.now();
      api.call("/resume").then(function(r){resumeItems=r.items||[];resumeBusy=false;if(done)done();}).catch(function(){resumeItems=[];resumeBusy=false;if(done)done();});
    }return resumeItems;
  }
  function resumeHTML(m, night){
    var src=artwork(m,true)||artwork(m,false),pct=Math.round(Math.max(0,Math.min(1,m.progress||0))*100);
    if(night) return '<div class="tile ncard" aria-label="'+esc(m.title)+', '+pct+' percent watched">'+(src?'<img class="thumb" src="'+esc(src)+'" alt="" decoding="async">':'<span class="thumb none"></span>')+'<div class="t"><div class="nap">Jellyfin</div><b>'+esc(m.title)+'</b><i>'+pct+'% watched</i><span class="nbar"><i style="width:'+pct+'%"></i></span></div></div>';
    return '<div class="tile show" aria-label="'+esc(m.title)+', '+pct+' percent watched"><div class="face">'+(src?'<img src="'+esc(src)+'" alt="">':'<span class="no-art">'+esc(m.title)+'</span>')+'<span class="bar"><i style="width:'+pct+'%"></i></span></div><div class="caption"><b>'+esc(m.title)+'</b><span>'+pct+'% watched</span></div></div>';
  }
  root.Entertainment={design:design,resume:resume,resumeHTML:resumeHTML,dockItems:dockItems,dockHTML:dockHTML,icon:icon,open:open,close:closePage,back:back,move:move,paint:paint,activate:activate,status:status,filter:filter,fixture:fixture};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.Entertainment;
}(typeof window!=="undefined"?window:this));
