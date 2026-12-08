import React from 'react';
import {AbsoluteFill, Html5Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import drawings from './drawings.json';
import cues from '../scripts/voice.json';
import './trailer.css';

export const fps = 24;
const ink = '#163e38';
const lime = '#f3d977';
const clamp = (n, min=0, max=1) => Math.min(max,Math.max(min,n));
const ease = x => x*x*(3-2*x);
const ramp = (time,start,duration) => ease(clamp((time-start)/duration));
const place = (left,top,width,height) => ({position:'absolute',left,top,width,height});
function Mark({size=36}) {
  return <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path d="M3 13 20 4l17 9v15l-17 9L3 28Z" fill="#ffd887" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round"/>
    <path d="m3 13 17 9 17-9M20 22v15" stroke="currentColor" strokeWidth="2.4"/>
  </svg>;
}
function Star({x,y,r=12,color=lime,angle=0}) {
  return <svg style={{...place(x,y,r*2,r*2),transform:'rotate('+angle+'deg)'}} viewBox="0 0 32 32">
    <path d="m16 0 3.6 11.8L32 16l-12.4 4.2L16 32l-3.8-11.8L0 16l12.2-4.2Z" fill={color}/>
  </svg>;
}
function Label({children}) {return <div className="label"><i/>{children}</div>;}
function TextBlock({x=64,y=165,tag,children,line}) {
  return <div style={place(x,y,'auto','auto')}><Label>{tag}</Label><h1>{children}</h1>{line && <p className="lead">{line}</p>}</div>;
}
function Picture({html,viewBox='0 0 560 380',style={}}){
  return <svg viewBox={viewBox} style={{display:'block',width:'100%',height:'100%',...style}}
    xmlns="http://www.w3.org/2000/svg" dangerouslySetInnerHTML={{__html:html}}/>;
}
function Chrome({scene,section}) {
  return <div className="mast"><div className="identity"><Mark size={31}/>{scene===0?'초등 2학년 수학':'쌓기나무 놀이터'}</div>
    <div className="section">{section}<div className="progress">{Array.from({length:7},(_,i)=><i key={i} style={{opacity:i<=scene?1:.2}}/>)}</div></div></div>;
}
function Caption({seconds}) {
  const cue=cues.find(([start,end])=>seconds>=start && seconds<end);
  // The opening question is already set in large type beside the blocks.
  if(!cue || cue===cues[0]) return null;
  return <div className="caption"><span>{cue[2]}</span></div>;
}

// A cover illustration. The activity sequences below use the app's own drawings.
function CoverBlocks({t}) {
  const yaw=.69+.62*ramp(t,3.15,3.5), pitch=.46+.06*Math.sin(t*.55);
  const sx=Math.sin(yaw),cx=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const point=([x,y,z])=>[289+83*(x*cx-z*sx),286+83*((x*sx+z*cx)*sp-y*cp)].join(',');
  const blocks=[[-1,0,0],[0,0,0],[1,0,0],[0,1,0],[1,1,0],[1,2,0]];
  const polys=[];
  for (const [i,[x,y,z]] of blocks.entries()){
    const start=.08+i*.31, progress=ramp(t,start,.56);
    if(t<start)continue;
    const lift=(1-progress)*1.4, X=x-1.0,Y=y+lift,Z=z-.5;
    const P=(a,b,c)=>point([X+a,Y+b,Z+c]);
    polys.push({depth:(x*sx+z*cx)*cp+Y*sp,node:
      <g key={i} opacity={.12+.88*progress} stroke="#725433" strokeWidth="1.8" strokeLinejoin="round">
        <polygon points={[P(0,0,1),P(1,0,1),P(1,1,1),P(0,1,1)].join(' ')} fill="#dba05a"/>
        <polygon points={[P(1,0,1),P(1,0,0),P(1,1,0),P(1,1,1)].join(' ')} fill="#ba7844"/>
        <polygon points={[P(0,1,0),P(1,1,0),P(1,1,1),P(0,1,1)].join(' ')} fill="#ffdb9f"/>
        <path d={'M'+P(.14,.42,1)+' Q'+P(.4,.49,1)+' '+P(.69,.42,1)} fill="none" stroke="#a47541"/>
        <path d={'M'+P(1,.74,.19)+' Q'+P(1,.78,.43)+' '+P(1,.73,.65)} fill="none" stroke="#966139"/>
      </g>});
  }
  return <div className="cover-art">
    <div className="sun"/><div className="sun-inner"/>
    <svg viewBox="0 0 540 385" style={place(0,73,552,388)}>
      <ellipse cx="275" cy="310" rx="215" ry="38" fill="none" stroke="#527666" strokeWidth="1.6" strokeDasharray="5 9"/>
      <ellipse cx="265" cy="294" rx="145" ry="18" fill="#be9d5b" opacity=".32"/>
      {polys.sort((a,b)=>a.depth-b.depth).map(s=>s.node)}
    </svg>
    <Star x={75} y={111} r={15}/><Star x={434} y={73} r={20} color="#ffecc1" angle={12}/>
    <Star x={459} y={323} r={9}/><div className="orbit-note">↻ <span>360°</span></div>
  </div>;
}
function Opening({t}) {
  const titleAt=cues[1][0];
  const asking=t<titleAt;
  const opacity=asking ? 1-ramp(t,titleAt-.2,.2) : ramp(t,titleAt,.2);
  return <><div className="opening-grid"/>
    <div style={place(64,158,625,410)}><Label>2학년 학생과 선생님을 위한</Label>
      <div style={{opacity}}>
        {asking ? <h1 className="cover-question">{cues[0][2]}</h1> : <>
          <h1 className="cover-title">쌓기나무<br/><em>놀이터</em></h1>
          <p className="cover-lead">블록이 없는 날에도<br/>화면에서 쌓고 돌려 봐요.</p>
        </>}
      </div>
    </div><CoverBlocks t={t}/></>;
}
function Count({t}) {
  const added=t>=2.95, checked=t>=5.78;
  return <><TextBlock tag="개념 배우기 · 쌓고 세기" line={<>손가락으로 하나씩<br/>짚어 보세요.</>}>위에 하나 더!<br/><em>모두 몇 개?</em></TextBlock>
    <div className="sheet count-sheet"><div className="sheet-head"><span>쌓고 세기</span><span className="small-note">쌓기나무 개념</span></div>
      <div className="count-figure"><div className="guide-ring"/><Picture html={drawings.layers[Number(added)]} viewBox="46 56 268 230"/></div>
      <div className="sum-row"><span>쌓기나무가 모두 몇 개인가요?</span><b className={checked?'answer done':'answer'}>{checked?'3':'?'}</b><span>개</span></div>
      <div className="tap-tag" style={{opacity:1-ramp(t,4.25,.4)}}>＋ 한 개 더 쌓기</div>
      {checked && <div className="tap-tag good">✓ 맞아요!</div>}
    </div></>;
}
function Rabbit({t}) {
  const step=t<1.8?0:t<2.95?1:t<4.08?2:t<6.48?3:4;
  return <><div className="sheet rabbit-sheet"><div className="sheet-head"><span>토끼의 당근 계단</span><span className="small-note">두 층 계단</span></div>
    <div className="rabbit-board"><Picture html={drawings.steps[step]} viewBox="76 100 408 270"/></div>
    <div className="board-answer">{step<3?'깃발 나무 옆에 두 층 계단을 만들어요.':step===3?'당근까지 어느 쪽으로 뛸까?':'오른쪽으로 한 칸!'}</div>
    </div><TextBlock x={724} y={167} tag="연습하기 · 위치와 방향" line={<>당근까지 딱 한 칸이에요.<br/>어느 쪽인지 알려 줄래요?</>}>토끼야,<br/><em>{step===4?'오른쪽으로!':'어디로 뛸까?'}</em></TextBlock></>;
}
function Quest({t}) {
  const hop=ramp(t,3.4,1.4);
  return <><div className="night-stars"/><TextBlock y={159} tag="퀴즈 풀기 · 별빛 보물찾기" line={<>새 모양을 힌트 없이 맞히면<br/>별빛 크레딧을 받아요.</>}>단서를 따라<br/><em>별섬 탐험!</em></TextBlock>
    <div className="console"><div className="console-top"><span><b/> 별빛 보물찾기</span><span className="mono">★ {t>=4.8?'1':'0'} / 5</span></div>
      <div className="map"><Img src={staticFile('quest-map.png')}/><Img className="sprite chest" src={staticFile('quest-chest.png')}/>
        <Img className="sprite rabbit" style={{left:(6+hop*19.8)+'%',bottom:(34+hop*11+Math.sin(hop*Math.PI)*19)+'%'}} src={staticFile('quest-rabbit.png')}/></div>
      <div className="quest-clue"><div className="quest-star">{t<4.8?'✧':'★'}</div><div><small>{t<4.8?'첫 번째 단서':'별을 찾았어요!'}</small><strong>{t<4.8?'깃발 칸에 나무 한 개를 놓아요.':'별빛 크레딧 +1'}</strong></div></div>
    </div></>;
}
function Compare({t}){
  const count=clamp(Math.floor((t-1.20)/.45)+1,0,6);
  const turn=clamp(Math.round((t-4.05)*12),0,32), matched=count===6;
  const current=turn>0?drawings.turn[turn]:null;
  return <><div className="compare-heading"><Label>보고 따라 쌓기</Label><h2>똑같이 쌓았을까? <em>돌려 봐요.</em></h2></div>
    <div className="compare-pair">{[
      ['보고 만들 모양',current||drawings.example],['내가 쌓는 모양',current||drawings.copy[count]]
    ].map(([title,html],i)=><div className={'model-card model-'+i} key={title}>
      <div className="sheet-head"><span><i className="square"/>{title}</span>{i===1 && matched && <span className="match">✓ 완성</span>}</div>
      <div className="model-figure"><Picture html={html} viewBox="59 68 444 304"/></div>
    </div>)}</div><div className="join-badge">{turn>0?'↻':'='}</div>
    </>;
}
function Toy({t}){
  const stage=t<1.4?0:t<2.6?1:t<4.4?2:t<6.15?3:t<7.25?4:5;
  const tools=[['색칠','#ef937c'],['배경','#87bd9d'],['말풍선','#edc877']];
  return <><TextBlock tag="작품 만들기 · 장난감 가게" line={<>아까 모은 크레딧으로<br/>로봇을 꾸며 볼까요?</>}>팔을 붙이니<br/><em>로봇이 됐네!</em></TextBlock>
    <div className="sheet toy-sheet"><div className="sheet-head"><span>내 작품</span><span className="small-note">축제 장난감 가게</span></div>
      <div className="toy-figure"><Picture html={drawings.robot[stage]}/></div>
      <div className="tools">{tools.map(([name,color],i)=><span key={name} style={{background:stage>=3+i?color:'#eeeee5'}}><i/>{name}</span>)}</div>
    </div></>;
}
function End(){
  return <><div className="opening-grid"/><div style={place(70,143,755,430)}><Label>초등학교 2학년 수학</Label>
    <h1 className="end-title">쌓기나무<br/><em>놀이터</em></h1>
    <p className="cover-lead">여러분은 뭘 만들고 싶어요?</p></div>
    <div className="qr-card"><Img src={staticFile('playground-qr.png')}/><div>카메라로 놀이터 열기 <b>↗</b></div></div>
    <Star x={764} y={144} r={16}/><Star x={1133} y={537} r={13} color="#fde6b4"/></>;
}
const scenes=[
  [0,'opening','수학 수업용 웹앱',Opening], [12,'count','개념 배우기',Count],
  [19.125,'practice','놀이 마당',Rabbit], [27,'quest','놀이 마당',Quest],
  [35,'compare','놀이 마당',Compare], [44,'toy','놀이 마당',Toy], [54,'end','놀이터 입장',End],
];
function Scene({index}){
  const frame=useCurrentFrame(), t=frame/fps;
  const [start,theme,section,Content]=scenes[index];
  // A short page wipe links clips while leaving the opening and QR hold unobscured.
  const wipe=index>0 && frame<9 ? interpolate(frame,[0,9],[100,0]) : 0;
  return <div className={'page '+theme}>
    <Content t={t}/><Chrome scene={index} section={section}/><Caption seconds={start+t}/>
    {wipe>0 && <div className="wipe" style={{width:wipe+'%'}}/>}
  </div>;
}
export function Trailer(){
  return <AbsoluteFill style={{background:ink}}>
    <div className="stage">{scenes.map(([start],i)=><Sequence layout="none" key={start} from={start*fps} durationInFrames={((scenes[i+1]?.[0]??60)-start)*fps}><Scene index={i}/></Sequence>)}</div>
    <Html5Audio src={staticFile('trailer.wav')}/>
  </AbsoluteFill>;
}
