// SPDX-License-Identifier: MIT
// Synthesized motor, tire slip and start tones. Created only after a user gesture.
export class RaceAudio {
  constructor(){this.ctx=null;this.enabled=false;this.lastCount=-1;}
  unlock(){
    if(this.ctx){this.ctx.resume();return;}
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    this.ctx=new Audio();const c=this.ctx;
    this.master=c.createGain();this.master.gain.value=this.enabled?.12:0;this.master.connect(c.destination);
    this.motor=c.createOscillator();this.motor.type='sawtooth';this.motor.frequency.value=45;
    this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=650;
    this.motorGain=c.createGain();this.motorGain.gain.value=0;
    this.motor.connect(this.filter);this.filter.connect(this.motorGain);this.motorGain.connect(this.master);this.motor.start();
    const buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const data=buffer.getChannelData(0);let seed=17;
    for(let i=0;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=seed/1073741824-1;}
    this.noise=c.createBufferSource();this.noise.buffer=buffer;this.noise.loop=true;
    const high=c.createBiquadFilter();high.type='highpass';high.frequency.value=1700;
    this.tires=c.createGain();this.tires.gain.value=0;this.noise.connect(high);high.connect(this.tires);this.tires.connect(this.master);this.noise.start();
  }
  toggle(){this.unlock();this.enabled=!this.enabled;if(this.master)this.master.gain.setTargetAtTime(this.enabled?.12:0,this.ctx.currentTime,.03);return this.enabled;}
  tone(frequency,duration=.13){if(!this.ctx||!this.enabled)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.frequency.value=frequency;o.type='sine';g.gain.setValueAtTime(.4,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+duration);o.connect(g);g.connect(this.master);o.start();o.stop(c.currentTime+duration);}
  update(race,active){
    if(!this.ctx)return;const c=this.ctx,p=race.player,speed=Math.hypot(p.vx,p.vy),t=c.currentTime;
    this.motor.frequency.setTargetAtTime(36+(speed%65)*1.1+speed*.25,t,.06);
    this.filter.frequency.setTargetAtTime(400+speed*4,t,.08);
    this.motorGain.gain.setTargetAtTime(active?.22+speed*.001:0,t,.1);
    this.tires.gain.setTargetAtTime(active?Math.min(.25,p.slip*.006):0,t,.05);
    if(race.state==='countdown'&&active){const n=Math.ceil(race.countdown);if(n!==this.lastCount){this.tone(n===1?880:440);this.lastCount=n;}}
  }
}
