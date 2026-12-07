// The stock F1 voice runs locally. Model and runtime downloads are cached outside the render assets.
import {execFileSync} from 'node:child_process';
import {createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const cache = join(root, '.cache', 'supertonic-3');
const processFilm = process.argv.includes('--process');
const clips = join(root, '.cache', processFilm ? 'process-voice' : 'voice');
const modelUrl = 'https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323/';
const sourceUrl = 'https://raw.githubusercontent.com/supertone-oss-archive/supertonic/1e9799e964ea4c0dad7cde993b65c3c813a7b373/';
const files = ['duration_predictor.onnx', 'text_encoder.onnx', 'vector_estimator.onnx', 'vocoder.onnx', 'tts.json', 'unicode_indexer.json'];
mkdirSync(clips, {recursive: true});

async function download(url, destination) {
  if (existsSync(destination)) return;
  mkdirSync(dirname(destination), {recursive: true});
  const part = destination + '.' + process.pid + '.part';
  try {
    const result = await fetch(url);
    if (!result.ok) throw Error(result.status + ' while downloading ' + destination);
    await pipeline(Readable.fromWeb(result.body), createWriteStream(part));
    renameSync(part, destination);
  } finally {
    rmSync(part, {force: true});
  }
}

await Promise.all([
  ...files.map(f => download(modelUrl + 'onnx/' + f, join(cache, 'onnx', f))),
  download(modelUrl + 'voice_styles/F1.json', join(cache, 'F1.json')),
  download(modelUrl + 'LICENSE', join(cache, 'MODEL-LICENSE')),
  download(sourceUrl + 'nodejs/helper.js', join(cache, 'helper.mjs')),
  download(sourceUrl + 'LICENSE', join(cache, 'CODE-LICENSE')),
]);
if (!existsSync(join(cache, 'node_modules/onnxruntime-node/package.json'))) {
  execFileSync(process.execPath, [process.env.npm_execpath, 'install', '--prefix', cache,
    '--no-save', '--ignore-scripts', '--no-audit', '--no-fund', 'onnxruntime-node@1.22.0'], {stdio:'inherit'});
}
const {loadTextToSpeech, loadVoiceStyle, writeWavFile} = await import(pathToFileURL(join(cache, 'helper.mjs')));
const tts = await loadTextToSpeech(join(cache, 'onnx'));
const style = loadVoiceStyle([join(cache, 'F1.json')]);
const cues = processFilm
  ? JSON.parse(readFileSync(join(root, 'src/process-story.json'), 'utf8')).voice
  : JSON.parse(readFileSync(join(root, 'scripts/voice.json'), 'utf8'));
const cli = join(root, 'node_modules/@remotion/cli/remotion-cli.js');
for (const [i, [start, end, caption, spoken]] of cues.entries()) {
  const phrase = spoken ?? caption;
  const available = end - start;
  let speed = 1;
  let result = await tts.call(phrase, 'ko', style, 8, speed);
  if (result.duration[0] > available) {
    speed = result.duration[0] / (available - .07);
    if (speed > 1.2) throw Error('Give cue '+i+' more time or shorten the sentence.');
    result = await tts.call(phrase, 'ko', style, 8, speed);
  }
  const raw = join(clips, i + '-native.wav');
  writeWavFile(raw, result.wav.slice(0, Math.ceil(tts.sampleRate * result.duration[0])), tts.sampleRate);
  execFileSync(process.execPath, [cli,'ffmpeg','-y','-v','error','-i',raw,'-ar','24000','-ac','1',
    '-c:a','pcm_s16le',join(clips,i+'.wav')], {windowsHide:true});
  console.log('Cue '+i+' | '+result.duration[0].toFixed(2)+'s | '+speed.toFixed(2)+'x');
}
const mixArgs = [join(root, 'scripts/sound.mjs')];
if (processFilm) mixArgs.push('process');
execFileSync(process.execPath, mixArgs, {stdio:'inherit'});
