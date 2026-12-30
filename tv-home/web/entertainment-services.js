/* Server boundary and one-turn cloud voice. Nothing is sent without a user action. */
(function(root){
  "use strict";
  var API="/ent-api";
  function call(path,body,method){
    var options={credentials:"same-origin",cache:"no-store",method:method||(body===undefined?"GET":"POST"),headers:{}};
    if(body!==undefined){options.headers["Content-Type"]="application/json";options.body=JSON.stringify(body);}
    return root.fetch(API+path,options).then(function(r){
      if(!r.ok)return r.json().catch(function(){return {};}).then(function(j){var e=new Error(typeof j.detail==="string"?j.detail:"Service unavailable ("+r.status+")");e.status=r.status;throw e;});
      return r.json();
    });
  }
  var pc=null,mic=null,dc=null,audio=null,timer=null,finished=false,token=0;
  function stop(){
    token++;clearTimeout(timer);timer=null;
    if(mic)mic.getTracks().forEach(function(t){t.stop();});
    if(dc)try{dc.close();}catch(e){}
    if(pc)try{pc.close();}catch(e){}
    if(audio){audio.pause();audio.srcObject=null;audio.remove();}
    pc=mic=dc=audio=null;finished=false;
  }
  function send(x){if(dc&&dc.readyState==="open")dc.send(JSON.stringify(x));}
  function finish(update){
    if(finished)return;
    if(!mic||!dc||dc.readyState!=="open"){stop();update("Voice ended. Microphone off.");return;}
    finished=true;mic.getTracks().forEach(function(t){t.enabled=false;});
    send({type:"input_audio_buffer.commit"});send({type:"response.create"});
    update("Thinking — microphone muted.");
    clearTimeout(timer);timer=setTimeout(function(){stop();update("Voice reply timed out.");},35000);
  }
  function start(update){
    stop();var current=token;
    if(!root.isSecureContext||!root.navigator.mediaDevices||!root.RTCPeerConnection)return Promise.reject(new Error("Voice requires HTTPS, a supported microphone and WebRTC."));
    update("Requesting microphone permission…");
    return root.navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
      stream.getTracks().forEach(function(t){t.enabled=false;});
      if(current!==token){stream.getTracks().forEach(function(t){t.stop();});throw new Error("Voice cancelled");}
      mic=stream;pc=new root.RTCPeerConnection();dc=pc.createDataChannel("oai-events");audio=document.createElement("audio");
      audio.autoplay=true;audio.style.display="none";document.body.appendChild(audio);
      pc.ontrack=function(e){if(audio)audio.srcObject=e.streams[0];};
      pc.onconnectionstatechange=function(){if(pc&&["failed","disconnected"].indexOf(pc.connectionState)>=0){stop();update("Voice connection ended.");}};
      stream.getTracks().forEach(function(t){pc.addTrack(t,stream);});
      dc.onmessage=function(e){
        var j;try{j=JSON.parse(e.data);}catch(err){return;}
        if(j.type==="response.output_audio_transcript.done"||j.type==="response.audio_transcript.done")update(j.transcript||"Speaking…");
        if(j.type==="error"){stop();update("Cloud voice error. Try again.");}
        if(j.type==="output_audio_buffer.stopped"){stop();update("Voice reply finished.");}
      };
      dc.onopen=function(){
        if(current!==token)return;
        send({type:"input_audio_buffer.clear"});
        mic.getTracks().forEach(function(t){t.enabled=true;});
        update("Listening — select Stop to send.");
        timer=setTimeout(function(){finish(update);},15000);
      };
      return pc.createOffer().then(function(offer){return pc.setLocalDescription(offer);}).then(function(){
        return root.fetch(API+"/voice",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/sdp"},body:pc.localDescription.sdp});
      }).then(function(r){if(!r.ok)throw new Error("Voice service unavailable ("+r.status+")");return r.text();}).then(function(sdp){
        if(current!==token)throw new Error("Voice cancelled");
        return pc.setRemoteDescription({type:"answer",sdp:sdp});
      });
    }).catch(function(e){if(current===token)stop();throw e;});
  }
  root.EntertainmentServices={call:call,voice:{start:start,finish:finish,stop:stop}};
}(typeof window!=="undefined"?window:this));
