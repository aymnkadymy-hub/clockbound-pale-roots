import {Solid} from '../../engine/core/physics.js';
// Story boss arena barriers: actual world colliders span beyond every reachable
// vertical bound. No climbable top/side, no teleport or closing on the wrong side.
export class ArenaSeal {
  constructor(scene){
    this.scene=scene;this.boss=scene.boss;
    // The Crypts' existing UpperArch is the actual entrance to the combat court.
    // The boss's AI wander bounds are narrower than the room; don't turn those
    // into an artificial corner. The east rail meets the existing exterior wall.
    const authoredDoors={crypts:[3100,4150],theatre:[300,2040]};
    [this.left,this.right]=authoredDoors[scene.data.id]??[this.boss.arenaLeft,this.boss.arenaRight];
    const p=scene.player,c=p.camera,terrain=scene.data.terrain??[];
    this.top=Math.min(c.limitTop,...terrain.map(t=>t.y-t.h/2))-2048;
    this.bottom=Math.max(c.limitBottom,p.killY+200,...terrain.map(t=>t.y+t.h/2))+2048;
    // Dedicated collision layer keeps boss projectiles, movement and wall-vault
    // probes on their original terrain; only the Shard is sealed in.
    const sealLayer=8; p.body.mask|=sealLayer;
    this.width=32;this.closed=false;this.closedTick=-1;this.openTick=-1;this.entryImpactTick=-1;
    this.solids=[this.left,this.right].map((x,i)=>{
      const s=scene.world.addSolid(new Solid(x,(this.top+this.bottom)/2,this.width,this.bottom-this.top,{layer:sealLayer,name:'ArenaSeal:'+i}));
      s.enabled=false;s.noClimb=true;s.arenaSeal=true;return s;
    });
  }
  bounds(p=this.scene.player){return [this.left+this.width/2+p.body.hw+0.1,this.right-this.width/2-p.body.hw-0.1];}
  inside(p=this.scene.player){const [lo,hi]=this.bounds(p);return p.health>0&&p.x>=lo&&p.x<=hi&&p.y>=this.top&&p.y<=this.bottom;}
  tryClose(){
    if(this.closed||!this.boss.active||this.boss.health<=0||!this.inside())return false;
    this.closed=true;this.closedTick=this.scene.tickCount;
    this.entryImpactTick=this.boss.type==='bellknight'&&!['hanging','drop'].includes(this.boss.state)?this.closedTick:-1;
    for(const s of this.solids)s.enabled=true;
    this.scene.signals.emit('arena_sealed',this.boss);
    return true;
  }
  noteEntryImpact(){if(this.closed&&this.boss.type==='bellknight'&&this.entryImpactTick<0)this.entryImpactTick=this.scene.tickCount;}
  open(){
    if(!this.closed)return false;
    this.closed=false;this.openTick=this.scene.tickCount;for(const s of this.solids)s.enabled=false;return true;
  }
  contain(){
    if(!this.closed)return;
    const p=this.scene.player;if(p.health<=0){this.open();return;}
    const [lo,hi]=this.bounds(p);
    // Safety net only for teleports/repositions; ordinary motion uses swept Solid collision.
    if(p.body.cx<lo){p.body.cx=lo;p.body.vx=Math.max(0,p.body.vx);}
    else if(p.body.cx>hi){p.body.cx=hi;p.body.vx=Math.min(0,p.body.vx);}
  }
  sync(){
    if(this.boss.state==='dead'||this.scene.player.health<=0){this.open();return;}
    if(!this.closed)this.tryClose();
    this.contain();
  }
}
