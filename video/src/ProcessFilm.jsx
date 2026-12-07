import React from 'react';
import {AbsoluteFill, Html5Audio, Img, Sequence, staticFile, useCurrentFrame} from 'remotion';
import story from './process-story.json';
import './process-film.css';

export const processFps=24;
export const processSeconds=story.seconds;
const W=704,H=379;
const dimensions={
  'home-before':[1308,867],'home-after':[1267,861],'original-blocks':[864,528],
  'original-grid':[285,417],'original-art':[864,528],'original-art-grid':[285,417],
  'orbit-home':[716,608],'orbit-turn':[716,608],'orbit-side':[716,608],
  'count-old':[731,482],'count-current':[731,482],'count-given':[636,74],
  'count-empty':[636,152],'count-checked':[636,200],'rabbit-old':[947,642],
  'rabbit-start':[947,644],'rabbit-checked':[947,644],
  'art-one':[947,644],'art-side':[947,644],'art-top':[947,644],
};
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
const timecode=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
const position=(left,top,width,height)=>({position:'absolute',left,top,width,height});

// rect is a region of the source screenshot, in its own pixels.
function Crop({name,rect,box=[0,0,W,H],zoom=1,fill}){
  const [iw,ih]=dimensions[name];
  const [rx,ry,rw,rh]=rect??[0,0,iw,ih];
  const [x,y,w,h]=box, scale=Math.min(w/rw,h/rh)*zoom;
  return <div style={{...position(x,y,w,h),overflow:'hidden',background:fill}}>
    <Img src={staticFile('process/'+name+'.png')} style={{...position((w-rw*scale)/2-rx*scale,(h-rh*scale)/2-ry*scale,iw*scale,ih*scale),maxWidth:'none'}}/>
  </div>;
}
function Tag({children,top=13,left=16}){
  return <div className="pf-tag" style={{top,left}}>{children}</div>;
}
function Focus({x,y,width,height,show}){
  return <div className="pf-focus" style={{...position(x,y,width,height),opacity:show}}/>;
}
function changeAt(t,states){
  let i=0;
  for(let j=1;j<states.length;j++)if(t>=states[j][0])i=j;
  return i;
}
function StateShots({t,states,rect,box,zoom,fill}){
  const i=changeAt(t,states), f=i>0?smooth((t-states[i][0])/.28):1;
  return <>{i>0&&f<1&&<Crop name={states[i-1][1]} {...{rect,box,zoom,fill}}/>}
    <div style={{position:'absolute',inset:0,opacity:f}}><Crop name={states[i][1]} {...{rect,box,zoom,fill}}/></div></>;
}
function Homepage({after,t}){
  return <Crop name={after?'home-after':'home-before'} zoom={.94+.045*smooth(t/7)}/>;
}
function HomeDetails({after,t}){
  if(!after)return <>
    <Crop name="home-before" rect={[912,0,388,82]} box={[33,39,638,110]}/>
    <div className="pf-rule" style={{top:167}}/>
    <Crop name="home-before" rect={[65,120,590,242]} box={[25,179,650,171]}/>
  </>;
  const alternatives=t<11.6?[21,503,617,257]:[647,503,609,257];
  return <><div className="pf-photo-band"><span>놀이 마당</span><b>{t<11.6?'토끼와 보물섬':'관찰과 작품'}</b></div>
    <Crop name="home-after" rect={alternatives} box={[18,71,668,284]}/>
  </>;
}
function OldGrid({art}){
  return <>
    <Crop name={art?'original-art':'original-blocks'} rect={[204,189,470,281]} box={[0,0,455,H]} zoom={1.02}/>
    <div className="pf-grid-inset"><span>칸 선택</span><Img src={staticFile('process/'+(art?'original-art-grid':'original-grid')+'.png')}/></div>
    <Tag>미리보기</Tag>
  </>;
}
function Orbit({after,t}){
  if(!after)return <OldGrid/>;
  const states=[[0,'orbit-home'],[7.7,'orbit-turn'],[15.9,'orbit-side'],[19.8,'orbit-home']];
  const detail=['처음 시점','드래그한 뒤','오른쪽에서 본 모양','기본 시점'][changeAt(t,states)];
  return <><StateShots t={t} states={states} rect={[0,2,716,604]} zoom={1}/>
    <Tag>{detail}</Tag></>;
}
function Count({after,t}){
  return <>
    <Crop name={after?'count-current':'count-old'} rect={[112,107,499,374]} box={[0,0,W,222]} fill="#e7efea"/>
    <div className="pf-rule" style={{top:222}}/>
    {after?<StateShots t={t} states={[[0,'count-empty'],[16.1,'count-checked']]} box={[40,231,624,140]}/>
      :<Crop name="count-given" box={[27,256,650,77]}/>}
    <Tag>위에 한 개 더 쌓은 뒤</Tag>
    {!after&&<Focus x={25} y={250} width={654} height={87} show={.8*smooth((t-4)/.8)}/>}
  </>;
}
function Rabbit({after,t}){
  const states=after?[[0,'rabbit-start'],[16.6,'rabbit-checked']]:[[0,'rabbit-old']];
  return <>
    <StateShots t={t} states={states} rect={[201,216,553,374]} box={[0,0,W,295]} fill="#edf3f8"/>
    <div className="pf-clue">{after?(t>=16.6?'확인 뒤에 토끼가 나타나요.':'“깃발 나무 바로 오른쪽 칸에 한 개를 놓아 줘.”'):'첫 문제의 목표 칸에 토끼가 앉아 있어요.'}</div>
  </>;
}
function Art({after,t}){
  if(!after)return <OldGrid art/>;
  const states=[[0,'art-one'],[10.9,'art-side'],[16.8,'art-top']];
  const action=['나무 한 개에서 시작','오른쪽 옆면을 누른 뒤','윗면을 누른 뒤'][changeAt(t,states)];
  return <><StateShots t={t} states={states} rect={[282,171,424,332]} fill="#fbf4e8"/>
    <Tag>{action}</Tag></>;
}
function Review({after,t}){
  if(!after||t<7.05)return <Homepage after={after} t={t}/>;
  return <div className="pf-proof"><div className="pf-proof-head">직접 확인한 결과</div>
    {['개수 입력 후 정답 확인','마우스 드래그로 입체판 회전','옆면과 윗면에 각각 블록 붙이기'].map(s=><div className="pf-proof-row" key={s}><b>✓</b>{s}</div>)}
    <div className="pf-test-result">자동 테스트 <strong>7 / 7</strong> 통과</div></div>;
}
const contents={opening:Homepage,play:HomeDetails,orbit:Orbit,count:Count,rabbit:Rabbit,art:Art,review:Review};
const bg={opening:'#e9ede9',play:'#f9f8f3',orbit:'#eff4f8',count:'#fffefa',rabbit:'#eff4f8',art:'#faf5e9',review:'#e9ede9'};
function Witness({chapter,after,t}){
  const Content=contents[chapter.key];
  return <div className={'pf-witness '+(after?'pf-after':'pf-before')}>
    <div className="pf-strip"><b><i/>{after?'고친 후':'고치기 전'}</b><span>{after?chapter.after:chapter.before}</span></div>
    <div className="pf-viewport" style={{background:bg[chapter.key]}}><Content after={after} t={t}/></div>
  </div>;
}
function Chapter({index}){
  const frame=useCurrentFrame(),t=frame/processFps,c=story.chapters[index];
  const length=(story.chapters[index+1]?.start??story.seconds)-c.start;
  const fromPhotos=['opening','play','review'].includes(c.key);
  return <div className="pf-page">
    <div className="pf-mast"><span className="pf-brand"><i/>쌓기나무 놀이터 <b>/</b> 제작 기록</span><span className="pf-time">{timecode(c.start+t)} <b>/</b> {timecode(story.seconds)}</span></div>
    <div className="pf-kicker"> {String(index+1).padStart(2,'0')} <i/> {c.section}</div>
    <div className="pf-heading">{c.title}</div>
    <div className="pf-origin">{fromPhotos?(c.key==='review'&&t>=7.05?'저장한 화면 · 재검사 결과':'Screenshots 폴더의 실제 화면'):'Git에 저장된 버전에서 다시 캡처'}</div>
    <div className="pf-witnesses"><Witness chapter={c} t={t} after={false}/><Witness chapter={c} t={t} after/></div>
    <div className="pf-notes"><div className="pf-quote"><div className="pf-note-name"><i/>내가 AI에게 한 요청</div><div className="pf-note-value">“{c.request}”</div></div>
      <div className="pf-reason"><div className="pf-note-name"><i/>바꾼 이유</div><div className="pf-note-value">{c.reason}</div></div></div>
    <div className="pf-track">{story.chapters.map((part,i)=><div key={part.key} style={{flex:(story.chapters[i+1]?.start??story.seconds)-part.start}}><i style={{transform:'scaleX('+(i<index?1:i>index?0:clamp(t/length))+')'}}/></div>)}</div>
    {index>0&&frame<7&&<div className="pf-transition" style={{opacity:.66*(1-frame/7)}}/>}
  </div>;
}
export function ProcessFilm(){
  return <AbsoluteFill style={{background:'#f7f4eb'}}><div className="pf-canvas">
    {story.chapters.map((c,i)=><Sequence from={c.start*processFps} key={c.key} layout="none" durationInFrames={((story.chapters[i+1]?.start??story.seconds)-c.start)*processFps}><Chapter index={i}/></Sequence>)}
    </div><Html5Audio src={staticFile('process/narration.wav')}/></AbsoluteFill>;
}
