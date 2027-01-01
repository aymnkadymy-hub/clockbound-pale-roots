import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {AudioDirector} from '../audio/director.js';
import {renderSound,SAMPLE_RATE} from '../audio/synth.js';
import {CradleScene} from '../game/scene_cradle.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {FakeContext} from './title_audio_fixture.js';

test('original nonverbal NPC babble is short, bounded, finite, deterministic and not silent',()=>{
  const sound=renderSound('npc_babble');
  assert.ok(sound.length/SAMPLE_RATE<=1.6&&sound.length/SAMPLE_RATE>=1.2);
  let peak=0,power=0;for(const x of sound){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));power+=x*x;}
  assert.ok(peak<=.7001&&power/sound.length>1e-5);
  assert.deepEqual(renderSound('npc_babble'),sound);
});

test('actual soul dialogue babbles once after genuine activation, suppresses overlap and respects mute',()=>{
  mock.timers.enable({apis:['setTimeout']});
  const old=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
  try{
    const audio=new AudioDirector(),scene=new CradleScene(),soul=scene.souls[0];
    audio.attach(scene);audio.start();const ctx=audio.ctx,before=ctx.sources.length;
    function talk(s,w){s.player.setPosition(w.x,w.y-26);s.player.body.onFloor=true;assert.equal(s.interactWith(w),true);}
    talk(scene,soul);assert.equal(ctx.sources.length,before,'no dialogue SFX before user activation even if title music autoplays');
    audio.userActivated=true;ctx.now=.6;talk(scene,soul);
    assert.equal(ctx.sources.length,before+1);const first=ctx.sources.at(-1);
    assert.equal(first.loop,false);assert.ok(first.buffer.length/SAMPLE_RATE<=1.6);assert.ok(first.outputs[0].gain.value<=.40);
    ctx.now=.7;talk(scene,soul);assert.equal(ctx.sources.length,before+1,'no overlapping rapid babble');
    ctx.now=1.3;audio.toggle();talk(scene,soul);assert.equal(ctx.sources.length,before+1,'mute suppresses babble');
    audio.toggle();const secondScene=new CryptsScene();audio.attach(secondScene);ctx.now=2.3;talk(secondScene,secondScene.souls[0]);
    assert.equal(ctx.sources.length,before+2);assert.notEqual(ctx.sources.at(-1).playbackRate.value,first.playbackRate.value,'named souls have subtly distinct pitch');
    audio.stop();
  }finally{globalThis.AudioContext=old;mock.timers.reset();}
});
