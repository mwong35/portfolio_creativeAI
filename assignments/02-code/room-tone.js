const $ = id => document.getElementById(id);
const rate = 12000, size = 256, hop = 128, length = rate * 6;
const samples = new Float32Array(length);
let rng = 701;
const tau = Math.PI * 2;
for (let i = 0; i < length; i++) {
  const t = i / rate;
  rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
  const drift = Math.sin(t * 2.7);
  const quietChirp = Math.exp(-((t - 3.8) ** 2) / .083);
  const bell = Math.exp(-((t - 1.3) ** 2) / .19);
  const edge = Math.min(1, t * 15, (6 - t) * 15);
  samples[i] = edge * (.16 * Math.sin(tau * (78 * t + drift * .28)) +
    .061 * Math.sin(tau * (148 * t + drift * .13)) +
    .15 * bell * Math.sin(tau * 520 * t) +
    .018 * quietChirp * Math.sin(tau * (1035 * t + 65 * t * t)) +
    .014 * (rng / 2147483648 - 1));
}
const windowed = Array.from({length:size}, (_, i) => .5 - .5 * Math.cos(tau * i / size));
const cosine = Array.from({length:size/2+1}, (_, k) => Array.from({length:size}, (_, i) => Math.cos(tau * k * i / size)));
const sine = cosine.map((_, k) => Array.from({length:size}, (_, i) => Math.sin(tau * k * i / size)));
const frames = [];
for (let offset = -hop; offset < length; offset += hop) {
  const re = new Float32Array(size/2+1), im = re.slice(), db = re.slice();
  const segment = windowed.map((weight, i) => weight * (samples[offset+i] || 0));
  for (let k=0;k<re.length;k++) {
    for (let i=0;i<size;i++) {
      re[k] += segment[i] * cosine[k][i];
      im[k] -= segment[i] * sine[k][i];
    }
    db[k] = 20 * Math.log10(Math.max(1e-6, Math.hypot(re[k],im[k]) * 4 / size));
  }
  frames.push({offset,re,im,db});
}
const weights = new Float32Array(length);
for (const {offset} of frames) for (let i=0;i<size;i++) {
  const j = offset+i;
  if (j>=0 && j<length) weights[j] += windowed[i] ** 2;
}
function gated(threshold) {
  const out = new Float32Array(length);
  for (const {offset,re,im,db} of frames) {
    for (let k=0;k<re.length;k++) {
      if (db[k] < threshold) continue;
      const factor = (k===0 || k===size/2 ? 1 : 2) / size;
      for (let i=0;i<size;i++) {
        const j = offset+i;
        if (j>=0 && j<length) out[j]+=(re[k]*cosine[k][i]-im[k]*sine[k][i])*factor*windowed[i];
      }
    }
  }
  return out.map((value,i) => value / (weights[i] || 1));
}
const canvas = $('view'), pen = canvas.getContext('2d');
function draw(threshold, data) {
  pen.fillStyle='#181e24';pen.fillRect(0,0,1000,360);
  const bins=64, width=914/frames.length, height=223/bins;
  for (let f=0;f<frames.length;f++) for (let k=0;k<bins;k++) {
    const db=frames[f].db[k], intensity=Math.max(0,Math.min(1,(db+76)/58));
    if (intensity<.03) continue;
    const color=db>=threshold?[231,184,113]:[104,142,165];
    pen.fillStyle='rgba('+color.join(',')+','+intensity+')';
    pen.fillRect(65+f*width,254-k*height,Math.ceil(width),Math.ceil(height));
  }
  pen.fillStyle='#deddd4';pen.font='15px ui-monospace, monospace';
  pen.fillText('3 kHz',8,40);pen.fillText('0 Hz',8,254);pen.fillText('FILTERED',14,303);
  pen.fillStyle='#a9bdc6';pen.fillText('Blue: removed · amber: retained',65,20);
  for(let i=0;i<=6;i++) pen.fillText(i+'s',Math.min(965,65+i*152),345);
  pen.strokeStyle='#e5bf83';pen.beginPath();
  for(let x=0;x<914;x++){
    const y=302-data[Math.floor(x/914*length)]*79;
    if(x===0)pen.moveTo(65+x,y);else pen.lineTo(65+x,y);
  }
  pen.stroke();
}
let filtered, playback, audio, playRequest=0, scheduled=false;
function update() {
  scheduled=false;
  const threshold=$('gate').valueAsNumber;
  filtered=gated(threshold);
  const audible=filtered.some(value=>Math.abs(value)>1e-5);
  $('cutoff').textContent=threshold+' dB';
  $('gate-result').textContent=audible?'Filtered signal ready.':'This cutoff removes the entire signal.';
  draw(threshold, filtered);
}
$('gate').addEventListener('input',()=>{
  if(!scheduled){scheduled=true;requestAnimationFrame(update);}
});
function stopAudio() {
  playRequest++;
  if(playback){playback.stop();playback=null;}
  $('stop').disabled=true;
}
async function play(useFilter) {
  stopAudio();
  const request=playRequest;
  audio ||= new AudioContext();
  await audio.resume();
  if(request!==playRequest) return;
  const source=audio.createBufferSource();
  source.buffer=audio.createBuffer(1,length,rate);
  source.buffer.copyToChannel(useFilter ? gated($('gate').valueAsNumber) : samples,0);
  source.connect(audio.destination);
  playback=source;
  $('stop').disabled=false;
  $('status').textContent=useFilter?'Playing filtered signal.':'Playing original signal.';
  source.onended=()=>{
    if(playback!==source)return;
    playback=null;$('stop').disabled=true;$('status').textContent='Playback finished.';
  };
  source.start();
}
$('original').onclick=()=>play(false);$('filtered').onclick=()=>play(true);
$('stop').onclick=()=>{stopAudio();$('status').textContent='Playback stopped.';};
$('export').onclick=()=>{
  const wave=gated($('gate').valueAsNumber), file=new ArrayBuffer(44+wave.length*2), header=new DataView(file);
  function tag(start,label){[...label].forEach((character,i)=>header.setUint8(start+i,character.charCodeAt(0)));}
  tag(0,'RIFF');header.setUint32(4,file.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');
  header.setUint32(16,16,true);header.setUint16(20,1,true);header.setUint16(22,1,true);
  header.setUint32(24,rate,true);header.setUint32(28,rate*2,true);header.setUint16(32,2,true);header.setUint16(34,16,true);
  tag(36,'data');header.setUint32(40,wave.length*2,true);
  wave.forEach((value,i)=>header.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,value))*32767),true));
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([file],{type:'audio/wav'}));
  link.href=url;link.download='room-tone-filtered.wav';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('status').textContent='Filtered WAV exported.';
};
update();
