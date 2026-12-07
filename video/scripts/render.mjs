import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, renameSync, rmdirSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const cli=join(root,'node_modules','@remotion','cli','remotion-cli.js');
const makingOf=process.argv[2]==='process';
const composition=makingOf?'MakingOf':'PlaygroundTrailer';
const soundtrack=makingOf?'process/narration.wav':'trailer.wav';
const outputName=makingOf?'stacking-blocks-making-of.mp4':'stacking-blocks-trailer.mp4';
const out=join(root,'out');
mkdirSync(out,{recursive:true});
const work=mkdtempSync(join(out,'.render-'));
const video=join(work,'picture.mp4');
const master=join(work,'master.mp4');
function remotion(...args){
  execFileSync(process.execPath,[cli,...args],{cwd:root,stdio:'inherit',windowsHide:true});
}
try {
  remotion('render','src/index.jsx',composition,video,'--muted','--codec=h264','--crf=18','--concurrency=4');
  // Mux directly from the PCM master to preserve the sample-accurate ending.
  remotion('ffmpeg','-v','error','-i',video,'-i',join(root,'public',soundtrack),
    '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','192k',
    '-ar','48000','-ac','2','-movflags','+faststart',master);
  renameSync(master,join(out,outputName));
} finally {
  rmSync(video,{force:true});
  rmSync(master,{force:true});
  rmdirSync(work);
}
