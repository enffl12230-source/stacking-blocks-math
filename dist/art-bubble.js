'use strict';

// Bubble positions use the decoration's 560 × 380 coordinates at every board size.
let bubbleDrag=null;

function cancelBubbleDrag(){
  if(!bubbleDrag)return;
  const {handle,pointer,timer,origin}=bubbleDrag;
  bubbleDrag=null;
  clearTimeout(timer);
  handle.classList.remove('held');
  handle.setAttribute('transform','translate('+origin.x+' '+origin.y+')');
  if(artBoard.hasPointerCapture(pointer))artBoard.releasePointerCapture(pointer);
}

function bubblePoint(event){
  const {handle,start,origin,bounded}=bubbleDrag;
  const point=localPoint(event,handle.ownerSVGElement);
  return point ? bounded(origin.x+(point.x-start.x),origin.y+(point.y-start.y)) : origin;
}
window.addEventListener('pointermove',event=>{
  if(bubbleDrag?.pointer!==event.pointerId)return;
  if(event.pointerType==='mouse' && !event.buttons){cancelBubbleDrag();return;}
  if(!bubbleDrag.held){
    if(Math.hypot(event.clientX-bubbleDrag.clientX,event.clientY-bubbleDrag.clientY)>8)cancelBubbleDrag();
    return;
  }
  const p=bubblePoint(event);
  bubbleDrag.handle.setAttribute('transform','translate('+p.x+' '+p.y+')');
});
window.addEventListener('pointerup',event=>{
  if(bubbleDrag?.pointer!==event.pointerId)return;
  const {held,commit,origin}=bubbleDrag;
  const p=held ? bubblePoint(event) : origin;
  cancelBubbleDrag();commit(p);
});
window.addEventListener('pointercancel',event=>{
  if(bubbleDrag?.pointer===event.pointerId)cancelBubbleDrag();
});

function makeArtBubble(){
  const chars=Array.from(artStyle.bubble);
  const lines=[chars.slice(0,12).join(''),chars.slice(12).join('')].filter(Boolean);
  const width=Math.max(64,Math.max(...lines.map(line=>Array.from(line).length))*16+28);
  const height=lines.length*20+14;
  function bounded(x,y){
    return {x:Math.max(2,Math.min(558-width,x)),y:Math.max(2,Math.min(368-height,y))};
  }
  const origin=bounded(artStyle.bubbleX,artStyle.bubbleY);
  const handle=svgNode('g',{'data-art-bubble':'',transform:'translate('+origin.x+' '+origin.y+')',
    'pointer-events':'visiblePainted',tabindex:0,role:'group','aria-label':'말풍선 '+artStyle.bubble+'. 방향키로 옮겨요.'});
  handle.append(svgNode('rect',{width,height,rx:12,fill:'#fffaf0',stroke:'#665360','stroke-width':2}),
    svgNode('path',{d:'M22 '+(height-1)+'l3 11 14-11',fill:'#fffaf0',stroke:'#665360','stroke-width':2}));
  lines.forEach((line,i)=>{
    const text=svgNode('text',{x:13,y:22+i*20,'font-size':16,fill:'#303545'});
    text.textContent=line;handle.append(text);
  });

  function commit(position){
    if(position.x===origin.x && position.y===origin.y)return;
    saveUndo();
    artStyle.bubbleX=position.x;artStyle.bubbleY=position.y;
    tell('말풍선을 옮겼어요.');updateBoard();
  }
  handle.addEventListener('pointerdown',event=>{
    event.stopPropagation();
    if(!event.isPrimary || event.button!==0 || drag || orbit || bubbleDrag)return;
    event.preventDefault();
    const start=localPoint(event,handle.ownerSVGElement);
    if(!start)return;
    const press={handle,pointer:event.pointerId,origin,start,bounded,commit,clientX:event.clientX,clientY:event.clientY,held:false};
    bubbleDrag=press;
    artBoard.setPointerCapture(event.pointerId);
    press.timer=setTimeout(()=>{
      press.held=true;handle.classList.add('held');
    },400);
  });
  handle.addEventListener('keydown',event=>{
    event.stopPropagation();
    const delta={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[event.key];
    if(!delta || bubbleDrag)return;
    event.preventDefault();
    commit(bounded(origin.x+delta[0],origin.y+delta[1]));
    artBoard.querySelector('[data-art-bubble]').focus({preventScroll:true});
  });
  return handle;
}
