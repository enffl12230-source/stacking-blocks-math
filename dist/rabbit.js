'use strict';

const rabbitMoves=[[-1,0,'왼쪽'],[1,0,'오른쪽'],[0,-1,'뒤'],[0,1,'앞']];
const rabbitKinds=['위에 한 개','옆에 한 개','두 층 당근 계단'];
let rabbitSet=[], rabbitRound=0, rabbitChecked=false, rabbitHopped=false;

function newRabbitSet(){
  const previousKey='block-festival-last-rabbit';
  let previous=rabbitSet.map(path=>path.join(','));
  try {
    const saved=JSON.parse(localStorage.getItem(previousKey));
    if(Array.isArray(saved))previous=saved;
  } catch { /* Use the current visit's problems when storage is unavailable. */ }
  const choices=[[],[],[]];
  for(let start=0;start<size*size;start++){
    choices[0].push([start]);
    for(const [dx,dy] of rabbitMoves){
      const x=start%size+dx, y=Math.floor(start/size)+dy;
      if(x<0 || x>=size || y<0 || y>=size)continue;
      const path=[start,y*size+x];
      if(dx)choices[1].push(path);
      choices[2].push(path);
    }
  }
  rabbitSet=choices.map((pool,i)=>{
    const fresh=pool.filter(path=>path.join(',')!==previous[i]);
    return fresh[Math.floor(Math.random()*fresh.length)];
  });
  try {localStorage.setItem(previousKey,JSON.stringify(rabbitSet.map(path=>path.join(','))));} catch {}
  rabbitRound=0;startRabbitRound();
}
function rabbitPath(){return rabbitSet[rabbitRound];}
function rabbitBoard(){
  const stacks=emptyBoard();
  stacks[rabbitPath()[0]].push('wood');
  return stacks;
}
function startRabbitRound(){
  Object.assign(state.practice,{stacks:rabbitBoard(),history:[],mode:'add',message:''});
  resetRabbitAnswer();
}
function resetRabbitAnswer(){
  practiceDelivered=false;rabbitChecked=false;rabbitHopped=false;
  document.querySelector('#rabbit-note').textContent='';
  document.querySelector('#rabbit-feedback').textContent='';
}
function hopWord(a,b){
  return rabbitMoves.find(([dx,dy])=>a%size+dx===b%size && Math.floor(a/size)+dy===Math.floor(b/size))[2];
}
function hopPhrase(word){return word+(word==='뒤'?'로':'으로');}
function rabbitClue(){
  if(rabbitRound===0)return '깃발이 꽂힌 나무 위에 한 개 더 쌓아 줘.';
  const [start,next]=rabbitPath();
  const clue='깃발 나무 바로 '+hopWord(start,next)+' 칸에 한 개를 놓아 줘.';
  return rabbitRound===1 ? clue : clue+'\n방금 놓은 나무 위에 한 개 더 쌓아 줘.';
}
function rabbitTarget(cell){
  const [start,next]=rabbitPath();
  if(cell===start)return rabbitRound===0 ? 2 : 1;
  return cell===next ? rabbitRound : 0;
}
function rabbitHint(){
  const stacks=state.practice.stacks;
  if(stacks.some((tower,i)=>tower.length && rabbitTarget(i)===0))return '다른 칸에도 나무가 있어. 문제를 다시 읽고 그 나무를 ‘빼기’로 빼 봐.';
  if(stacks.some((tower,i)=>tower.length>rabbitTarget(i)))return '나무가 더 쌓인 곳이 있어. 한 개씩 세고 ‘빼기’로 빼 봐.';
  if(stacks.every((tower,i)=>tower.length===rabbitTarget(i)))return '';
  if(rabbitRound===0)return '깃발 나무의 윗면을 한 번 톡 눌러 봐.';
  if(stacks[rabbitPath()[1]].length)return '자리는 맞았어! 새로 놓은 나무 위에 한 개 더 쌓아 줘.';
  return '깃발 나무를 짚고, 문제에 나온 쪽으로 한 칸만 가 봐.';
}
function renderRabbit(title,body,action){
  const guide=document.querySelector('#rabbit-guide');
  const guiding=rabbitChecked && rabbitRound===2 && !practiceDelivered;
  guide.hidden=!guiding;
  title.textContent='토끼 문제 '+(rabbitRound+1)+' / 3 · '+rabbitKinds[rabbitRound];
  body.textContent=practiceDelivered?'토끼가 당근을 받았어!':guiding?'토끼가 낮은 나무에서 기다리고 있어.':rabbitClue();
  action.hidden=guiding && !rabbitHopped;
  action.textContent=practiceDelivered?'새 문제로 다시 놀기':guiding?'당근 주기':rabbitChecked?'다음 토끼 문제':'토끼에게 확인받기';
  if(guiding){
    const [start,next]=rabbitPath(), horizontal=Math.floor(start/size)===Math.floor(next/size);
    document.querySelector('#rabbit-prompt').textContent=rabbitHopped?'토끼가 어느 쪽으로 뛰었는지 말해 봐!':'당근까지 어느 쪽으로 한 칸 뛸까?';
    const directions=document.querySelector('#rabbit-directions');
    directions.hidden=rabbitHopped;
    for(const button of directions.querySelectorAll('[data-hop]')){
      const side=button.dataset.hop==='왼쪽' || button.dataset.hop==='오른쪽';
      button.hidden=side!==horizontal;
    }
  }
}
function handleRabbitAction(){
  if(practiceDelivered || (rabbitChecked && rabbitRound<2)){
    if(practiceDelivered)newRabbitSet();else {rabbitRound++;startRabbitRound();}
    setBoardCamera('home');tell('깃발 나무에서 시작해 봐요.');updateBoard();return;
  }
  if(!rabbitChecked){
    const hint=rabbitHint();
    if(hint){document.querySelector('#rabbit-feedback').textContent=hint;return;}
    rabbitChecked=true;
    if(rabbitRound===2)setBoardCamera('home');
    document.querySelector('#rabbit-feedback').textContent=rabbitRound===2?'두 층 계단 완성!':'맞았어! 다음 문제로 가 볼까?';
    updateBoard();return;
  }
  if(rabbitHopped){
    practiceDelivered=true;
    document.querySelector('#rabbit-feedback').textContent='';
    updateBoard();showReward('practice');
  }
}
document.querySelector('#rabbit-directions').addEventListener('click',event=>{
  const button=event.target.closest('[data-hop]');
  if(!button || button.hidden || active!=='practice' || rabbitRound!==2 || !rabbitChecked || rabbitHopped)return;
  const expected=hopWord(...rabbitPath()), note=document.querySelector('#rabbit-note');
  if(button.dataset.hop!==expected){note.textContent='토끼가 있는 칸에서 당근이 있는 칸을 손가락으로 짚어 봐.';return;}
  rabbitHopped=true;
  note.textContent='“'+hopPhrase(expected)+' 한 칸 뛰어!”';
  updateBoard();
});
