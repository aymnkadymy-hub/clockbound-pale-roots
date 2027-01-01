// The stage-one test room (scenes/main.tscn + scripts/main.gd).
import { Scene } from './scene.js';
import { TEST_ROOM } from './data/test_room.js';

export class MainScene extends Scene {
  constructor(opts) {
    super(TEST_ROOM, opts);
    this.player.on('died', () => this.hud.showMessage('msg.last_second_r', 999));
    this.dummy.on('damaged', (remaining) => { if (remaining === 0) this.hud.showMessage('msg.target_broken', 2); });
    this.husk.on('defeated', () => { this.hud.focusOn(this.husk); this.hud.showMessage('msg.husk_released_r', 5); });
    this.hud.showMessage('msg.follow_roots', 5);
  }
  physicsProcess() {
    if (this.input.justPressed('restart')) {
      this.player.respawn(); this.dummy.resetTarget(); this.husk.resetEnemy(); this.effects.clearAll(); this.hud.clearFocus();
      this.hud.showMessage('msg.clock_turns', 3);
    }
  }
}
