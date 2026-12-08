// An original, softly plucked waltz with short wooden taps on the block placements.
import {readFileSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const rate = 24000;
const processFilm = process.argv[2]==='process';
const story = processFilm ? JSON.parse(readFileSync(new URL('../src/process-story.json',import.meta.url),'utf8')) : null;
const seconds = story?.seconds ?? 60;
const length = seconds * rate;
const score = new Float32Array(length);
const voice = new Float32Array(length);
const hz = midi => 440 * 2 ** ((midi-69)/12);
function tone(at, note, duration, gain, wood=false) {
  const start = Math.round(at*rate), n = Math.round(duration*rate);
  const step = 2*Math.PI*hz(note)/rate;
  for(let j=0;j<n && start+j<length;j++){
    const t=j/rate;
    const env=Math.min(1,t/.009)*Math.exp(-t/(duration*(wood?.13:.31)))*Math.min(1,(n-j)/(rate*.045));
    score[start+j]+=gain*env*(Math.sin(j*step)+.27*Math.sin(j*step*2.001)+.12*Math.sin(j*step*(wood?3.7:3)));
  }
}
const chords=[[50,57,62,66,69],[47,54,59,62,66],[43,50,59,62,67],[45,52,57,61,64]];
const beat = processFilm ? .67 : .5;
for(let bar=0;bar<Math.ceil(seconds/(beat*3));bar++){
  const chord=chords[bar%4], time=bar*beat*3;
  tone(time,chord[0],.94,.12);
  tone(time+.5,chord[2],.49,.075);
  tone(time+1,chord[3],.47,.066);
  if (bar%2===0) tone(time+.76,chord[4]+12,.66,.05);
  if (bar%4===3) tone(time+1.22,chord[2]+12,.4,.042);
}
for(const time of (processFilm?[14,35,50,57,72,80,97,104,115,121,127]:[1.45,1.85,2.23,2.65,14.95,20.93,22.08,25.60,29.6,30.4,32.9,36.6,37.05,37.5,37.95,38.4,38.85,46.0,47.4,48.7])){
  tone(time,76,.16,.16,true);
}
for(const [t,n] of (processFilm?[[14,78],[14.3,81],[80,74],[80.4,78],[140,74],[140.35,78],[140.7,81]]:[[32.3,81],[32.48,86],[32.72,90],[40.35,78],[40.58,85],[54.0,74],[54.22,78],[54.44,81]])){
  tone(t,n,.83,.13);
}
const cues=story?.voice ?? JSON.parse(readFileSync(new URL('voice.json',import.meta.url),'utf8'));
for(const [i,[at,end]] of cues.entries()){
  const cache=processFilm?'process-voice':'voice';
  const wav=readFileSync(new URL('../.cache/'+cache+'/'+i+'.wav',import.meta.url));
  let pos=12, samples;
  while(pos+8<=wav.length){
    const bytes=wav.readUInt32LE(pos+4);
    if(wav.toString('ascii',pos,pos+4)==='data'){samples=wav.subarray(pos+8,pos+8+bytes);break;}
    pos+=8+bytes+(bytes%2);
  }
  if(!samples) throw Error('Invalid voice file '+i);
  let first=0,last=Math.floor(samples.length/2)-1;
  while(first<last && Math.abs(samples.readInt16LE(first*2))<65) first++;
  while(last>first && Math.abs(samples.readInt16LE(last*2))<65) last--;
  const maxSamples=Math.floor((end-at)*rate);
  if(last-first>maxSamples) throw Error('Narration exceeds available time in cue '+i);
  const start=Math.round(at*rate);
  for(let j=first;j<=last;j++)voice[start+j-first]=samples.readInt16LE(j*2)/32768;
}
const wav=Buffer.alloc(44+length*2);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
wav.write('data',36);wav.writeUInt32LE(length*2,40);
let envelope=0;
const narrationGain = 1.75;
const scoreGain = processFilm ? .60 : .72;
for(let i=0;i<length;i++){
  const t=i/rate;
  envelope=Math.max(envelope*.9998,Math.abs(voice[i]));
  const musicGain=.70-.43*Math.min(1,envelope*10);
  const fade=Math.min(1,t/.2,(seconds-t)/1.2);
  const sample=(voice[i]*narrationGain+score[i]*musicGain*scoreGain)*fade;
  wav.writeInt16LE(Math.round(32767*Math.tanh(sample*1.13)),44+i*2);
}
if (processFilm) {
  writeFileSync(new URL('../public/process/narration.wav',import.meta.url),wav);
} else {
  const mix = fileURLToPath(new URL('../.cache/voice/mix.wav',import.meta.url));
  writeFileSync(mix,wav);
  execFileSync(process.execPath,[fileURLToPath(new URL('./prepare-trailer-audio.mjs',import.meta.url)),mix],{stdio:'inherit'});
}
