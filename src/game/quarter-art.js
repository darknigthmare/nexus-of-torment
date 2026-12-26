(function () {
  'use strict';
  const NT=window.NT, black='#100e10', steel='#2a1e21', bronze='#876347', gold='#d5a562';
  const red='#c13d31', ember='#f67240', bone='#f6deab', dry='#672827', clear='none';
  const repeat=(n,cb)=>Array.from({length:n},(_,i)=>cb(i)).join('');
  const g=(t,body,alpha=1)=>`<g transform="${t}" opacity="${alpha}">${body}</g>`;
  const path=(d,fill=clear,stroke=gold,w=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const line=(d,col=gold,w=1)=>path(d,clear,col,w);
  const rect=(x,y,w,h,f=steel,s=gold)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${s}"/>`;
  const disc=(x,y,r,f=black,s=gold,w=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const mirror=cb=>cb()+g('scale(-1 1)',cb());
  const ticks=(r,n,col)=>repeat(n,i=>g(`rotate(${360*i/n})`,line(`M0 ${-r}v${i%5===0?12:5}`,col,i%5===0?2:1)));
  function dial(x,y,r){
    return g(`translate(${x} ${y}) scale(${r/80})`,
      disc(0,0,80,black,gold,3)+disc(0,0,75,steel,bronze)+ticks(72,60,bone)+
      disc(0,0,56,black,bronze)+disc(0,0,50,clear,dry)+
      line('M-16 -46L0 0L42 -19',bone,4)+path('M-9 22L5 -12L36 -69L11 -11Z',red,ember)+
      disc(0,0,7,gold,black,2)+disc(0,0,2,black,black));
  }
  function cable(d,w=8){
    return line(d,black,w+4)+line(d,bronze,w)+line(d,steel,w*.6)+
      `<path d="${d}" fill="none" stroke="${gold}" stroke-width="${w}" stroke-dasharray="1 5"/>`;
  }
  function figure(x,y,s){
    return g(`translate(${x} ${y}) scale(${s})`,
      disc(0,-39,4,black,bronze)+path('M-10 -25L-7 -33L1 -35L7 -32L12 -14L8 -14L5 -22L8 -8L5 -7L6 0H2L-1 -12L-4 0H-8L-6 -8H-10L-6 -23L-11 -15L-13 -16Z',black,bronze)+
      line('M-7 -32L-2 -31L4 -34M-6 -27L-8 -14M7 -28L8 -23',bone,1.2));
  }
  function hook(x,y,s){
    return g(`translate(${x} ${y}) scale(${s})`,cable('M0 -320V-6')+
      path('M-7 0H7V12Q32 37 8 56C-11 71 -37 47 -22 27L-17 18L-18 33C-18 58 13 52 8 36Q5 29 -6 21Z',steel,gold,2)+
      line('M10 22Q27 48 4 55M-12 47Q-22 41 -20 34',bone,1.7)+
      disc(0,1,9,black,gold,3)+disc(0,1,4,red,dry));
  }
  function rails(){
    return repeat(17,i=>line(`M0 50L${(i-8)*76} 180`,i%3?bronze:gold,.8))+
      repeat(12,i=>line(`M-320 ${53+i*i}h640`,bronze,i<5?.8:1.6));
  }
  function chapel(){
    const arch=mirror(()=>repeat(6,i=>g(`translate(${90+i*40} 0)`,
      path('M0 90V-43Q-3 -94 -73 -148Q0 -112 16 -62V90Z',black,bronze)+
      line('M5 70V-55Q-5 -104 -73 -148M16 -24H2M16 -18H2',gold,1.5)+
      path('M22 29V-46L28 -69L34 -46V26Z',dry,red))));
    return arch+mirror(()=>cable('M241 -183Q197 -36 38 14',5)+
      path('M-3 -139C81 -102 105 -46 41 -12Q6 10 54 68L29 69Q-5 28 15 -2C80 -66 30 -96 -3 -139Z',dry,red,2)+
      line('M4 -128Q79 -69 27 -12Q-5 17 42 58',ember,1.5)+
      path('M57 92L68 42H132L143 92Z',black,gold,2)+rect(55,35,90,9,steel,bone)+
      repeat(5,i=>line(`M${73+i*12} 39V${[20,16,5,21,9][i]}`,ember,3))+
      line('M72 85H128M83 47L75 79M116 47L124 79',gold,2))+
      disc(0,-60,32,black,bone,2)+ticksAt(0,-60,29)+path('M0 -84L8 -55L0 -36L-8 -55Z',red,bone,1.5)+figure(-12,89,1.06);
  }
  function ticksAt(x,y,r){return g(`translate(${x} ${y})`,ticks(r,30,gold));}
  function works(){
    return mirror(()=>cable('M160 -209Q86 -66 71 -118',10)+
      rect(158,-171,40,248,black,bronze)+repeat(9,i=>rect(163,-143+i*22,30,8,steel,bronze))+
      path('M70 -170H151L135 -56H83Z',steel,gold,2)+rect(88,-62,40,32,black,bone)+
      path('M61 -30H155L165 7H51Z',black,gold,2)+rect(51,7,114,5,red,ember))+
      line('M0 -189V51',red,19)+line('M0 -170V43',bone,5)+
      path('M-50 24H50L39 66H-39Z',black,bronze,3)+rect(-49,24,98,8,ember,bone)+
      repeat(18,i=>line(`M${i*5-44} 22l${i-8} ${-5-(i*17)%29}`,ember,1.7))+
      g('rotate(-9)',rect(-350,64,700,34,black,gold)+repeat(25,i=>disc(i*28-336,81,12,steel,bronze,2)+disc(i*28-336,81,3,gold))+
        repeat(4,i=>g(`translate(${i*130-210} 6)`,rect(-32,-2,64,60,steel,gold)+line('M-30 0L30 56M30 0L-30 56',bronze,5)+rect(-12,18,24,15,black,bone))));
  }
  function gallery(){
    return repeat(25,i=>rect(i*27-324,-127,24,170,black,bronze)+
      repeat(4,j=>rect(i*27-319,-117+j*42,13,5,j===i%4?red:steel,bronze)))+
      path('M-340 64L-91 45L165 -60H340V-42H165L-91 71L-340 99Z',black,gold,2)+
      line('M-340 34L-91 15L165 -90H340M-340 47L-91 28L165 -77H340',bronze,3)+
      repeat(13,i=>line(`M${-85+i*20} ${14-i*8.15}v30`,bronze,2))+
      figure(74,-23,.9)+hook(-195,-76,1.76)+hook(-61,-44,1)+hook(27,-124,1.25)+hook(165,-24,1.93)+
      cable('M-337 -173Q-145 -121 38 -167Q267 -73 342 -111',9);
  }
  function heart(){
    return mirror(()=>repeat(5,i=>g(`rotate(${i*18+10})`,rect(-8,-216,16,104,steel,bronze)+rect(-11,-127,22,17,black,gold))))+
      repeat(4,i=>`<circle r="${145-i*24}" fill="none" stroke="${[bronze,gold,dry,ember][i]}" stroke-width="${[9,4,18,3][i]}" stroke-dasharray="${60-i*4} ${7+i*2}" transform="rotate(${i*32})"/>`)+
      ticks(134,90,bone)+mirror(()=>cable('M238 -176Q243 -24 43 15',7)+
        path('M0 -60Q40 -66 48 -22Q56 24 0 64Z',dry,red,2)+
        line('M0 42C40 6 46 -25 17 -38L11 -60M14 30L23 14L21 -10L31 -20',ember,1.8))+
      path('M0 -77L8 -18L0 41L-8 -18Z',bone,ember,2)+
      path('M-20 52H20L123 185H-123Z',black,gold,2)+
      repeat(12,i=>line(`M${-21-i*i*.76} ${54+i*i}h${42+i*i*1.52}`,bronze,1.5))+figure(0,106,1.3);
  }
  function foreman(){
    return mirror(()=>cable('M128 162Q77 23 107 -79Q16 -199 5 -72',14)+
      path('M39 67L77 11L92 -81L121 -107L162 -54L199 44L169 125Z',black,bronze,3)+
      repeat(5,i=>g(`translate(${102+i*14} ${-56+i*16}) rotate(-28)`,rect(0,0,19,80,steel,gold)+line('M4 3V70',bone,1.5)))+
      path('M18 45L87 12L138 156H12Z',steel,gold,2)+
      repeat(6,i=>line(`M${49+i*9} ${47+i*12}L11 ${82+i*13}`,bronze,5))+
      rect(62,-94,14,106,black,gold)+disc(69,-93,15,steel,gold,2)+disc(69,-93,5,red,bone))+
      path('M-55 -77L-34 -107H34L55 -77L48 6L23 43H-23L-48 6Z',black,gold,3)+
      path('M-45 -63L0 -51L45 -63L37 -43L0 -27L-37 -43Z',red,ember,2)+
      line('M-40 -58L-8 -45M40 -58L8 -45',bone,3)+
      repeat(7,i=>line(`M${i*11-33} -29L${i*8-24} 23`,bronze,6))+
      path('M-68 -72L-46 -111L-17 -126H17L46 -111L68 -72Z',steel,gold,2)+
      rect(-67,-81,134,9,black,bone)+disc(0,-102,11,black,gold,2)+disc(0,-102,5,ember,bone)+
      disc(0,12,29,steel,gold,3)+disc(0,12,21,black,bronze,4)+disc(0,12,14,red,ember,3)+disc(0,12,7,bone)+
      path('M-68 114L-51 176H51L68 114Z',black,gold,2)+rect(-68,104,136,13,ember,bone)+
      repeat(9,i=>line(`M${i*14-56} 106v${-6-i*13%36}`,ember,2));
  }
  function clock(){
    return disc(0,-9,127,black,bronze,6)+ticksAt(0,-9,119)+
      mirror(()=>cable('M10 -161Q130 -153 125 -69',9)+
        repeat(2,i=>g(`translate(${97+45*i} ${-62-i*45})`,
          rect(-6,-146,12,186,black,bronze)+rect(-15,0,30,95,steel,gold)+
          rect(-19,18,38,10,black,bone)+rect(-19,70,38,10,black,bone)+
          path('M-7 96H7V161L0 191L-7 161Z',bronze,bone,2)+line('M0 97V175',ember,4)))+
        path('M0 13H78L58 164H0Z',black,bronze,2)+
        repeat(5,i=>line(`M${16*i+5} 28L${12*i+4} 151`,i%2?gold:red,4)))+
      dial(0,-32,88)+
      path('M-47 34Q0 57 47 34L34 67L0 79L-34 67Z',black,gold,2)+
      line('M-27 53L0 62L27 53',ember,3)+
      path('M-18 68Q22 110 -16 184H16Q54 110 18 68Z',bone,gold);
  }
  function ending(){
    return disc(0,-34,100,red,ember,1)+disc(0,-34,83,ember,bone,1)+
      repeat(22,i=>rect(i*31-330,5-i*21%45,30,104,black,bronze))+
      mirror(()=>rect(167,-182,36,255,steel,bronze)+cable('M175 -209Q161 -50 298 -30',7))+
      rect(-320,48,640,35,black,bronze)+rect(-320,62,640,5,steel,gold)+
      figure(32,111,2.1)+figure(76,92,.94)+
      path('M-179 129L-151 -84L-95 -93L-67 -54L-45 150Z',steel,bronze,2)+
      dial(-114,-39,35)+rect(-143,14,71,10,black,gold)+
      path('M-135 19H-79C-131 73 -33 90 -78 131Q-111 151 -28 181H-91C-153 148 -140 130 -126 122C-93 99 -177 54 -135 19Z',bone,bronze)+
      repeat(6,i=>line(`M-137 ${26+i*7}h37`,bronze,1.8))+
      g('translate(16 74) rotate(25)',rect(-10,-5,21,10,bone,black));
  }

  function glove(){
    return g('rotate(21)',path('M-51 138L-48 61L-95 7Q-102 -14 -86 -17Q-76 -20 -56 6L-69 -94Q-67 -112 -49 -103L-29 -31L-34 -133Q-25 -148 -11 -131L-3 -38L4 -152Q19 -164 29 -147L24 -38L44 -130Q62 -141 67 -120L59 -8Q64 29 44 66L61 138Z',bronze,bone,3)+
      line('M-43 18Q-1 75 29 20M-46 -1L-14 -19L47 -8M-30 -86L-14 -88M3 -105L23 -103M42 -79L60 -74M-67 -61L-51 -65',steel,4)+
      path('M-21 -10L-6 -5L18 -17L15 -1L33 2L22 18L25 32L8 30L-11 45L-16 32L-39 17L-19 8Z',black,gold,2)+
      rect(-55,67,113,48,steel,gold)+repeat(18,i=>line(`M${i*6-51} 72v5`,bone,2))+
      disc(20,99,24,dry,red,4)+disc(20,99,17,red,ember)+line('M9 99H31M20 88V110',bone,4));
  }
  function paper(){
    return path('M-103 -118L73 -118L103 -85V122L86 118L65 125L22 119L-11 125L-42 119L-84 123L-104 116Z',gold,bone,2)+
      path('M73 -117V-86H103Z',bronze,black)+
      line('M-86 -99H-6M-86 -88H-36',black,5)+line('M-88 -77H87M-88 100H87',steel,2)+
      repeat(6,i=>disc(-95,i*35-76,3,black,bronze));
  }
  function rider(){
    const report=paper()+dial(-39,-28,36)+
      line('M9 -47H78M9 -33H63M9 -19H70M-78 24H78M-78 36H53',steel,3)+
      line('M-65 77Q2 33 -26 81Q24 38 12 75L45 56L53 72L79 48',dry,4);
    return g('translate(-40 -12) rotate(-17) scale(.9)',report)+g('translate(41 16) rotate(9) scale(.9)',report);
  }
  function gauge(){
    return g('rotate(-17)',path('M-40 -86L-24 -148H24L40 -86M-35 78L-23 142H23L35 78',steel,gold,3)+
      rect(-34,-137,68,16,black,gold)+rect(-34,115,68,16,black,gold)+
      dial(0,0,108)+path('M-19 89L-4 12L33 -1L9 39L12 87Z',clear,bronze,1.5)+
      line('M-102 9L-51 19L-64 32L-29 34L-6 69M-84 40L-64 32',bronze,2)+
      line('M-20 47L-13 37L-9 47L-4 37V47M0 42A5 5 0 1 0 10 42A5 5 0 1 0 0 42M16 37V47',bone,1.6));
  }
  function scrap(){
    return g('rotate(-13)',paper()+
      rect(-84,-59,168,75,steel,black)+repeat(11,i=>line(`M${-77+i*15} -55v65`,bronze))+
      line('M-81 -22H-71L-65 -43L-60 1L-55 -22H-43L-39 -39L-33 0L-29 -22H19L23 -29L26 -10L29 -22H44L52 -49L59 4L66 -22H81',ember,3)+
      repeat(5,i=>line(`M-77 ${32+i*13}h${100-i*9}`,steel,4))+
      disc(40,60,46,clear,red,6)+line('M13 33L67 87M13 87L67 33',red,9));
  }
  function strap(){
    return g('rotate(-28)',cable('M-13 -201V46Q-18 134 63 104Q115 84 78 47Q55 21 19 63Q-54 128 -32 204',24)+
      repeat(3,i=>g(`translate(0 ${i*72-124})`,
        cable('M-15 -28Q42 -52 28 5Q17 50 -30 16Q-58 -20 -5 -24',20)+
        cable('M-34 -18L31 11M-21 25L19 -27',21)))+
      repeat(7,i=>`<ellipse cx="22" cy="61" rx="${20-i*2.7}" ry="${27-i*4}" fill="none" stroke="${i%2?steel:dry}" stroke-width="2"/>`));
  }
  function late(){
    return g('rotate(6)',rect(-122,-126,225,256,dry,bronze)+paper()+
      repeat(14,i=>line(`M-78 ${-63+i*12}H78`,bronze,1.4))+
      repeat(112,i=>line(`M${i%14*11-76} ${Math.floor(i/14)*12-57}l6 6m-6 0l6 -6`,i%5?steel:dry,1.65))+
      rect(-82,46,160,29,black,dry)+line('M-73 60H66',red,5)+
      repeat(12,i=>rect(-120,-113+i*21,31,6,steel,gold)));
  }
  function splice(){
    return g('rotate(31)',rect(-69,-256,138,512,gold,bone)+
      repeat(14,i=>repeat(5,j=>disc(j*26-51,i*27-180,5,(i*7+j*3)%11>4?black:bronze,steel)))+
      rect(-70,-39,140,95,bone,bronze)+
      repeat(2,i=>repeat(13,j=>line(`M${j*10-63} ${i*94-46}l6 14m-5 -2l6 -10`,i?dry:red,2)))+
      line('M-46 5H-19M-11 5H29M-44 12H21M28 12H41',bronze,1.5));
  }
  function transfer(){
    return g('rotate(-8)',paper()+rect(-81,-57,162,63,steel,black)+
      repeat(13,i=>rect(-78+i*12,-8-(i*17)%30,10,12+(i*17)%30,black,bronze))+
      path('M-72 -12Q-12 -78 62 -17L48 -16M61 -16L57 -29',clear,ember,3)+
      line('M-80 22H32M-80 32H1',steel,3)+
      rect(-81,48,162,41,bone,dry)+
      g('translate(53 23) rotate(21)',disc(0,0,34,clear,red,4)+disc(0,0,29,clear,red,1.7)+line('M-18 -1L-4 14L18 -16',dry,6)));
  }

  // Traits de taille et poussière gravés sans filtre ni identifiant SVG global.
  const plates={chapel,works,gallery,heart,foreman,clock,quarter:ending,glove,rider,gauge,scrap,strap,late,splice,transfer};
  const cache=new Map();
  NT.quarterArt=id=>{
    if(!Object.hasOwn(plates,id))return '';
    if(cache.has(id))return cache.get(id);
    const panorama=['chapel','works','gallery','heart','quarter'].includes(id);
    const bg=rect(-320,-180,640,360,black,black)+
      repeat(12,i=>disc(0,-12,305-i*18,`rgb(${27+i*5},${19+i},${21+i})`,clear))+
      g('translate(0 -12)',repeat(84,i=>g(`rotate(${i*360/84})`,line(`M0 -${174+i%5*10}V-50`,i%3?bronze:red,i%4?1:2))),.31)+
      (panorama?rails():disc(0,0,147,black,bronze,2)+disc(0,0,139,clear,dry)+ticks(136,90,bronze)+mirror(()=>cable('M319 -121Q217 64 270 173M168 -191Q257 -39 161 51Q129 92 214 205',8)));
    const hatch=g('',repeat(86,i=>line(`M${i*9-457} 182l136 -364`,black,1)),.16);
    const grit=g('',repeat(120,i=>line(`M${i*137%621-310} ${i*31%347-173}l${i%6+1} -1`,bone,.8)),.42);
    const frame=rect(-309,-169,618,338,clear,bronze)+mirror(()=>line('M275 -162H300V-139M275 162H300V139',gold,2)+
      path('M293 -2L301 -10L309 -2L301 6Z',black,gold)+line('M301 -7V3',ember,3));
    const svg='<svg class="quarter-art" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">'+
      g('translate(320 180)',bg+plates[id]()+hatch+grit+frame)+'</svg>';
    cache.set(id,svg);
    return svg;
  };
})();
