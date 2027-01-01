// Checkpoint-only ordinary enemy state and per-attempt clock healing budget.
// Stable IDs use region + authored names/spawn identity, never runtime position.
export const CLOCK_HEAL_LIMIT=2;
const regionId=scene=>scene.data.id??scene.data.name;
const count=n=>Number.isInteger(n)?Math.max(0,Math.min(CLOCK_HEAL_LIMIT,n)):0;
export function clockId(scene,point){return regionId(scene)+':'+point.name;}
export function enemyIds(scene){
  const ids=new Map(),seen=new Map(),authored=scene.data.enemies??[scene.data.husk];
  for(const [i,e] of scene.enemies.entries()){
    const d=authored[i]??{},base=regionId(scene)+':'+(d.type??e.type??'husk')+':'+(d.x??i)+':'+(d.y??0);
    const occurrence=(seen.get(base)??0)+1;seen.set(base,occurrence);ids.set(e,base+':'+occurrence);
  }
  return ids;
}
export function copyHealUses(value){
  const out=Object.create(null);
  if(value&&typeof value==='object')for(const [id,n] of Object.entries(value))if(id.includes(':')&&id.length<=180&&count(n)>0)out[id]=count(n);
  return out;
}
// A real death/retry starts a new attempt only in this region. A manual
// save still captures this current ledger; loading it is not a new attempt.
export function resetRegionHealUses(scene){
  const prefix=regionId(scene)+':';
  for(const id of Object.keys(scene.clockHealUses??{}))if(id.startsWith(prefix))delete scene.clockHealUses[id];
}
export function healRemaining(scene,point){return CLOCK_HEAL_LIMIT-count(scene.clockHealUses?.[clockId(scene,point)]);}
export function defeatedAtCheckpoint(scene){
  return [...enemyIds(scene)].filter(([e])=>e.health<=0||(e.body&&e.body.cy>scene.player.killY+150)).map(([,id])=>id);
}
export function captureCheckpoint(scene,point){
  return {region:regionId(scene),clock:clockId(scene,point),health:scene.player.health,defeated:defeatedAtCheckpoint(scene)};
}
export function validCheckpoint(scene,point,data){
  if(!point||!data||data.region!==regionId(scene)||data.clock!==clockId(scene,point)||!Number.isFinite(data.health)||data.health<1)return null;
  const valid=new Set(enemyIds(scene).values());
  return {region:data.region,clock:data.clock,health:Math.max(1,Math.min(scene.player.healthMax,Math.floor(data.health))),defeated:[...new Set(Array.isArray(data.defeated)?data.defeated.filter(id=>valid.has(id)):[])]};
}
function keepDefeated(e){
  // Do not call receiveHit or emit defeated: restoring a prior death cannot
  // increment kill stats, drop rewards, play sounds or trigger enemy AI.
  e.health=0;e.state='dead';e.body.enabled=false;e.body.layer=0;e.body.vx=0;e.body.vy=0;
  if('_drop' in e)e._drop=0;if(e.form)e.form.change=0;
}
export function restoreOrdinaryEnemies(scene,checkpoint,{resetOthers=true}={}){
  const dead=new Set(checkpoint?.defeated??[]);
  for(const [e,id] of enemyIds(scene)){
    if(dead.has(id))keepDefeated(e);
    else if(resetOthers)e.resetEnemy?.();
  }
}
export function restorePlayerHealth(scene,value){
  if(!Number.isFinite(value)||value<1)return;
  const p=scene.player;p.health=Math.max(1,Math.min(p.healthMax,Math.floor(value)));
  // Restoring a known health value is not a hit; keep the original damage statistic.
  scene._lastHp=p.health;p.emit('health_changed',p.health,p.healthMax);
}
