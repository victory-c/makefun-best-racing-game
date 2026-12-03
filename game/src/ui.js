// SPDX-License-Identifier: MIT
import {standings} from './physics.js';
export const $=id=>document.getElementById(id);
export function timeLabel(seconds){if(!Number.isFinite(seconds))return '—';const m=Math.floor(seconds/60),s=(seconds%60).toFixed(2).padStart(5,'0');return `${String(m).padStart(2,'0')}:${s}`;}
export function show(id,yes){$(id).classList.toggle('hidden',!yes);}
export function updateHUD(race){
  const p=race.player,rank=standings(race);
  $('position').innerHTML=`${rank.indexOf(p)+1}<span>/6</span>`;
  $('lap').innerHTML=`${Math.min(p.lap+1,3)}<span>/3</span>`;
  $('timer').textContent=timeLabel(race.elapsed);$('best').textContent=timeLabel(race.bestLap);
  $('speed').textContent=String(Math.round(Math.hypot(p.vx,p.vy)*1.15)).padStart(3,'0');
  $('boost').style.width=`${p.boost*100}%`;
  $('raceboard').innerHTML='<small>RUNNING ORDER / 06</small>'+rank.map((c,i)=>`<div class="${c.id===0?'you':''}"><span>${i+1} &nbsp; ${c.name}</span><small>${c.finished?'FIN':c.id===0?'07':String(11+c.id)}</small></div>`).join('');
  $('announcement').textContent=race.state==='countdown'?(race.countdown>3?'':String(Math.ceil(race.countdown))):race.elapsed<.9?'GO':race.messageTime>0&&race.message.includes('LAP')?race.message:'';
  $('drift').textContent=p.drift>.2?`SLIDING ${p.drift.toFixed(1)}s / +${Math.round(p.driftBank*100)} BOOST`:race.messageTime>0&&!race.message.includes('LAP')?race.message:p.drafting?'SLIPSTREAM / BOOST CHARGING':'';
}
export function showResults(race,onAgain,onGarage){
  const rank=standings(race),place=rank.indexOf(race.player)+1;
  let previous=Infinity;try{previous=Number(localStorage.getItem(`saltshift-best-${race.track.index}-${race.player.spec.name}`))||Infinity;if(race.elapsed<previous)localStorage.setItem(`saltshift-best-${race.track.index}-${race.player.spec.name}`,String(race.elapsed));}catch{}
  const headline=place===1?'COAST<br><em>CONQUERED.</em>':'TIDE<br><em>TURNED.</em>';
  $('results').innerHTML=`<div class="eyebrow">CHECKERED FLAG / ${race.track.name}</div><h1>${headline}</h1><div class="result-stats"><span>RACE ${timeLabel(race.elapsed)}</span><span>BEST LAP ${timeLabel(race.bestLap)}</span><span>${race.player.driftTotal.toFixed(1)}s SLIDING</span></div><div class="result-table">${rank.map((c,i)=>`<div class="${c.id===0?'you':''}"><span>0${i+1}</span><b>${c.name}</b><span>${c.finished?timeLabel(c.finishTime):'+'+Math.max(0,Math.round((race.player.progress-c.progress)/race.track.length*100))+'% COURSE'}</span></div>`).join('')}</div><p>${race.elapsed<previous?'PERSONAL BEST. The coast remembers.':`Personal best: ${timeLabel(previous)}. Find your next tenth.`}</p><button id="again" class="primary">RACE AGAIN ↗</button><button id="garage" class="secondary">CHANGE CIRCUIT / CAR</button>`;
  show('results',true);$('again').onclick=onAgain;$('garage').onclick=onGarage;
}
