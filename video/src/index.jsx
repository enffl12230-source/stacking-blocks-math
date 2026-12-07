import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Trailer, fps} from './Trailer';
import {ProcessFilm,processFps,processSeconds} from './ProcessFilm';

function Root() {
  return <>
    <Composition id="PlaygroundTrailer" component={Trailer} width={1920} height={1080} fps={fps} durationInFrames={fps*60}/>
    <Composition id="MakingOf" component={ProcessFilm} width={1920} height={1080} fps={processFps} durationInFrames={processFps*processSeconds}/>
  </>;
}
registerRoot(Root);
