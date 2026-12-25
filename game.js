'use strict';
(() => {
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const state = { round: 1, ess: 0, rival: 0, aimX: 0, aimY: 1.3, power: 78, busy: false, shot: null, keeperX: 0, keeperLift: 0, result: '' };
  let width = 0, height = 0, dpr = 1, pointer = null, last = performance.now();
  const goalZ = -20, goalWidth = 7.2, goalHeight = 2.5;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const project = (x, y, z) => {
    const scale = 0.64 + (z + 20) * 0.023;
    return { x: width * 0.5 + x * width * 0.034 * scale, y: height * (0.4 + (z + 20) * 0.023) - y * height * 0.055 * scale, scale };
  };
  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width); height = Math.max(1, rect.height); dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function polygon(points, color, stroke, lineWidth = 1) {
    ctx.beginPath(); points.forEach((p, i) => { const s = project(p[0], p[1], p[2]); if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); }); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }
  function line3(a, b, color, lineWidth = 1) { const p = project(...a), q = project(...b); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.stroke(); }
  function ellipseAt(x, y, z, rx, ry, color) { const p = project(x, y, z); ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(1, rx * width * 0.034 * p.scale), Math.max(1, ry * height * 0.055 * p.scale), 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }
  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, height * .58); sky.addColorStop(0, '#081117'); sky.addColorStop(.58, '#152822'); sky.addColorStop(1, '#283d2b'); ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
    // Stadium bowl and roof silhouette.
    polygon([[-28,0,-31],[28,0,-31],[26,0,-21],[-26,0,-21]], '#202a28');
    polygon([[-27,8,-30],[27,8,-30],[22,4,-21],[-22,4,-21]], '#151d1d');
    for (let tier = 0; tier < 7; tier++) {
      const z = -30 + tier * 1.22, top = 7.8 - tier * .45;
      polygon([[-25,top,z],[25,top,z],[25,top-.48,z+1.15],[-25,top-.48,z+1.15]], tier % 2 ? '#383b35' : '#303832');
      for (let i = 0; i < 145; i++) {
        if ((i + tier * 7) % 9 === 0) continue;
        const x = -24.5 + (i / 144) * 49, colors = ['#d51c30','#eee9dc','#a71323','#f2f0e7','#242c27'];
        const p = project(x, top - .24 + Math.sin(i * 8 + tier) * .12, z + .48);
        const s = Math.max(1, width * .0011 * p.scale); ctx.fillStyle = colors[(i * 3 + tier * 11) % colors.length]; ctx.fillRect(p.x, p.y, s, s * 1.6);
      }
      if (tier === 2 || tier === 5) polygon([[-24.5,top+.08,z],[24.5,top+.08,z],[24.5,top-.12,z+.12],[-24.5,top-.12,z+.12]], '#a91525');
    }
    // Floodlights.
    for (const x of [-21, 21]) {
      line3([x,0,-24],[x,13,-24],'#66736b',2);
      const p=project(x,13,-24); ctx.fillStyle='#fff3cc'; ctx.shadowColor='#fff1c4'; ctx.shadowBlur=22; ctx.fillRect(p.x-27, p.y-4, 54, 7); ctx.shadowBlur=0;
    }
    // Green pitch in perspective.
    polygon([[-30,0,-22],[30,0,-22],[30,0,9],[-30,0,9]], '#23633a');
    for (let i = 0; i < 10; i++) {
      const z0 = -22 + i * 3.1, z1 = z0 + 1.55, col = i % 2 ? '#205c36' : '#28683d';
      polygon([[-30,0,z0],[30,0,z0],[30,0,z1],[-30,0,z1]], col);
    }
    // Pitch markings.
    line3([-30,.015,-22],[30,.015,-22],'#e9eee2',1.4); line3([-10,.015,-11],[-10,.015,-22],'#e9eee2',1.1); line3([10,.015,-11],[10,.015,-22],'#e9eee2',1.1);
    line3([-10,.015,-11],[10,.015,-11],'#e9eee2',1.1); line3([-5,.015,-17],[-5,.015,-22],'#e9eee2',1); line3([5,.015,-17],[5,.015,-22],'#e9eee2',1); line3([-5,.015,-17],[5,.015,-17],'#e9eee2',1);
    ellipseAt(0,.02,-15,.08,.08,'#f5f2e8');
    // Goal net and frame.
    for(let i=0;i<=10;i++){const x=-goalWidth/2+i*goalWidth/10;line3([x,0,goalZ],[x,goalHeight,goalZ],'#d9e2d9aa',.7);line3([x,0,goalZ],[x,0,goalZ-2.6],'#d9e2d966',.6);}
    for(let i=0;i<=5;i++){const y=i*goalHeight/5;line3([-goalWidth/2,y,goalZ],[goalWidth/2,y,goalZ],'#d9e2d988',.7);line3([-goalWidth/2,y,goalZ],[0,y,goalZ-2.6],'#d9e2d955',.6);}
    line3([-goalWidth/2,0,goalZ],[-goalWidth/2,goalHeight,goalZ],'#f4f4eb',4);line3([goalWidth/2,0,goalZ],[goalWidth/2,goalHeight,goalZ],'#f4f4eb',4);line3([-goalWidth/2,goalHeight,goalZ],[goalWidth/2,goalHeight,goalZ],'#f4f4eb',4);
  }
  function drawPlayer(x, z, kit, keeper = false, lean = 0) {
    const h = keeper ? 1.85 : 1.8, arm = keeper ? .72 : .52, hip = project(x, .92, z), shoulder = project(x + lean * .18, 1.43, z), head = project(x + lean * .2, h, z), footL = project(x - .18, .08, z), footR = project(x + .18, .08, z);
    const sw = width * .034 * hip.scale, lw = Math.max(2, 5 * hip.scale);
    // Legs and boots.
    ctx.lineCap='round'; ctx.strokeStyle=keeper?'#e6bd39':'#e9e7df';ctx.lineWidth=lw*.78;ctx.beginPath();ctx.moveTo(hip.x,hip.y);ctx.lineTo(footL.x,footL.y);ctx.moveTo(hip.x,hip.y);ctx.lineTo(footR.x,footR.y);ctx.stroke();
    ctx.strokeStyle='#171b1a';ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(footL.x,footL.y);ctx.lineTo(footL.x+sw*.16,footL.y);ctx.moveTo(footR.x,footR.y);ctx.lineTo(footR.x+sw*.16,footR.y);ctx.stroke();
    // Torso, arms, head.
    ctx.strokeStyle=kit;ctx.lineWidth=lw*2.2;ctx.beginPath();ctx.moveTo(hip.x,hip.y);ctx.lineTo(shoulder.x,shoulder.y);ctx.stroke();
    ctx.strokeStyle='#bc8968';ctx.lineWidth=lw*.65;ctx.beginPath();ctx.moveTo(shoulder.x,shoulder.y+2);ctx.lineTo(shoulder.x-sw*arm,shoulder.y+sw*.35);ctx.moveTo(shoulder.x,shoulder.y+2);ctx.lineTo(shoulder.x+sw*arm,shoulder.y+sw*.35);ctx.stroke();
    ctx.beginPath();ctx.arc(head.x,head.y,Math.max(3,sw*.19),0,Math.PI*2);ctx.fillStyle='#bc8968';ctx.fill();ctx.beginPath();ctx.arc(head.x,head.y-1,Math.max(3,sw*.2),Math.PI,Math.PI*2);ctx.fillStyle='#211a17';ctx.fill();
  }
  function drawBall(x,y,z, spin=0) {
    const p=project(x,y,z), r=Math.max(3,width*.0065*p.scale);
    ellipseAt(x,0.025,z,.32,.12,'#07110a88');
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(spin);ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle='#f7f5eb';ctx.fill();ctx.strokeStyle='#28302b';ctx.lineWidth=Math.max(1,r*.1);ctx.stroke();
    ctx.fillStyle='#171c19';ctx.beginPath();ctx.moveTo(-r*.16,-r*.55);ctx.lineTo(r*.27,-r*.42);ctx.lineTo(r*.42,-r*.04);ctx.lineTo(r*.12,r*.18);ctx.lineTo(-r*.28,r*.05);ctx.closePath();ctx.fill();ctx.restore();
  }
  function drawAim() {
    const p=project(state.aimX*3, state.aimY, goalZ);
    ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.setLineDash([4,4]);ctx.beginPath();ctx.ellipse(p.x,p.y,11,7,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(p.x-4,p.y);ctx.lineTo(p.x+4,p.y);ctx.moveTo(p.x,p.y-4);ctx.lineTo(p.x,p.y+4);ctx.stroke();ctx.restore();
  }
  function draw(time) {
    ctx.clearRect(0,0,width,height);drawBackground(time);
    const keeperZ=goalZ+.4;
    if(state.shot){const t=state.shot.t, e=t*t*(3-2*t);state.keeperX=mix(0,state.shot.keeperX,Math.min(1,t*1.6));state.keeperLift=state.shot.saved?Math.sin(Math.min(1,t*1.6)*Math.PI/2)*.55:0;drawPlayer(state.keeperX,keeperZ,'#e1ba35',true, state.shot.saved?Math.sign(state.shot.targetX)*.3:0);
      drawPlayer(.65,2.1,'#d71f31',false,-.55);
      const b=state.shot;drawBall(mix(b.fromX,b.targetX,e),mix(.22,b.targetY,e)+Math.sin(Math.PI*e)*(.6+state.power*.006),mix(1.15,goalZ+.4,e),time*.006);
    } else {drawPlayer(state.keeperX,keeperZ,'#e1ba35',true,Math.sin(time*.001)*.04);drawPlayer(.65,2.1,'#d71f31',false,0);drawBall(0,.22,1.15,time*.0004);drawAim();}
    requestAnimationFrame(draw);
  }
  function updateAimText(){const side=state.aimX<-.3?'LEFT':state.aimX>.3?'RIGHT':'CENTER';const high=state.aimY>1.85?'HIGH':state.aimY<.75?'LOW':'MID';$('aimReadout').textContent=side+' · '+high;}
  function updateBoard(){$('essScore').textContent=state.ess;$('oppScore').textContent=state.rival;$('roundLabel').textContent=`PENALTY ${Math.min(state.round,5)} OF 5`;}
  function finishShot(){const goal=state.result==='GOAL';if(goal)state.ess++;else if(state.result==='SAVED'){};if(Math.random()<.58)state.rival++;updateBoard();$('finalScore').textContent=`${state.ess} — ${state.rival}`;
    const last=state.round>=5;$('resultTitle').textContent=last?(state.ess>state.rival?'CHAMPIONS!':state.ess===state.rival?'LEVEL!':'FULL TIME'):state.result==='GOAL'?'GOAL!':state.result==='SAVED'?'SAVED!':'WIDE!';
    $('resultEyebrow').textContent=last?'SHOOTOUT COMPLETE':state.result==='GOAL'?'THE RED & WHITE RISE AS ONE':'NEXT KICK, NEXT CHANCE';
    $('resultText').textContent=last?(state.ess>state.rival?'Sousse is yours. The Red & White reign supreme.':state.ess===state.rival?'A level battle. You gave Sousse a night to remember.':'Keep your head high. The Star will rise again.'):state.result==='GOAL'?'يا نجمة يا غالية — the whole stand sings for ESS!':state.result==='SAVED'?'The keeper guessed right. Try another corner.':'Reset your aim and bring it home.';
    $('nextBtn').textContent=last?'PLAY AGAIN ★':'NEXT PENALTY →';$('resultOverlay').hidden=false;state.busy=false;state.shot=null;$('shootBtn').disabled=false;$('shootLabel').textContent='TAKE THE SHOT';$('feedbackTitle').textContent='Pick your corner.';$('feedbackHelp').textContent='Drag on the pitch to aim';
  }
  function shoot(){if(state.busy)return;state.busy=true;$('shootBtn').disabled=true;$('shootLabel').textContent='STRIKE!';const targetX=clamp(state.aimX,-1.12,1.12)*3, targetY=clamp(state.aimY,.2,2.4);const inside=Math.abs(targetX)<goalWidth/2-.15&&targetY>.15&&targetY<goalHeight-.12;const chance={rookie:.12,pro:.27,legend:.43}[$('difficulty')?.value||'pro']||.27;const saved=inside&&Math.random()<chance;state.result=!inside?'WIDE':saved?'SAVED':'GOAL';state.shot={t:0,fromX:0,targetX,targetY,keeperX:saved?clamp(targetX*.88,-3.15,3.15):clamp(targetX*.22,-1.2,1.2),saved};$('feedbackTitle').textContent='THE STRIKE!';$('feedbackHelp').textContent='';}
  $('shootBtn').addEventListener('click',shoot);
  $('power').addEventListener('input',e=>{state.power=Number(e.target.value);$('powerValue').textContent=state.power+'%';});
  $('nextBtn').addEventListener('click',()=>{ $('resultOverlay').hidden=true;if(state.round>=5){state.round=1;state.ess=0;state.rival=0;}else state.round++;state.keeperX=0;updateBoard();$('feedbackTitle').textContent='Pick your corner.';$('feedbackHelp').textContent='Drag on the pitch to aim';});
  canvas.addEventListener('pointerdown',e=>{if(state.busy)return;pointer={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!pointer||state.busy)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer={x:e.clientX,y:e.clientY,id:e.pointerId};state.aimX=clamp(state.aimX+dx/width*2.4,-1.12,1.12);state.aimY=clamp(state.aimY-dy/height*2.4,.2,2.4);updateAimText();});
  canvas.addEventListener('pointerup',()=>pointer=null);canvas.addEventListener('pointercancel',()=>pointer=null);
  window.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();shoot();}if(e.key==='ArrowLeft')state.aimX=clamp(state.aimX-.12,-1.12,1.12);if(e.key==='ArrowRight')state.aimX=clamp(state.aimX+.12,-1.12,1.12);if(e.key==='ArrowUp')state.aimY=clamp(state.aimY+.12,.2,2.4);if(e.key==='ArrowDown')state.aimY=clamp(state.aimY-.12,.2,2.4);updateAimText();});
  function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(state.shot){state.shot.t+=dt/1.05;if(state.shot.t>=1){state.shot.t=1;const shot=state.shot;state.result=shot.result||state.result;setTimeout(finishShot,220);state.shot=null;}}}
  function loop(now){frame(now);requestAnimationFrame(loop);}
  resize();window.addEventListener('resize',resize);updateAimText();updateBoard();requestAnimationFrame(draw);requestAnimationFrame(loop);
})();
