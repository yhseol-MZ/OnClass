import {parameters} from './problems.js';

const text=(x,y,s)=>`<text x="${x}" y="${y}" text-anchor="middle" stroke="none" fill="currentColor">${s}</text>`;
const path=d=>`<path d="${d}"/>`;
const dot=(x,y,r=4,solid=true)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${solid?'currentColor':'none'}"/>`;
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const beads=(x,n,solid)=>repeat(n,i=>dot(x+i%10*15,29+Math.floor(i/10)*19,5,solid));
const axis=()=>path('M32 12V138H346M27 19L32 12L37 19M339 133L346 138L339 143')+text(20,151,'O');
const box=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const drawings={
  1:({a,b,c})=>box(8,54,95,48)+text(55,84,`${125+10*a}권`)+path('M103 78H244M235 70L244 78L235 86')+text(173,54,`+${23+b}권`)+text(173,108,`−${15+c}권`)+box(244,54,108,48)+text(298,84,'남은 책'),
  3:({a,b})=>repeat(b+11,i=>`<rect x="${20+320*i/(b+11)}" y="55" width="${320/(b+11)}" height="45" fill="${i<=a?'currentColor':'none'}" fill-opacity=".32"/>`)+text(180,130,`${b+11}등분`),
  4:({a,b,c})=>path('M38 126L100 34H246L320 126ZM100 34V126M100 115H111V126')+text(174,24,a+3)+text(180,148,b+13)+text(128,85,2*(c+2)),
  7:({a,b,c})=>axis()+path('M45 125L302 22M90 107H260V39')+dot(90,107)+dot(260,39)+text(89,94,`(${a+1}, ${b+1})`)+text(282,64,`(${a+4}, ${b+1+3*(c+1)})`),
  8:({a,b})=>path('M74 25V130H294ZM74 117H87V130')+text(52,82,a+3)+text(184,150,b+13),
  13:({x,y})=>beads(15,x,true)+text(180,75,'+')+beads(207,y,false)+text(82,141,'오전')+text(274,141,'오후'),
  14:({x,y})=>box(40,26,280,32)+box(40,88,280*y/(x+30),32)+text(180,48,`${x+30}개`)+text(40+140*y/(x+30),143,`${y}개`),
  15:({x,y})=>box(20,60,320,50)+path(`M${20+320*x/(x+y)} 60V110`)+text(20+160*x/(x+y),92,x)+text(340-160*y/(x+y),92,y)+text(180,42,'전체 ?'),
  16:({x,y})=>box(20,60,320,50)+path(`M${20+320*y/(x+40)} 60V110`)+text(20+160*y/(x+40),92,y)+text(340-160*(x+40-y)/(x+40),92,'?')+text(180,42,`목표 ${x+40}쪽`),
  18:({x,y})=>dot(88,70,41,false)+dot(265,70,32,false)+text(88,76,'100원')+text(265,76,'10원')+text(88,140,`× ${x}`)+text(265,140,`× ${y}`),
  19:({x,y})=>path('M22 80H338M22 80L33 72M22 80L33 88M338 80L327 72M338 80L327 88')+dot(180,80,7)+text(180,56,'지우')+text(89,108,`앞에서 ${x}번째`)+text(276,108,`뒤에서 ${y}번째`),
  31:({x,y})=>path('M34 132L197 18L335 132Z')+text(111,119,`${x+20}°`)+text(264,119,`${y+30}°`)+text(195,58,'?'),
  32:({x,y})=>box(66,25,228,102)+text(180,149,`${x} cm`)+text(327,80,`${y} cm`),
  33:({x,y})=>box(120,22,116,116)+box(120,22,44,44)+path('M120 22L164 66M164 22L120 66')+text(180,155,x+30)+text(97,48,y),
  34:({x})=>path('M40 126L150 21L320 126ZM150 21V126M150 115H161V126')+text(182,149,2*x)+text(170,82,'?'),
  35:({x,y})=>path('M25 128L90 26H330L265 128ZM90 26V128M90 116H102V128')+text(146,150,x)+text(112,85,y),
  47:({x,y})=>box(63,60,180,70)+path('M63 60L120 23H300V93L243 130M243 60L300 23')+text(154,150,x)+text(286,125,y)+text(44,102,5),
  50:({x,y})=>path('M20 80H340M330 73L340 80L330 87')+dot(46,80)+dot(313,80)+text(46,110,`−${x}`)+text(313,110,y)+text(46+267*x/(x+y),56,0),
  58:({x,y})=>axis()+path('M32 31L280 138')+text(78,23,`${2*x*y}`)+text(280,156,2*x),
  64:({x,y})=>axis()+path('M60 15Q180 205 300 15')+dot(180,110)+text(180,92,'(p, q)')+text(180,155,`u² − ${2*x}u + ${x*x+y}`),
  65:({x,y})=>path('M40 138H290V16L196 110H290M278 110V98H290')+text(247,130,`${x} m`)+text(318,134,`${y} m`)+text(254,99,'45°'),
  70:({x,y})=>dot(134,80,65,false)+dot(226,80,65,false)+text(104,85,`A`) +text(258,85,'B')+text(53,22,x+4)+text(307,22,y+4),
  71:({x,y})=>dot(180,80,66,false)+path('M133.33 33.33L180 80')+dot(180,80)+text(110,28,'O')+text(180,101,`(${x}, −${y})`),
  75:({x,y})=>path('M80 138L145 25.42L286 138Z')+text(92,78,x)+text(180,156,y)+text(130,122,'60°'),
  81:({x,y})=>path('M30 80H330M104 10V150M104 80L240 28M228 26L240 28L233 39M104 80L159 129M146 129L159 129L158 117')+text(272,30,`(${x}, 3)`)+text(205,142,`(2, −${y})`),
  87:({x})=>box(118,16,124,124)+path('M180 16L242 78L180 140L118 78ZM149 47H211V109H149ZM180 47L211 78L180 109L149 78Z')+text(180,158,x),
  90:({y})=>axis()+path('M32 138Q170 -92 308 138M170 23V138')+text(308,156,'a')+text(170,156,'p')+text(236,23,`v = ${6*y}t(a − t)`)
};
drawings[48]=({x,y})=>drawings[47]({x,y}).replace('>5</text>','>3</text>');
export const hasFigure=kind=>Object.hasOwn(drawings,kind);
export function figure(kind,n){
  if(!hasFigure(kind))return '';
  const svg=drawings[kind](parameters(kind,n));
  return `<svg class="diagram" role="img" aria-label="문제 보조 그림 · 실제 비율과 다를 수 있습니다" viewBox="0 0 360 166" fill="none" stroke="currentColor" stroke-width="1.6">${svg}</svg>`;
}
