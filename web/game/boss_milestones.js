// Four user-authorized, per-fight recovery milestones. No boss stats or timings.
export class BossMilestones {
  constructor(scene,boss){this.scene=scene;this.boss=boss;this.disarm();}
  arm(){if(this.armed||!this.boss.active||this.boss.health<=0||this.scene.player.health<=0)return;this.armed=true;this.last=this.boss.health;this.used=new Set();}
  disarm(){this.armed=false;this.last=0;this.used=new Set();}
  damaged(){
    const b=this.boss,p=this.scene.player;
    if(!this.armed||!b.active||p.health<=0||!Number.isFinite(b.health)||b.health>=this.last)return 0;
    let earned=0;
    for(const threshold of [.75,.5,.25]){
      if(!this.used.has(threshold)&&this.last>b.healthMax*threshold&&b.health<=b.healthMax*threshold){
        this.used.add(threshold);earned+=1;
      }
    }
    this.last=b.health;
    return this.heal(earned);
  }
  defeated(){if(this.boss.health>0)return 0;const earned=this.armed?1:0;this.disarm();return this.heal(earned);}
  heal(earned){
    const p=this.scene.player;if(p.health<=0)return 0;
    const amount=Math.min(earned,p.healthMax-p.health);
    if(amount>0){p.health+=amount;p.emit('health_changed',p.health,p.healthMax);
      this.scene.effects.burst([p.x,p.y-18],'light',0);
      this.scene.signals.emit('boss_milestone_heal',amount);
    }
    return amount;
  }
}
