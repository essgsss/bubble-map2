/* Bubble Map — data model: types, validation of maps from any source, hierarchy levels,
 * colours and the sample map. Pure functions: nothing here touches the page. */

/** A photo attached to a concept. The bytes live in the asset store under the same id. */
export type NodeImage={id:string;caption:string};
/** A concept. `color` is only used when `colorOverride` is true; otherwise the
 *  node takes its hierarchy level's colour from `settings.levelColors`. */
export type MapNode={id:string;label:string;x:number;y:number;r:number;color:string;colorOverride:boolean;description:string;images:NodeImage[]};
export type MapEdge={id:string;from:string;to:string;type:'hier'|'assoc'};
export type MapRef={id:string;name:string;x:number;y:number;w:number;h:number;base:number;opacity:number;locked:boolean};
export type MapSettings={levelColors:string[]};
export type MapData={title:string;nodes:MapNode[];edges:MapEdge[];refs:MapRef[];settings:MapSettings};

export const BLUE='#2563eb',GREY='#8b93a1',ORANGE='#f08a24',DEFAULT_LEVELS=[BLUE,GREY,ORANGE,'#f5a35c'];
export const PALETTE=[['Blue',BLUE],['Grey',GREY],['Orange',ORANGE],['Navy','#1e3a8a'],['Teal','#0d9488'],['Rose','#db2777'],['Graphite','#374151']];

export const uid=()=>'n'+Math.random().toString(36).slice(2,10);
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/** Hierarchy level of every node: 0 = main concept (no parent), 1 = first-level subtopic, … */
export function depthMap(nodes:MapNode[],edges:MapEdge[]){
  const kids=new Map<string,string[]>(),hasP=new Set<string>();
  edges.forEach(e=>{if(e.type!=='hier')return;if(!kids.has(e.from))kids.set(e.from,[]);kids.get(e.from).push(e.to);hasP.add(e.to)});
  const d=new Map<string,number>(),q:string[]=[];
  nodes.forEach(n=>{if(!hasP.has(n.id)){d.set(n.id,0);q.push(n.id)}});
  for(let i=0;i<q.length;i++){const id=q[i];for(const c of kids.get(id)||[])if(!d.has(c)){d.set(c,d.get(id)+1);q.push(c)}}
  nodes.forEach(n=>{if(!d.has(n.id))d.set(n.id,0)});return d}
export const levelColor=(d:number,lv:string[])=>lv[Math.min(d,lv.length-1)]||GREY;

/* ---------- colour helpers ---------- */
export function hexRgb(h){h=String(h).replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');const v=parseInt(h.slice(0,6),16)||0;return[v>>16&255,v>>8&255,v&255]}
export function shade(h,f=-.16){const[r,g,b]=hexRgb(h);const m=c=>Math.round(clamp(f<0?c*(1+f):c+(255-c)*f,0,255)).toString(16).padStart(2,'0');return'#'+m(r)+m(g)+m(b)}
export function isLight(h){const[r,g,b]=hexRgb(h);return(.299*r+.587*g+.114*b)/255>.76}
export const NAMED={blue:BLUE,grey:GREY,gray:GREY,orange:ORANGE,navy:'#1e3a8a',teal:'#0d9488',red:'#dc2626',green:'#16a34a',purple:'#7c3aed',pink:'#db2777',yellow:'#eab308',black:'#111827',white:'#ffffff'};
export function toHex(c){if(!c)return null;c=String(c).trim().toLowerCase();if(NAMED[c])return NAMED[c];
  if(/^#[0-9a-f]{3}$/.test(c))return'#'+[...c.slice(1)].map(x=>x+x).join('');
  if(/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(c))return c.slice(0,7);
  const m=c.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,\/]+([\d.]+%?))?/);
  if(m){if(m[4]!==undefined&&parseFloat(m[4])===0)return null;return'#'+[m[1],m[2],m[3]].map(v=>Math.round(+v).toString(16).padStart(2,'0')).join('')}
  return null}


/* ---------- sample map ---------- */
export function sample(){
  const nodes=[],edges=[],ids={};
  const add=(label,x,y,r,color)=>{const id=uid();nodes.push({id,label,x:Math.round(x),y:Math.round(y),r,color,colorOverride:false,description:SAMPLE_TEXT[label]||'',images:[]});ids[label]=id;return id};
  const root=add('STORIES',0,0,86,BLUE);
  const sec:[string,string[]][]=[['Writing',['Vocative Address','Pathetic']],['Human Science',['Lived Experience','Analysis of Themes']],['Punctum',['Wonder']],['Concreteness',['Embodiment']],['Examples',[]],['Singularity',['Openness']],['Existential Phenomenology',['Phenomenality','Depth']]];
  sec.forEach(([s,kids],i)=>{
    const a=-Math.PI/2+i*2*Math.PI/sec.length;
    const id=add(s,Math.cos(a)*300,Math.sin(a)*235,s.length>14?64:56,GREY);
    edges.push({id:uid(),from:root,to:id,type:'hier'});
    kids.forEach((k,j)=>{const b=a+(kids.length>1?(j-(kids.length-1)/2)*.34:0);
      const kid=add(k,Math.cos(b)*540,Math.sin(b)*420,Math.max(46,...k.split(' ').map(w=>w.length*3.9)),ORANGE);
      edges.push({id:uid(),from:id,to:kid,type:'hier'})});
  });
  [['Lived Experience','Wonder'],['Embodiment','Examples'],['Openness','Phenomenality'],['Vocative Address','Depth']].forEach(([a,b])=>edges.push({id:uid(),from:ids[a],to:ids[b],type:'assoc'}));
  return{title:'Stories — a phenomenology map',nodes,edges,refs:[],settings:{levelColors:[...DEFAULT_LEVELS]}};
}
export const SAMPLE_TEXT:Record<string,string>={
  'STORIES':'Stories let us study lived experience in concrete detail. In phenomenological writing, an anecdote or example brings a moment of experience close to the reader, so that its meaning can be reflected on rather than simply explained.',
  'Writing':'Writing is the research method itself, not just the report at the end. Drafting and rewriting are how the meaning of an experience is found.',
  'Human Science':'Human science studies meaning as people live it, through description and interpretation rather than measurement.',
  'Punctum':'Roland Barthes’ term for the detail in a photograph that pierces the viewer. In a story, it is the moment that touches the reader personally.',
  'Concreteness':'Good phenomenological text stays close to particular situations — a specific place, gesture or moment — rather than abstractions.',
  'Examples':'Examples make the general visible through the particular. A well-chosen example shows what an experience is like.',
  'Singularity':'Each experience is unique. Phenomenology attends to what is singular while still asking what it shows about human experience.',
  'Existential Phenomenology':'The tradition of Heidegger, Merleau-Ponty and Sartre, which studies human existence as it is lived: in a body, in time, with others and in the world.'};

export function isAnc(a:string,b:string,edges:MapEdge[],skip?:string){/* is a an ancestor of b? */const seen=new Set();const st=[b];
  while(st.length){const c=st.pop();if(c===a)return true;if(seen.has(c))continue;seen.add(c);
    for(const e of edges)if(e.type==='hier'&&e.to===c&&e.id!==skip)st.push(e.from)}return false}
/** Validates map data from any source. `external`: image data lives in the asset store (keep reference ids). */
export function clean(m,img:Record<string,string>={},external=false){
  if(!m||typeof m!=='object'||!Array.isArray(m.nodes))return null;
  const ids=new Set(),nodes=[],remap={};
  for(const n of m.nodes){if(!n||!isFinite(+n.x)||!isFinite(+n.y))continue;
    let id=String(n.id??uid());if(ids.has(id))id=uid();remap[String(n.id)]=id;ids.add(id);
    const images=(Array.isArray(n.images)?n.images:[]).filter(im=>im&&/^[\w-]{1,64}$/.test(String(im.id))).map(im=>({id:String(im.id),caption:String(im.caption??'').slice(0,500)}));
    nodes.push({id,label:String(n.label??n.title??'').slice(0,240),x:+n.x,y:+n.y,r:clamp(+(n.r??n.size)||46,14,240),color:toHex(n.color)||GREY,
      colorOverride:typeof n.colorOverride==='boolean'?n.colorOverride:null,description:String(n.description??'').slice(0,20000),images})}
  const seen=new Set(),edges=[];
  for(const e of Array.isArray(m.edges)?m.edges:[]){if(!e)continue;const f=remap[String(e.from)]||String(e.from),t=remap[String(e.to)]||String(e.to);
    if(!ids.has(f)||!ids.has(t)||f===t)continue;const k=[f,t].sort().join('|');if(seen.has(k))continue;
    const eid=typeof e.id==='string'&&/^[\w-]{1,64}$/.test(e.id)&&!edges.some(x=>x.id===e.id)?e.id:uid();
    const ne={id:eid,from:f,to:t,type:e.type==='assoc'?'assoc':'hier'};
    if(ne.type==='hier'&&isAnc(t,f,edges))continue;seen.add(k);edges.push(ne)}
  const refs=[],im={};
  for(const r of Array.isArray(m.refs)?m.refs:[]){if(!r)continue;const src=img[r.id]||r.href;
    const okSrc=typeof src==='string'&&/^data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,]/i.test(src);
    if(!okSrc&&!(external&&/^[\w-]{1,64}$/.test(String(r.id))))continue;
    if(![r.x,r.y,r.w,r.h].every(v=>isFinite(+v))||+r.w<=0||+r.h<=0)continue;
    const id=(external||/^[\w-]{1,64}$/.test(String(r.id)))&&!refs.some(x=>x.id===String(r.id))?String(r.id):uid();refs.push({id,name:String(r.name||'Reference').slice(0,160),x:+r.x,y:+r.y,w:+r.w,h:+r.h,base:+r.base||+r.w,opacity:clamp(+r.opacity||.9,.05,1),locked:!!r.locked});if(okSrc)im[id]=src}
  const lvIn=m.settings&&Array.isArray(m.settings.levelColors)?m.settings.levelColors.map(toHex).filter(Boolean).slice(0,12):[];
  const levelColors=lvIn.length?lvIn:[...DEFAULT_LEVELS];
  /* Maps saved before level colours existed: a node whose colour already matches
     its level's default keeps following the level; any other colour becomes an override. */
  const dm=depthMap(nodes,edges);
  nodes.forEach(n=>{if(n.colorOverride===null)n.colorOverride=n.color!==levelColor(dm.get(n.id),levelColors)});
  return{map:{title:String(m.title||'Untitled map').slice(0,140),nodes,edges,refs,settings:{levelColors}},img:im};
}

export const emptyMap=(title:string):MapData=>({title,nodes:[],edges:[],refs:[],settings:{levelColors:[...DEFAULT_LEVELS]}});
