const $=id=>document.getElementById(id);
const roof=[
  {name:'Wire',notes:[12,32,60,44,77,29,11,40,51,81,43,26]},
  {name:'Steps',notes:[68,20,49,91,24,47,55,73,22,65,40,57]},
  {name:'Vent',notes:[25,34,41,30,24,57,44,29,62,28,36,70]},
];
const rate=24000, steps=12, beatSeconds=.68, beatSize=Math.round(rate*beatSeconds);
const samples=beatSize*steps;
const rooms=[
  {title:'Dawn · Roof',field:'Wind lifts the overhead wire. Steps barely carry across the tar.',tracks:roof,pitch:1,echo:.045,wet:.09,pans:[.25,.53,.79]},
  {title:'Noon · Stairwell',field:'The landing folds each heel strike back on itself. Listen for the second impact.',levels:[[16,22,15,36,31,23,19,28,22,18,45,29],[84,36,74,28,88,41,79,33,94,38,64,26],[32,29,37,48,51,42,36,31,44,47,34,26]],pitch:1.26,echo:.14,wet:.55,pans:[.72,.31,.58]},
  {title:'Night · Boiler room',field:'The fan swells in long cycles. A wire rattles only when the motor changes speed.',levels:[[22,24,74,18,19,48,24,21,64,19,31,55],[16,11,17,14,29,68,18,11,15,22,53,21],[87,79,66,48,42,59,91,84,61,43,35,69]],pitch:.64,echo:.082,wet:.36,pans:[.80,.62,.22]},
];
for(const room of rooms){
  room.tracks ||= roof.map((track,i)=>({name:track.name,notes:room.levels[i]}));
  room.rule=room.tracks.map(track=>track.notes.map(level=>level>=56));
  room.edit=room.rule.map(row=>row.slice());
  room.all=roof.map(()=>Array(steps).fill(true));
}
let roomIndex=0,mode='edit', audio, source, playbackToken=0, playingFrom=0, playHead=-1;
const buttons=[],roomButtons=[...$('rooms').children];
function selectRoom(n){
  roomIndex=n;roomButtons.forEach((button,i)=>button.setAttribute('aria-pressed',i===n));
  $('location').textContent=rooms[n].field;paint();
}
roomButtons.forEach((button,i)=>button.onclick=()=>{stageChange();selectRoom(i);$('note').textContent=rooms[i].title+' selected.';});

for(let i=0;i<steps;i++){
  const heading=document.createElement('th');
  heading.scope='col';heading.textContent=i+1;$('steps').append(heading);
}
roof.forEach((track,row)=>{
  const tr=document.createElement('tr'), header=document.createElement('th');
  header.scope='row';header.textContent=track.name;tr.append(header);
  buttons[row]=track.notes.map((level,index)=>{
    const cell=document.createElement('td'), button=document.createElement('button');
    button.type='button';button.className='cell';
    button.setAttribute('aria-label',track.name+', moment '+(index+1));
    button.onclick=()=>{
      const room=rooms[roomIndex], level=room.tracks[row].notes[index];
      room.edit[row][index]=!room[mode][row][index];
      mode='edit';
      $('note').textContent=track.name+' · moment '+(index+1)+' · '+level+'% loudness. '+(room.edit[row][index]?'Kept in':'Omitted from')+' your edition.';
      stageChange();
    };
    cell.append(button);tr.append(cell);return button;
  });
  $('score').append(tr);
});
function paint(){
  const score=rooms[roomIndex][mode];
  for(const [key] of Object.entries({edit:0,rule:0,all:0})) $(key).setAttribute('aria-pressed',mode===key);
  buttons.forEach((row,r)=>row.forEach((button,i)=>{
    const kept=score[r][i];
    button.setAttribute('aria-pressed',kept);
    button.classList.toggle('pulse',i===playHead);
    button.textContent=kept?'●':'○';
  }));
}
function stageChange(){
  if(source){
    stop('Score changed. Play again to hear this version.');
  } else {
    playbackToken++;
  }
  paint();
}
for(const [key,label] of [['edit','My edition'],['rule','Loudness edition'],['all','All sounds']]){
  $(key).onclick=()=>{mode=key;$('note').textContent=label+' selected.';stageChange();};
}
function render(room,scores){
  const left=new Float32Array(samples),right=new Float32Array(samples);
  const tau=Math.PI*2, durations=[.45,.22,.62], pans=room.pans;
  room.tracks.forEach((track,row)=>track.notes.forEach((level,beat)=>{
    if(!scores[row][beat])return;
    const duration=durations[row], count=Math.round(duration*rate), amplitude=level/100*.28;
    let noise=(row*1801+beat*197+943)>>>0, filtered=0;
    for(let s=0;s<count;s++){
      const t=s/rate, phase=t*room.pitch;
      noise=(Math.imul(noise,1664525)+1013904223)>>>0;
      filtered=.94*filtered+.06*(noise/2147483648-1);
      const attack=Math.min(1,t/(row===1?.009:.072)), end=Math.max(0,1-t/duration);
      let voice;
      if(row===0){
        const base=308+beat*19;
        voice=.66*Math.sin(tau*(base*phase+11*phase*phase))+.31*Math.sin(tau*base*1.51*phase);
      }else if(row===1){
        voice=.55*Math.sin(tau*(100*phase-45*phase*phase))*Math.exp(-12*t)+.95*filtered;
      }else{
        voice=1.35*filtered+.3*Math.sin(tau*(75+beat*1.9)*phase);
      }
      const value=voice*amplitude*attack*end;
      const i=beat*beatSize+s;
      left[i]+=value*Math.sqrt(1-pans[row]);right[i]+=value*Math.sqrt(pans[row]);
    }
  }));
  const delay=Math.round(room.echo*rate);
  for(let i=delay;i<samples;i++){
    left[i]+=right[i-delay]*room.wet;
    right[i]+=left[i-delay]*room.wet*.86;
  }
  return [left,right];
}
function stop(message){
  playbackToken++;
  if(source){source.stop();source=null;}
  playHead=-1;$('stop').disabled=true;$('status').textContent=message;paint();
}
function walk(){
  const channels=[new Float32Array(samples*rooms.length),new Float32Array(samples*rooms.length)];
  rooms.forEach((room,n)=>render(room,room.edit).forEach((wave,ch)=>channels[ch].set(wave,n*samples)));
  return channels;
}
async function play(whole=false){
  stop('Preparing the score…');
  const token=playbackToken;
  audio ||= new AudioContext();await audio.resume();
  if(token!==playbackToken)return;
  if(whole){mode='edit';selectRoom(0);}
  const room=rooms[roomIndex];
  const wave=whole?walk():render(room,room[mode]),buffer=audio.createBuffer(2,wave[0].length,rate);
  wave.forEach((channel,i)=>buffer.copyToChannel(channel,i));
  const player=audio.createBufferSource();
  source=player;player.buffer=buffer;player.loop=!whole;player.connect(audio.destination);
  playingFrom=audio.currentTime;
  player.onended=()=>{if(source===player){source=null;stop('Walk complete.');}};
  player.start(playingFrom);$('stop').disabled=false;$('status').textContent=whole?'Playing the entire walk.':'Playing. Each loop lasts 8.16 seconds.';
  function follow(){
    if(source!==player)return;
    const step=Math.floor(((audio.currentTime-playingFrom)/beatSeconds)%steps);
    const next=Math.min(2,Math.floor((audio.currentTime-playingFrom)/(beatSeconds*steps)));
    if(whole && next!==roomIndex)selectRoom(next);
    if(step!==playHead){playHead=step;paint();}
    requestAnimationFrame(follow);
  }
  follow();
}
$('play').onclick=()=>play();$('tour').onclick=()=>play(true);$('stop').onclick=()=>stop('Playback stopped.');
function exportWav(whole){
  const room=rooms[roomIndex];
  const [left,right]=whole?walk():render(room,room.edit);
  const samples=left.length;
  const bytes=new ArrayBuffer(44+samples*4),view=new DataView(bytes);
  function tag(offset,word){[...word].forEach((ch,i)=>view.setUint8(offset+i,ch.charCodeAt(0)));}
  tag(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,2,true);
  view.setUint32(24,rate,true);view.setUint32(28,rate*4,true);view.setUint16(32,4,true);view.setUint16(34,16,true);
  tag(36,'data');view.setUint32(40,samples*4,true);
  const pcm=value=>Math.round(Math.max(-1,Math.min(1,value))*32767);
  left.forEach((value,i)=>{view.setInt16(44+i*4,pcm(value),true);view.setInt16(46+i*4,pcm(right[i]),true);});
  const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
  const link=document.createElement('a');link.href=url;link.download=whole?'index-of-small-sounds-walk.wav':'index-of-small-sounds.wav';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('status').textContent=whole?'Three-room walk exported as a stereo WAV.':'My edition exported as a stereo WAV.';
 }
$('save').onclick=()=>exportWav(false);
$('mix').onclick=()=>exportWav(true);
selectRoom(0);
