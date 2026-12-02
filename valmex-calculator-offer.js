/* VALMEX calculator offer flow – customer details are requested only after calculation. */
(function () {
  'use strict';
  var kind = document.getElementById('facadeCalcBtn') ? 'facade' : (document.getElementById('amkCalcBtn') ? 'amk' : '');
  if (!kind) return;
  var button = document.getElementById(kind === 'facade' ? 'facadeCalcBtn' : 'amkCalcBtn');
  var result = document.getElementById(kind === 'facade' ? 'facadeCalcResult' : 'amkCalcResult');
  var oldOffer = document.querySelector('.calc-card .openLeadModal');
  if (oldOffer) oldOffer.hidden = true;
  var captured = null, lead = null, houseColor = '#d9d4ca', hasDecor = false, threeScene = null, facadeMeshes = [], decorGroup = null, panelGroup = null;
  var panel = document.createElement('section');
  panel.id = 'valmexCalculatorOffer';
  panel.style.cssText = 'display:none;margin-top:20px;padding:20px;border:1px solid #ddd;border-radius:14px;background:#fff;color:#222';
  result.insertAdjacentElement('afterend', panel);
  var visual = document.createElement('section');
  visual.className = 'vmx-house-builder';
  visual.innerHTML = '<div class="vmx-house-head"><div><b>Vezi finisajul în 3D</b><small>Trage cu degetul sau mouse-ul pentru a roti modelul</small></div><span>MODEL 3D INTERACTIV</span></div><div class="vmx-house-stage"><canvas class="vmx-house-canvas" aria-label="Model tridimensional al unei fațade VALMEX"></canvas><div class="vmx-3d-loading">Se încarcă modelul 3D…</div></div><div class="vmx-house-controls"><label class="vmx-decor-check"><input id="vmxHasDecor" type="checkbox"> Elemente decorative</label><div class="vmx-swatches" aria-label="Alege nuanța fațadei"><button type="button" data-color="#d9d4ca" style="--sw:#d9d4ca" aria-label="Bej deschis" class="active"></button><button type="button" data-color="#c5c8c5" style="--sw:#c5c8c5" aria-label="Gri deschis"></button><button type="button" data-color="#d2b99b" style="--sw:#d2b99b" aria-label="Nisipiu"></button><button type="button" data-color="#aeb9ad" style="--sw:#aeb9ad" aria-label="Verde gri"></button><button type="button" data-color="#b9a9a0" style="--sw:#b9a9a0" aria-label="Taupe"></button></div><button type="button" class="vmx-3d-reset">Resetează vederea</button></div><p class="vmx-house-note">Model demonstrativ 3D. Finisajele și culorile sunt orientative; oferta se confirmă după alegerea materialului și evaluarea suprafeței.</p>';
  var calcCard = button.closest('.calc-card');
  if (calcCard) calcCard.insertBefore(visual, calcCard.querySelector('.calc-grid'));
  var visualStyle = document.createElement('style');
  visualStyle.textContent = '.vmx-house-builder{display:block;width:100%;max-width:none;min-width:0;box-sizing:border-box;margin:16px 0 20px;padding:16px;border:1px solid #e2e5e9;border-radius:14px;background:linear-gradient(145deg,#f9fafb,#edf0f3);color:#172033}.vmx-house-stage{width:100%;min-width:0;box-sizing:border-box}.vmx-house-canvas{width:100%!important;max-width:100%;}.vmx-house-head{display:flex;justify-content:space-between;gap:12px;align-items:center}.vmx-house-head b{display:block;font-size:16px}.vmx-house-head small,.vmx-house-note{display:block;color:#687386;font-size:12px;margin-top:3px}.vmx-house-head>span{font-size:10px;letter-spacing:.8px;color:#e30613;font-weight:800}.vmx-house-stage{height:330px;position:relative;overflow:hidden;border-radius:10px;background:radial-gradient(ellipse at 50% 38%,#fff 0,#edf1f4 65%,#e5e9ed 100%);touch-action:pan-y}.vmx-house-canvas{display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y;outline:none}.vmx-house-canvas:active{cursor:grabbing}.vmx-3d-loading{position:absolute;inset:0;display:grid;place-items:center;color:#687386;font-size:13px;pointer-events:none}.vmx-house-controls{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding-top:12px}.vmx-decor-check{display:flex;align-items:center;gap:7px;font-size:12px}.vmx-decor-check input{accent-color:#e30613;width:17px;height:17px}.vmx-swatches{display:flex;gap:8px}.vmx-swatches button{width:27px;height:27px;border-radius:50%;border:2px solid #fff;background:var(--sw);box-shadow:0 0 0 1px #cbd0d8;cursor:pointer}.vmx-swatches button.active{box-shadow:0 0 0 2px #e30613}.vmx-3d-reset{margin-left:auto;border:1px solid #d6dbe1;background:#fff;border-radius:8px;padding:8px 11px;font-size:12px;cursor:pointer}.vmx-house-note{margin-bottom:0;font-size:11px}@media(max-width:600px){.vmx-house-builder{padding:11px}.vmx-house-stage{height:260px}.vmx-house-head b{font-size:14px}.vmx-house-head small{font-size:10px}.vmx-house-head>span{font-size:8px}.vmx-house-controls{gap:10px}.vmx-3d-reset{margin-left:0}}';
  document.head.appendChild(visualStyle);
  function loadThree() {
    if (window.THREE) { initThree(); return; }
    var script=document.createElement('script');
    script.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload=initThree;
    script.onerror=function(){visual.querySelector('.vmx-3d-loading').textContent='Modelul 3D nu s-a putut încărca. Verifică conexiunea și reîncarcă pagina.';};
    document.head.appendChild(script);
  }
  function initThree() {
    if (threeScene || !window.THREE) return;
    var THREE=window.THREE, canvas=visual.querySelector('.vmx-house-canvas'), stage=visual.querySelector('.vmx-house-stage');
    try {
      var scene=new THREE.Scene(); scene.background=new THREE.Color('#edf1f4');
      var camera=new THREE.PerspectiveCamera(34,1,.1,100);
      var renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:false});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
      renderer.outputEncoding=THREE.sRGBEncoding; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
      scene.add(new THREE.HemisphereLight(0xffffff,0x89909a,2.0));
      var sun=new THREE.DirectionalLight(0xffffff,2.4);sun.position.set(-4,8,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
      var fill=new THREE.DirectionalLight(0xffffff,.8);fill.position.set(5,4,-5);scene.add(fill);
      var root=new THREE.Group();scene.add(root);
      var plasterCanvas=document.createElement('canvas');plasterCanvas.width=256;plasterCanvas.height=256;
      var ctx=plasterCanvas.getContext('2d');ctx.fillStyle='#d9d4ca';ctx.fillRect(0,0,256,256);
      for(var i=0;i<9500;i++){var shade=Math.random()>.5?255:70;ctx.fillStyle='rgba('+shade+','+shade+','+shade+',.10)';ctx.fillRect(Math.random()*256,Math.random()*256,1.4,1.4);}
      var plasterTexture=new THREE.CanvasTexture(plasterCanvas);plasterTexture.wrapS=plasterTexture.wrapT=THREE.RepeatWrapping;plasterTexture.repeat.set(3,2);
      var wallMat=new THREE.MeshStandardMaterial({color:houseColor,map:plasterTexture,roughness:.92});
      var sideMat=new THREE.MeshStandardMaterial({color:houseColor,map:plasterTexture,roughness:.94});
      facadeMeshes=[wallMat,sideMat];
      function box(w,h,d,mat,x,y,z,parent){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;(parent||root).add(m);return m;}
      var foundation=new THREE.MeshStandardMaterial({color:'#777b7e',roughness:.9});
      var trim=new THREE.MeshStandardMaterial({color:'#f4f1eb',roughness:.7});
      var roofMat=new THREE.MeshStandardMaterial({color:'#343b45',roughness:.7,metalness:.18,side:THREE.DoubleSide});
      box(4.8,.18,3.4,foundation,0,.09,0);
      box(4.8,3.05,.22,wallMat,0,1.7,1.58);
      box(.22,3.05,3.15,sideMat,2.3,1.7,0);
      box(4.35,.16,.18,trim,0,3.22,1.6);
      box(.18,3.05,3.15,sideMat,-2.3,1.7,0);
      function roofPlane(points){var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.computeVertexNormals();var mesh=new THREE.Mesh(geo,roofMat);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
      roofPlane([-2.7,3.28,-1.9, 0,4.9,-1.9, 0,4.9,1.9, -2.7,3.28,1.9]);
      roofPlane([0,4.9,-1.9, 2.7,3.28,-1.9, 2.7,3.28,1.9, 0,4.9,1.9]);
      box(5.5,.12,4.0,roofMat,0,3.28,0);
      var glass=new THREE.MeshStandardMaterial({color:'#7194a5',metalness:.25,roughness:.22});
      var frame=new THREE.MeshStandardMaterial({color:'#f7f5ef',roughness:.5});
      function windowUnit(x,y,z,w,h,side){var g=new THREE.Group();if(!side){box(w,h,.07,frame,x,y,z,g);box(w-.13,h-.13,.08,glass,x,y,z+.05,g);box(.045,h-.12,.04,frame,x,y,z+.10,g);box(w-.12,.045,.04,frame,x,y,z+.10,g);}else{box(.07,h,w,frame,x,y,z,g);box(.08,h-.13,w-.13,glass,x+.05,y,z,g);box(.04,h-.12,.045,frame,x+.1,y,z,g);box(.04,h-.12,.045,frame,x+.1,y,z,g);}root.add(g);}
      windowUnit(-1.35,2.05,1.73,.82,1.05,false);windowUnit(.15,2.05,1.73,.82,1.05,false);windowUnit(2.43,2.0,.45,.8,1.0,true);
      var doorMat=new THREE.MeshStandardMaterial({color:'#55473d',roughness:.8});box(.9,2.05,.12,frame,-.75,1.13,1.76);box(.78,1.92,.13,doorMat,-.75,1.12,1.84);
      var knob=new THREE.MeshStandardMaterial({color:'#c4a46a',metalness:.7,roughness:.25});box(.035,.035,.035,knob,-.43,1.1,1.93);
      panelGroup=new THREE.Group();root.add(panelGroup);
      var panelMat=new THREE.MeshStandardMaterial({color:'#b6a994',roughness:.55,metalness:.12});
      for(var px=-2.1;px<=2.11;px+=.7){var strip=box(.018,2.85,.035,panelMat,px,1.72,1.72,panelGroup);strip.visible=kind==='amk';}
      for(var py=.35;py<3.1;py+=.55){var seam=box(4.2,.018,.035,panelMat,0,py,1.72,panelGroup);seam.visible=kind==='amk';}
      decorGroup=new THREE.Group();root.add(decorGroup);
      var decorMat=new THREE.MeshStandardMaterial({color:'#f4f0e8',roughness:.65});
      box(4.95,.13,.30,decorMat,0,3.12,1.72,decorGroup);
      box(4.95,.13,.30,decorMat,0,.28,1.72,decorGroup);
      box(.16,2.6,.22,decorMat,-2.18,1.75,1.72,decorGroup);
      box(.16,2.6,.22,decorMat,2.18,1.75,1.72,decorGroup);
      decorGroup.visible=false;
      var ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:'#dfe4e8',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.02;ground.receiveShadow=true;scene.add(ground);
      var houseBounds=new THREE.Box3().setFromObject(root);
      var houseCenter=houseBounds.getCenter(new THREE.Vector3());
      var houseSize=houseBounds.getSize(new THREE.Vector3());
      var cameraDirection=new THREE.Vector3(1,.48,1.45).normalize();
      var cameraDistance=12;
      function fitCamera(){
        var w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),aspect=w/h;
        camera.aspect=aspect;
        var vFov=THREE.MathUtils.degToRad(camera.fov);
        var hFov=2*Math.atan(Math.tan(vFov/2)*aspect);
        var fitHeight=(houseSize.y*.5)/Math.tan(vFov/2);
        var fitWidth=(houseSize.x*.5)/Math.tan(hFov/2);
        var fitDepth=(houseSize.z*.5)/Math.tan(hFov/2);
        cameraDistance=Math.max(fitHeight,fitWidth,fitDepth)*1.45;
        camera.position.copy(houseCenter).add(cameraDirection.clone().multiplyScalar(cameraDistance));
        camera.lookAt(houseCenter);
        camera.near=.1;camera.far=cameraDistance*10;camera.updateProjectionMatrix();
      }
      fitCamera();
      root.rotation.y=-.42;
      var down=false,lastX=0,lastY=0,rotX=0,rotY=-.42;
      canvas.addEventListener('pointerdown',function(e){down=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
      canvas.addEventListener('pointermove',function(e){if(!down)return;rotY+=(e.clientX-lastX)*.009;rotX=Math.max(-.35,Math.min(.35,rotX+(e.clientY-lastY)*.004));root.rotation.y=rotY;root.rotation.x=rotX;lastX=e.clientX;lastY=e.clientY;});
      canvas.addEventListener('pointerup',function(){down=false;});canvas.addEventListener('pointercancel',function(){down=false;});
      visual.querySelector('.vmx-3d-reset').addEventListener('click',function(){rotY=-.42;rotX=0;root.rotation.set(0,-.42,0);fitCamera();});
      visual.querySelector('#vmxHasDecor').addEventListener('change',function(){hasDecor=this.checked;decorGroup.visible=hasDecor;});
      visual.querySelectorAll('[data-color]').forEach(function(btn){btn.addEventListener('click',function(){houseColor=this.dataset.color;wallMat.color.set(houseColor);sideMat.color.set(houseColor);visual.querySelectorAll('[data-color]').forEach(function(b){b.classList.toggle('active',b===btn);});});});
      function resize(){var w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);fitCamera();}
      if(window.ResizeObserver){new ResizeObserver(resize).observe(stage);}else{window.addEventListener('resize',resize);}
      resize();
      var animate=function(){requestAnimationFrame(animate);renderer.render(scene,camera);};animate();
      visual.querySelector('.vmx-3d-loading').style.display='none';
      threeScene={scene:scene,renderer:renderer,root:root};
    } catch(err){visual.querySelector('.vmx-3d-loading').textContent='Nu s-a putut porni vizualizarea 3D.';console.error('VALMEX 3D',err);}
  }
  loadThree();
  visual.querySelectorAll('[data-color]').forEach(function(btn){btn.addEventListener('click',function(){houseColor=this.dataset.color;});});
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function money(v) { return Math.round(v).toLocaleString('ro-RO') + ' lei'; }
  function priceRange() {
    var key = kind === 'facade' ? 'facade' : 'amk';
    var cfg = window.VALMEX_CMS && window.VALMEX_CMS.priceRanges && window.VALMEX_CMS.priceRanges[key];
    var min = Number(cfg && cfg.min), max = Number(cfg && cfg.max);
    if (!(min > 0)) min = kind === 'facade' ? 850 : 1400;
    if (!(max >= min)) max = kind === 'facade' ? 1250 : 1600;
    return {min:min,max:max};
  }
  function setHouseAngle(v) { houseAngle=Number(v)||0;var m=visual.querySelector('.vmx-house-model');if(m)m.style.transform='rotateY('+houseAngle+'deg)'; }
  visual.querySelector('#vmxHouseAngle').addEventListener('input',function(){setHouseAngle(this.value)});
  visual.querySelector('#vmxHasDecor').addEventListener('change',function(){hasDecor=this.checked;visual.querySelector('.vmx-decor').style.display=hasDecor?'':'none'});
  visual.querySelectorAll('[data-color]').forEach(function(b){b.addEventListener('click',function(){houseColor=this.dataset.color;visual.querySelectorAll('[data-color]').forEach(x=>x.classList.toggle('active',x===this));visual.querySelector('.vmx-house-shape > polygon:first-child').setAttribute('fill',houseColor)})});
  function snapshot() {
    var area = Number(document.getElementById(kind === 'facade' ? 'facadeArea' : 'amkArea').value);
    if (!(area > 0)) return null;
    var range=priceRange();
    if (kind === 'facade') {
      var type = document.getElementById('facadeType').value;
      var windows = Number(document.getElementById('facadeWindows').value) || 0;
      var net = Math.max(0, area - windows * 1.5);
      return { service:'Fațadă decorativă', area:area, netArea:net, type:type, windows:windows,
        decorativeElements:hasDecor, adhesive:Math.ceil(net*5), mesh:Math.ceil(net*1.1), primer:Math.ceil(net*.3),
        priceMin:range.min, priceMax:range.max, totalMin:Math.ceil(net*range.min), totalMax:Math.ceil(net*range.max), color:houseColor };
    }
    var model = document.getElementById('amkModel').value;
    return { service:'Fațadă AMK', area:area, model:model, decorativeElements:hasDecor, panels:Math.ceil(area/.36),
      adhesive:Math.ceil(area*4), screws:Math.ceil(area*12), priceMin:range.min, priceMax:range.max,
      totalMin:Math.ceil(area*range.min), totalMax:Math.ceil(area*range.max), color:houseColor };
  }
  function summaryRows(d) {
    var decorative=d.decorativeElements?'Da':'Nu';
    return kind === 'facade' ? [
      ['Serviciu','Fațadă decorativă'],['Finisaj',d.type],['Suprafață introdusă',d.area+' m²'],['Suprafață netă estimată',d.netArea.toFixed(1)+' m²'],
      ['Elemente decorative',decorative],['Adeziv',d.adhesive+' kg'],['Plasă de armare',d.mesh+' m²'],['Grund',d.primer+' L'],
      ['Preț estimativ',d.priceMin+'–'+d.priceMax+' lei/m²'],['Cost estimativ total',money(d.totalMin)+' – '+money(d.totalMax)]
    ] : [
      ['Serviciu','Fațadă AMK'],['Model',d.model],['Suprafață',d.area+' m²'],['Elemente decorative',decorative],
      ['Panouri AMK',d.panels+' buc.'],['Adeziv',d.adhesive+' kg'],['Dibluri',d.screws+' buc.'],
      ['Preț estimativ',d.priceMin+'–'+d.priceMax+' lei/m²'],['Cost estimativ total',money(d.totalMin)+' – '+money(d.totalMax)]
    ];
  }
  function render() {
    captured = snapshot();
    if (!captured) return;
    var rows = summaryRows(captured);
    result.insertAdjacentHTML('beforeend','<p class="valmex-estimate-note" style="margin-top:12px;color:#555">Estimarea cantităților și intervalul de preț sunt orientative. Prețul final se confirmă după evaluarea proiectului.</p>');
    panel.style.display = 'block';
    panel.innerHTML = '<h3 style="margin:0 0 8px">Primește oferta pentru proiectul tău</h3><p>Calculul este gata. Introdu datele de contact pentru a înregistra solicitarea și a pregăti oferta PDF.</p><form id="valmexCalcLead" autocomplete="on"><label style="display:block;margin:10px 0 4px">Nume și prenume *</label><input name="name" required autocomplete="name" style="width:100%;padding:12px;border:1px solid #ccc;border-radius:8px"><label style="display:block;margin:10px 0 4px">Telefon *</label><input name="phone" type="tel" required autocomplete="tel" placeholder="06X XXX XXX" style="width:100%;padding:12px;border:1px solid #ccc;border-radius:8px"><label style="display:block;margin:10px 0 4px">Localitate *</label><input name="locality" required style="width:100%;padding:12px;border:1px solid #ccc;border-radius:8px"><button type="submit" style="margin-top:14px;padding:13px 20px;background:#e30613;color:#fff;border:0;border-radius:8px;font-weight:700">Înregistrează și pregătește oferta</button><p id="valmexCalcLeadStatus" role="status" style="margin-top:10px"></p></form><button id="valmexCalcPdf" type="button" hidden style="margin-top:12px;padding:13px 20px;background:#222;color:#fff;border:0;border-radius:8px;font-weight:700">Descarcă oferta PDF</button><p id="valmexCalcAfter" hidden style="margin-top:10px">Solicitarea a fost înregistrată. Un consultant VALMEX va reveni pentru discutarea ofertei.</p>';
    document.getElementById('valmexCalcLead').addEventListener('submit', submitLead);
    document.getElementById('valmexCalcPdf').addEventListener('click', downloadPDF);
  }
  function submitLead(e) {
    e.preventDefault();
    var form = e.currentTarget, fd = new FormData(form);
    lead = { name:fd.get('name').trim(), phone:fd.get('phone').trim(), locality:fd.get('locality').trim() };
    var status = document.getElementById('valmexCalcLeadStatus'), submit = form.querySelector('button[type=submit]');
    submit.disabled = true; submit.textContent = 'Se înregistrează...';
    if (!window.VALMEX_LEAD_TRACKER) { status.textContent='Serviciul de înregistrare nu este disponibil. Reîncearcă.'; submit.disabled=false; return; }
    window.VALMEX_LEAD_TRACKER.submit({
      source: kind === 'facade' ? 'facade_calculator' : 'amk_calculator',
      name:lead.name, phone:lead.phone, locality:lead.locality, service:'VALMEX | Calculator '+captured.service,
      details:{ calculator:kind, work_type:captured.service, area_m2:captured.area, net_area_m2:captured.netArea||captured.area, total_mdl:captured.total, price_per_m2_mdl:captured.total&&captured.netArea?Math.round(captured.total/captured.netArea):null, input:captured, estimate:summaryRows(captured) }
    }, 'valmexCalcLeadStatus').then(function(ok) {
      if (!ok) { submit.disabled=false; submit.textContent='Reîncearcă înregistrarea'; return; }
      form.hidden=true;
      document.getElementById('valmexCalcPdf').hidden=false;
      document.getElementById('valmexCalcAfter').hidden=false;
    });
  }
  function downloadPDF() {
    if (!lead || !captured) return;
    var w = window.open('', '_blank');
    if (!w) { alert('Permite deschiderea ferestrelor pentru a genera oferta PDF.'); return; }
    var rows = [['Client',lead.name],['Telefon',lead.phone],['Localitate',lead.locality]].concat(summaryRows(captured));
    w.document.write('<!doctype html><html lang="ro"><meta charset="utf-8"><title>Ofertă VALMEX</title><style>body{font:15px Arial;color:#222;padding:36px;max-width:780px;margin:auto}h1{color:#e30613}table{width:100%;border-collapse:collapse;margin:24px 0}td{padding:12px;border-bottom:1px solid #ddd}td:first-child{font-weight:bold;width:42%}.note{margin-top:28px;color:#555;font-size:13px}</style><h2>VALMEX</h2><h1>Ofertă estimativă – '+esc(captured.service)+'</h1><table>'+rows.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>';}).join('')+'</table><p class="note">Cantitățile și valorile sunt estimative, calculate pe baza datelor introduse. Oferta finală și prețul lucrării se confirmă după evaluarea proiectului. VALMEX.md · +373 780 26212 · Valmex.md@gmail.com</p><script>window.onload=function(){window.print();};<\/script></html>');
    w.document.close();
  }
  button.addEventListener('click', function () { setTimeout(render, 0); });
})();