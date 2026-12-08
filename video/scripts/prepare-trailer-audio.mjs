import {execFileSync} from 'node:child_process';
import {mkdirSync, renameSync, rmSync, statSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const track = join(root, 'public', 'generated', 'trailer.m4a');
const mix = process.argv[2];
const movie = join(root, 'out', 'stacking-blocks-trailer.mp4');
const trackTime = statSync(track,{throwIfNoEntry:false})?.mtimeMs ?? 0;
const movieTime = statSync(movie,{throwIfNoEntry:false})?.mtimeMs ?? 0;

if (!mix && !trackTime && !movieTime) {
  // A first render without a published movie builds the narration from its cues.
  await import('./trailer-voice.mjs');
} else if (mix || movieTime > trackTime) {
  // A checkout already contains the final AAC track inside its playable trailer.
  const codec = mix ? ['-c:a','aac','-b:a','192k','-ar','48000','-ac','2'] : ['-c:a','copy'];
  mkdirSync(dirname(track), {recursive:true});
  const temp = join(dirname(track), 'trailer-'+process.pid+'.m4a');
  try {
    execFileSync(process.execPath, [join(root,'node_modules/@remotion/cli/remotion-cli.js'),
      'ffmpeg','-y','-v','error','-i',mix || movie,'-map','0:a:0',...codec,'-f','mp4',temp],
      {stdio:'inherit', windowsHide:true});
    renameSync(temp,track);
  } finally {
    rmSync(temp,{force:true});
  }
}
