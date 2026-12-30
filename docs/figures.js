import {parameters,topics} from './problems.js';

const text=(x,y,s)=>`<text x="${x}" y="${y}" text-anchor="middle" stroke="none" fill="currentColor">${s}</text>`;
const path=d=>`<path d="${d}"/>`;
const dot=(x,y,r=4,solid=true)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${solid?'currentColor':'none'}"/>`;
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const place=(x,y,content,scale=1)=>`<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
const ink=(d,tone='accent',opacity=.28)=>`<path d="${d}" fill="var(--cp-${tone},currentColor)" fill-opacity="${opacity}"/>`;
const book=(tone,i)=>ink(`M0 0h${10+i}v${45+i*3}H0Z`,tone)+path(`M2 7h${6+i}M2 11h${6+i}M2 ${39+i*3}h${6+i}`);
const shelf=(n)=>path('M0 0H112V93H0ZM0 77H112M6 93v6m100-6v6')+
  repeat(n,i=>place(6+i*100/n,77-45-i%3*3,`<g transform="scale(${Math.min(1,7/n)} 1)">${book(['accent','link','warning'][i%3],i%3)}</g>`));
const pile=repeat(4,i=>place(i%2*6,16*i,ink('M60 0H7Q-5 7 7 14H60V0Z',i%2?'warning':'accent')+path('M15 5h45M15 9h45')));
const child=ink('M-18 29Q-17 11 0 12Q17 11 18 29Z','link')+dot(0,0,14,false)+ink('M-14 0Q-16-17 0-15Q17-16 14 1L4-7Q-4 0-14 0Z','text',.68)+dot(-5,2,1)+dot(5,2,1)+path('M-4 7q4 4 8 0');
const openBook=ink('M0 0Q22-11 45 1Q67-11 90 0V56Q68 47 45 60Q22 47 0 56Z','warning')+path('M45 1V60M6 12Q21 5 37 13M6 22Q21 15 37 23M52 13Q66 6 83 12M52 23Q66 16 83 22');
const beads=(left,n,tone)=>repeat(n,i=>place(left+i%10*15,29+Math.floor(i/10)*19,
  `<circle r="6" fill="var(--cp-${tone},currentColor)" fill-opacity=".35"/>`+path('M-4 1Q-2-5 4-2')));
function clock(h,m){
  const hand=(angle,len,width)=>`<path stroke-width="${width}" transform="rotate(${angle})" d="M0 3V-${len}"/>`;
  return dot(0,0,56,false)+repeat(60,i=>handTick(i))+
    repeat(12,i=>text(39*Math.sin(i*Math.PI/6),5-39*Math.cos(i*Math.PI/6),i||12))+
    hand(h*30+m/2,26,4)+hand(6*m,44,2)+dot(0,0,3);
}
const handTick=i=>`<path transform="rotate(${6*i})" d="M0-54v${i%5?2:6}"/>`;
const tree=path('M0 0V-35')+ink('M-5-13C-26-10-25-34-14-36C-18-60 16-60 14-36C27-31 23-8 5-13Z','success',.36)+path('M0-12V-38M0-22L10-30M0-28L-8-35');
const cookie=ink('M-8 0A8 8 0 1 1 8 0A8 8 0 1 1-8 0','warning',.45)+path('M-4-2h2m4 5h2M1-4h2M-4 4h1');
const fruit=(pear)=>ink(pear?'M-12-10Q-11-27 0-26Q11-27 12-10C19 0 37 26 0 28C-37 26-19 0-12-10Z':'M0-17C32-36 38 17 12 27Q0 24-12 27C-38 17-32-36 0-17Z',pear?'warning':'accent',.55)+path('M0-16Q0-29 6-36')+ink('M3-31Q12-47 25-41Q21-27 3-31Z','success',.45);
const dashed=d=>`<path stroke-dasharray="4 4" d="${d}"/>`;
function lineGraph({a,b,c}){
  const u=a+1,v=b+1,w=u+3,z=v+3*(c+1);
  const X=t=>36+252*t/w,Y=t=>137-96*t/z;
  return axis()+path(`M${X(u)} ${Y(v)}L288 41`)+dashed(`M${X(u)} ${Y(v)}H288V41`)+
    dot(X(u),Y(v))+dot(288,41)+text(X(u)-14,Y(v)-14,`(${u}, ${v})`)+text(288,24,`(${w}, ${z})`);
}
function parabola({x,y}){
  const X=t=>32+300*t/(2*x+4),Y=t=>138-110*t/((x+2)**2+y);
  const h=X(x),k=Y(y);
  return axis()+path(`M32 ${Y(x*x+y)}Q${h} ${Y(y-x*(x+2))} ${X(2*x+2)} 28`)+
    dashed(`M${h} ${k}V138`)+dot(h,k)+text(h,k-16,'(p, q)')+text(330,155,'u')+text(15,18,'v');
}
function vectors({x,y}){
  const scale=Math.min(235/x,89/y,7);
  const arrow=(u,v)=>{
    const dx=scale*u,dy=-scale*v;
    return `<g transform="translate(64 50) rotate(${Math.atan2(dy,dx)*180/Math.PI})">${path(`M0 0H${Math.hypot(dx,dy)}l-5 -3m5 3l-5 3`)}</g>`;
  };
  return path('M20 50H344M64 8V151')+arrow(x,3)+arrow(2,-y)+text(82+x*scale,38-3*scale,`(${x}, 3)`)+text(102+2*scale,59+y*scale,`(2, −${y})`);
}
const axis=()=>path('M32 12V138H346M27 19L32 12L37 19M339 133L346 138L339 143')+text(20,151,'O');
const box=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
function plot(xmin,xmax,ymin,ymax){
  const X=t=>32+296*(t-xmin)/(xmax-xmin);
  const Y=v=>135-114*(v-ymin)/(ymax-ymin);
  const line=(fn,start=xmin,end=xmax)=>'M'+Array.from({length:49},(_,i)=>{
    const t=start+(end-start)*i/48;
    return `${X(t).toFixed(2)} ${Y(fn(t)).toFixed(2)}`;
  }).join('L');
  const axes=path(`M20 ${Y(0)}H344m-6-4l6 4-6 4M${X(0)} 145V9m-4 6l4-6 4 6`);
  return {X,Y,line,axes};
}
const accent=content=>`<g stroke="var(--cp-accent,currentColor)" stroke-width="2.6">${content}</g>`;
const arrow=(u,v,y)=>path(`M${u} ${y}H${v}l-7-5m7 5l-7 5`);
function scaleBalance(left,right){
  return ink('M147 137L180 31L213 137Z','link')+path('M43 40H317')+
    [78,282].map((u,i)=>place(u,40,path('M-58 67L0 0L58 67')+
      ink('M-58 67Q0 121 58 67Z',i?'warning':'accent')+text(0,58,i?right:left))).join('')+dot(180,40,6);
}
function sequence(values,step){
  return values.map((v,i)=>place(47+89*i,90,dot(0,0,29,false)+text(0,5,v)+
    (i===3?'':path('M22-26Q45-62 68-26l-8-3m8 3v-9')+text(45,-54,step)))).join('');
}
function branch(label,left,right){
  return path('M180 46L84 98M180 46L276 98')+dot(180,46)+dot(84,98)+dot(276,98)+
    text(180,30,label)+text(84,123,left)+text(276,123,right);
}
function stair(x,y){
  const d=294/y;
  return path('M33 102H327')+repeat(y+1,i=>dot(33+i*d,102,3))+
    accent(repeat(y,i=>path(`M${33+i*d} 98q${d/2} -47 ${d} 0`)))+
    text(33,128,x)+text(327,128,'?')+text(180,36,`한 번에 +2 · ${y}번`);
}
const ticket=(value)=>ink('M-70-32H70V-9Q52 0 70 9V32H-70V9Q-52 0-70-9Z','success')+text(0,5,value);
const strip=(width,tone)=>ink(`M0 0H${width}l-10 15 10 15H0l10-15Z`,tone);
const lamp=ink('M-9 10C-9-1-21-4-21-18A21 21 0 1 1 21-18C21-4 9-1 9 10Z','warning',.55)+
  path('M-9 16H9M-7 22H7M-4 10L-8-15L0-9L8-15L4 10M0-46V-55M-28-41L-36-49M28-41L36-49');
function regular(n,all){
  const p=i=>`${(60*Math.sin(2*Math.PI*i/n)).toFixed(2)} ${(-60*Math.cos(2*Math.PI*i/n)).toFixed(2)}`;
  return path('M'+Array.from({length:n},(_,i)=>p(i)).join('L')+'Z')+
    `<g stroke-width=".75" opacity=".58">${repeat(all?Math.min(3,n):1,i=>repeat(n-3,j=>path(`M${p(i)}L${p((i+j+2)%n)}`)))}</g>`+dot(0,-60);
}
function powers(base,exponents){
  return exponents.map((v,i)=>place(50+i*130,82,ink('M-38 0L0-35L38 0L0 35Z',i===1?'warning':'link')+
    text(-6,9,base[i])+text(12,-6,v)+(i<2?text(65,5,i?'=':'×'):''))).join('');
}
function bars(values,labels){
  const top=Math.max(...values);
  return path('M20 126H340')+values.map((v,i)=>{
    const h=100*v/top;
    return place(180+(i-(values.length-1)/2)*78,126,
      ink(`M-23 0v-${h}h46v${h}Z`,i%2?'accent':'link')+text(0,22,labels[i])+text(0,-h-5,v));
  }).join('');
}
function slopeCubic({a,b,c}){
  const t=c+1, f=z=>(a+2)*z**3-(b+2)*z*z+5*z;
  const d=3*(a+2)*t*t-2*(b+2)*t+5;
  const step=Math.max(.6,t/2), left=t-step,right=t+step;
  const tangent=z=>f(t)+d*(z-t);
  const values=Array.from({length:41},(_,i)=>f(left+step*i/20)).concat(tangent(left),tangent(right));
  const {X,Y,line}=plot(left,right,Math.min(...values),Math.max(...values));
  return path(line(f))+accent(dashed(line(tangent)))+dot(X(t),Y(f(t)))+text(93,22,'곡선과 접선')+text(180,156,`x = ${t}`);
}
function cubicContact({x,y}){
  const {X,Y,line,axes}=plot(-2.15*x,1.8*x,-10*x**3,6*x**3);
  return axes+path(line(t=>t**3))+accent(path(line(t=>3*x*x*t-2*x**3)))+
    dot(X(x),Y(x**3))+dot(X(-2*x),Y(-8*x**3))+text(X(-2*x)+19,Y(-8*x**3)-6,'P')+
    text(X(x)-12,Y(x**3)-13,`t = ${x}`)+text(106,154,`비교할 수 ${y}`);
}
function binomial({x,y}){
  const n=4*x;
  let p=2**(-n);
  const values=Array.from({length:n+1},(_,i)=>{
    const value=p;p*=(n-i)/(i+1);return value;
  });
  const peak=values[n/2];
  return path('M25 127H335')+values.map((v,i)=>path(`M${30+300*i/n} 127v-${100*v/peak}`)).join('')+
    text(30,149,0)+text(330,149,n)+text(180,149,'X')+text(83,28,`배율 × ${y}`);
}
const drawings={
  5:({a,b,c})=>path('M24 109H336')+dot(180,109)+text(180,133,0)+
    path('M300 105Q193-35 68 105l2-12m-2 12l12-4')+text(300,129,b+1)+text(180,23,`왼쪽으로 ${c+11}`)+text(68,130,'?')+text(180,158,`이후 × (−${a+2}), −15`),
  6:({a,b,c})=>scaleBalance(`${a+2}x + ${b+3}`,(a+2)*(c+2)+b+3),
  9:({a,b,c})=>path('M98 39H328M98 39Q120 68 98 104M124 107H328')+
    text(56,71,`x − ${c+1}`)+text(213,70,`x³ + ${a+2}x² − ${b+1}`)+text(263,132,'나머지 ?'),
  10:({a,b,c})=>sequence([a+1,a+b+2,a+2*b+3,'…'],`+${b+1}`)+text(180,147,`첫 ${c+5}개 항의 합`),
  12:slopeCubic,
  17:({x,y})=>stair(x,y),
  20:({x,y})=>{
    const v=x+30-y,base=Math.floor(v/10)*10;
    return path('M30 91H330')+repeat(11,i=>path(`M${30+i*30} 84v14`))+
      text(30,121,base)+text(330,121,base+10)+text(180,121,base+5)+accent(dot(30+30*(v-base),91,5))+
      text(180,44,`${x+30} − ${y} 위치에서 가까운 십의 배수`);
  },
  22:({x,y})=>ink('M38 22H139L125 43Q160 113 126 122H50Q16 113 51 43Z','link')+
    path('M45 42H129M43 48H131')+text(88,89,`${y}개`)+repeat(3,i=>place(196+53*i,53+30*(i%2),
      ink('M-10 0l-13-10v20ZM10 0l13-10v20Z','warning')+dot(0,0,11,false)+path('M-5-9L3 10M2-10L9 5')))+
    text(180,150,`사탕 ${x+50}개 · 봉지에 담고 남는 수 ?`),
  25:({x,y})=>place(93,71,ticket('20,000원'))+place(225,69,ink('M-30 18L3-27H66L34 18Z','accent')+path('M-30 18V31H34L66-14V-27M34 18V31M-10-9H53'))+
    text(93,140,'낸 돈')+text(244,140,`${10*x}원 × ${y}개`),
  26:({x,y})=>ink('M20 53H340V102H20Z','warning')+repeat(33,i=>path(`M${20+10*i} 53v${i%5?11:23}`))+
    text(77,93,`${x} m`)+text(279,93,`${y} cm`)+path('M20 113v9H340v-9')+text(180,147,'전체 ? cm'),
  27:({x,y})=>ink('M74 36L60 15H126L112 36Q182 122 119 128H67Q3 122 74 36Z','warning')+
    path('M67 36H119M68 41H118')+text(93,87,'쌀')+ink('M215 80Q251 26 290 80Z','warning')+
    path('M210 80Q250 155 295 80ZM290 80L337 50')+text(93,151,`${x} kg`)+text(258,151,`덜어 낸 양 ${10*y} g`),
  29:({x,y})=>place(85,38,dot(0,0,10,false)+path('M0 10V52L-18 80M0 52L20 80M-16 48L0 22L19 42'))+
    place(264,41,dot(0,0,10,false)+path('M-3 10L-23 42L-52 64L-76 52M-23 42L5 48L-6 78M-11 24L9 36L24 19M-11 24L-38 16L-48 34M-80 28H-55M-73 38H-58'))+
    text(85,147,`걷기 ${x}분`)+text(255,147,`달리기 ${y}분`),
  37:({x,y})=>[x,y].map((n,j)=>place(17+180*j,39,
    ink(`M0 0H144V${9*Math.floor(n/16)}H0Z`,j?'accent':'link')+
    ink(`M0 ${9*Math.floor(n/16)}h${9*(n%16)}v9H0Z`,j?'accent':'link')+
    repeat(17,i=>path(`M${9*i} 0v45`))+repeat(6,i=>path(`M0 ${9*i}h144`))+text(72,77,`${n}/80`))).join('')+text(180,68,'+'),
  38:({x,y})=>path('M24 80H336')+repeat(y+1,i=>dot(24+312*i/y,80,3))+
    accent(path(`M24 80h${312/y}`))+text(77,42,`한 조각 ${x} cm`)+text(180,123,`같은 길이 ${y}조각`),
  39:({x,y})=>place(23,36,strip(193,'accent'))+place(201,92,strip(131,'link'))+
    text(120,24,`${(x/10).toFixed(1)} m`)+text(268,146,`${y} cm`)+dashed('M216 67V91'),
  40:({x,y})=>branch(`${x+40}의 약수 쌍`,'1부터 '+y+'까지','곱해서 '+(x+40))+text(180,82,'×'),
  42:({x,y})=>[x,y].map((n,i)=>place(87+i*184,71,lamp+text(0,58,`${n}초마다`))).join('')+text(180,156,'동시에 켜진 순간부터'),
  43:({x,y})=>bars([y,35],['첫날','둘째 날'])+text(306,84,'?')+text(306,148,'셋째 날')+text(72,24,`평균 ${x+30}쪽`),
  44:({x,y})=>place(62,75,child,1.5)+place(298,75,child,1.5)+ink('M180 20l9 20 21 2-16 14 5 20-19-11-19 11 5-20-16-14 21-2Z','warning')+
    text(180,105,`스티커 ${3*(x+y)}장`)+text(180,144,`${x}  :  ${y}`),
  45:({x,y})=>place(98,79,ticket(`${x*100}원`))+ink('M194 79L238 33H331V125H238Z','accent')+
    dot(222,79,5,false)+text(278,84,`${y}% 할인`),
  49:({x,y})=>branch('약수 한 개를 만드는 선택',`2의 지수 0 … ${x}`,`3의 지수 0 … ${y}`),
  51:({x,y})=>path('M18 87H342M180 78V96')+dot(42,87)+dot(316,87)+text(180,119,0)+text(42,62,`a = −${x}`)+text(316,62,`b = ${y}`)+text(180,151,'2b − 3a'),
  52:({x,y})=>{
    const {axes,X,Y,line}=plot(0,x*2.2,0,1.1*x*y);
    return axes+accent(path(line(t=>2*x*y/t,2,2.2*x)))+dot(X(2*x),Y(y))+dot(X(2),Y(x*y))+
      text(X(2)+35,26,'(2, ?)')+text(265,Y(y)-14,`(${2*x}, ${y})`);
  },
  53:({x,y})=>place(90,70,regular(x+3,true))+place(270,70,regular(y+4,false))+
    text(90,155,`${x+3}각형 · 일부 표시`)+text(270,155,`${y+4}각형 · 한 꼭짓점`),
  54:({x,y})=>`<ellipse cx="165" cy="37" rx="77" ry="24"/>`+path('M88 37V123A77 24 0 0 0 242 123V37M165 37H242')+
    dashed('M88 123A77 24 0 0 1 242 123')+dot(165,37,2)+text(197,31,x)+text(283,85,`높이 ${y}`),
  55:({x,y})=>powers(['a','a','a'],[`${x}×3`,y,'k']),
  56:({x,y})=>path('M25 85H242M258 85H334')+accent(path('M242 85H25l11-7M25 85l11 7'))+
    dot(250,85,8,false)+text(250,119,'경계 제외')+text(180,39,`${y}t + 1 = ${x*y+1}`),
  57:({x,y})=>{
    const p=2*x+y,q=3*x+2*y,{X,Y,line,axes}=plot(0,q,0,p);
    return axes+path(line(t=>p-t,0,p))+accent(path(line(t=>(q-t)/2)))+dot(X(x),Y(x+y))+
      text(234,24,`u + v = ${p}`)+text(234,46,`u + 2v = ${q}`);
  },
  59:({x,y})=>ink('M25 126H100L46 86Z','link')+ink('M134 126H337L191 18Z','accent')+
    text(64,150,'1')+text(232,150,y)+text(55,70,`넓이 ${x}`)+text(216,101,'?'),
  61:({x,y})=>[x,y].map((v,i)=>place(37+180*i,24,box(0,0,101,101)+accent(path('M0 101L101 0'))+
    text(50,125,v)+text(-16,54,v))).join('')+text(180,80,'+'),
  62:({x,y})=>branch(`두 수의 합 ${x} · 곱 −${y}`,'한 수의 제곱','다른 수의 제곱')+text(180,125,'+'),
  63:({x,y})=>{
    const f=t=>(t-x)*(t-x-y),{X,Y,axes,line}=plot(0,2*x+y,-y*y/3,x*(x+y));
    return axes+path(line(f))+dot(X(x),Y(0))+dot(X(x+y),Y(0))+text(180,160,'두 교점의 t좌표');
  },
  66:({x,y})=>{
    const ticks=[50-x,50-y,50+y,50+x].sort((a,b)=>a-b);
    return path('M18 106H342M180 96V116')+ticks.map((n,i)=>dot(180+3.6*(n-50),i%2?73:92,5)).join('')+
      text(180,33,ticks.join('　·　'))+text(180,135,'평균 50');
  },
  67:({x,y})=>path('M46 82H340M84 12V154M84 82L241 30M84 82L241 134')+dashed('M241 30V134')+
    dot(241,30)+dot(241,134)+text(293,29,`${x}+${y}i`)+text(293,141,`${x}−${y}i`)+text(57,19,'Im')+text(330,102,'Re'),
  68:({x,y})=>path('M20 111H340M45 12Q180 210 315 12')+dot(180,111)+text(180,135,'한 점에서 접함')+text(180,21,`t² − ${2*x}t + ${y} + k`),
  69:({x,y})=>[65,205].map((u,i)=>place(u,31,path('M0 0H-8V96H0M82 0H90V96H82')+
    ink(i?'M2 1H40V95H2Z':'M0 51H82V94H0Z','accent')+
    text(20,31,x)+text(61,31,1)+text(20,79,2)+text(61,79,y))).join('')+text(175,85,'×'),
  72:({x,y})=>[38,178,318].map((u,i)=>dot(u,81,29,false)+text(u,86,['?', 'f(t)',2*(x*(y+1)+y)-1][i])).join('')+
    arrow(70,145,81)+arrow(210,285,81)+text(108,48,`×${x}, +${y}`)+text(248,48,'×2, −1'),
  73:({x,y})=>powers(['4','8','2'],[3*x,y,'3t']),
  74:({x,y})=>branch('log₂ (a²√b)',`a²  ·  log₂ a = ${x}`,`√b  ·  log₂ b = ${y}`),
  76:({x,y})=>bars([x,2*x,4*x,8*x],['1항','2항','3항','4항'])+text(95,22,`합은 ${y-1}항까지`),
  77:({x,y})=>path('M26 140H338M41 153V13M62 123L173 81M187 75L298 33')+
    dot(180,78,7,false)+dashed('M180 85V140M41 78H173')+text(180,159,x)+text(102,48,`t → ${x}`)+text(277,115,`분자에 +${y}t`),
  78:({x,y})=>{
    const {X,Y,line,axes}=plot(0,1.2*x,0,3*x*x+y),d=line(t=>3*t*t+y,0,x);
    return axes+ink(`${d}L${X(x)} 135H32Z`,'link')+text(X(x),155,x)+text(115,30,`f(t) = 3t² + ${y}`);
  },
  79:({x,y})=>place(70,69,fruit(false))+place(142,69,fruit(false))+text(185,74,'+')+
    ink('M223 41H288L279 103H232Z','link')+path('M219 41H292M251 66L270 15H302')+
    text(100,141,`과일 ${x}종 중 2개`)+text(263,141,`음료 ${y}종 중 1개`),
  80:binomial,
  82:({x,y})=>{
    const end=Math.max(x,y)*1.2,h=2*Math.sqrt(x*end);
    const {X,Y,axes}=plot(-end,end,-h,h);
    return axes+path(`M328 21Q32 78 328 135`)+dot(X(x),78)+dot(X(y),Y(2*Math.sqrt(x*y)))+
      dashed(`M${X(y)} ${Y(2*Math.sqrt(x*y))}L${X(x)} 78`)+text(X(x),101,'F')+text(79,32,`v² = ${4*x}u`)+text(93,133,`P의 u = ${y}`);
  },
  83:({x,y})=>path('M27 52H313M27 47V57M313 47V57M27 106H222M27 101V111M222 101V111')+
    accent(path('M222 106H313'))+dashed('M222 52V106M313 52V106')+text(170,34,`Sₙ = n² − ${2*x}n`)+text(120,135,'Sₙ₋₁')+text(269,135,`aₙ > ${2*y}`),
  84:cubicContact,
  85:({x,y})=>{
    const f=t=>t**3-3*x*t*t+y,{X,Y,line,axes}=plot(-x,3*x,Math.min(0,y-4*x**3),y);
    return axes+path(line(f))+dot(X(0),Y(y))+dot(X(2*x),Y(f(2*x)))+text(66,20,`(0, ${y})`)+text(272,108,'극소');
  },
  86:({x,y})=>repeat(3,i=>place(24+58*i,26,box(0,0,46,66)+text(23,40,[1,'…',x][i])))+
    text(213,67,'…')+box(258,26,54,66)+text(285,66,x+y)+text(180,132,`첫 카드 ≤ ${x}　·　되돌려 놓지 않음`),
  88:({x,y})=>{
    const s=Math.min(135/(x+1),60/y);
    return path('M20 79H340M180 10V149')+dot(180,79,s*y,false)+dot(180-x*s,79)+dot(180+x*s,79)+
      text(75,21,`A(−${x}, 0)`)+text(286,21,`B(${x}, 0)`)+text(180,161,`PA² + PB² = ${2*(x*x+y*y)}`);
  },
  89:({x,y})=>{
    const start=100,end=260;
    return path(`M25 22L${start} 108H${end}L335 22M20 133H340`)+dashed(`M${start} 108V133M${end} 108V133`)+
      text(start,153,`−${y}`)+text(end,153,x)+text(180,33,'두 거리의 합');
  },
  1:({a,b,c})=>place(9,15,shelf(7))+place(146,48,pile)+place(293,46,child,1.7)+place(251,79,openBook,.93)+
    text(65,149,`처음 ${125+10*a}권`)+text(180,149,`새 책 ${23+b}권`)+text(293,149,`대출 ${15+c}권`),
  2:({a,b,c})=>repeat(12+a,i=>place(16+i%11*12,15+Math.floor(i/11)*55,ink('M0 9L4 0L8 9V46H0Z','warning',.45)+path('M0 9h8M4 9V40M0 40h8')))+
    repeat(2+c,i=>place(186+i%6*30,35+Math.floor(i/6)*50,child,.74))+
    text(78,149,`${12+a}자루 × ${2+b}상자`)+text(260,149,`${2+c}명에게 나누기`),
  3:({a,b})=>repeat(b+11,i=>`<rect x="${20+320*i/(b+11)}" y="55" width="${320/(b+11)}" height="45" fill="${i<=a?'currentColor':'none'}" fill-opacity=".32"/>`)+text(180,130,`${b+11}등분`),
  4:({a,b,c})=>path('M38 126L100 34H246L320 126ZM100 34V126M100 115H111V126')+text(174,24,a+3)+text(180,148,b+13)+text(128,85,2*(c+2)),
  7:lineGraph,
  8:({a,b})=>path('M74 25V130H294ZM74 117H87V130')+text(52,82,a+3)+text(184,150,b+13),
  11:({a,b,c})=>[a+3,b+2,c+2].map((n,i)=>place(9+i*117,24,shelf(n),.83)+text(56+i*117,139,`${['소설','시집','수필'][i]} ${n}권`)).join(''),
  13:({x,y})=>beads(15,x,'link')+text(180,75,'+')+beads(207,y,'accent')+text(82,141,'오전')+text(274,141,'오후'),
  14:({x,y})=>[x+30,y].map((n,j)=>repeat(n,i=>place(9+j*178+i%10*17,8+Math.floor(i/10)*16,ink('M0 4L5 0H15V11L10 15H0Z',j?'link':'danger',.48)+path('M0 4H10V15M10 4L15 0')))+text(90+j*178,156,`${j?'파란':'빨간'} 블록 ${n}개`)).join(''),
  15:({x,y})=>path('M24 80H336M24 70V90M336 70V90M327 42Q180-23 37 42L48 29M37 42l16 2')+text(24,113,x)+text(336,113,'?')+text(180,52,`−${y}`),
  16:({x,y})=>place(90,19,openBook,2)+ink(`M${98+140*y/(x+40)} 14v42l7-7 7 7V14Z`,'accent',.8)+text(135,105,`${y}쪽`)+text(225,105,'?')+text(180,159,`독서 목표 ${x+40}쪽`),
  18:({x,y})=>dot(88,70,41,false)+dot(265,70,32,false)+text(88,76,'100원')+text(265,76,'10원')+text(88,140,`× ${x}`)+text(265,140,`× ${y}`),
  19:({x,y})=>place(180,67,child,1.45)+text(180,27,'지우')+[-1,1].map((d,i)=>place(180+d*113,75,child)+([x,y][i]>2?text(180+d*64,82,'···'):'')).join('')+text(83,141,`앞에서 ${x}번째`)+text(275,141,`뒤에서 ${y}번째`),
  21:({x,y})=>ink('M90 32L113 11H276L270 32Z','warning')+ink('M90 32H270V122H90Z','warning')+
    repeat(y,i=>place(105+i%9*19,49+Math.floor(i/9)*28,cookie))+text(180,149,`한 상자에 ${y}개씩 · ${x}상자`),
  23:({x,y})=>ink('M127 97V40Q127 24 143 24H281Q300 24 300 41V53L334 62V97Z','warning',.62)+
    repeat(5,i=>box(137+30*i,36,23,24))+path('M287 36V79H266V64M127 84H335M319 68H334')+
    [167,297].map(u=>dot(u,98,15)+`<circle cx="${u}" cy="98" r="7" fill="var(--cp-surface,Canvas)"/>`).join('')+
    repeat(3,i=>place(24+35*i,67,child,.93))+text(60,142,`학생 ${x+50}명`)+text(233,142,`한 대에 ${y}명`),
  24:({x,y})=>repeat(3,i=>place(95+i*24,13+i*8,ink('M0 0H110V86H0Z','link',.5)+path('M13 0V86M30 24H92M30 36H92')))+text(180,147,`공책 ${y}권 · ${100*x*y}원`),
  28:({x,y})=>ink('M54 24H127L142 126H44ZM55 40Q-10 35 49 107','link',.22)+path('M59 62H131M64 80H82M64 95H82M64 110H82')+
    repeat(3,i=>place(190+46*i,40,ink('M10 0H24V15Q34 24 34 32V85H0V32Q0 24 10 15Z','link',.24)+path('M10 8H24M0 40H34M0 64H34')))+text(93,150,`${x} L`)+text(252,150,`한 병 ${y*10} mL`),
  30:({x,y})=>place(87,65,clock(9,x))+place(273,65,clock(10,y))+text(87,148,'출발')+text(273,148,'도착'),
  31:({x,y})=>path('M34 132L197 18L335 132Z')+text(111,119,`${x+20}°`)+text(264,119,`${y+30}°`)+text(195,58,'?'),
  32:({x,y})=>box(66,25,228,102)+text(180,149,`${x} cm`)+text(327,80,`${y} cm`),
  33:({x,y})=>box(120,22,116,116)+box(120,22,44,44)+path('M120 22L164 66M164 22L120 66')+text(180,155,x+30)+text(97,48,y),
  34:({x})=>path('M40 126L150 21L320 126ZM150 21V126M150 115H161V126')+text(182,149,2*x)+text(170,82,'?'),
  35:({x,y})=>path('M25 128L90 26H330L265 128ZM90 26V128M90 116H102V128')+text(146,150,x)+text(112,85,y),
  36:({x,y})=>path('M24 100H336M24 111H336M24 105V117M336 105V117')+
    (x<=8?repeat(x+1,i=>place(24+312*i/x,100,tree,.77)):place(24,100,tree)+place(92,100,tree)+text(180,78,'···')+place(268,100,tree)+place(336,100,tree))+
    text(180,26,`나무 사이 ${y} m`)+text(180,140,`길 전체 ${x*y} m`),
  41:({x,y})=>place(95,75,fruit(false),1.45)+place(265,75,fruit(true),1.45)+text(95,148,`사과 ${x}개`)+text(265,148,`배 ${y}개`),
  46:({x,y})=>ink('M30 38L120 16L235 38L330 16V118L235 140L120 118L30 140Z','success',.16)+path('M120 16V118M235 38V140M36 67Q98 108 169 97T316 92')+
    dashed('M83 67L275 78')+[83,275].map((u,i)=>place(u,67+i*11,ink('M0 0Q-30-35 0-35Q30-35 0 0Z','accent',.6)+dot(0,-23,4,false))).join('')+
    text(180,62,`${x} cm`)+text(180,156,`1 : ${y*100}`),
  47:({x,y})=>box(63,60,180,70)+path('M63 60L120 23H300V93L243 130M243 60L300 23')+text(154,150,x)+text(286,125,y)+text(44,102,5),
  50:({x,y})=>path('M20 80H340M330 73L340 80L330 87')+dot(46,80)+dot(313,80)+text(46,110,`−${x}`)+text(313,110,y)+text(46+267*x/(x+y),56,0),
  58:({x,y})=>axis()+path('M32 31L280 138')+text(78,23,`${2*x*y}`)+text(280,156,2*x),
  60:({x,y})=>ink('M70 50L80 119Q83 143 108 143H252Q277 143 280 119L290 50Z','link',.1)+
    repeat(x+y,i=>dot(100+i%17*10,61+Math.floor(i/17)*17,4,i<x))+text(180,27,`● 빨간 공 ${x}개　○ 흰 공 ${y}개`),
  64:parabola,
  65:({x,y})=>path('M50 143H316M86 100L183 3M86 100H183M171 100V88H183')+
    ink('M183 3L162 143H204ZM166 108H200L170 82H196L175 58H191','link',.22)+place(69,102,child,.8)+path('M43 143V126H88V143')+
    text(121,120,`${x} m`)+text(244,130,`${y} m`)+dashed('M183 100H220V143')+text(133,88,'45°'),
  70:({x,y})=>dot(134,80,65,false)+dot(226,80,65,false)+text(104,85,`A`) +text(258,85,'B')+text(53,22,x+4)+text(307,22,y+4),
  71:({x,y})=>{
    const r=Math.hypot(x,y),u=180-65*x/r,v=81-65*y/r;
    return dot(180,81,65,false)+path(`M${u} ${v}L180 81`)+dot(u,v)+dot(180,81)+text(u-16,v+1,'O')+text(180,105,`(${x}, −${y})`);
  },
  75:({x,y})=>path('M80 138L145 25.42L286 138Z')+text(92,78,x)+text(180,156,y)+text(130,122,'60°'),
  81:vectors,
  87:({x})=>box(118,16,124,124)+path('M180 16L242 78L180 140L118 78ZM149 47H211V109H149ZM180 47L211 78L180 109L149 78Z')+text(180,158,x),
  90:({y})=>axis()+path('M32 138Q170 -92 308 138M170 23V138')+text(308,156,'a')+text(170,156,'p')+text(236,23,`v = ${6*y}t(a − t)`)
};
drawings[48]=({x,y})=>drawings[47]({x,y}).replace('>5</text>','>3</text>');
export const hasFigure=kind=>Object.hasOwn(drawings,kind);
export function figure(kind,n){
  if(!hasFigure(kind))return '';
  const svg=drawings[kind](parameters(kind,n));
  return `<svg class="diagram" role="img" aria-label="${topics[kind-1].title} · 이해를 돕는 그림" viewBox="0 0 360 166" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6">${svg}</svg>`;
}
