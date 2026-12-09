// Optional EFB navigation layer. Never computes or overrides aircraft performance.
const layout = window.VelocityLayout;
if (!layout) throw new Error("EFB requires VelocityLayout");
const $ = s => document.querySelector(s);
const body = document.body;
body.dataset.efb = "";
document.title = "Velocity XL | EFB";
const menus = [
  {key:"TO",title:"Takeoff",modules:[]},
  {key:"CRZ",title:"Cruise",modules:[["plan:overview","Mission"],["plan:compare","Levels"],["plan:config","Settings"],["plan:fuel","Fuel"]]},
  {key:"LDG",title:"Landing",modules:[]},
  {key:"W&B",title:"Weight & Balance",modules:[["plan:wb","Loading"],["plan:oxygen","Oxygen"]]},
  {key:"LOG",title:"Flight Log",modules:[["flight:overview","Tracker"],["flight:update","Checkpoint"],["flight:calibration","Calibration"],["flight:history","History"]]},
  {key:"PERF",title:"Performance",modules:[["plan:score","Score"],["route:overview","Route"],["route:meteo","METEO"],["route:ice","ICE"],["route:ride","RIDE"],["route:etp","ETP / PNR"],["route:alternate","Alternate"],["route:glide","GLIDE"],["route:steps","Step climb"],["plan:cost","Cost"],["plan:resilience","Resilience"]]}
];
let selected = 1;
const lastModule = new Map();
const runwayData = {TO:{},LDG:{}};
const route = document.createElement("section");
route.className = "efb-route";
route.innerHTML = '<div><small>FLIGHT PLAN</small><strong id="efbRouteText">— → —</strong><small id="efbMissionState"></small></div><button type="button" data-open-import>↓ UPLINK</button>';
const heading = document.createElement("section");
heading.className = "efb-section";
heading.innerHTML = '<h1 class="efb-heading"></h1><div class="efb-subnav"></div><div class="efb-runway" hidden></div>';
const dock = document.createElement("nav");
dock.className = "efb-dock";
dock.setAttribute("aria-label","EFB function keys");
dock.innerHTML = '<div class="efb-status" role="status" aria-live="polite"></div><div class="efb-keys"></div>';
const content = $("#plannerContent");
content.before(route, heading);
body.append(dock);
$(".brand").innerHTML = "<strong>Velocity XL / EFB</strong>";
const keys = menus.map((menu,index)=>{
  const b = document.createElement("button");
  b.type="button"; b.innerHTML="<small>F"+(index+1)+"</small><span></span>";
  b.lastElementChild.textContent=menu.key;
  b.addEventListener("click",()=>choose(index));
  dock.querySelector(".efb-keys").append(b);
  return b;
});
function runwayFields(key) {
  const target=heading.querySelector(".efb-runway");
  target.replaceChildren();
  const fields=document.createElement("div"); fields.className="efb-fields";
  const defs=[["Runway","rwy","text"],[key==="TO"?"TORA · ft":"LDA · ft","distance","number",0],["Elevation · ft","elevation","number"],["OAT · °C","oat","number"],["QNH · hPa","qnh","number",1],["Wind from · °","windDir","number",0,360],["Wind · kt","wind","number",0],["Surface","surface","select"]];
  if(key==="TO") defs.push(["Obstacle AGL · ft","obstacle","number",0],["Obstacle distance · ft","obstacleDistance","number",0]);
  for(const [label,name,type,min,max] of defs){
    const wrapper=document.createElement("label");
    wrapper.append(document.createTextNode(label));
    const input=document.createElement(type==="select"?"select":"input");
    input.dataset.runwayField=name;
    if(type==="select") for(const value of ["","DRY","WET","CONTAMINATED"]){ const option=document.createElement("option");option.value=value;option.textContent=value||"—";input.append(option); }
    else {input.type=type;input.placeholder="—"; if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;if(type==="number")input.step="any";}
    input.value=runwayData[key][name]??"";
    input.addEventListener("input",()=>{runwayData[key][name]=input.value;refreshStatus();});
    wrapper.append(input);fields.append(wrapper);
  }
  const disclaimer=document.createElement("div");
  disclaimer.className="efb-unavailable";
  disclaimer.innerHTML="<strong>PERFORMANCE NOT EVALUATED</strong><p>Manual planning inputs only. Validated runway and obstacle performance data are not integrated. No distance, runway margin or clearance result is available.</p>";
  target.append(fields,disclaimer);
}
function invalidRunway(key) {
  const s=runwayData[key];
  return ["distance","wind","obstacle","obstacleDistance"].some(k=>s[k]!==undefined&&s[k]!==""&&(!Number.isFinite(Number(s[k]))||Number(s[k])<0)) ||
    (s.distance!==undefined&&s.distance!==""&&Number(s.distance)===0) ||
    (s.qnh!==undefined&&s.qnh!==""&&Number(s.qnh)<=0) ||
    (s.windDir!==undefined&&s.windDir!==""&&(Number(s.windDir)<0||Number(s.windDir)>360));
}
function refreshStatus() {
  const hasPlan=body.dataset.hasPlan==="true";
  const cruiseStatus=$("#essentialMission")?.dataset.status;
  const wb=$("#wbStatus");
  const warnings=[invalidRunway("TO"),hasPlan&&["marginal","unknown","not-viable"].includes(cruiseStatus),invalidRunway("LDG"),hasPlan&&["unavailable","marginal"].some(v=>wb?.classList.contains(v)),false,false];
  keys.forEach((b,i)=>{b.dataset.alert=String(Boolean(warnings[i]));});
  const messages=warnings.flatMap((flag,i)=>flag?["F"+(i+1)+" "+menus[i].key+" REVIEW"]:[]);
  const message=messages.length?messages.join(" · "):hasPlan?"F1 / F3 PERFORMANCE NOT EVALUATED":"IMPORT OFP TO BEGIN · SIMULATION ONLY";
  const status=dock.querySelector(".efb-status");
  if(status.textContent!==message)status.textContent=message;
  const value=$("#routeTitle")?.textContent?.trim()||"— → —";
  if($("#efbRouteText").textContent!==value)$("#efbRouteText").textContent=value;
  const missionText=hasPlan?($("#essentialStatus")?.textContent?.trim()||""):"";
  if($("#efbMissionState").textContent!==missionText)$("#efbMissionState").textContent=missionText;
}
function renderHeader(){
  const menu=menus[selected];
  body.dataset.efbRunway=String(!menu.modules.length);
  heading.querySelector("h1").textContent=menu.title;
  const sub=heading.querySelector(".efb-subnav");
  const runway=heading.querySelector(".efb-runway");
  sub.replaceChildren();
  runway.hidden=menu.modules.length>0;
  if(!menu.modules.length)runwayFields(menu.key);
  else for(const [module,label] of menu.modules){
    const b=document.createElement("button");
    b.type="button";b.textContent=label;
    if(body.dataset.activeModule===module)b.setAttribute("aria-current","page");
    b.addEventListener("click",()=>{lastModule.set(selected,module);layout.activate(...module.split(":"));});
    sub.append(b);
  }
  keys.forEach((b,i)=>{if(i===selected)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  refreshStatus();
}
function choose(index){
  selected=index;body.dataset.focoPage="app";$("#focoPreferences").hidden=true;
  body.classList.remove("foco-import");
  const menu=menus[index];
  if(menu.modules.length){const module=lastModule.get(index)||menu.modules[0][0];layout.activate(...module.split(":"));}
  else renderHeader();
  window.scrollTo({top:0,behavior:"instant"});
}
document.addEventListener("velocity:navigate",e=>{
  const module=e.detail.area+":"+e.detail.module;
  const index=menus.findIndex(menu=>menu.modules.some(([id])=>id===module));
  if(index>=0){selected=index;lastModule.set(index,module);}
  renderHeader();
});
document.addEventListener("keydown",e=>{
  // Do not intercept browser F-keys unless explicitly modified.
  if(e.altKey&&/^F[1-6]$/.test(e.key)){e.preventDefault();choose(Number(e.key.slice(1))-1);}
});
const observer=new MutationObserver(refreshStatus);
observer.observe(body,{attributes:true,attributeFilter:["data-has-plan"]});
for(const [selector,attrs] of [["#essentialMission",["data-status"]],["#wbStatus",["class"]],["#routeTitle",[]],["#essentialStatus",[]]]){
  const node=$(selector);if(node)observer.observe(node,{childList:true,subtree:true,characterData:true,attributes:attrs.length>0,...(attrs.length?{attributeFilter:attrs}:{})});
}
choose(1);
