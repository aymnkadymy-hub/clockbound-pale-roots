// Original procedural SVG treatment: bright bounded hit core, translucent
// dashed noncolliding halo. Drawn in world space rather than the hero squash.
const f=n=>Number(n.toFixed(3));
export function chantEnergyMarkup(spec, angle=0, held=false){
  const core=spec.radius, halo=spec.haloRadius;
  const rot=held?0:angle*180/Math.PI;
  return `<g data-chant-core="${f(core)}" data-chant-halo="${f(halo)}" transform="rotate(${f(rot)})" pointer-events="none">`
    +`<circle r="${f(halo-.75)}" fill="#b3dce9" fill-opacity=".055" stroke="#c9ecff" stroke-opacity=".72" stroke-width="1.5" stroke-dasharray="5 5"/>`
    +`<circle r="${f(Math.max(core,halo*.72))}" fill="none" stroke="#c8e7ec" stroke-opacity=".30" stroke-width="1"/>`
    +`<circle r="${f(core-1)}" fill="#9dd7e8" fill-opacity=".39" stroke="#e9fdff" stroke-width="2"/>`
    +`<path d="M${f(-core*.22)} ${f(core*.43)}V${f(-core*.50)}L${f(core*.43)} ${f(-core*.66)}V${f(core*.25)}M${f(-core*.22)} ${f(core*.43)}c${f(-core*.38)} ${f(-core*.2)} ${f(-core*.47)} ${f(core*.2)} ${f(-core*.12)} ${f(core*.22)} l${f(core*.12)} ${f(-core*.22)}M${f(core*.43)} ${f(core*.25)}c${f(-core*.38)} ${f(-core*.2)} ${f(-core*.47)} ${f(core*.2)} ${f(-core*.12)} ${f(core*.22)} l${f(core*.12)} ${f(-core*.22)}" fill="none" stroke="#fff9df" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}
// Match the compact Shard rig's ordinary wrist positions and apply the
// same facing, bob, lean and squash transform. The halo itself stays round.
export function chantHandPoint(player,pose){
  const wrist=pose.wrist??({fall:[11,-6],wallslide:[7,-3],slide:[15,4],crouch:[10,2],crawl:[10,2],guard:[10,-9],glide:[13,-2],run:[12,-1+(pose.stride??0)*1.4],dash:[12,-4],hurt:[8,-3]}[pose.state]??[12,0]);
  const face=pose.face??player.facing, angle=(pose.lean??0)*face, x=wrist[0]*face, y=wrist[1]*(pose.squash??1);
  return {x:player.x+x*Math.cos(angle)-y*Math.sin(angle),y:player.y+(pose.bob??0)+x*Math.sin(angle)+y*Math.cos(angle)};
}
