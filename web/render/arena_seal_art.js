// Five original gates. Each closed lattice matches the actual full-height
// collision at once. Moving latches/shutters are ornamental and never hide
// the combat space or delay the original boss simulation.
const THEMES={
  crypts:{iron:'#222b35',rim:'#c4c7ae',motif:'bell',duration:.58,pattern:'<path d="M-16 10H16M-16 34H16" stroke="#68717b" stroke-width="4"/><path d="M-12 10L12 34M12 10L-12 34" stroke="#393f47" stroke-width="3"/><circle cx="-11" cy="12" r="2" fill="#c4c7ae"/><circle cx="11" cy="34" r="2" fill="#c4c7ae"/>'},
  theatre:{iron:'#281d28',rim:'#d6a45a',motif:'organ',duration:.54,pattern:'<path d="M-11 0V44M-4 0V44M4 0V44M11 0V44" stroke="#916d4e" stroke-width="4"/><path d="M-15 13H15M-15 31H15" stroke="#d6a45a" stroke-opacity=".6" stroke-width="1.5"/>'},
  garden:{iron:'#122728',rim:'#b4ddd0',motif:'silk',duration:1.04,pattern:'<path d="M-16 0L16 44M16 0L-16 44M-16 22H16M0 0V44" stroke="#8bb5b0" stroke-width="1.3" stroke-opacity=".85"/><circle cx="0" cy="22" r="2.5" fill="#d3eee2"/>'},
  clockworks:{iron:'#332d23',rim:'#c6a45f',motif:'gear',duration:1.2,pattern:'<path d="M-15 6H15M-15 28H15" stroke="#986b35" stroke-width="4"/><path d="M-14 12H-6V20H-14M14 12H6V20H14M-14 35H-6V43H-14M14 35H6V43H14" fill="#c6a45f"/><path d="M0 0V44" stroke="#0d1012" stroke-width="4"/>'},
  mirror:{iron:'#272231',rim:'#d2c6e7',motif:'glass',duration:.68,pattern:'<path d="M-16 0L0 14L-6 28L16 44M16 0L5 19L-1 18M-16 44L-8 35" stroke="#c5b3d9" stroke-width="1.4" fill="none"/><path d="M-13 3L-5 10L-13 37Z" fill="#6f728b" opacity=".65"/>'}
};
const f=n=>Math.round(n*100)/100;
const ease=q=>q*q*(3-2*q);
const clamp=q=>Math.max(0,Math.min(1,q));
const clockHand=(rim,angle=0)=>`<circle r="10" fill="#101318" stroke="${rim}" stroke-width="1.5"/><path d="M0,-7V0L5,4" transform="rotate(${f(angle)})" stroke="${rim}" stroke-width="1.7" fill="none"/>`;
function ornaments(theme,iron,rim,floor,q,side){
  const y=floor-72,done=ease(q);
  switch(theme){
    case 'crypts':return `<g data-gate-motion="bell-strike" transform="translate(0 ${f(y-380*(1-done))})"><path d="M-11,-46H11L15,-15V5H-15V-15Z M-15,5H-8V19H-3V5H3V19H8V5H15" fill="${iron}" stroke="${rim}" stroke-width="1.8"/><path d="M-8,-38V-22M8,-38V-22" stroke="${rim}" stroke-width="3"/>${clockHand(rim)}</g>`;
    case 'theatre':return `<g data-gate-motion="organ-shutters" transform="translate(0 ${y})"><g transform="translate(${f(-16*(1-done))} 0)"><path d="M-16,-110H-3V56L-16,68Z" fill="#493041" stroke="${rim}" stroke-width="1.4"/><path d="M-12,-99V48" stroke="#b58b58" stroke-width="3"/></g><g transform="translate(${f(16*(1-done))} 0)"><path d="M3,-110H16V68L3,56Z" fill="#493041" stroke="${rim}" stroke-width="1.4"/><path d="M12,-99V48" stroke="#b58b58" stroke-width="3"/></g><path d="M-16,-115Q0,-132 16,-115" fill="none" stroke="${rim}" stroke-width="3"/></g>`;
    case 'garden':return `<g data-gate-motion="silk-spool" transform="translate(0 ${f(y-210*(1-done))})"><path d="M0,-70L-14,-25L0,10L14,-25Z M-14,-25H14 M0,-70V10" fill="none" stroke="${rim}" stroke-width="1.5"/><g transform="rotate(${f(side*360*done)})"><circle r="12" fill="#193838" stroke="${rim}" stroke-width="2"/><path d="M-10,0H10M0,-10V10M-7,-7L7,7M7,-7L-7,7" stroke="${rim}" stroke-width="1.6"/></g></g>`;
    case 'clockworks':{
      const angle=side*420*done;return `<g data-gate-motion="escapement" transform="translate(0 ${f(y-180*(1-done))})"><g transform="rotate(${f(angle)})"><path d="M0,-18L5,-12L12,-12L12,-5L18,0L12,5L12,12L5,12L0,18L-5,12L-12,12L-12,5L-18,0L-12,-5L-12,-12L-5,-12Z" fill="#77572d" stroke="${rim}" stroke-width="1.8"/></g>${clockHand(rim,angle*.8)}<path d="M-14,23H14V36H-14Z" fill="${iron}" stroke="${rim}"/></g>`;}
    case 'mirror':return `<g data-gate-motion="mirror-lock" transform="translate(0 ${y})"><g transform="translate(${f(-24*(1-done))} ${f(-34*(1-done))})"><path d="M-15,-80L-2,-67L-2,8L-15,30Z" fill="#5b526b" stroke="${rim}" stroke-width="1.4"/><path d="M-12,-55L-5,-36L-12,-3" stroke="#e4d9f2" fill="none"/></g><g transform="translate(${f(24*(1-done))} ${f(34*(1-done))})"><path d="M2,-67L15,-80L15,30L2,8Z" fill="#453e55" stroke="${rim}" stroke-width="1.4"/><path d="M12,-55L5,-36L12,-3" stroke="#e4d9f2" fill="none"/></g><path d="M0,-20L-5,-10L0,0L5,-10Z" fill="#f0e7fc" opacity="${f(done)}"/></g>`;
    default:return '';
  }
}
export function arenaSealMarkup(seal,theme,tick,dt,{reduced=false}={}){
  if(!seal)return '';
  theme=THEMES[theme]?theme:'clockworks';
  const cfg=THEMES[theme],{iron,rim,motif,duration}=cfg;
  if(!seal.closed){
    const age=(tick-seal.openTick)*dt;
    if(reduced||seal.openTick<0||age<0||age>=.45)return '';
    const q=age/.45,floor=seal.boss.floorTop;
    return [seal.left,seal.right].map((x,i)=>`<g data-arena-seal="opening" data-gate-theme="${motif}" opacity="${f(1-q)}" transform="translate(${f(x+(i===0?-22:22))} ${f(floor-30-86*q)})"><rect x="-5" y="-24" width="10" height="48" rx="2" fill="${iron}" stroke="${rim}" stroke-width="1.5"/></g>`).join('');
  }
  const age=Math.max(0,(tick-seal.closedTick)*dt),impactAge=seal.entryImpactTick>=0?(tick-seal.entryImpactTick)*dt:0;
  const q=reduced?1:clamp((theme==='crypts'?impactAge:age)/duration);
  const half=seal.width/2,top=seal.top,bottom=seal.bottom,floor=seal.boss.floorTop,id='gate-grid-'+motif;
  let out=`<defs><pattern id="${id}" patternUnits="userSpaceOnUse" x="-16" y="0" width="32" height="44"><rect x="0" width="32" height="44" fill="${iron}"/><g transform="translate(16 0)">${cfg.pattern}</g></pattern></defs>`;
  if(theme==='garden'&&!reduced&&age<duration&&seal.boss.roofY!==undefined){
    // High, hairline silk pulls from the existing roost toward the shutters;
    // never a new hazard or a line across ground-combat telegraphs.
    const b=seal.boss,y=b.roofY+23,reach=ease(q),pull=Math.sin(Math.PI*q);
    for(const x of [seal.left,seal.right]){
      // Match the real rig's two reaching outer limbs during the original
      // non-attacking intro. The tether remains overhead and decorative.
      const side=Math.sign(x-b.x),startX=b.x+side*(98+24*pull),sy=b.y+30-48*pull;
      out+=`<path data-gate-motion="silk-tether" d="M${f(startX)},${f(sy)} Q${f((startX+x)/2)},${f(y+24*(1-reach))} ${f(startX+(x-startX)*reach)},${f(y)}" stroke="${rim}" stroke-width="1.8" opacity=".72" fill="none"/>`;
    }
  }
  for(const [i,x] of [seal.left,seal.right].entries()){
    out+=`<g data-arena-seal="closed" data-gate-theme="${motif}" transform="translate(${f(x)} 0)">
      <path data-gate-trim="decorative" d="M${-half-6},${top}V${bottom} M${half+6},${top}V${bottom}" stroke="${rim}" stroke-width="5" stroke-opacity=".8"/>
      <rect x="${-half}" y="${top}" width="${seal.width}" height="${bottom-top}" fill="${iron}" stroke="${rim}" stroke-width="1.5"/>
      <rect x="${-half}" y="${top}" width="${seal.width}" height="${bottom-top}" fill="url(#${id})" opacity=".85"/>
      <path d="M${-half+3},${top}V${bottom} M${half-3},${top}V${bottom}" stroke="${rim}" stroke-width="3" stroke-opacity=".8"/>
      ${ornaments(theme,iron,rim,floor,q,i===0?-1:1)}
      <path d="M-14,${floor-2}H14" stroke="${rim}" stroke-width="3"/>
    </g>`;
  }
  return out;
}
