'use strict';
const paints = {
  wood: { name: '나무색', top: '#f3d5aa', left: '#d5a36e', right: '#ba8956', edge: '#986b43' },
  red: { name:'빨간색', top:'#ffa08e', left:'#e47864', right:'#c65a4c', edge:'#984534' },
  yellow: { name:'노란색', top:'#ffe894', left:'#f2c952', right:'#d8a63c', edge:'#967226' },
  green: { name:'초록색', top:'#a8dfb0', left:'#74ba85', right:'#52966a', edge:'#356b4d' },
  blue: { name:'파란색', top:'#a0c9fc', left:'#73a6e4', right:'#5487c5', edge:'#3e6091' },
  purple: { name:'보라색', top:'#d6b8ef', left:'#b18dcf', right:'#916eb6', edge:'#695286' }
};
function svgNode(name, attributes = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}
function cube(x, y, color, w, d, h) {
  const p = paints[color];
  const top = y - h / 2, bottom = top + h;
  const group = svgNode('g', { 'stroke-linejoin': 'round' });
  const face = (points, fill, side) => svgNode('polygon', { points, fill, 'data-art-face':side, stroke: p.edge, 'stroke-width': Math.max(.5, w / 65) });
  group.append(
    face([[x-w,top], [x,top+d], [x,bottom+d], [x-w,bottom]], p.left,'left'),
    face([[x,top+d], [x+w,top], [x+w,bottom], [x,bottom+d]], p.right,'right'),
    face([[x,top-d], [x+w,top], [x,top+d], [x-w,top]], p.top,'top')
  );
  if (color === 'wood') {
    const grain = svgNode('path', {
      d: 'M ' + (x-.75*w) + ' ' + (top+.32*h) + ' q ' + (.14*w) + ' 0 ' + (.32*w) + ' ' + (.22*d) + ' t ' + (.24*w) + ' ' + (.16*d),
      fill:'none', 'pointer-events':'none', stroke:p.edge, opacity:'.48', 'stroke-width': Math.max(.7, w/40), 'stroke-linecap':'round'
    });
    group.append(grain);
  }
  return group;
}
function icon(colors) {
  const graphic = svgNode('svg', { viewBox:'0 0 70 55', 'aria-hidden':'true' });
  if (colors.length === 1) graphic.append(cube(35,27,colors[0],21,10,23));
  else {
    graphic.append(cube(23,30,colors[0],13,6.5,15), cube(49,30,colors[1],13,6.5,15), cube(36,36.5,colors[0],13,6.5,15));
    if (colors[2]) graphic.append(cube(36,21.5,colors[2],13,6.5,15));
  }
  return graphic;
}
function decorateHome() {
  document.querySelector('#logo').append(icon(['wood']));
  const image = document.querySelector('#village');
  image.append(svgNode('ellipse', {cx:278, cy:251, rx:192, ry:38, fill:'#c6d9eb'}));
  const towers=[[0,0,3],[1,0,2],[2,0,2],[3,0,3],[0,1,2],[1,1,1],[2,1,1],[3,1,2],
    [0,2,3],[1,2,1],[2,2,1],[3,2,3],[4,3,1],[5,3,1],[-1,3,1]];
  towers.sort((a,b)=>a[0]+a[1]-b[0]-b[1]);
  for(const [col,row,height] of towers){
    const x=253+(col-row)*29, base=175+(col+row)*14;
    for(let n=0;n<height;n++)image.append(cube(x,base-(n+.5)*32,'wood',29,14,32));
  }
}
decorateHome();
