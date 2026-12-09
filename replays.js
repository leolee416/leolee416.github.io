const player = document.querySelector("#replay-film");
const filmSurface = player.closest(".film-surface");
const stack = document.querySelector(".call-stack");
const deck = document.querySelector(".deck-window");
const picker = document.querySelector("#inspect-call");
const effects = document.querySelector(".image-effects");
const chapterBar = document.querySelector(".replay-chapters");
const speed = document.querySelector("#replay-speed");
const previous = document.querySelector("#prev-call");
const next = document.querySelector("#next-call");
const nextObservation = document.querySelector("#next-observation");
const episodeChoices = document.querySelector("#episode-choices");
const replaySection = document.querySelector("#demos");
const casePicker = document.querySelector("#case-picker");
const captureViews = document.querySelector("#capture-views");
const mainImage = document.querySelector("#capture-main");
const cameraChoices = document.querySelector("#capture-cameras");
const playButton = document.querySelector("#film-toggle");
const seekBar = document.querySelector("#film-seek");
const families = {
  camera:["00352270", "00351810"], radio:["00000020", "00000320"],
  modem:["00770030"], vacuum:["00691010"]
};
const names = {
  radio: "Turn on the radio", camera: "Mount a camera on a tripod",
  modem: "Install a modem", vacuum: "Vacuum the floor",
  route: "Code as Policy", stop: "When to stop?"
};
let currentDemo, currentEpisode, shownCapture, shownCamera, blocks = [], chapters = [], active = -1;
let version = 0, frame = 0, localVideo, loading = false, pendingSeek = null;
const number = n => String(n).padStart(2, "0");
function value(v) {
  if (typeof v === "number") return String(Number(v.toFixed(3)));
  if (typeof v === "boolean") return v ? "True" : "False";
  if (Array.isArray(v)) return "[" + v.map(value).join(", ") + "]";
  return JSON.stringify(v);
}
function highlight(el, source) {
  const tokens = source.split(/("[^"\n]*"|\b-?\d+(?:\.\d+)?\b|\b(?:True|False)\b|\b\w+(?=\())/g);
  el.replaceChildren(...tokens.map((token,i) => {
    if (i % 2 === 0) return document.createTextNode(token);
    const span = document.createElement("span");
    span.className = /^[a-zA-Z_]/.test(token) && !["True","False"].includes(token) ? "trace-name" : "trace-value";
    span.textContent = token;
    return span;
  }));
}
const observationSources = {
  capture: "Original capture",
  observe: "Recorded observation",
  terminal: "Saved observation",
  replay: "Replay observation"
};
function observation(at, title, source, meta, question, camera) {
  return {
    at, title, source, meta, result:question, code:"obs = robot.observe()",
    effect:{kind:"capture", source, label:observationSources[source]+" · "+camera}
  };
}
function cameraName(key) {
  return {head:"Head", left_wrist:"Left wrist", right_wrist:"Right wrist"}[key];
}
function argument(key, v) {
  if (key==="capture_id") return "capture_id=obs.ref";
  if (key==="Rm" || key==="rots") return key+"=[…]";
  if ((key==="pixels" || key==="points") && v.length>2) return key+"=["+v.slice(0,2).map(value).join(", ")+", …]";
  return key+"="+value(v);
}
function robotBlocks(trace) {
  const items=[], captures=new Map();
  for (const c of trace.calls) {
    const callLabel="Call #"+c.i;
    let block;
    if (c.tool==="capture") {
      const views=Object.keys(c.images).map(cameraName).join(" + ");
      const snapshot={id:c.result.capture_id, call:c.i, images:c.images};
      captures.set(snapshot.id,snapshot);
      block=observation(c.at,views,"capture",callLabel,c.question || views+" at simulation step "+c.steps[0]+".","Head");
      block.snapshot=snapshot;
      block.detail="Trace · capture(cams="+value(c.args.cams)+")";
      block.receipt=snapshot.id;
    } else {
      const args=Object.entries(c.args).map(([key,v])=>argument(key,v));
      const snapshot=captures.get(c.args.capture_id);
      let effect;
      if (snapshot && c.args.camera) {
        const cam=c.args.camera, size=cam==="head"?720:480;
        if (c.tool==="target_from_pixel") {
          effect={kind:"point", camera:cam, xy:c.args.pixel.map(v=>(v+.5)/size),
            label:cameraName(cam)+" · pixel "+c.args.pixel.join(", ")};
        } else if (c.tool==="sample_instances") {
          effect={kind:"grid", camera:cam, points:c.args.pixels.map(p=>p.map(v=>(v+.5)/size)),
            label:cameraName(cam)+" · "+c.args.pixels.length+" sampled pixels"};
        }
      }
      const result=c.result;
      const output=result.point ? "xyz = "+value(result.point)+(result.target_id?" · "+result.target_id:"") :
        result.reason || result.status || (result.holding!==undefined ? "holding = "+value(result.holding) :
        result.groups!==undefined ? result.groups+" groups" : result.ok ? "ok" : "failed");
      block={at:c.at, title:c.tool, code:c.tool+"("+(args.length?"\n  "+args.join(",\n  ")+"\n":"")+")",
        meta:callLabel+" · Stage "+c.s+" · "+c.arm,result:"Return → "+output, snapshot, effect};
      if(snapshot) block.detail="Original capture · #"+snapshot.call;
    }
    block.callId=c.i;
    block.chapter=c.chapter;
    items.push(block);
    if(c.review) {
      const review=observation(c.review.at,c.review.title,"replay","After call #"+c.i,c.review.question,trace.multiview?"three-camera video":"head camera");
      review.detail="Final frame of this run’s tool-execution video";
      review.chapter=c.review.chapter;
      items.push(review);
    }
  }
  items.push({at:trace.verifyAt,title:"Goal verified",code:"physical_task_success = True",meta:"Simulator",result:"All goal conditions satisfied."});
  return items;
}
function navigationBlocks() {
  const items=[];
  let extra=0;
  for (const [i,c] of routeCalls.entries()) {
    const at=c.at+extra, callId=i+1, meta="Call "+number(callId);
    if (i===0) {
      items.push({...observation(at,c.title,"observe",meta,"Where is the exit from the bedroom?","front replay"),
        callId,detail:"Recorded call · front view re-rendered"});
      continue;
    }
    const effect=c.pixel ? {kind:"point",xy:c.pixel.map(v=>v/1000),label:"Navigate to pixel "+c.pixel.join(", "),duration:.8} : null;
    items.push({at,callId,title:c.title,code:c.code,meta,result:c.title,effect});
    if (c.review) {
      const review=observation(routeCalls[i+1].at+extra,"Front view after call "+number(callId),"replay",
        "After call "+number(callId),c.review,"front camera");
      review.detail="Front replay · decision pose";
      items.push(review);
      extra+=routeReviewSeconds;
    }
  }
  return items;
}
function stopBlocks() {
  return [
    {offset:0, id:"R2R / 4983", point:[540,785], pixel:[345,376], distance:"2.863", audit:"Point on the toilet seat."},
    {offset:8, id:"EnvDrop / 82724", point:[660,785], pixel:[422,376], distance:"0.915", audit:"False acceptance · the point is on a wooden panel."}
  ].flatMap(s => {
    const xy = [(s.pixel[0]+.5)/640,(s.pixel[1]+.5)/480];
    const view=observation(s.offset,"Observe the bathroom","terminal",s.id,
      "The instruction ends near the toilet. Which pixel belongs to it?","front camera");
    view.detail="Saved terminal frame · training sample";
    const phases = [
      [1.4,"Select point","point = ("+s.point.join(", ")+")","Frame pixel "+s.pixel.join(", "),{kind:"point",xy,label:"Target pixel "+s.pixel.join(", ")}],
      [3.4,"Measure depth",'m = nav.depth_detection(\n  [point], reference=obs.ref,\n  camera_id="front", target="toilet"\n)[0]',"horizontal_distance_m → "+s.distance,{kind:"depth",xy,label:s.distance+" m · horizontal distance"}],
      [5.3,"Check distance",'m["valid"] and (\n  m["horizontal_distance_m"] < 3.0\n)',"True",{kind:"marked",xy,label:s.distance+" m < 3.0 m"}],
      [6.5,"Stop",'ReturnAnswer(\n  "Completed the navigation instruction."\n)',s.audit,{kind:"marked",xy,label:s.audit}]
    ];
    return [view,...phases.map(([at,title,code,result,effect])=>({at:at+s.offset,title,code,result,effect,meta:s.id}))];
  });
}
function makeChapters(id) {
  if (id==="stop") return [[0,"First view"],[2,"Measure depth"],[5,"Second view"],[9,"Review STOP"]];
  const indexOfCall=callId=>blocks.findIndex(b=>b.callId===callId);
  if (id==="route") return [1,4,5,7,9].map(i=>[indexOfCall(i),routeCalls[i-1].title]);
  const end=[blocks.length-1,"Verify"];
  return [[0,"Start"],...blocks.flatMap((b,i)=>b.chapter?[[i,b.chapter]]:[]),end];
}
function positionStack() {
  const card=stack.children[active];
  if (!card) return;
  const centered=card.offsetTop-(deck.clientHeight-card.offsetHeight)/2;
  const shift=Math.min(Math.max(0,centered),Math.max(0,stack.offsetHeight-deck.clientHeight));
  stack.style.transform="translateY(-"+shift+"px)";
}
function showEffect(effect) {
  delete effects.dataset.effect;
  delete effects.dataset.source;
  effects.querySelector(".effect-label").textContent=effect?.label || "";
  const points=effects.querySelector(".sample-points");
  points.replaceChildren();
  if (!effect) return;
  if (effect.source) effects.dataset.source=effect.source;
  if (effect.xy) {
    effects.style.setProperty("--x",effect.xy[0]*100+"%");
    effects.style.setProperty("--y",effect.xy[1]*100+"%");
  }
  if (effect.points) {
    points.replaceChildren(...effect.points.map(([x,y])=>{
      const mark=document.createElement("i");
      mark.style.left=x*100+"%";mark.style.top=y*100+"%";
      return mark;
    }));
  }
  // Restart the shutter even when two captures share one source frame.
  void effects.offsetWidth;
  effects.dataset.effect=effect.kind;
}
function showView(block, cam=filmSurface.classList.contains("triview")?"head":block.effect?.camera || "head", shutter=true) {
  const snapshot=block.snapshot;
  captureViews.hidden=!snapshot;
  delete effects.dataset.pane;
  if(!snapshot) {
    shownCapture=null;shownCamera=null;
    showEffect(block.effect);
    return;
  }
  if(shownCapture!==snapshot || shownCamera!==cam) {
    const asset="assets/replays/"+currentEpisode+"/";
    mainImage.src=asset+snapshot.images[cam];
    mainImage.alt=cameraName(cam)+" original image from call #"+snapshot.call;
    cameraChoices.replaceChildren(...Object.entries(snapshot.images).filter(([key])=>key!==cam).map(([key,path])=>{
      const btn=document.createElement("button"), img=new Image(), label=document.createElement("span");
      btn.type="button";btn.dataset.cam=key;
      btn.setAttribute("aria-label","Enlarge "+cameraName(key)+" view from call #"+snapshot.call);
      img.alt="";img.src=asset+path;label.textContent=cameraName(key);
      btn.append(img,label);
      return btn;
    }));
    shownCapture=snapshot;shownCamera=cam;
  }
  const effect=block.effect;
  // Keep the point on the camera image that supplied its coordinates.
  if(filmSurface.classList.contains("triview") && effect?.camera) {
    const others=Object.keys(snapshot.images).filter(key=>key!==cam);
    effects.dataset.pane=effect.camera===cam?"main":others.indexOf(effect.camera)===0?"upper":"lower";
    showEffect(effect);
    return;
  }
  cameraChoices.classList.toggle("avoid-point",effect?.camera===cam && effect.xy?.[0]>.65 && effect.xy?.[1]<.58);
  if(effect?.camera===cam) showEffect(effect);
  else showEffect({kind:block.source==="capture" && shutter?"capture":"still",source:"capture",label:"Original capture · "+cameraName(cam)});
}
cameraChoices.addEventListener("click",e=>{
  const cam=e.target.closest("[data-cam]")?.dataset.cam;
  if(!cam || !blocks[active]?.snapshot) return;
  player.pause();
  if(pendingSeek) pendingSeek.pause=true;
  showView(blocks[active],cam,false);
});
function activate(i) {
  if(active===i || !blocks[i]) return;
  const old=stack.children[active];
  if(old) {old.removeAttribute("aria-current");old.tabIndex=-1;}
  active=i;
  const card=stack.children[i];
  card.setAttribute("aria-current","step");card.tabIndex=0;
  picker.value=String(i);
  previous.disabled=i===0;next.disabled=i===blocks.length-1;
  nextObservation.disabled=!blocks.slice(i+1).some(b=>b.source);
  showView(blocks[i]);
  const currentChapter=chapters.findLastIndex(([index])=>index<=i);
  Array.from(chapterBar.children).forEach((btn,j)=>{
    if(j===currentChapter) btn.setAttribute("aria-current","step");
    else btn.removeAttribute("aria-current");
  });
  if(currentDemo==="stop") document.querySelector("#trace-label").textContent=blocks[i].meta;
  positionStack();
}
function jump(index, pause=true) {
  if(index<0 || index>=blocks.length) return;
  if(pause) player.pause();
  const time=blocks[index].at;
  if(loading || player.readyState<1) pendingSeek={time,pause};
  else player.currentTime=time;
  if(active===index) showView(blocks[index]);
  activate(index);
}
function render() {
  if(loading || !blocks.length || pendingSeek) return;
  const t=player.currentTime;
  seekBar.value=t;
  const i=Math.max(0,blocks.findLastIndex(b=>b.at<=t+.0005));
  activate(i);
  const effect=blocks[i].effect;
  if(effect?.duration && t-blocks[i].at>effect.duration && effects.dataset.effect) showEffect(null);
  document.querySelector("#trace-clock").textContent=clockText(t);
}
function animate() {
  render();
  if(!player.paused && !player.ended) frame=requestAnimationFrame(animate);
}
function drawDeck(initialIndex) {
  // Place the first visible card immediately when switching between full traces.
  stack.style.transition="none";
  stack.replaceChildren(...blocks.map((b,i)=>{
    const card=document.createElement("button");
    card.type="button";card.className="call-card";card.tabIndex=-1;
    const sourceName=observationSources[b.source];
    card.setAttribute("aria-label",[b.meta,sourceName,b.title,b.result].filter(Boolean).join(". "));
    const head=document.createElement("span");head.className="card-head";
    const step=document.createElement("span");step.textContent=sourceName || (b.callId?"Tool call":"Block "+number(i+1));
    if(b.source) {
      card.dataset.source=b.source;
      step.className="source-badge";
    }
    const meta=document.createElement("span");meta.textContent=b.meta;
    head.append(step,meta);
    const code=document.createElement("code");code.className="card-code";highlight(code,b.code);
    const output=document.createElement("span");output.className="card-output";output.textContent=b.result;
    card.append(head,code,output);
    if(b.detail) {
      const detail=document.createElement("span");
      detail.className="card-detail";detail.textContent=b.detail;
      if(b.receipt) detail.title="Returned "+b.receipt;
      card.append(detail);
    }
    card.addEventListener("click",()=>jump(i));
    return card;
  }));
  picker.replaceChildren(...blocks.map((b,i)=>new Option((b.callId?"#"+b.callId:number(i+1))+" · "+
    (b.source ? observationSources[b.source]+" · " : "")+b.title,i)));
  chapterBar.replaceChildren(...chapters.map(([index,label])=>{
    const btn=document.createElement("button");btn.type="button";btn.textContent=label;
    btn.addEventListener("click",()=>jump(index));
    return btn;
  }));
  activate(initialIndex);
  void stack.offsetWidth;
  stack.style.removeProperty("transition");
}
function drawEpisodes(id,selected) {
  const ids=families[id] || [];
  episodeChoices.replaceChildren();
  if(ids.length<2) return;
  const label=document.createElement("span");label.textContent="Episode";
  episodeChoices.append(label,...ids.map(ep=>{
    const btn=document.createElement("button");btn.type="button";btn.dataset.episode=ep;
    btn.textContent=ep;btn.setAttribute("aria-pressed",String(ep===selected));
    return btn;
  }));
}
async function loadDemo(id,episode=families[id]?.[0],play=false) {
  const token=++version;
  loading=true;active=-1;shownCapture=null;pendingSeek=null;
  cancelAnimationFrame(frame);player.pause();currentDemo=id;currentEpisode=episode;
  const trace=replayTraces[episode];
  blocks=trace?robotBlocks(trace):id==="route"?navigationBlocks():stopBlocks();
  chapters=makeChapters(id);
  const initial=episode==="00352270"?blocks.findIndex(b=>b.callId===189):0;
  const initialTime=blocks[initial].at;
  pendingSeek={time:initialTime,pause:!play};
  document.querySelector("#replay-case-title").textContent=names[id];
  document.querySelector("#trace-label").textContent=trace?"B1K / "+episode:id==="route"?"R2R / 7":blocks[0].meta;
  document.querySelector("#trace-clock").textContent=clockText(initialTime);
  const count=blocks.filter(b=>b.source==="capture").length;
  const reviews=blocks.filter(b=>b.source==="replay").length;
  document.querySelector("#replay-caption").textContent=trace ?
    trace.calls.length+" recorded calls · "+count+" original captures · "+trace.imageCount+" camera images."+
    (reviews?" The power check uses a separately labeled replay frame.":"")+
    (trace.rollback?" The call blocks resume at the successful stage 5 attempt. The continuous video includes the rollback.":"")+
    " BEHAVIOR-1K simulation with assisted grasp." :
    id==="route"?"Nine recorded calls take the robot from a bedroom to an office. After each of seven moves, an added observation holds the front view at the next decision pose. All views are re-rendered from the executed route.":
    "Two independent stopping decisions. Each begins with the saved front-camera observation from its training sample. Follow the selected pixel through the depth check.";
  drawEpisodes(id,episode);
  for(const btn of document.querySelectorAll("[data-demo]")) btn.setAttribute("aria-pressed",String(btn.dataset.demo===id));
  const folder="assets/replays/";
  player.poster=trace?folder+episode+"/"+(blocks[initial].snapshot || blocks.find(b=>b.snapshot).snapshot).images.head:folder+id+".jpg";
  player.setAttribute("aria-label",names[id]+(episode?" · "+episode:"")+" · replay");
  filmSurface.classList.toggle("nav-film",!trace);
  filmSurface.classList.toggle("triview",Boolean(trace?.multiview));
  document.querySelector(".replay-files").hidden=!trace?.multiview;
  if(trace?.multiview) {
    document.querySelector("#continuous-film").href=folder+episode+"/multiview.mp4";
    document.querySelector("#recorded-trace").href=folder+episode+"/hindsight.jsonl";
  }
  seekBar.disabled=true;seekBar.value=0;speed.value=trace?"2":"1";
  drawDeck(initial);
  syncPlayButton();
  let url=trace?folder+episode+(trace.multiview?"/calls.mp4":"/run.mp4"):folder+id+".mp4?v=observe-5";
  // Buffer localhost files when the preview server does not serve byte ranges.
  if(["localhost","127.0.0.1","[::1]"].includes(location.hostname)) {
    try {
      const response=await fetch(url);
      if(response.ok) {
        const blob=await response.blob();
        if(token!==version) return;
        url=URL.createObjectURL(blob);
      }
    } catch { /* A direct media URL is also supported. */ }
  }
  if(token!==version) return;
  const old=localVideo;
  localVideo=url.startsWith("blob:")?url:null;
  player.src=url;player.defaultPlaybackRate=Number(speed.value);
  loading=false;player.load();player.playbackRate=Number(speed.value);
  if(old) URL.revokeObjectURL(old);
}
function deepLink() {
  const key=location.hash.slice(1);
  if(key==="stop-decision") return ["stop"];
  const [,id,ep]=/^demo-([a-z]+)(?:-(\d{8}))?$/.exec(key) || [];
  if(!Object.hasOwn(names,id)) return ["camera","00352270"];
  return [id,families[id]?.includes(ep)?ep:families[id]?.[0]];
}
function choose(id,episode=families[id]?.[0]) {
  if(id===currentDemo && episode===currentEpisode) return;
  const suffix=episode && episode!==families[id]?.[0]?"-"+episode:"";
  history.replaceState(null,"",id==="stop"?"#stop-decision":"#demo-"+id+suffix);
  const play=episode!=="00352270" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  loadDemo(id,episode,play);
}
document.querySelector(".replay-choices").addEventListener("click",event=>{
  const id=event.target.closest("[data-demo]")?.dataset.demo;
  if(id && id!==currentDemo) choose(id);
});
episodeChoices.addEventListener("click",event=>{
  const ep=event.target.closest("[data-episode]")?.dataset.episode;
  if(ep) choose(currentDemo,ep);
});
casePicker.addEventListener("toggle",()=>{
  if(!casePicker.open && currentDemo && currentEpisode!==families.camera[0]) choose("camera");
});
previous.addEventListener("click",()=>jump(active-1));
next.addEventListener("click",()=>jump(active+1));
nextObservation.addEventListener("click",()=>jump(blocks.findIndex((b,i)=>i>active && b.source)));
picker.addEventListener("change",()=>jump(Number(picker.value)));
stack.addEventListener("keydown",event=>{
  if(!["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"].includes(event.key)) return;
  event.preventDefault();
  jump(active+(["ArrowRight","ArrowDown"].includes(event.key)?1:-1));
  stack.children[active].focus({preventScroll:true});
});
speed.addEventListener("change",()=>{player.playbackRate=Number(speed.value);});
function clockText(t) { return number(Math.floor(t/60))+":"+number(Math.floor(t%60)); }
function syncPlayButton() {
  const playing=pendingSeek?!pendingSeek.pause:!player.paused;
  playButton.textContent=playing?"Pause":"Play";
  playButton.setAttribute("aria-label",playing?"Pause replay":"Play replay");
}
playButton.addEventListener("click",()=>{
  if(pendingSeek) {pendingSeek.pause=!pendingSeek.pause;syncPlayButton();return;}
  if(player.paused) player.play().catch(syncPlayButton);else player.pause();
});
seekBar.addEventListener("input",()=>{player.currentTime=Number(seekBar.value);});
player.addEventListener("loadedmetadata",()=>{
  if(loading || !Number.isFinite(player.duration)) return;
  seekBar.max=player.duration;seekBar.disabled=false;
  if(pendingSeek) {
    const request=pendingSeek;pendingSeek=null;player.currentTime=request.time;
    if(!request.pause) player.play().catch(syncPlayButton);
  }
  syncPlayButton();render();
});
player.addEventListener("play",()=>{syncPlayButton();cancelAnimationFrame(frame);animate();});
player.addEventListener("pause",syncPlayButton);
["timeupdate","seeking","seeked","ended"].forEach(name=>player.addEventListener(name,render));
player.controls=false;document.querySelector(".film-controls").hidden=false;
new ResizeObserver(positionStack).observe(deck);
function openLinkedReplay() {
  if(location.hash!=="#demos" && location.hash!=="#stop-decision" && !location.hash.startsWith("#demo-")) return false;
  const [id, episode]=deepLink();
  casePicker.open=episode!==families.camera[0];
  loadDemo(id,episode);
  replaySection.scrollIntoView({block:"start",behavior:"instant"});
  return true;
}
window.addEventListener("hashchange",openLinkedReplay);
if(!openLinkedReplay()) {
  if("IntersectionObserver" in window) {
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)) return;
      observer.disconnect();
      if(!currentDemo) loadDemo("camera");
    },{rootMargin:"160px"});
    observer.observe(replaySection);
  } else loadDemo("camera");
}
