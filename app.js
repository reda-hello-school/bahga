/* بهجة — حديقة تمشي فيها. 3D garden, first person, phone portrait. */
function bootBahga() {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var errBox = $('#err');
  function fail(msg) {
    errBox.style.display = 'block';
    errBox.textContent += (errBox.textContent ? '\n' : '') + msg;
  }
  window.addEventListener('error', function (e) { fail('JS: ' + (e.message || '') + ' @' + (e.lineno || '')); });
  window.addEventListener('unhandledrejection', function (e) { fail('PR: ' + ((e.reason && e.reason.message) || e.reason)); });
  /* play() returns a promise; try/catch does not catch its rejection, and an unhandled
     one used to surface as a red banner. Swallow the refusal quietly. */
  function safePlay(el) {
    try { var pr = el.play(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { }
  }
  /* resume() returns a promise too, and a rejected one used to paint the red banner */
  function safeResume(ac) {
    try { var pr = ac.resume(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { }
  }

  var TAU = Math.PI * 2;
  /* one fixed roll for the whole build: the same seed lays out the same garden every load */
  var SEED = (function () {
    var mm = location.search.match(/[?&]seed=(\d+)/);
    return mm ? parseInt(mm[1], 10) : 76954;
  })();
  var RNG = (function (a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  })(SEED);
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function rnd(a, b) { return a + RNG() * (b - a); }
  function rndi(a, b) { return Math.floor(rnd(a, b + 1)); }
  function pick(a) { return a[Math.floor(RNG() * a.length)]; }
  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }

  /* ---------------------------------------------------------------- renderer */
  var canvas = $('#c');
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { fail('WebGL: ' + e.message); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(64, 1, 0.08, 420);
  camera.rotation.order = 'YXZ';

  /* ---------------------------------------------------------------- terrain */
  function ground(x, z) {
    return 0.62 * Math.sin(x * 0.105 + 0.7) * Math.cos(z * 0.088 - 0.4)
      + 0.30 * Math.sin(x * 0.26 - 1.1) * Math.sin(z * 0.30 + 0.6)
      + 0.10 * Math.sin((x + z) * 0.55)
      + 0.05 * Math.sin(x * 1.4) * Math.cos(z * 1.1);
  }
  var POND = { x: -1.5, z: -1.0, r: 3.5 };
  var PATH_MAT = null;
  var PLOT_POS = [
    [5.2, 11.6], [5.2, 9.4], [5.2, 7.2], [5.2, 5.0],
    [6.9, 11.6], [6.9, 9.4], [6.9, 7.2], [6.9, 5.0]
  ];
  /* terracotta planters: a visual invitation, not a gate - open ground is plantable too */
  var POT_POS = [
    [4.40, 11.00], [4.62, 9.35], [4.38, 7.70], [4.60, 6.05], [4.38, 4.60]
  ];
  var DIG_MAX = 16;
  function nearBed(x, z, r) {
    for (var i = 0; i < PLOT_POS.length; i++) {
      if (Math.hypot(x - PLOT_POS[i][0], z - PLOT_POS[i][1]) < r) return true;
    }
    return false;
  }
  function pondDepth(x, z) {
    var d = Math.hypot(x - POND.x, z - POND.z);
    return smoothstep(POND.r + 1.2, POND.r - 0.6, d); // 1 at centre
  }
  function surface(x, z) { return ground(x, z) - 0.55 * pondDepth(x, z); }

  /* ---------------------------------------------------------------- textures */
  function cv(size) {
    var c = document.createElement('canvas'); c.width = c.height = size;
    return { c: c, x: c.getContext('2d') };
  }
  function tex(c, rep) {
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); }
    return t;
  }

  function grassTex() {
    var g = cv(512), x = g.x;
    x.fillStyle = '#5c7a43'; x.fillRect(0, 0, 512, 512);
    var i, px, py, r;
    for (i = 0; i < 70; i++) {
      px = rnd(0, 512); py = rnd(0, 512); r = rnd(24, 90);
      var grd = x.createRadialGradient(px, py, 0, px, py, r);
      var c1 = pick(['#6d8b4c', '#4e6b38', '#66854a', '#57743f']);
      grd.addColorStop(0, c1); grd.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalAlpha = 0.5; x.fillStyle = grd; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
    }
    x.globalAlpha = 1;
    for (i = 0; i < 26000; i++) {
      px = rnd(0, 512); py = rnd(0, 512);
      x.strokeStyle = pick(['#729050', '#4a6635', '#7f9c5b', '#3f5a2e', '#87a463']);
      x.lineWidth = rnd(0.6, 1.5);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd(-1.5, 1.5), py - rnd(2, 6)); x.stroke();
    }
    for (i = 0; i < 2600; i++) {
      px = rnd(0, 512); py = rnd(0, 512);
      x.fillStyle = pick(['rgba(255,255,255,.75)', 'rgba(255,240,170,.7)', 'rgba(255,205,225,.65)']);
      x.fillRect(px, py, 1.6, 1.6);
    }
    /* the canvas above is discarded on purpose: it keeps the seeded RNG draw count
       identical to previous builds so scenery placement does not re-roll */
    var t = new THREE.TextureLoader().load('tex/grass.webp');
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(90, 90);
    t.anisotropy = 4;
    return t;
  }

  function dirtTex() {
    var g = cv(256), x = g.x;
    x.fillStyle = '#9b8767'; x.fillRect(0, 0, 256, 256);
    var i;
    for (i = 0; i < 9000; i++) {
      x.fillStyle = pick(['#a89575', '#8d7a5c', '#b3a184', '#7f6d52', '#c0b092']);
      x.globalAlpha = rnd(0.25, 0.8);
      x.fillRect(rnd(0, 256), rnd(0, 256), rnd(1, 3.5), rnd(1, 3.5));
    }
    x.globalAlpha = 1;
    for (i = 0; i < 260; i++) {
      x.fillStyle = pick(['#7d6b52', '#c3b79c']);
      x.beginPath(); x.arc(rnd(0, 256), rnd(0, 256), rnd(0.8, 2.4), 0, TAU); x.fill();
    }
    return tex(g.c, 3);
  }

  function barkTex() {
    var g = cv(256), x = g.x;
    x.fillStyle = '#6b5340'; x.fillRect(0, 0, 256, 256);
    var i;
    for (i = 0; i < 190; i++) {
      x.strokeStyle = pick(['#5a4534', '#7d6350', '#4c3a2c', '#8a7060', '#634c3b']);
      x.lineWidth = rnd(1.2, 5.5); x.globalAlpha = rnd(0.35, 0.9);
      var px = rnd(0, 256), w = rnd(6, 26);
      x.beginPath(); x.moveTo(px, -10);
      for (var y = 0; y < 270; y += 22) x.lineTo(px + Math.sin(y * 0.05 + px) * 4, y);
      x.stroke();
    }
    x.globalAlpha = 1;
    return tex(g.c, 2);
  }

  function leafTex(tint) {
    var g = cv(256), x = g.x;
    x.clearRect(0, 0, 256, 256);
    var palette = tint || ['#4f7a3a', '#3f6730', '#5f8a45', '#37582a', '#6a9350', '#4a7238'];
    var i;
    for (i = 0; i < 42; i++) {
      var a = rnd(0, TAU), d = Math.pow(RNG(), 0.62) * 108;
      var px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d * 0.92;
      var rr = rnd(9, 19) * (1 - d / 190);
      x.save(); x.translate(px, py); x.rotate(rnd(0, TAU));
      x.fillStyle = pick(palette);
      x.beginPath(); x.ellipse(0, 0, rr * 0.62, rr, 0, 0, TAU); x.fill();
      x.globalAlpha = 0.5; x.fillStyle = 'rgba(20,40,15,.55)';
      x.beginPath(); x.ellipse(0, 0, rr * 0.62, rr, 0, 0, TAU); x.stroke ? null : null;
      x.globalAlpha = 1;
      x.restore();
    }
    return tex(g.c);
  }

  function flowerTex(outer, inner) {
    var g = cv(128), x = g.x;
    x.clearRect(0, 0, 128, 128);
    var i;
    for (i = 0; i < 6; i++) {
      var a = (i / 6) * TAU;
      x.save(); x.translate(64, 64); x.rotate(a);
      x.fillStyle = outer;
      x.beginPath(); x.ellipse(0, -22, 12, 21, 0, 0, TAU); x.fill();
      x.restore();
    }
    x.fillStyle = inner; x.beginPath(); x.arc(64, 64, 13, 0, TAU); x.fill();
    return tex(g.c);
  }

  function warmPoolTex() {
    var g = cv(256), x = g.x;
    var grd = x.createRadialGradient(128, 128, 2, 128, 128, 126);
    grd.addColorStop(0, 'rgba(255,206,140,0.95)');
    grd.addColorStop(0.35, 'rgba(255,186,110,0.45)');
    grd.addColorStop(0.7, 'rgba(255,170,90,0.14)');
    grd.addColorStop(0.82, 'rgba(255,160,80,0.05)');
    grd.addColorStop(1, 'rgba(255,160,80,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 256, 256);
    var t = new THREE.CanvasTexture(g.c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function glowTex() {
    var g = cv(128), x = g.x;
    var grd = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(g.c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  function softDiscTex(alpha) {
    var g = cv(128), x = g.x;
    var grd = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(0,0,0,' + (alpha || 0.55) + ')');
    grd.addColorStop(0.55, 'rgba(0,0,0,' + (alpha || 0.55) * 0.45 + ')');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(g.c); return t;
  }

  function cloudTex() {
    var g = cv(256), x = g.x;
    x.clearRect(0, 0, 256, 256);
    for (var i = 0; i < 26; i++) {
      var px = rnd(50, 206), py = rnd(70, 170), r = rnd(22, 62);
      var grd = x.createRadialGradient(px, py, 0, px, py, r);
      grd.addColorStop(0, 'rgba(255,255,255,.85)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = grd; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
    }
    var t = new THREE.CanvasTexture(g.c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  /* ------------------------------------------------------- geometry baking */
  function bake(geo, m) {
    var g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m);
    return g;
  }
  function mergeAll(list) {
    var total = 0, i, g;
    for (i = 0; i < list.length; i++) total += list[i].attributes.position.count;
    var pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    var col = null, hasCol = false;
    for (i = 0; i < list.length; i++) if (list[i].attributes.color) { hasCol = true; break; }
    if (hasCol) col = new Float32Array(total * 3);
    var o = 0;
    for (i = 0; i < list.length; i++) {
      g = list[i];
      var n = g.attributes.position.count;
      pos.set(g.attributes.position.array.subarray(0, n * 3), o * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array.subarray(0, n * 3), o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, n * 2), o * 2);
      if (hasCol) {
        if (g.attributes.color) col.set(g.attributes.color.array.subarray(0, n * 3), o * 3);
        else for (var k = 0; k < n * 3; k++) col[o * 3 + k] = 1;
      }
      o += n;
    }
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (hasCol) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }
  function setColor(geo, c) {
    var n = geo.attributes.position.count, arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }
  function M4(x, y, z, rx, ry, rz, sx, sy, sz) {
    var m = new THREE.Matrix4();
    m.compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
      new THREE.Vector3(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz));
    return m;
  }

  /* ---------------------------------------------------------------- sky + light */
  var uTime = { value: 0 };
  var skyU = {
    uTop: { value: new THREE.Color('#6fb0e4') },
    uHor: { value: new THREE.Color('#e8f2f2') },
    uSunDir: { value: new THREE.Vector3(0.35, 0.62, 0.4).normalize() },
    uSunCol: { value: new THREE.Color('#fff2cf') },
    uGlow: { value: 1.0 }
  };
  var skyMat = new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: [
      'varying vec3 vDir;uniform vec3 uTop,uHor,uSunCol,uSunDir;uniform float uGlow;',
      'void main(){',
      '  vec3 d=normalize(vDir);',
      '  float t=pow(clamp(d.y*0.5+0.5,0.0,1.0),1.45);',
      '  vec3 col=mix(uHor,uTop,t);',
      '  col=mix(col,uHor,pow(1.0-clamp(abs(d.y)*2.4,0.0,1.0),3.0)*0.40);',
      '  float sd=max(dot(d,normalize(uSunDir)),0.0);',
      '  col+=uSunCol*pow(sd,16.0)*0.45*uGlow;',
      '  col+=uSunCol*pow(sd,300.0)*1.4*uGlow;',
      '  gl_FragColor=vec4(col,1.0);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}'
    ].join('\n')
  });
  /* the sky needs a fine mesh at the zenith: with 20 height segments the top ring of
     triangles converges into a visible radial pinch that reads as a vertical streak */
  var sky = new THREE.Mesh(new THREE.SphereGeometry(220, 64, 48), skyMat);
  scene.add(sky);

  var fogCol = new THREE.Color('#dfeaea');
  scene.fog = new THREE.FogExp2(0xd9e3e8, 0.012);

  var hemi = new THREE.HemisphereLight(0xbcd6e6, 0x556b39, 0.85);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffe9c8, 2.2);
  sun.position.set(-33, 44, -34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.bias = -0.0007;
  sun.shadow.normalBias = 0.035;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);
  var fill = new THREE.DirectionalLight(0xbcd0e8, 0.30);
  fill.position.set(-24, 18, -30);
  scene.add(fill);

  var sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xfff6dc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }));
  sunSprite.scale.set(38, 38, 1);
  scene.add(sunSprite);
  var moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xdfe9ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }));
  moonSprite.scale.set(26, 26, 1);
  scene.add(moonSprite);

  var stars = (function () {
    var N = 700, p = new Float32Array(N * 3);
    for (var i = 0; i < N; i++) {
      var u = RNG(), v = RNG() * 0.86;
      var th = u * TAU, ph = Math.acos(1 - v);
      p[i * 3] = Math.sin(ph) * Math.cos(th) * 190;
      p[i * 3 + 1] = Math.cos(ph) * 190 * 0.9 + 8;
      p[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 190;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    var m = new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
    var pts = new THREE.Points(g, m);
    scene.add(pts);
    return pts;
  })();

  /* clouds */
  var clouds = [];
  (function () {
    var ctex = cloudTex();
    for (var i = 0; i < 9; i++) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
      var a = rnd(0, TAU), r = rnd(60, 130);
      s.position.set(Math.cos(a) * r, rnd(34, 58), Math.sin(a) * r);
      var sc = rnd(50, 105); s.scale.set(sc, sc * 0.55, 1);
      s.userData.sp = rnd(0.15, 0.5);
      scene.add(s); clouds.push(s);
    }
  })();

  /* ---------------------------------------------------------------- dappled sunlight */
  var dappleU = { tex: { value: null }, mask: { value: null }, up: { value: 0 } };
  (function () {
    var g = cv(512), x = g.x;
    /* shade under the canopy, with bright holes where the sun comes through */
    x.fillStyle = '#8e8e8e'; x.fillRect(0, 0, 512, 512);
    for (var c = 0; c < 46; c++) {
      var cx = rnd(0, 512), cy = rnd(0, 512), cr = rnd(16, 46);
      for (var k = 0; k < 15; k++) {
        var px = cx + rnd(-cr, cr), py = cy + rnd(-cr, cr), r = rnd(5, 17);
        var grd = x.createRadialGradient(px, py, 0, px, py, r);
        grd.addColorStop(0, 'rgba(255,255,255,0.95)');
        grd.addColorStop(0.62, 'rgba(255,255,255,0.80)');
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = grd; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
      }
    }
    for (var c2 = 0; c2 < 60; c2++) {
      var dx = rnd(0, 512), dy = rnd(0, 512), dr = rnd(4, 12);
      x.fillStyle = 'rgba(60,70,55,0.35)';
      x.beginPath(); x.arc(dx, dy, dr, 0, TAU); x.fill();
    }
    var t = new THREE.CanvasTexture(g.c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    dappleU.tex.value = t;
  })();
  /* canopy mask: dappled light only where trees actually are, so open lawn stays even */
  function buildCanopyMask() {
    var g = cv(256), x = g.x;
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
    var span = 90;                    // metres covered by the mask
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i];
      var u = (t.x / span + 0.5) * 256, v = (t.z / span + 0.5) * 256;
      var rr = 5.6 / span * 256 * (t.r > 0.28 ? 1.25 : 1.0);
      var grd = x.createRadialGradient(u, v, 0, u, v, rr);
      grd.addColorStop(0, 'rgba(255,255,255,0.95)');
      grd.addColorStop(0.55, 'rgba(255,255,255,0.55)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = grd; x.beginPath(); x.arc(u, v, rr, 0, TAU); x.fill();
    }
    var t2 = new THREE.CanvasTexture(g.c);
    t2.wrapS = THREE.ClampToEdgeWrapping; t2.wrapT = THREE.ClampToEdgeWrapping;
    dappleU.mask.value = t2;
  }

  function applyDapple(sh) {
    sh.uniforms.uDapple = dappleU.tex;
    sh.uniforms.uDappleMask = dappleU.mask;
    sh.uniforms.uDappleUp = dappleU.up;
    sh.uniforms.uDappleT = uTime;
    sh.vertexShader = 'varying vec3 vDapW;\n' + sh.vertexShader;
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vDapW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vDapW;\nuniform sampler2D uDapple;\nuniform sampler2D uDappleMask;\nuniform float uDappleUp;\nuniform float uDappleT;\n' + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n' +
      '  vec2 dUv = vDapW.xz * 0.085 + vec2(uDappleT * 0.004, uDappleT * 0.003);\n' +
      '  float dS = texture2D(uDapple, dUv).r;\n' +
      '  float mS = texture2D(uDappleMask, vDapW.xz / 90.0 + 0.5).r;\n' +
      '  float dF = mix(1.0, 0.28 + 0.72 * dS, clamp(uDappleUp, 0.0, 1.0) * clamp(mS * 1.25, 0.0, 1.0));\n' +
      '  diffuseColor.rgb *= dF;\n');
  }

  /* ---------------------------------------------------------------- photo textures (generated) */
  /* ---------------------------------------------------------------- texture table
     Every surface and prop the app loads is named here. To swap a photograph for a
     painted version, change the filename on the right; nothing else in the file
     needs to move. Keys are the logical names used at the call sites. */
  var TEX = {
    'grass': 'grass', 'soil': 'soil', 'path': 'path', 'stone': 'stone', 'bark': 'bark',
    'lawn2': 'lawn2', 'soil2': 'soil2', 'path2': 'path2', 'stone2': 'stone2', 'bark2': 'bark2',
    'wood': 'wood', 'wood2': 'wood2', 'metal': 'metal', 'metal2': 'metal2',
    'leafinner': 'leafinner', 'grassblade': 'grassblade',
    'leaf-green': 'leaf-green', 'leaf-pink': 'leaf-pink', 'leaf-purple': 'leaf-purple',
    'flower-daisy': 'flower-daisy', 'flower-blossom': 'flower-blossom',
    'bg-day': 'bg-day2', 'bg-night': 'bg-night2', 'bg-day-old': 'bg-day', 'bg-night-old': 'bg-night',
    'prop-bench': 'prop-bench', 'prop-lamp': 'prop-lamp',
    'plant-rose': 'plant-rose', 'plant-daisy2': 'plant-daisy2', 'plant-cluster': 'plant-cluster',
    'plant-tomato': 'plant-tomato', 'plant-basil': 'plant-basil', 'plant-jasmine': 'plant-jasmine',
    'foliage-broad': 'foliage-broad', 'foliage-jacar': 'foliage-jacar',
    'foliage-rose': 'foliage-rose', 'foliage-euca': 'foliage-euca',
    'tool-dig': 'tool-dig',
    'leaf-banana': 'leaf-banana', 'fruit-banana': 'fruit-banana', 'leaf-banana-surface': 'leaf-banana-surface', 'stem-banana': 'stem-banana',
    'fruit-mango': 'fruit-mango', 'foliage-mango': 'foliage-mango'
  };
  function tx(name) { return 'tex/' + (TEX[name] || name) + '.webp'; }
  /* the dig tool is an <img> in the page, so it is pointed at the table too */
  (function () { var d = document.getElementById('digTool'); if (d) d.src = tx('tool-dig'); })();

  var PHOTO = {};
  (function () {
    var L = new THREE.TextureLoader();
    function load(name, rx, ry) {
      var t = L.load(tx(name));
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = 4;
      PHOTO[name] = t;
    }
    load('grass', 16, 16);
    load('soil', 1.5, 1.5);
    load('path', 1.4, 11);
    load('bark', 1.6, 2.2);
    load('stone', 1, 1);
    load('lawn2', 44, 44);
    load('soil2', 1.2, 1.2);
    load('bark2', 1.2, 2.0);
    load('path2', 1.1, 6);
    load('stone2', 1, 1);
    load('metal', 2, 2);
    load('wood', 1, 1);
    load('wood2', 1, 1);
    load('metal2', 1.5, 1.5);
  })();

  var LEAF = {};
  ['green', 'pink', 'purple'].forEach(function (k) {
    var t = new THREE.TextureLoader().load(tx('leaf-' + k));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    LEAF[k] = t;
  });
  /* photographic foliage: canopy cut-outs + a seamless leaf interior */
  var FOLIAGE = {};
  [['broad', 'foliage-broad'], ['jacar', 'foliage-jacar'], ['rose', 'foliage-rose'], ['euca', 'foliage-euca'], ['mango', 'foliage-mango']].forEach(function (p) {
    var t = new THREE.TextureLoader().load(tx(p[1]));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    FOLIAGE[p[0]] = t;
  });
  (function () {
    /* the seamless interior gets a canopy-shaped alpha, otherwise the card is a rectangle by construction */
    var t = new THREE.TextureLoader().load(tx('leafinner'), function (tx) {
      var img = tx && tx.image;
      if (!img || !img.width) return;
      var cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      var cx = cv.getContext('2d');
      cx.drawImage(img, 0, 0);
      cx.globalCompositeOperation = 'destination-in';
      var n = 28;
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + rnd(-0.12, 0.12);
        var rr = (0.14 + RNG() * 0.17) * cv.width;
        var dist = (0.15 + RNG() * 0.15) * cv.width;
        var px = cv.width / 2 + Math.cos(a) * dist;
        var py = cv.height / 2 + Math.sin(a) * dist * 0.82;
        var g2 = cx.createRadialGradient(px, py, rr * 0.2, px, py, rr);
        g2.addColorStop(0, 'rgba(0,0,0,1)');
        g2.addColorStop(0.68, 'rgba(0,0,0,1)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = g2;
        cx.beginPath(); cx.arc(px, py, rr, 0, Math.PI * 2); cx.fill();
      }
      t.image = cv;
      t.needsUpdate = true;
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    FOLIAGE.inner = t;
  })();

  /* ---------------------------------------------------------------- outer ground ring */
  (function () {
    var ring = new THREE.RingGeometry(62, 158, 96, 1);
    ring.rotateX(-Math.PI / 2);
    var t = new THREE.TextureLoader().load(tx('lawn2'));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(30, 30);
    var m = new THREE.Mesh(ring, new THREE.MeshLambertMaterial({ map: t, color: 0xcfcfcf }));
    m.position.y = -0.35;
    m.frustumCulled = false;
    scene.add(m);
  })();

  /* ---------------------------------------------------------------- horizon backdrop */
  var BG = { day: null, night: null };
  var FOLIAGEMATS = [];   /* grass + leaf materials, dimmed at night */
  (function () {
    /* full wrap: the painted sky is a cylinder that closes all the way round the scene,
       tall enough that neither its top nor its bottom edge can enter the frame, with a
       mirrored repeat so the join is seamless by construction rather than by luck. */
    var H = 200, CY = 6.5;
    var geo = new THREE.CylinderGeometry(155, 155, H, 96, 1, true);
    var bottom = CY - H / 2;
    /* the painting is stretched from just under the horizon (hidden by the ground) up past
       the top of the frame, so no edge of the image is ever visible */
    var yLo = -8, yHi = 78;
    var vLo = (yLo - bottom) / H, vHi = (yHi - bottom) / H;
    var repY = 1 / (vHi - vLo), offY = -vLo * repY;
    function mk(src) {
      var t = new THREE.TextureLoader().load(src);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.MirroredRepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.repeat.set(4, repY);
      t.offset.y = offY;
      t.anisotropy = 4;
      return t;
    }
    var mDay = new THREE.MeshBasicMaterial({ map: mk(tx('bg-day')), side: THREE.BackSide, transparent: true, opacity: 1, depthWrite: false, fog: false });
    var mNight = new THREE.MeshBasicMaterial({ map: mk(tx('bg-night')), side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false });
    /* the painting lightens towards its lower edge; grade that back down in the material so
       the night sky darkens evenly towards the horizon instead of ending on a bright band */
    mNight.onBeforeCompile = function (sh2) {
      sh2.vertexShader = 'varying float vSkyY;\n' + sh2.vertexShader;
      sh2.vertexShader = sh2.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n  vSkyY = (modelMatrix * vec4(transformed,1.0)).y;');
      sh2.fragmentShader = 'varying float vSkyY;\n' + sh2.fragmentShader;
      sh2.fragmentShader = sh2.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n  diffuseColor.rgb *= mix(0.52, 1.0, smoothstep(-2.0, 46.0, vSkyY));');
    };
    var d1 = new THREE.Mesh(geo, mDay);
    d1.position.y = CY; d1.renderOrder = -6; d1.frustumCulled = false;
    scene.add(d1);
    var d2 = new THREE.Mesh(geo, mNight);
    d2.position.y = CY; d2.renderOrder = -5; d2.frustumCulled = false;
    scene.add(d2);
    BG.day = mDay; BG.night = mNight;
    /* the colour the paintings sit on at the horizon, so distant ground can dissolve into
       them instead of ending on a line */
    BG.hazeDay = new THREE.Color('#fbf4e3');
    BG.hazeNight = new THREE.Color('#2e5a7d');
  })();

  /* ---------------------------------------------------------------- ground */
  var grassT = grassTex();
  var groundGeo = new THREE.PlaneGeometry(150, 150, 170, 170);
  groundGeo.rotateX(-Math.PI / 2);
  (function () {
    var pos = groundGeo.attributes.position, n = pos.count;
    var col = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, surface(x, z));
      var v = 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(x * 0.7 + z * 1.3)) + rnd(-0.05, 0.05);
      var g = pondDepth(x, z);
      col[i * 3] = v * (1 - 0.35 * g); col[i * 3 + 1] = v * (1 - 0.22 * g); col[i * 3 + 2] = v * (1 - 0.35 * g);
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    groundGeo.computeVertexNormals();
  })();
  var groundMesh = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ map: grassT, vertexColors: true, bumpMap: grassT, bumpScale: 0.06 }));
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);
  var lawnDet = null;
  (function () {
    var t = new THREE.TextureLoader().load(tx('lawn2'));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9.5, 9.5);
    t.center.set(0.5, 0.5);
    t.rotation = 0.62;
    t.anisotropy = 4;
    lawnDet = t;
  })();
  groundMesh.material.onBeforeCompile = function (sh) {
    sh.uniforms.uDet = { value: lawnDet };
    sh.fragmentShader = 'uniform sampler2D uDet;\n' + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n' +
      'vec3 dcol = texture2D(uDet, vMapUv * 0.235 + vec2(0.13, 0.57)).rgb;\n' +
      'diffuseColor.rgb *= mix(vec3(1.0), dcol * 1.45, 0.42);\n');
    applyDapple(sh);
  };
  if (PHOTO.lawn2 || PHOTO.grass) {
    groundMesh.material.map = PHOTO.lawn2 || PHOTO.grass;
    groundMesh.material.bumpMap = PHOTO.lawn2 || PHOTO.grass;
    groundMesh.material.bumpScale = 0.035;
    groundMesh.material.color.setHex(0xe6e6e6);
    groundMesh.material.needsUpdate = true;
  }
  groundMesh.material.needsUpdate = true;

  /* ---------------------------------------------------------------- path */
  var pathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.4, 0, 15.5),
    new THREE.Vector3(2.2, 0, 11.0),
    new THREE.Vector3(3.6, 0, 7.0),
    new THREE.Vector3(1.6, 0, 3.6),
    new THREE.Vector3(-0.2, 0, 1.2),
    new THREE.Vector3(-4.6, 0, 0.6),
    new THREE.Vector3(-7.6, 0, -2.6),
    new THREE.Vector3(-6.2, 0, -7.4),
    new THREE.Vector3(-1.4, 0, -10.2),
    new THREE.Vector3(4.2, 0, -9.0),
    new THREE.Vector3(8.2, 0, -4.0)
  ]);
  function pathAlphaTex() {
    var g = cv(128), x = g.x;
    var img = x.createImageData(128, 128);
    for (var i = 0; i < 128 * 128; i++) {
      var u = (i % 128) / 127;
      var edge = Math.min(u, 1 - u);
      var a = smoothstep(0.0, 0.30, edge);
      var n = 0.94 + 0.06 * RNG();
      var v = 255 * a * n;
      img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(g.c);
    t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    return t;
  }

  function pathTex() {
    var g = cv(128), x = g.x;
    var img = x.createImageData(128, 128);
    for (var i = 0; i < 128 * 128; i++) {
      var u = (i % 128) / 127;
      var edge = Math.min(u, 1 - u);
      var a = smoothstep(0.0, 0.22, edge);
      var n = 0.5 + 0.5 * RNG();
      img.data[i * 4] = 132 + n * 44;
      img.data[i * 4 + 1] = 114 + n * 40;
      img.data[i * 4 + 2] = 86 + n * 38;
      img.data[i * 4 + 3] = 255 * a * (0.75 + 0.25 * RNG());
    }
    x.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(g.c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 26);
    return t;
  }
  (function () {
    /* the ribbon is sampled right across its width and sits on the highest ground it
       covers, so the lawn underneath can never poke up through the sand */
    var N = 260, half = 0.92, C = 7;
    var pos = new Float32Array((N + 1) * C * 3), uv = new Float32Array((N + 1) * C * 2), idx = [];
    var pts = pathCurve.getSpacedPoints(N);
    var len = 0;
    for (var i = 0; i <= N; i++) {
      var p = pts[i];
      var pn = pts[Math.min(N, i + 1)], pp = pts[Math.max(0, i - 1)];
      var tx = pn.x - pp.x, tz = pn.z - pp.z;
      var tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      var nx = -tz, nz = tx;
      if (i > 0) len += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      var w = half * (1 + 0.12 * Math.sin(i * 0.4));
      var top = -1e9;
      for (var si = 0; si < C; si++) {
        var sgi = (si / (C - 1)) * 2 - 1;
        var sy = surface(p.x + nx * w * sgi, p.z + nz * w * sgi);
        if (sy > top) top = sy;
      }
      for (var s = 0; s < C; s++) {
        var sg = (s / (C - 1)) * 2 - 1;
        var x = p.x + nx * w * sg, z = p.z + nz * w * sg;
        var o = (i * C + s);
        pos[o * 3] = x; pos[o * 3 + 1] = top + 0.055; pos[o * 3 + 2] = z;
        uv[o * 2] = s / (C - 1); uv[o * 2 + 1] = len / 4.2;
      }
      if (i < N) {
        for (var kk = 0; kk < C - 1; kk++) {
          var a = i * C + kk, b = a + 1, c = a + C, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    var pcol = new Float32Array(pos.length);
    for (var ci = 0; ci < pos.length / 3; ci++) {
      var side = ci % 7;
      var f = 1.0 - 0.20 * Math.abs(side - 3) / 3;
      pcol[ci * 3] = f;
      pcol[ci * 3 + 1] = f;
      pcol[ci * 3 + 2] = f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    var mat = new THREE.MeshLambertMaterial({ map: PHOTO.path2 || PHOTO.path || pathTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, alphaMap: pathAlphaTex(), vertexColors: true });
    mat.color.setHex(0xffffff);
    PATH_MAT = mat;
    var m = new THREE.Mesh(g, mat);
    m.renderOrder = 1;
    scene.add(m);
  })();

  /* the lawn dips a touch under the path, so the sand always sits proud of it */
  (function () {
    var pos = groundGeo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i);
      var d = pathDist(x, z);
      if (d < 1.45) pos.setY(i, pos.getY(i) - 0.07 * (1 - smoothstep(0.90, 1.45, d)));
    }
    pos.needsUpdate = true;
    groundGeo.computeVertexNormals();
  })();

  var PATH_SAMPLES = null;
  function pathDist(x, z) {
    if (!PATH_SAMPLES) {
      PATH_SAMPLES = [];
      for (var i = 0; i <= 200; i++) PATH_SAMPLES.push(pathCurve.getPoint(i / 200));
    }
    var best = 1e9;
    for (var j = 0; j < PATH_SAMPLES.length; j++) {
      var p = PATH_SAMPLES[j];
      var d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  /* ---------------------------------------------------------------- grass blades */
  (function () {
    /* blade texture with a baked alpha fade over the bottom third, so tufts melt into the lawn instead of standing on dark cards */
    var tex = new THREE.Texture();
    (function () {
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement('canvas');
        cv.width = img.width; cv.height = img.height;
        var cx = cv.getContext('2d');
        cx.drawImage(img, 0, 0);
        cx.globalCompositeOperation = 'destination-in';
        var gg = cx.createLinearGradient(0, cv.height, 0, 0);
        gg.addColorStop(0, 'rgba(0,0,0,0)');
        gg.addColorStop(0.3, 'rgba(0,0,0,0)');
        gg.addColorStop(0.58, 'rgba(0,0,0,1)');
        gg.addColorStop(1, 'rgba(0,0,0,1)');
        cx.fillStyle = gg;
        cx.fillRect(0, 0, cv.width, cv.height);
        tex.image = cv;
        tex.needsUpdate = true;
      };
      img.src = tx('grassblade');
    })();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    var pos = [], nor = [], col = [], uvs = [], stiff = [];
    var clumps = 4600;
    var cBase = new THREE.Color('#d8e6b8'), cTip = new THREE.Color('#f4f8e4');
    for (var t = 0; t < clumps; t++) {
      var ang = rnd(0, TAU), rad = 28 * Math.pow(RNG(), 0.62);
      var bx = Math.cos(ang) * rad, bz = Math.sin(ang) * rad;
      if (pondDepth(bx, bz) > 0.12) continue;
      if (nearBed(bx, bz, 0.92)) continue;
      var pd = pathDist(bx, bz);
      if (pd < 1.45) continue;
      var dSpawn = Math.hypot(bx - 3.05, bz - 13.4);
      if (dSpawn < 6 && RNG() < 0.8 * (1 - dSpawn / 6)) continue;
      var gy = surface(bx, bz) - 0.02;
      var w = rnd(0.24, 0.44), h = w * rnd(0.6, 1.9);
      var tint = rnd(0.76, 1.14);
      var base = rnd(0, TAU);
      for (var c = 0; c < 3; c++) {
        var a = base + c * (Math.PI / 3) + rnd(-0.15, 0.15);
        var dx = Math.cos(a) * w * 0.5, dz = Math.sin(a) * w * 0.5;
        var lx = rnd(-0.07, 0.07), lz = rnd(-0.07, 0.07);
        var nn = new THREE.Vector3(-Math.sin(a) * 0.28, 1, Math.cos(a) * 0.28).normalize();
        var quad = [
          [bx - dx, gy, bz - dz, 0, 0],
          [bx + dx, gy, bz + dz, 1, 0],
          [bx - dx + lx, gy + h, bz - dz + lz, 0, 1],
          [bx + dx, gy, bz + dz, 1, 0],
          [bx + dx + lx, gy + h, bz + dz + lz, 1, 1],
          [bx - dx + lx, gy + h, bz - dz + lz, 0, 1]
        ];
        for (var q = 0; q < 6; q++) {
          var v = quad[q];
          pos.push(v[0], v[1], v[2]);
          nor.push(nn.x, nn.y, nn.z);
          var cc = cBase.clone().lerp(cTip, v[4] * 0.6).multiplyScalar(tint * (0.95 + 0.05 * v[4]));
          col.push(cc.r, cc.g, cc.b);
          uvs.push(v[3], v[4]);
          stiff.push(v[4]);
        }
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('stiff', new THREE.Float32BufferAttribute(stiff, 1));
    /* ground-cover layer: built straight into typed arrays, no manual stride maths */
    var covPos = [], covNor = [], covCol = [], covUv = [], covSt = [];
    for (var cv2 = 0; cv2 < 1900; cv2++) {
      var ca2 = rnd(0, TAU), cr2 = 26 * Math.pow(RNG(), 0.55);
      var cxp = Math.cos(ca2) * cr2, czp = Math.sin(ca2) * cr2;
      if (pondDepth(cxp, czp) > 0.12 || nearBed(cxp, czp, 0.8) || pathDist(cxp, czp) < 1.45) continue;
      var dS2 = Math.hypot(cxp - 3.05, czp - 13.4);
      if (dS2 < 5 && RNG() < 0.8 * (1 - dS2 / 5)) continue;
      var cgy = surface(cxp, czp) - 0.02;
      var cw = rnd(0.10, 0.20), chh = cw * rnd(0.5, 1.1);
      var caa = rnd(0, TAU);
      for (var cc2 = 0; cc2 < 2; cc2++) {
        var a2 = caa + cc2 * Math.PI / 2;
        var dx2 = Math.cos(a2) * cw * 0.5, dz2 = Math.sin(a2) * cw * 0.5;
        var nn2 = new THREE.Vector3(-Math.sin(a2) * 0.3, 1, Math.cos(a2) * 0.3).normalize();
        var quad2 = [
          [cxp - dx2, cgy, czp - dz2, 0, 0],
          [cxp + dx2, cgy, czp + dz2, 1, 0],
          [cxp - dx2, cgy + chh, czp - dz2, 0, 1],
          [cxp + dx2, cgy, czp + dz2, 1, 0],
          [cxp + dx2, cgy + chh, czp + dz2, 1, 1],
          [cxp - dx2, cgy + chh, czp - dz2, 0, 1]
        ];
        for (var qq = 0; qq < 6; qq++) {
          var vv = quad2[qq];
          covPos.push(vv[0], vv[1], vv[2]);
          covNor.push(nn2.x, nn2.y, nn2.z);
          var k2 = 0.74 + 0.26 * vv[4];
          covCol.push(k2, k2 * 1.04, k2 * 0.86);
          covUv.push(vv[3], vv[4]);
          covSt.push(vv[4]);
        }
      }
    }
    if (covPos.length) {
      var cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(covPos, 3));
      cg.setAttribute('normal', new THREE.Float32BufferAttribute(covNor, 3));
      cg.setAttribute('color', new THREE.Float32BufferAttribute(covCol, 3));
      cg.setAttribute('uv', new THREE.Float32BufferAttribute(covUv, 2));
      cg.setAttribute('stiff', new THREE.Float32BufferAttribute(covSt, 1));
      var covMat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: 0.06, transparent: true, depthWrite: true, side: THREE.DoubleSide });
      covMat.onBeforeCompile = function (sh2) {
        sh2.uniforms.uTime = uTime;
        sh2.vertexShader = 'attribute float stiff;\nvarying float vStiff;\nuniform float uTime;\n' + sh2.vertexShader;
        sh2.vertexShader = sh2.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vStiff = stiff;');
        sh2.fragmentShader = 'varying float vStiff;\n' + sh2.fragmentShader;
        sh2.fragmentShader = sh2.fragmentShader.replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n diffuseColor.a *= smoothstep(0.0, 0.36, vStiff);');
        sh2.vertexShader = sh2.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n' +
          'float wnd2=sin(uTime*1.1+position.x*0.6+position.z*0.8)*0.5;\n' +
          'transformed.x+=wnd2*0.03*stiff*stiff;\n');
      };
      FOLIAGEMATS.push(covMat);
      var covMesh = new THREE.Mesh(cg, covMat);
      covMesh.frustumCulled = false;
      scene.add(covMesh);
    }

    var mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: 0.06, transparent: true, depthWrite: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'attribute float stiff;\nvarying float vStiff;\nuniform float uTime;\n' + sh.vertexShader;
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vStiff = stiff;');
      sh.fragmentShader = 'varying float vStiff;\n' + sh.fragmentShader;
      sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n diffuseColor.a *= smoothstep(0.0, 0.36, vStiff);');
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n' +
        'float wnd=sin(uTime*1.25+position.x*0.5+position.z*0.72)*0.6+sin(uTime*2.3+position.x*1.6+position.z*0.9)*0.28;\n' +
        'transformed.x+=wnd*0.075*stiff*stiff;\n' +
        'transformed.z+=wnd*0.045*stiff*stiff;\n');
      applyDapple(sh);
    };
    var mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    window.__grass = mesh;
  })();

  /* ---------------------------------------------------------------- trees */
  var trees = [];          // collision + shadow blobs
  var trunkGeos = [];
  var leafSets = { broad: [], jacar: [], rose: [], euca: [], mango: [], inner: [] };
  var fruitSets = { mango: [] };

  function addBranch(list, tips, x, y, z, dir, len, rad, depth, opts) {
    var d = dir.clone().normalize();
    var g = new THREE.CylinderGeometry(rad * 0.66, rad, len, depth > 0 ? 7 : 5, 1, false);
    g.translate(0, len / 2, 0);
    var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    var m = new THREE.Matrix4().makeRotationFromQuaternion(q);
    m.setPosition(x, y, z);
    list.push(bake(g, m));
    var end = new THREE.Vector3(x, y, z).add(d.clone().multiplyScalar(len));
    if (depth > 0) {
      var n = rndi(3, 4);
      for (var i = 0; i < n; i++) {
        var nd = d.clone();
        var ax = new THREE.Vector3(rnd(-1, 1), rnd(-0.1, 0.4), rnd(-1, 1)).normalize();
        nd.applyAxisAngle(ax, rnd(0.42, 0.95)).normalize();
        if (nd.y < 0.12) { nd.y = 0.12 + RNG() * 0.25; nd.normalize(); }
        addBranch(list, tips, end.x, end.y, end.z, nd, len * rnd(0.55, 0.78), rad * 0.58, depth - 1, opts);
      }
    } else {
      tips.push({ p: end, s: len * rnd(1.4, 2.1) });
    }
  }

  var treeShadows = [];
  var contactShadows = [];

  function addTree(cx, cz, opts) {
    var baseY = surface(cx, cz);
    var h = opts.h, trunkR = opts.trunkR || h * 0.042;
    var tips = [];
    var start = new THREE.Vector3(rnd(-0.06, 0.06), 1, rnd(-0.06, 0.06)).normalize();
    var depth = opts.depth || 3;
    addBranch(trunkGeos, tips, cx, baseY, cz, start, h * (opts.trunkFrac || 0.30), trunkR, depth, opts);
    var species = opts.species || 'broad';
    var set = leafSets[species] || leafSets.broad;
    var i, k;
    var cen = new THREE.Vector3();
    for (i = 0; i < tips.length; i++) cen.add(tips[i].p);
    if (tips.length) cen.multiplyScalar(1 / tips.length);
    var spread = 0.6;
    for (i = 0; i < tips.length; i++) spread = Math.max(spread, tips[i].p.distanceTo(cen));
    var wide = opts.wide || 1.0, tall = opts.tall || 1.0;
    var perTip = opts.cards || 3;
    var leafScale = opts.leafScale || 1.0;
    var tmp = new THREE.Vector3();
    for (i = 0; i < tips.length; i++) {
      var tp = tips[i].p, sz = tips[i].s;
      for (k = 0; k < perTip; k++) {
        var g = new THREE.PlaneGeometry(1, 1);
        var rr = Math.pow(RNG(), 0.5);
        var px = tp.x + rnd(-1, 1) * sz * 0.7 * wide * rr;
        var py = tp.y + rnd(-1, 1) * sz * 0.5 * tall * rr;
        var pz = tp.z + rnd(-1, 1) * sz * 0.7 * wide * rr;
        var sc = sz * rnd(2.0, 2.8) * leafScale;
        var flip = RNG() < 0.5 ? -1 : 1;
        var m = M4(px, py, pz, rnd(-0.35, 0.35), rnd(0, TAU), rnd(-0.35, 0.35), sc * flip, sc, sc);
        tmp.set(px, py, pz);
        var dc = Math.min(1, tmp.distanceTo(cen) / Math.max(0.001, spread));
        var up = (py - (cen.y - spread * 0.7)) / Math.max(0.001, spread * 1.4);
        up = up < 0 ? 0 : (up > 1 ? 1 : up);
        var f = 1.02 + 0.12 * dc + 0.08 * up;
        set.push(setColor(bake(g, m), new THREE.Color(f, f, f)));
      }
    }
    // inner mass: the seamless leaf interior, a couple of big cards so the middle is not a blown-up photo
    for (k = 0; k < 2; k++) {
      var ig = new THREE.PlaneGeometry(1, 1);
      var isc = spread * rnd(1.15, 1.55);
      var im2 = M4(cen.x + rnd(-0.3, 0.3), cen.y + rnd(-0.2, 0.4), cen.z + rnd(-0.3, 0.3),
        rnd(-0.3, 0.3), rnd(0, TAU), rnd(-0.3, 0.3), isc, isc * 0.8, isc);
      var fv = rnd(0.62, 0.78);
      leafSets.inner.push(setColor(bake(ig, im2), new THREE.Color(fv, fv, fv)));
    }
    if (opts.fruit && fruitSets[opts.fruit]) {
      var fs = fruitSets[opts.fruit];
      for (var q = 0; q < (opts.fruitN || 8); q++) {
        var fg2 = new THREE.PlaneGeometry(1, 1);
        var a2 = rnd(0, TAU), rr2 = spread * rnd(0.72, 1.02);
        var fm2 = M4(cen.x + Math.cos(a2) * rr2, cen.y + rnd(-0.5, 0.2) * spread, cen.z + Math.sin(a2) * rr2,
          rnd(-0.25, 0.25), rnd(0, TAU), rnd(-0.25, 0.25), 1.25, 1.25, 1.25);
        fs.push(setColor(bake(fg2, fm2), new THREE.Color(1, 1, 1)));
      }
    }
    trees.push({ x: cx, z: cz, r: Math.max(trunkR * 2.6, spread * 0.85), cr: trunkR * 1.9 });
    treeShadows.push({ x: cx, z: cz, r: Math.max(1.5, spread * 1.15) });
  }

  /* layout: three tree types so the garden is not one shape repeated */
  var TYPE_SPREAD = { depth: 3, trunkFrac: 0.28, wide: 1.18, tall: 0.86, cards: 15 };
  var TYPE_TALL = { depth: 3, trunkFrac: 0.44, wide: 0.72, tall: 1.30, cards: 13 };
  var TYPE_BLOSSOM = { depth: 3, trunkFrac: 0.30, wide: 1.05, tall: 0.95, cards: 17 };
  function mix(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }

  /* LAB ONLY: painted hero tree replaces the photographic one at (3.2,-3.4) */
  (function () {
    var t = new THREE.TextureLoader().load('tex/tree-hero.webp');
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (location.search.indexOf('nomip') >= 0) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    var AT = (function(){ var mm = location.search.match(/[?&]at=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.22; })();
    var ATH = (function(){ var mm = location.search.match(/[?&]ath=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.22; })();
    var m = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: ATH, side: THREE.DoubleSide });
    /* LAB: engine-side depth tint - pull toward the live fog colour and drop saturation with distance */
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uTintCol = { value: scene.fog.color };
      sh.uniforms.uTintNear = { value: 4.0 };
      sh.uniforms.uTintFar = { value: 30.0 };
      sh.uniforms.uTintMax = { value: (function(){ var mm = location.search.match(/[?&]tint=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.28; })() };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uTintCol;\nuniform float uTintNear,uTintFar,uTintMax;')
        .replace('#include <fog_fragment>', [
          'float dt = clamp((length(vViewPosition) - uTintNear) / (uTintFar - uTintNear), 0.0, 1.0);',
          'float ta = dt * uTintMax;',
          'float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(lum), ta * 0.45);',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, uTintCol, ta);',
          '#include <fog_fragment>'
        ].join('\n'));
    };
    var H = 6.6, W = H * (867 / 1175);
    var g = new THREE.Group();
    for (var pi = 0; pi < 3; pi++) {
      var pl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
      pl.rotation.y = pi * Math.PI / 3;
      g.add(pl);
    }
    g.position.set(3.2, surface(3.2, -3.4) + H / 2 - 0.05, -3.4);
    scene.add(g);
    window.__paintedTree = 1;
    trees.push({ x: 3.2, z: -3.4, r: 1.5 });
    treeShadows.push({ x: 3.2, z: -3.4, r: 2.2 });
  })();
  /* LAB ONLY: painted background tree - same material + tint, smaller and further back */
  (function () {
    var t = new THREE.TextureLoader().load('tex/tree-bg.webp');
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (location.search.indexOf('nomip') >= 0) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    var AT = (function(){ var mm = location.search.match(/[?&]at=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.22; })();
    var MARK = location.search.indexOf('bgmark') >= 0;
    var m = MARK ? new THREE.MeshBasicMaterial({ color: 0xff00ff, transparent: true, alphaTest: AT, side: THREE.DoubleSide, fog: false })
                 : new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: AT, side: THREE.DoubleSide });
    if (!MARK) m.onBeforeCompile = function (sh) {
      sh.uniforms.uTintCol = { value: scene.fog.color };
      sh.uniforms.uTintNear = { value: 4.0 };
      sh.uniforms.uTintFar = { value: 30.0 };
      sh.uniforms.uTintMax = { value: (function(){ var mm = location.search.match(/[?&]tint=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.28; })() };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uTintCol;\nuniform float uTintNear,uTintFar,uTintMax;')
        .replace('#include <fog_fragment>', [
          'float dt = clamp((length(vViewPosition) - uTintNear) / (uTintFar - uTintNear), 0.0, 1.0);',
          'float ta = dt * uTintMax;',
          'float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(lum), ta * 0.45);',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, uTintCol, ta);',
          '#include <fog_fragment>'
        ].join('\n'));
    };
    var q = function (k, d) { var mm = location.search.match(new RegExp('[?&]' + k + '=(-?[0-9.]+)')); return mm ? parseFloat(mm[1]) : d; };
    var BX = q('bgx', 0.0), BZ = q('bgz', -13.6), H = q('bgh', 4.2);
    var W = H * (806 / 618);
    var g = new THREE.Group();
    for (var pi = 0; pi < 2; pi++) {
      var pl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
      pl.rotation.y = pi * Math.PI / 2;
      g.add(pl);
    }
    g.position.set(BX, surface(BX, BZ) + H / 2 - 0.05, BZ);
    scene.add(g);
    window.__bgTree = 1;
    trees.push({ x: BX, z: BZ, r: 1.2 });
    treeShadows.push({ x: BX, z: BZ, r: 1.6 });
  })();
  /* LAB ONLY: painted third tree (tall narrow) - same material + tint, smaller and further back */
  (function () {
    var t = new THREE.TextureLoader().load('tex/tree-bg2.webp');
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (location.search.indexOf('nomip') >= 0) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    var AT = (function(){ var mm = location.search.match(/[?&]at=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.22; })();
    var MARK = location.search.indexOf('t3mark') >= 0;
    var m = MARK ? new THREE.MeshBasicMaterial({ color: 0xff00ff, transparent: true, alphaTest: AT, side: THREE.DoubleSide, fog: false })
                 : new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: AT, side: THREE.DoubleSide });
    if (!MARK) m.onBeforeCompile = function (sh) {
      sh.uniforms.uTintCol = { value: scene.fog.color };
      sh.uniforms.uTintNear = { value: 4.0 };
      sh.uniforms.uTintFar = { value: 30.0 };
      sh.uniforms.uTintMax = { value: (function(){ var mm = location.search.match(/[?&]tint=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.28; })() };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uTintCol;\nuniform float uTintNear,uTintFar,uTintMax;')
        .replace('#include <fog_fragment>', [
          'float dt = clamp((length(vViewPosition) - uTintNear) / (uTintFar - uTintNear), 0.0, 1.0);',
          'float ta = dt * uTintMax;',
          'float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(lum), ta * 0.45);',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, uTintCol, ta);',
          '#include <fog_fragment>'
        ].join('\n'));
    };
    var q = function (k, d) { var mm = location.search.match(new RegExp('[?&]' + k + '=(-?[0-9.]+)')); return mm ? parseFloat(mm[1]) : d; };
    var BX = q('t3x', 6.0), BZ = q('t3z', -19.0), H = q('t3h', 8.5);
    var W = H * (493 / 1360);
    var g = new THREE.Group();
    for (var pi = 0; pi < 2; pi++) {
      var pl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
      pl.rotation.y = pi * Math.PI / 2;
      g.add(pl);
    }
    g.position.set(BX, surface(BX, BZ) + H / 2 - 0.05, BZ);
    scene.add(g);
    window.__bgTree2 = 1;
    trees.push({ x: BX, z: BZ, r: 1.2 });
    treeShadows.push({ x: BX, z: BZ, r: 1.6 });
  })();
  /* LAB: ?noglow hides every sprite so a glow bleed can be told apart from a cut edge */
  if (location.search.indexOf('noglow') >= 0) {
    scene.traverse(function (o) { if (o.isSprite) o.visible = false; });
  }
  addTree(-8.6, 2.6, mix(TYPE_TALL, { h: 8.4, species: 'broad', leafScale: 1.0, trunkR: 0.34 }));
  addTree(-5.2, -12.4, mix(TYPE_SPREAD, { h: 6.2, species: 'broad', leafScale: 1.1, trunkR: 0.28 }));
  addTree(9.8, -8.6, mix(TYPE_TALL, { h: 7.6, species: 'broad', leafScale: 0.95, trunkR: 0.24 }));
  addTree(11.2, 4.6, mix(TYPE_SPREAD, { h: 5.4, species: 'euca', leafScale: 1.05, trunkR: 0.22 }));
  addTree(-12.4, -4.2, mix(TYPE_TALL, { h: 6.8, species: 'broad', leafScale: 0.9, trunkR: 0.24 }));
  addTree(-5.6, 9.0, mix(TYPE_BLOSSOM, { h: 4.6, species: 'rose', leafScale: 0.9, trunkR: 0.19 }));
  addTree(10.9, 15.6, mix(TYPE_BLOSSOM, { h: 4.8, species: 'rose', leafScale: 0.9, trunkR: 0.19 }));
  addTree(-14.2, 10.4, mix(TYPE_SPREAD, { h: 5.4, species: 'jacar', leafScale: 0.95, trunkR: 0.22 }));
  addTree(13.6, -13.4, mix(TYPE_TALL, { h: 6.2, species: 'jacar', leafScale: 0.9, trunkR: 0.22 }));
  addTree(10.4, 8.6, mix(TYPE_SPREAD, { h: 5.8, species: 'jacar', leafScale: 1.05, trunkR: 0.26, cards: 4 }));
  addTree(-7.8, -6.4, mix(TYPE_TALL, { h: 6.6, species: 'jacar', leafScale: 1.0, trunkR: 0.24, cards: 4 }));
  addTree(0.6, -16.4, mix(TYPE_SPREAD, { h: 5.0, species: 'broad', leafScale: 0.95, trunkR: 0.2 }));

  /* ---------------------------------------------------------------- banana + mango */
  var bananaLeaves = [];
  var bananaFruit = [];
  var bananaStems = [];

  /* one banana leaf: a few alpha-cut cards of the painted blade laid along an arch
     that rises off the stem, bends over and droops past vertical at the tip.
     Cards are separated so sky shows between the blades. */
  var BAN_U0 = 0.300, BAN_U1 = 0.700, BAN_V0 = 0.090, BAN_V1 = 0.965;
  function bananaLeafCards(cx, baseY, cz, a, h0, L, Wd, stemR, out) {
    var N = 18;
    var ds = L / N;
    var dirx = Math.cos(a), dirz = Math.sin(a);
    var perpx = -dirz, perpz = dirx;
    var x = cx + dirx * stemR * 0.55, y = baseY + h0, z = cz + dirz * stemR * 0.55;
    var pts = [];
    for (var k = 0; k <= N; k++) {
      var t = k / N;
      var th = 1.05 - 2.95 * Math.pow(t, 1.55);
      pts.push({ x: x, y: y, z: z, t: t, th: th });
      x += dirx * Math.cos(th) * ds; y += Math.sin(th) * ds; z += dirz * Math.cos(th) * ds;
    }
    function halfW(t) {
      return Wd * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)), 0.55) * (1 - 0.42 * t * t);
    }
    var pos = [], uvs = [], idx = [];
    for (var k = 0; k <= N; k++) {
      var pt = pts[k];
      var w = halfW(pt.t);
      var T = new THREE.Vector3(dirx * Math.cos(pt.th), Math.sin(pt.th), dirz * Math.cos(pt.th)).normalize();
      var P0 = new THREE.Vector3(perpx, 0, perpz);
      var ang = 0.15 + pt.t * 1.25;
      var P = P0.clone().multiplyScalar(Math.cos(ang))
        .add(new THREE.Vector3().crossVectors(T, P0).multiplyScalar(Math.sin(ang)))
        .add(T.clone().multiplyScalar(T.dot(P0) * (1 - Math.cos(ang))));
      P.normalize();
      var Nn = new THREE.Vector3().crossVectors(T, P).normalize();
      var cup = 0.45 * w;
      pos.push(pt.x - P.x * w + Nn.x * cup, pt.y - P.y * w + Nn.y * cup, pt.z - P.z * w + Nn.z * cup);
      pos.push(pt.x + P.x * w + Nn.x * cup, pt.y + P.y * w + Nn.y * cup, pt.z + P.z * w + Nn.z * cup);
      var vv = BAN_V0 + (BAN_V1 - BAN_V0) * pt.t;
      uvs.push(BAN_U0, vv, BAN_U1, vv);
      if (k < N) { var b = k * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    out.push(g.toNonIndexed());
  }

  function addBanana(cx, cz, opts) {
    opts = opts || {};
    var baseY = surface(cx, cz);
    var h = opts.h || 3.8, stemR = opts.r || 0.095;
    var lean = opts.lean || 0.03;
    var g = new THREE.CylinderGeometry(stemR * 0.88, stemR * 1.12, h, 12, 1, false);
    g.translate(0, h / 2, 0);
    bananaStems.push(bake(g, M4(cx, baseY, cz, lean, rnd(0, TAU), lean * 0.6, 1, 1, 1)));
    var n = opts.leaves || 5;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * TAU + rnd(-0.10, 0.10);
      var sh = new THREE.CylinderGeometry(stemR * 1.04, stemR * 1.30, 0.24, 10, 1, false);
      sh.translate(0, 0.12, 0);
      bananaStems.push(bake(sh, M4(cx, baseY + h * (0.52 + 0.44 * (i / n)) - 0.06, cz, 0, a, 0, 1, 1, 1)));
      var h0 = h * (0.52 + 0.44 * (i / n)) + rnd(-0.05, 0.05);
      var L = h * rnd(0.86, 1.05);
      var Wd = L * rnd(0.28, 0.34);
      bananaLeafCards(cx + Math.sin(lean) * h0 * 0.5, baseY, cz, a, h0, L, Wd, stemR, bananaLeaves);
    }
    for (var k = 0; k < 0; k++) {
      var fg = new THREE.PlaneGeometry(1, 1);
      var fm = M4(cx + rnd(-0.14, 0.14), baseY + h * 0.72, cz + rnd(-0.14, 0.14),
        rnd(-0.15, 0.15), rnd(0, TAU), rnd(-0.15, 0.15), 0.95, 0.95, 0.95);
      bananaFruit.push(setColor(bake(fg, fm), new THREE.Color(1, 1, 1)));
    }
    trees.push({ x: cx, z: cz, r: 0.5, cr: stemR * 2.4 });
    treeShadows.push({ x: cx, z: cz, r: h * 0.5 });
    contactShadows.push({ x: cx, z: cz, r: 0.85, y: baseY });
  }
  addBanana(16.0, -6.0, { h: 2.5 });
  addBanana(13.4, -8.2, { h: 2.1 });
  addTree(12.5, -2.0, mix(TYPE_SPREAD, { h: 5.6, species: 'mango', leafScale: 1.0, trunkR: 0.24, fruit: 'mango', fruitN: 10 }));

  /* bushes - photographic leaf cards so shrubs read differently from tree canopies */
  var bushCardGeos = [];
  (function () {
    var bush = bushCardGeos;
    for (var i = 0; i < 26; i++) {
      var a = rnd(0, TAU), r = rnd(5, 20);
      var x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (pondDepth(x, z) > 0.02) continue;
      if (Math.hypot(x - 3.05, z - 13.4) < 5.5) continue;
      if (pathDist(x, z) < 2.2 || nearBed(x, z, 1.5)) continue;
      var by = surface(x, z);
      var n = rndi(3, 5);
      for (var j = 0; j < n; j++) {
        var g = new THREE.PlaneGeometry(1, 1);
        var s = rnd(0.9, 1.5);
        var bf = rnd(0.62, 0.95);
        bush.push(setColor(bake(g, M4(x + rnd(-0.5, 0.5), by + rnd(0.25, 0.7), z + rnd(-0.5, 0.5),
          rnd(-0.4, 0.4), rnd(0, TAU), rnd(-0.4, 0.4), s, s, s)), new THREE.Color(bf, bf, bf)));
      }
    }
    if (bush.length) {
      var bct = new THREE.TextureLoader().load(tx('leaf-broad'));
      bct.colorSpace = THREE.SRGBColorSpace; bct.anisotropy = 4;
      var bmesh = new THREE.Mesh(mergeAll(bush), new THREE.MeshLambertMaterial({
        map: bct, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true
      }));
      bmesh.frustumCulled = false; bmesh.receiveShadow = true; scene.add(bmesh);
    }
  })();

  var barkT = barkTex();
  (function () {
    var g = mergeAll(trunkGeos);
    var bmap = PHOTO.bark2 || PHOTO.bark || barkT;
    var m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: bmap, color: 0xffffff, bumpMap: bmap, bumpScale: 0.06 }));
    m.frustumCulled = false;
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  })();

  (function () {
    if (!treeShadows.length) return;
    var g = cv(128), x = g.x;
    var grd = x.createRadialGradient(64, 64, 2, 64, 64, 62);
    grd.addColorStop(0, 'rgba(24,34,18,0.55)');
    grd.addColorStop(0.55, 'rgba(24,34,18,0.28)');
    grd.addColorStop(1, 'rgba(24,34,18,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(g.c);
    t.colorSpace = THREE.SRGBColorSpace;
    var geos = [], i;
    for (i = 0; i < treeShadows.length; i++) {
      var sd = treeShadows[i];
      var p = new THREE.PlaneGeometry(sd.r * 2, sd.r * 2);
      p.rotateX(-Math.PI / 2);
      geos.push(bake(p, M4(sd.x + sd.r * 0.34, surface(sd.x, sd.z) + 0.025, sd.z + sd.r * 0.26)));
    }
    var mesh = new THREE.Mesh(mergeAll(geos), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.95 }));
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    scene.add(mesh);
  })();

  (function () {
    if (!contactShadows.length) return;
    var tex = softDiscTex(0.55);
    var geos = [];
    var SX = 0.42, SZ = 0.34;   /* shadows fall to the right and toward the camera, matching the backdrop */
    for (var i = 0; i < contactShadows.length; i++) {
      var c = contactShadows[i];
      var g = new THREE.PlaneGeometry(c.r * 3.6, c.r * 3.0);
      geos.push(bake(g, M4(c.x + SX * c.r, c.y + 0.035, c.z + SZ * c.r, -Math.PI / 2, 0, 0)));
    }
    var mesh = new THREE.Mesh(mergeAll(geos), new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, color: 0x1b2415, opacity: 0.42
    }));
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    scene.add(mesh);
  })();

  var leafPalettes = {};
  (function () {
    var bt = new THREE.TextureLoader().load(tx('leaf-banana'));
    bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 4;
    if (bananaLeaves.length) {
      var bGeo = mergeAll(bananaLeaves);
      var bm = new THREE.Mesh(bGeo, new THREE.MeshLambertMaterial({
        map: bt, side: THREE.DoubleSide, color: 0xffffff, alphaTest: 0.5,
        transparent: true, depthWrite: true, emissive: new THREE.Color(0x4a5c28)
      }));
      bm.frustumCulled = false; bm.receiveShadow = true; scene.add(bm);
    }
    if (bananaStems.length) {
      var stt = new THREE.TextureLoader().load(tx('stem-banana'));
      stt.colorSpace = THREE.SRGBColorSpace; stt.anisotropy = 4;
      stt.wrapS = THREE.RepeatWrapping; stt.wrapT = THREE.RepeatWrapping;
      stt.repeat.set(1, 18);
      var sm = new THREE.Mesh(mergeAll(bananaStems), new THREE.MeshLambertMaterial({ map: stt }));
      sm.frustumCulled = false; sm.receiveShadow = true; scene.add(sm);
    }
    if (bananaFruit.length) {
      var ft2 = new THREE.TextureLoader().load(tx('fruit-banana'));
      ft2.colorSpace = THREE.SRGBColorSpace; ft2.anisotropy = 4;
      var fm4 = new THREE.Mesh(mergeAll(bananaFruit), new THREE.MeshLambertMaterial({
        map: ft2, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, color: 0xffffff
      }));
      fm4.frustumCulled = false; scene.add(fm4);
    }
  })();
  Object.keys(fruitSets).forEach(function (key) {
    if (!fruitSets[key].length) return;
    var ft = new THREE.TextureLoader().load(tx('fruit-' + key));
    ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 4;
    var fm3 = new THREE.Mesh(mergeAll(fruitSets[key]), new THREE.MeshLambertMaterial({
      map: ft, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, color: 0xffffff
    }));
    fm3.frustumCulled = false; scene.add(fm3);
  });
  Object.keys(leafSets).forEach(function (key) {
    if (!leafSets[key].length) return;
    var g = mergeAll(leafSets[key]);
    var mat = new THREE.MeshLambertMaterial({
      map: FOLIAGE[key] || FOLIAGE.broad,
      transparent: true, alphaTest: 0.3,
      side: THREE.DoubleSide, color: 0xffffff, vertexColors: true
    });
    /* LAB: ?spmark paints each species' material a flat colour so the right canopy can be identified */
    /* LAB: ?fdim=k pulls the photographic canopy materials down, nothing else in the scene */
    (function () {
      var mm = location.search.match(/[?&]fdim=([0-9.]+)/);
      if (mm) mat.color = new THREE.Color(parseFloat(mm[1]), parseFloat(mm[1]), parseFloat(mm[1]));
    })();
    if (location.search.indexOf('spmark') >= 0) {
      var SPC = { broad: 0xff0000, jacar: 0x0040ff, rose: 0xff00ff, euca: 0x00ff00, inner: 0xffff00 };
      mat.color = new THREE.Color(SPC[key] || 0xffffff);
      mat.map = null;
    }
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader;
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n' +
        'float sw=sin(uTime*0.9+position.x*0.8+position.z*0.6)*0.5+sin(uTime*1.7+position.y*1.3)*0.2;\n' +
        'transformed.x+=sw*0.055;\n' +
        'transformed.z+=sw*0.045;\n');
    };
    FOLIAGEMATS.push(mat);
    var mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = false; mesh.receiveShadow = true;
    scene.add(mesh);
  });

  /* the horizon is the photographic backdrop now, so the old silhouette tree line is gone */

  buildCanopyMask();

  /* ---------------------------------------------------------------- flowers */
  /* feathered cut-out: blurred alpha so a flower sits in the grass instead of on it */
  function featherTex(src, blurPx, fadeFrom) {
    var t = new THREE.Texture();
    var img = new Image();
    if (typeof src === 'string' && src.indexOf('tex/') === 0) src = src.replace(/\.(jpg|png)$/i, '.webp');
    var LM = THREE.DefaultLoadingManager;
    if (LM) LM.itemStart(src);
    img.onload = function () {
      var cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      var cx = cv.getContext('2d');
      try { cx.filter = 'blur(' + blurPx + 'px)'; } catch (e) {}
      cx.drawImage(img, 0, 0);
      try { cx.filter = 'none'; } catch (e) {}
      cx.globalCompositeOperation = 'destination-in';
      var gg = cx.createLinearGradient(0, cv.height, 0, 0);
      gg.addColorStop(0, 'rgba(0,0,0,0)');
      gg.addColorStop(fadeFrom, 'rgba(0,0,0,0.35)');
      gg.addColorStop(Math.min(1, fadeFrom + 0.22), 'rgba(0,0,0,1)');
      gg.addColorStop(1, 'rgba(0,0,0,1)');
      cx.fillStyle = gg;
      cx.fillRect(0, 0, cv.width, cv.height);
      t.image = cv; t.needsUpdate = true;
      if (LM) LM.itemEnd(src);
    };
    img.onerror = function () { if (LM) LM.itemEnd(src); };
    img.src = src;
    return t;
  }
  var FLOWERMATS = [];
  var PLANT_CARDS = {}, PLANT_GREEN_TEX = null;
  var FLOWER = {
    daisy: featherTex(tx('flower-daisy'), 5, 0.1),
    blossom: featherTex(tx('flower-blossom'), 5, 0.1)
  };
  Object.keys(FLOWER).forEach(function (k) { FLOWER[k].colorSpace = THREE.SRGBColorSpace; FLOWER[k].anisotropy = 4; });
  (function () {
    var sets = { daisy: [], blossom: [] };
    var leafGeos = { broad: [], narrow: [], flowering: [], green: [] };
    var leafTex = new THREE.TextureLoader().load(tx('leaf-green'));
    leafTex.colorSpace = THREE.SRGBColorSpace;
    leafTex.anisotropy = 4;
    var CARD = {};
    ['broad', 'narrow', 'flowering'].forEach(function (k) {
      var t = new THREE.TextureLoader().load(tx('leaf-' + k));
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      CARD[k] = t;
    });
    PLANT_CARDS = CARD; PLANT_GREEN_TEX = leafTex;
    var cols = ['#ffffff', '#fff6fb', '#fdf4ff', '#fffdf2', '#f4f8ff'];
    function leaves(x, y, z, sc, card) {
      var bucket = leafGeos[card || 'green'] || leafGeos.green;
      for (var lf = 0; lf < 3; lf++) {
        var lg = new THREE.PlaneGeometry(sc * rnd(0.9, 1.5), sc * rnd(0.5, 0.9));
        var lc = new THREE.Color(1, 1, 1);
        bucket.push(setColor(bake(lg, M4(x + rnd(-0.04, 0.04), y + sc * 0.22, z + rnd(-0.04, 0.04), -0.95, rnd(0, TAU), 0)), lc));
      }
    }
    /* bed flowers: a leaf base at the soil line so they are planted, not lollipops */
    for (var b = 0; b < PLOT_POS.length; b++) {
      var bc = PLOT_POS[b];
      for (var i = 0; i < 5; i++) {
        var ba = (i / 5) * TAU + rnd(-0.35, 0.35);
        var br = rnd(0.12, 0.46);
        var x = bc[0] + Math.cos(ba) * br, z = bc[1] + Math.sin(ba) * br;
        if (pondDepth(x, z) > 0.05 || pathDist(x, z) < 1.1) continue;
        var y = surface(x, z);
        var hh = rnd(0.11, 0.19);
        var kind = RNG() < 0.62 ? 'daisy' : 'blossom';
        var geos = sets[kind];
        var tint = new THREE.Color(pick(cols));
        var s = rnd(0.13, 0.20);
        var st = new THREE.PlaneGeometry(0.018, hh);
        st.translate(0, hh / 2, 0);
        geos.push(setColor(bake(st, M4(x, y, z, 0, rnd(0, TAU), 0)), new THREE.Color('#6d8c4e')));
        leaves(x, y, z, s, kind === 'daisy' ? 'broad' : 'flowering');
        for (var k = 0; k < 2; k++) {
          var f = new THREE.PlaneGeometry(s, s);
          geos.push(setColor(bake(f, M4(x, y + hh, z, rnd(-0.3, 0.3), k * Math.PI / 2 + rnd(-0.35, 0.35), 0)), tint));
        }
      }
    }
    /* bed fill: the beds read as soil with a few flowers stuck in it. Each bed gets a low
       ground-cover mass and a few more heads. Local roll only - the shared RNG stream is
       left exactly where it was, so nothing else in the garden moves by a millimetre. */
    (function bedFill() {
      var sd = 20251212;
      function L(a, b) {
        sd = (sd + 0x6D2B79F5) | 0;
        var t = Math.imul(sd ^ sd >>> 15, 1 | sd);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return a + (((t ^ t >>> 14) >>> 0) / 4294967296) * (b - a);
      }
      function leavesL(x, y, z, sc, card) {
        var bucket = leafGeos[card] || leafGeos.green;
        for (var lf = 0; lf < 3; lf++) {
          var lg = new THREE.PlaneGeometry(sc * L(0.9, 1.5), sc * L(0.5, 0.9));
          bucket.push(setColor(bake(lg, M4(x + L(-0.05, 0.05), y + sc * 0.22, z + L(-0.05, 0.05), -0.95, L(0, TAU), 0)), new THREE.Color(1, 1, 1)));
        }
      }
      for (var bb = 0; bb < PLOT_POS.length; bb++) {
        var bx2 = PLOT_POS[bb][0], bz2 = PLOT_POS[bb][1], ii;
        /* ground cover across the soil so the bed is planted, not bare earth */
        for (ii = 0; ii < 26; ii++) {
          var gx = bx2 + L(-0.53, 0.53), gz = bz2 + L(-0.53, 0.53);
          leavesL(gx, surface(gx, gz) + 0.045, gz, L(0.10, 0.175), L(0, 1) < 0.55 ? 'broad' : 'green');
        }
        /* extra heads, low and inside the frame */
        for (ii = 0; ii < 6; ii++) {
          var a2 = L(0, TAU), r2 = L(0.08, 0.46);
          var x2 = bx2 + Math.cos(a2) * r2, z2 = bz2 + Math.sin(a2) * r2;
          var y2 = surface(x2, z2) + 0.04;
          var hh2 = L(0.10, 0.17);
          var kd = L(0, 1) < 0.62 ? 'daisy' : 'blossom';
          var gs2 = sets[kd];
          var st2 = new THREE.PlaneGeometry(0.018, hh2);
          st2.translate(0, hh2 / 2, 0);
          gs2.push(setColor(bake(st2, M4(x2, y2, z2, 0, L(0, TAU), 0)), new THREE.Color('#6d8c4e')));
          leavesL(x2, y2, z2, L(0.12, 0.19), kd === 'daisy' ? 'broad' : 'flowering');
          var tint2 = new THREE.Color(cols[Math.floor(L(0, cols.length))]);
          for (var fk2 = 0; fk2 < 2; fk2++) {
            var fs2 = L(0.11, 0.17);
            gs2.push(setColor(bake(new THREE.PlaneGeometry(fs2, fs2), M4(x2, y2 + hh2, z2, L(-0.3, 0.3), fk2 * Math.PI / 2 + L(-0.35, 0.35), 0)), tint2));
          }
        }
      }
    })();

    /* wildflowers: three real clumps, a handful each, clear of paths and bed frames, no overlaps */
    var placed = [];
    var clumps = [[-1.6, 6.2], [6.6, 0.8], [-7.2, 8.6]];
    for (var cb = 0; cb < clumps.length; cb++) {
      var cn = rndi(4, 6);
      for (var ci = 0; ci < cn; ci++) {
        var fx = clumps[cb][0] + rnd(-0.6, 0.6), fz = clumps[cb][1] + rnd(-0.6, 0.6);
        if (pathDist(fx, fz) < 1.5 || pondDepth(fx, fz) > 0.05 || nearBed(fx, fz, 1.05)) continue;
        var clash = false;
        for (var pi = 0; pi < placed.length; pi++) { if (Math.hypot(placed[pi][0] - fx, placed[pi][1] - fz) < 0.26) { clash = true; break; } }
        if (clash) continue;
        placed.push([fx, fz]);
        var fy = surface(fx, fz);
        var fhh = rnd(0.14, 0.26);
        var fkind = RNG() < 0.6 ? 'daisy' : 'blossom';
        var fgeos = sets[fkind];
        var ftint = new THREE.Color(pick(cols));
        var fs = rnd(0.10, 0.18);
        var fst = new THREE.PlaneGeometry(0.016, fhh);
        fst.translate(0, fhh / 2, 0);
        fgeos.push(setColor(bake(fst, M4(fx, fy, fz, 0, rnd(0, TAU), 0)), new THREE.Color('#6d8c4e')));
        leaves(fx, fy, fz, fs, (kind === 'rose' || kind === 'jasmine' || kind === 'cluster') ? 'flowering' : (kind === 'tomato' ? 'narrow' : 'broad'));
        for (var fk = 0; fk < 2; fk++) {
          fgeos.push(setColor(bake(new THREE.PlaneGeometry(fs, fs), M4(fx, fy + fhh, fz, rnd(-0.3, 0.3), fk * Math.PI / 2 + rnd(-0.35, 0.35), 0)), ftint));
        }
      }
    }
    Object.keys(sets).forEach(function (key) {
      if (!sets[key].length) return;
      var g = mergeAll(sets[key]);
      var mat = new THREE.MeshBasicMaterial({
        map: FLOWER[key], transparent: true, alphaTest: 0.22,
        side: THREE.DoubleSide, vertexColors: true
      });
      FLOWERMATS.push(mat);
      var mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      scene.add(mesh);
    });
    Object.keys(leafGeos).forEach(function (ck) {
      if (!leafGeos[ck].length) return;
      var lm = new THREE.Mesh(mergeAll(leafGeos[ck]), new THREE.MeshLambertMaterial({
        map: ck === 'green' ? leafTex : CARD[ck],
        transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true
      }));
      lm.frustumCulled = false;
      lm.receiveShadow = true;
      scene.add(lm);
    });
  })();

  /* ---------------------------------------------------------------- lawn patches (breaks up the mid-ground band) */
  (function () {
    var tex = softDiscTex(0.62);
    var geos = [];
    for (var i = 0; i < 46; i++) {
      var a = rnd(0, TAU), r = rnd(6, 27);
      var x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (pondDepth(x, z) > 0.03) continue;
      var w = rnd(1.4, 4.2), h = w * rnd(0.6, 1.1);
      var g = new THREE.PlaneGeometry(w, h);
      geos.push(bake(g, M4(x, surface(x, z) + 0.02, z, -Math.PI / 2, 0, rnd(0, TAU))));
    }
    if (!geos.length) return;
    var m = new THREE.Mesh(mergeAll(geos), new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, color: 0x3f5230, opacity: 0.24
    }));
    m.renderOrder = 1;
    m.frustumCulled = false;
    scene.add(m);
  })();

  /* ---------------------------------------------------------------- planted borders (photo cut-outs) */
  (function () {
    var kinds = ['rose', 'daisy2', 'cluster', 'tomato', 'basil', 'jasmine'];
    var spots = [];
    var rows = [[4.2, 12.2], [4.2, 10.0], [4.2, 7.8], [4.2, 5.6], [8.2, 12.2], [8.2, 9.8], [8.2, 7.4], [8.2, 5.0],
      [-2.6, 3.2], [-5.4, 2.2], [-8.4, -3.2], [2.6, 1.4]];
    for (var r = 0; r < rows.length; r++) spots.push(rows[r]);
    var geosByKind = {};
    for (var k = 0; k < kinds.length; k++) geosByKind[kinds[k]] = [];
    for (var i = 0; i < spots.length; i++) {
      var kind = kinds[i % kinds.length];
      var list = geosByKind[kind];
      var n = rndi(2, 4);
      for (var j = 0; j < n; j++) {
        var x = spots[i][0] + rnd(-0.7, 0.7), z = spots[i][1] + rnd(-0.7, 0.7);
        if (pathDist(x, z) < 1.35 || pondDepth(x, z) > 0.04 || nearBed(x, z, 0.7)) continue;
        var nearPot = false;
        for (var pq = 0; pq < POT_POS.length; pq++) {
          if (Math.hypot(x - POT_POS[pq][0], z - POT_POS[pq][1]) < 1.45) { nearPot = true; break; }
        }
        if (nearPot) continue;                       /* never stand the player inside a cut-out */
        var y = surface(x, z);
        var h = rnd(0.55, 0.95);
        var w = h * rnd(0.85, 1.1);
        var a = rnd(0, TAU);
        for (var c = 0; c < 2; c++) {
          var g = new THREE.PlaneGeometry(w, h);
          geosByKind[kind].push(setColor(bake(g, M4(x, y + h / 2, z, 0, a + c * Math.PI / 2, 0, 1, 1, 1)),
            new THREE.Color(1, 1, 1)));
        }
        contactShadows.push({ x: x, z: z, r: w * 0.7, y: y });
      }
    }
    Object.keys(geosByKind).forEach(function (key) {
      if (!geosByKind[key].length) return;
      var tex = featherTex(tx('plant-' + key), 3, 0.12);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      var mesh = new THREE.Mesh(mergeAll(geosByKind[key]), new THREE.MeshLambertMaterial({
        map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, color: 0xffffff
      }));
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      scene.add(mesh);
    });
  })();

  /* ---------------------------------------------------------------- rocks */
  (function () {
    var geos = [];
    var spots = [];
    var clusters = [[4.9, 3.4], [-6.2, 2.4], [-2.4, 8.6], [8.6, 8.4]];
    for (var ci = 0; ci < clusters.length; ci++) {
      var cn = ci === 0 ? 3 : 2;
      for (var cj = 0; cj < cn; cj++) {
        var ca = (cj / cn) * TAU + ci * 0.7;
        spots.push([clusters[ci][0] + Math.cos(ca) * 0.55, clusters[ci][1] + Math.sin(ca) * 0.55]);
      }
    }
    for (var i = 0; i < spots.length; i++) {
      var x = spots[i][0], z = spots[i][1];
      if (pathDist(x, z) < 1.7 || pondDepth(x, z) > 0.05 || nearBed(x, z, 1.2)) continue;
      var y = surface(x, z);
      var s = rnd(0.24, 0.55);
      var g = new THREE.DodecahedronGeometry(s, 1);
      var col = new THREE.Color().setHSL(0.09, 0.05, rnd(0.74, 0.94));
      geos.push(setColor(bake(g, M4(x, y + s * 0.22, z, rnd(-0.6, 0.6), rnd(0, TAU), rnd(-0.6, 0.6), rnd(0.85, 1.3), rnd(0.5, 0.8), rnd(0.85, 1.3))), col));
      contactShadows.push({ x: x, z: z, r: s * 1.9, y: y });
    }
    var mesh = new THREE.Mesh(mergeAll(geos), new THREE.MeshLambertMaterial({ map: PHOTO.stone2 || PHOTO.stone || null, bumpMap: PHOTO.stone2 || PHOTO.stone || null, bumpScale: 0.05, vertexColors: true, flatShading: true }));
    mesh.frustumCulled = false;
    scene.add(mesh);
  })();

  /* ---------------------------------------------------------------- pond */
  var waterU = {
    uTime: uTime,
    uDeep: { value: new THREE.Color('#0e2a33') },
    uShallow: { value: new THREE.Color('#2f6a6a') },
    uSky: { value: new THREE.Color('#bcd8e4') },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uRip: { value: 1.0 },
    uRadius: { value: 6.0 }
  };
  var waterMat = new THREE.ShaderMaterial({
    uniforms: waterU, transparent: true, depthWrite: true,
    vertexShader: 'attribute float aR;attribute vec3 acol;varying vec3 vW;varying vec2 vL;varying float vR;varying vec3 vC;void main(){vR=aR;vC=acol;vL=position.xy;vec4 wp=modelMatrix*vec4(position,1.0);vW=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
    fragmentShader: [
      'varying vec3 vW;varying vec2 vL;varying float vR;varying vec3 vC;uniform float uTime,uRip,uRadius;uniform vec3 uDeep,uShallow,uSky,uSun;',
      'void main(){',
      '  vec3 v=normalize(cameraPosition-vW);',
      '  float fres=pow(1.0-clamp(v.y,0.0,1.0),2.2);',
      '  float t=uTime;',
      '  float a1=sin(vW.x*2.1+t*0.85);',
      '  float a2=sin(vW.z*1.7-t*0.65);',
      '  float a3=sin((vW.x+vW.z)*3.7+t*1.35);',
      '  vec2 gd=vec2(cos(vW.x*2.1+t*0.85)*2.1+cos((vW.x+vW.z)*3.7+t*1.35)*3.7,cos(vW.z*1.7-t*0.65)*1.7+cos((vW.x+vW.z)*3.7+t*1.35)*3.7)*0.016*uRip;',
      '  vec3 n=normalize(vec3(-gd.x,1.0,-gd.y));',
      '  float spec=pow(max(dot(reflect(-normalize(uSun),n),v),0.0),40.0);',
      '  float wave=(a1+a2+a3*0.6)/2.6;',
      '  float skyf=clamp(0.33+0.40*fres+0.20*wave*uRip,0.0,1.0);',
      '  vec3 col=mix(uDeep,uSky,skyf);',
      '  col*=1.0+0.07*sin(vW.x*0.75+t*0.19)+0.05*sin(vW.z*1.05-t*0.23)+0.035*sin((vW.x-vW.z)*1.6+t*0.31);',
      '  float f1=sin(vW.x*7.3+t*1.55)+sin(vW.z*9.1-t*1.85)+sin((vW.x*0.7-vW.z*1.1)*12.7+t*2.3);',
      '  float f2=sin(vW.x*0.52+t*0.11)*sin(vW.z*0.63-t*0.09);',
      '  col*=1.0+0.034*f1/3.0+0.075*f2;',
      '  col=mix(col,uShallow,clamp(0.16+0.26*wave,0.0,0.5)*(1.0-fres));',
      '  float dEdge=(1.0-vR)*uRadius;',
      '  float shore=1.0-smoothstep(0.0,0.62,dEdge);',
      '  col=mix(col,uDeep*0.8,shore*0.7);',
      '  col+=vec3(0.05,0.055,0.05)*smoothstep(0.45,0.95,wave)*uRip;',
      '  float rel=clamp((length(cameraPosition.xz-vW.xz)/uRadius-0.40)/0.95,0.0,1.0);',
      '  float treef=smoothstep(0.30,1.0,rel);',
      '  col=mix(col,vec3(0.055,0.085,0.070),treef*0.62);',
      '  col+=vec3(0.9,0.95,1.0)*pow(max(dot(reflect(-normalize(uSun),n),v),0.0),9.0)*0.10*uRip*(1.0-treef);',
      '  col+=vec3(1.0,0.97,0.9)*spec*0.5*uRip;',
      '  col*=vC;',
      '  col*=mix(1.0,0.60,smoothstep(0.52,1.0,vR));',
      '  float a=1.0-smoothstep(0.90,1.0,vR);',
      '  gl_FragColor=vec4(col,a);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}'
    ].join('\n')
  });
  function shoreWob(a) { return 1 + 0.075 * Math.sin(a * 3 + 0.7) + 0.045 * Math.sin(a * 7 + 2.1) + 0.030 * Math.sin(a * 11 - 1.2); }
  var WATER_Y = 0;
  (function () {
    WATER_Y = surface(POND.x, POND.z) + 0.33;
    waterU.uRadius.value = POND.r + 0.35;
    var RWd = POND.r + 0.35, AWd = 96, RGWd = 9, iw;
    var wPos = [0, 0, 0], wR = [0], wCol = [1, 1, 1], wIdx = [];
    for (iw = 1; iw <= RGWd; iw++) {
      var tw = Math.pow(iw / RGWd, 0.9);
      for (var aw = 0; aw < AWd; aw++) {
        var anw = (aw / AWd) * TAU, rrw = RWd * shoreWob(anw) * tw;
        var lx = Math.cos(anw) * rrw, ly = Math.sin(anw) * rrw;
        var wx = POND.x + lx, wz = POND.z - ly;
        wPos.push(lx, ly, 0); wR.push(tw);
        var tone = 1 + 0.050 * Math.sin(wx * 0.85 + 1.1) * Math.cos(wz * 0.72 - 0.4) + 0.028 * Math.sin((wx + wz) * 1.9);
        var shd = 1, ti2;
        for (ti2 = 0; ti2 < trees.length; ti2++) {
          var tr2 = trees[ti2], dt2 = Math.hypot(wx - tr2.x, wz - tr2.z), rr3 = tr2.r * 3.0;
          if (dt2 < rr3) shd *= 1 - 0.20 * (1 - dt2 / rr3);
        }
        wCol.push(tone * shd, tone * shd * 1.015, tone * shd * 0.975);
      }
    }
    for (iw = 0; iw < AWd; iw++) wIdx.push(0, 1 + iw, 1 + (iw + 1) % AWd);
    for (iw = 1; iw < RGWd; iw++) {
      var o0 = 1 + (iw - 1) * AWd, o1 = 1 + iw * AWd;
      for (var aw2 = 0; aw2 < AWd; aw2++) {
        var q0 = o0 + aw2, q1 = o0 + (aw2 + 1) % AWd, q2 = o1 + aw2, q3 = o1 + (aw2 + 1) % AWd;
        wIdx.push(q0, q2, q1, q1, q2, q3);
      }
    }
    var wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    wg.setAttribute('aR', new THREE.Float32BufferAttribute(wR, 1));
    wg.setAttribute('acol', new THREE.Float32BufferAttribute(wCol, 3));
    wg.setIndex(wIdx);
    var w = new THREE.Mesh(wg, waterMat);
    w.rotation.x = -Math.PI / 2;
    w.position.set(POND.x, WATER_Y, POND.z);
    scene.add(w);
    /* painted shore: a band of wet earth and mossy fringe dropped onto the basin wall, so the
       water meets the grass on a brush edge instead of a cut circle */
    (function () {
      var g2 = cv(256), x2 = g2.x;
      x2.clearRect(0, 0, 256, 256);
      var grd2 = x2.createLinearGradient(0, 0, 0, 256);
      grd2.addColorStop(0.00, 'rgba(46,38,28,0.94)');
      grd2.addColorStop(0.30, 'rgba(62,54,36,0.92)');
      grd2.addColorStop(0.58, 'rgba(74,76,42,0.78)');
      grd2.addColorStop(0.82, 'rgba(84,96,50,0.34)');
      grd2.addColorStop(1.00, 'rgba(92,104,56,0)');
      x2.fillStyle = grd2; x2.fillRect(0, 0, 256, 256);
      var tones = ['#4a4030', '#5d6b3a', '#3c3324', '#6b7a44', '#7d6a4a'];
      for (var bi = 0; bi < 190; bi++) {
        var bx2 = rnd(0, 256), by2 = Math.pow(RNG(), 1.5) * 210, br2 = rnd(2, 10);
        x2.globalAlpha = rnd(0.10, 0.30);
        x2.fillStyle = pick(tones);
        for (var wi = -1; wi <= 1; wi++) {
          x2.beginPath(); x2.arc(bx2 + wi * 256, by2, br2, 0, TAU); x2.fill();
        }
      }
      x2.globalAlpha = 1;
      var st2 = new THREE.CanvasTexture(g2.c);
      st2.colorSpace = THREE.SRGBColorSpace;
      st2.wrapS = THREE.RepeatWrapping; st2.wrapT = THREE.ClampToEdgeWrapping;
      st2.anisotropy = 4;
      var A = 120, RINGS = 6, R0 = POND.r + 0.02, R1 = POND.r + 1.90;
      var sPos = [], sUv = [], sIdx = [];
      for (var ai = 0; ai <= A; ai++) {
        var an = (ai / A) * TAU;
        for (var ri = 0; ri <= RINGS; ri++) {
          var tt = ri / RINGS;
          var wob = shoreWob(an);
          var rr2 = (R0 + (R1 - R0) * tt) * wob;
          var sx = POND.x + Math.cos(an) * rr2, sz = POND.z + Math.sin(an) * rr2;
          sPos.push(sx, surface(sx, sz) + 0.045, sz);
          sUv.push(ai / A, tt);
        }
      }
      for (var ai2 = 0; ai2 < A; ai2++) {
        for (var ri2 = 0; ri2 < RINGS; ri2++) {
          var p0 = ai2 * (RINGS + 1) + ri2, p1 = p0 + 1, p2 = p0 + (RINGS + 1), p3 = p2 + 1;
          sIdx.push(p0, p2, p1, p1, p2, p3);
        }
      }
      var sg2 = new THREE.BufferGeometry();
      sg2.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      sg2.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
      sg2.setIndex(sIdx);
      sg2.computeVertexNormals();
      var sm2 = new THREE.Mesh(sg2, new THREE.MeshLambertMaterial({
        map: st2, transparent: true, depthWrite: false, side: THREE.DoubleSide
      }));
      sm2.renderOrder = 1;
      sm2.frustumCulled = false;
      scene.add(sm2);
    })();
    /* lily pads: a handful, clumped near the shore, feathered rim with a pad notch,
       each sitting in its own soft shadow in the water instead of on top of it */
    var padTex = (function () {
      var s = 128, g = cv(s), x = g.x;
      x.clearRect(0, 0, s, s);
      var c = s / 2, R = s * 0.47, i;
      for (i = 0; i < 1100; i++) {
        var a = rnd(0, TAU), rr = Math.sqrt(RNG()) * R;
        x.fillStyle = pick(['#3f6b39', '#4b7a40', '#356030', '#5a8449', '#2f5629']);
        x.globalAlpha = 0.30;
        x.beginPath(); x.arc(c + Math.cos(a) * rr, c + Math.sin(a) * rr, rnd(2, 7), 0, TAU); x.fill();
      }
      x.globalAlpha = 1;
      var mk2 = document.createElement('canvas'); mk2.width = mk2.height = s;
      var mx = mk2.getContext('2d');
      var grd = mx.createRadialGradient(c, c, R * 0.60, c, c, R);
      grd.addColorStop(0, 'rgba(0,0,0,1)');
      grd.addColorStop(0.70, 'rgba(0,0,0,0.93)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      mx.fillStyle = grd; mx.beginPath(); mx.arc(c, c, R, 0, TAU); mx.fill();
      mx.globalCompositeOperation = 'destination-out';
      mx.beginPath(); mx.moveTo(c, c); mx.arc(c, c, R * 1.05, -0.19, 0.19); mx.closePath(); mx.fill();
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(mk2, 0, 0);
      x.globalCompositeOperation = 'source-over';
      return tex(g.c, 0);
    })();
    var pads = [], padSh = [];
    var CLUMP = [[3.72, 2.62], [4.55, 2.28]];
    for (var ci = 0; ci < CLUMP.length; ci++) {
      var ca = CLUMP[ci][0], cd = CLUMP[ci][1];
      var ccx = POND.x + Math.cos(ca) * cd, ccz = POND.z + Math.sin(ca) * cd;
      var np = ci === 0 ? 3 : 2;
      for (var pj = 0; pj < np; pj++) {
        var a2 = rnd(0, TAU), r2 = Math.sqrt(RNG()) * 0.44;
        var px = ccx + Math.cos(a2) * r2, pz = ccz + Math.sin(a2) * r2;
        var rad = rnd(0.22, 0.34);
        var padTint = new THREE.Color().setHSL(rnd(0.235, 0.285), rnd(0.20, 0.34), rnd(0.58, 0.82));
        pads.push(setColor(bake(new THREE.PlaneGeometry(rad * 2, rad * 2), M4(px, WATER_Y + 0.010, pz, -Math.PI / 2, 0, rnd(0, TAU))), padTint));
        padSh.push(bake(new THREE.PlaneGeometry(rad * 3.7, rad * 3.7), M4(px + 0.07, WATER_Y + 0.004, pz + 0.07, -Math.PI / 2, 0, 0)));
      }
    }
    var pm = new THREE.Mesh(mergeAll(pads), new THREE.MeshLambertMaterial({ map: padTex, transparent: true, alphaTest: 0.22, side: THREE.DoubleSide, vertexColors: true }));
    pm.frustumCulled = false;
    scene.add(pm);
    var psh = new THREE.Mesh(mergeAll(padSh), new THREE.MeshBasicMaterial({ map: softDiscTex(0.6), transparent: true, depthWrite: false, color: 0x0a1a1e, opacity: 0.42 }));
    psh.renderOrder = 2; psh.frustumCulled = false;
    scene.add(psh);
    // rim stones
    var stones = [];
    function addStone(x, z, s, sunk, sy, ang) {
      var dg = new THREE.DodecahedronGeometry(s, 1);
      stones.push(setColor(bake(dg, M4(x, surface(x, z) + s * (0.17 - sunk * 0.34), z,
        rnd(-0.45, 0.45), ang + rnd(-0.8, 0.8), rnd(-0.45, 0.45),
        rnd(0.78, 1.35), sy, rnd(0.78, 1.35))),
        new THREE.Color().setHSL(rnd(0.06, 0.12), rnd(0.03, 0.11), rnd(0.58, 0.92))));
      contactShadows.push({ x: x, z: z, r: s * 1.6, y: surface(x, z) });
    }
    (function () {
      var sa = -0.35;
      while (sa < TAU - 0.30) {
        sa += rnd(0.055, 0.150) + (RNG() < 0.16 ? rnd(0.22, 0.40) : 0);
        if (sa >= TAU - 0.30) break;
        var rrS = POND.r + 0.44 + rnd(-0.18, 0.34);
        var xs = POND.x + Math.cos(sa) * rrS, zs = POND.z + Math.sin(sa) * rrS;
        var big = RNG() < 0.20;
        var sS = big ? rnd(0.29, 0.41) : rnd(0.13, 0.27);
        addStone(xs, zs, sS, rnd(0.0, 0.55), rnd(0.40, 0.72), sa);
        if (RNG() < 0.24) {
          var sa2 = sa + rnd(-0.055, 0.055), rrS2 = rrS + rnd(-0.26, 0.26);
          addStone(POND.x + Math.cos(sa2) * rrS2, POND.z + Math.sin(sa2) * rrS2,
            sS * rnd(0.42, 0.78), rnd(0.1, 0.7), rnd(0.35, 0.65), sa2);
        }
      }
    })();
    var sm = new THREE.Mesh(mergeAll(stones), new THREE.MeshLambertMaterial({ map: PHOTO.stone2 || PHOTO.stone || null, bumpMap: PHOTO.stone2 || PHOTO.stone || null, bumpScale: 0.05, vertexColors: true, flatShading: true }));
    sm.frustumCulled = false;
    scene.add(sm);
  })();

  /* ---------------------------------------------------------------- bench + lanterns */
  var lanterns = [];
  (function () {
    var woodMap = PHOTO.wood2 || PHOTO.wood || null;
    var wood = new THREE.MeshLambertMaterial({ map: woodMap, color: woodMap ? 0xffffff : 0x8a5f3c });
    var grp = new THREE.Group();
    function box(w, h, d, x, y, z, rx) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
      m.position.set(x, y, z); if (rx) m.rotation.x = rx; grp.add(m);
    }
    var i;
    for (i = 0; i < 3; i++) box(1.55, 0.05, 0.14, 0, 0.44, -0.16 + i * 0.17);
    for (i = 0; i < 3; i++) box(1.55, 0.11, 0.05, 0, 0.60 + i * 0.15, -0.26, -0.16);
    box(0.07, 0.44, 0.44, -0.68, 0.22, 0);
    box(0.07, 0.44, 0.44, 0.68, 0.22, 0);
    box(0.06, 0.52, 0.06, -0.68, 0.72, -0.26, -0.16);
    box(0.06, 0.52, 0.06, 0.68, 0.72, -0.26, -0.16);
    var bTex = new THREE.TextureLoader().load(tx('prop-bench'));
    bTex.colorSpace = THREE.SRGBColorSpace;
    bTex.anisotropy = 4;
    var bMat = new THREE.MeshLambertMaterial({ map: bTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xffffff });
    var bH = 1.55, bW = bH * (1024 / 636);
    var bx = 3.6, bz = 3.4, by = surface(bx, bz);
    var bb = new THREE.Mesh(new THREE.PlaneGeometry(bW, bH), bMat);
    bb.position.set(bx, by + bH / 2 - 0.22, bz);
    bb.rotation.y = -2.55;
    scene.add(bb);
    var shTex = softDiscTex(0.5);
    var bs = new THREE.Mesh(new THREE.PlaneGeometry(bW * 0.95, bW * 0.34), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, color: 0x141a10, opacity: 0.55 }));
    bs.rotation.x = -Math.PI / 2;
    bs.position.set(bx + 0.35, by + 0.03, bz + 0.28);
    bs.renderOrder = 3;
    scene.add(bs);

    var metalMap = PHOTO.metal2 || PHOTO.metal || null;
    var postMat = new THREE.MeshLambertMaterial({ map: metalMap, color: metalMap ? 0xffffff : 0x4a4a52 });
    var lampTex = new THREE.TextureLoader().load(tx('prop-lamp'));
    lampTex.colorSpace = THREE.SRGBColorSpace;
    lampTex.anisotropy = 4;
    var lampMat = new THREE.MeshLambertMaterial({ map: lampTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: 0xffffff });
    var glassMat = new THREE.MeshLambertMaterial({ color: 0xdfe3e6, emissive: 0xffcf7a, emissiveIntensity: 0.0, transparent: true, opacity: 0.92 });
    var spots = [];
    var SIDES = [1.05, -1.05];
    var NPOST = 6;
    function clearOfTrees(px, pz) {
      for (var ti = 0; ti < trees.length; ti++) {
        var tr = trees[ti];
        if (Math.hypot(px - tr.x, pz - tr.z) < (tr.r * 2.6 + 1.5)) return false;
      }
      return true;
    }
    for (var pi = 0; pi < NPOST; pi++) {
      var base = 0.07 + (pi / (NPOST - 1)) * 0.86;
      for (var si = 0; si < 2; si++) {
        var off = SIDES[si];
        var placed = false;
        for (var tryi = 0; tryi < 14 && !placed; tryi++) {
          var dir = (tryi % 2 === 0) ? 1 : -1;
          var tt = base + dir * Math.ceil(tryi / 2) * 0.016;
          if (tt < 0.03 || tt > 0.97) continue;
          var pc = pathCurve.getPoint(tt);
          var pt = pathCurve.getTangent(tt);
          var nx = -pt.z, nz = pt.x;
          var nl = Math.hypot(nx, nz) || 1;
          var px = pc.x + (nx / nl) * off, pz = pc.z + (nz / nl) * off;
          if (!clearOfTrees(px, pz)) continue;
          if (pondDepth(px, pz) > 0.02) continue;
          spots.push([px, pz, Math.atan2(-nx / nl, -nz / nl)]);
          placed = true;
        }
      }
    }
    /* one post out at about 6.6 m on the right, anchoring the right edge of the
       frame from a distance where its card reads as a lamp instead of a slab */
    (function () {
      var bx = 0, bz = 0, bd = 1e9;
      for (var q = 0; q <= 200; q++) {
        var pp = pathCurve.getPoint(q / 200);
        var dd = Math.hypot(pp.x - 3.05, pp.z - 13.4);
        if (Math.abs(dd - 6.6) < bd) { bd = Math.abs(dd - 6.6); bx = pp.x; bz = pp.z; }
      }
      var dx = bx - 3.05, dz = bz - 13.4, dl = Math.hypot(dx, dz) || 1;
      var nx = -dz / dl, nz = dx / dl;
      if (nx < 0) { nx = -nx; nz = -nz; }
      spots.push([bx + nx * 1.35, bz + nz * 1.35, Math.atan2(-nx, -nz)]);
    })();
    /* drop only the posts within arm's length of the spawn: at that distance the
       lamp card fills the frame and reads as a solid pale slab instead of a lamp */
    spots = spots.filter(function (sp) { return Math.hypot(sp[0] - 3.05, sp[1] - 13.4) >= 4.6; });
    for (var i = 0; i < spots.length; i++) {
      var x = spots[i][0], z = spots[i][1], y = surface(x, z);
      var g = new THREE.Group();
      var PH = 2.35, PW = PH * (90 / 640);
      var NOCARD = location.search.indexOf('nocard') >= 0;
      var cardA = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), lampMat);
      cardA.position.y = PH / 2 - 0.03; if (!NOCARD) g.add(cardA);
      var cardB = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), lampMat);
      cardB.position.y = PH / 2 - 0.03; cardB.rotation.y = Math.PI / 2; if (!NOCARD) g.add(cardB);
      var pl = new THREE.PointLight(0xffc477, 0, 9, 2);
      pl.position.y = 1.95; g.add(pl);
      g.position.set(x, y, z);
      if (spots[i][2] !== undefined) g.rotation.y = spots[i][2];
      scene.add(g);
      /* the pool is a soft glow laid on the lawn, sampled on a grid and dropped onto the
         terrain, so a fold in the ground can never cut a straight edge across it */
      var pgeo = new THREE.PlaneGeometry(4.2, 4.2, 10, 10);
      pgeo.rotateX(-Math.PI / 2);
      (function (pg, cx, cz, cy) {
        var pp = pg.attributes.position;
        for (var vi = 0; vi < pp.count; vi++) {
          pp.setY(vi, surface(cx + pp.getX(vi), cz + pp.getZ(vi)) + 0.035 - cy);
        }
        pg.computeVertexNormals();
      })(pgeo, x, z, y);
      var pool = new THREE.Mesh(pgeo, new THREE.MeshBasicMaterial({
        map: warmPoolTex(), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending
      }));
      pool.position.set(x, y, z);
      pool.renderOrder = 3;
      pool.frustumCulled = false;
      scene.add(pool);
      var glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex(), color: 0xffd79a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
      }));
      glow.position.set(x, y + 1.95, z);
      glow.scale.set(1.25, 1.25, 1.25);
      scene.add(glow);
      contactShadows.push({ x: x, z: z, r: 0.42, y: y });
      lanterns.push({ light: pl, pool: pool, glow: glow });
    }
  })();

  /* ---------------------------------------------------------------- more scenes (her words:
     "زودلي من المناظر دي في كل الجنينة"). Lamps, benches, stone clusters and flower borders,
     spread along the walkway. Every element here uses its own local roll, so nothing already
     placed moves, and everything is merged or carded so the frame cost stays flat. New lamps
     carry the glow sprite and the ground pool but no point light - six more real lights on her
     phone is the one thing in this pass that could cost frame rate. */
  (function () {
    var s = 20261212;
    function rr() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    function rr2(a, b) { return a + (b - a) * rr(); }
    var PN = 180, pp = pathCurve.getSpacedPoints(PN);
    function pathDist(x, z) {
      var best = 1e9;
      for (var i = 0; i <= PN; i++) {
        var dx = x - pp[i].x, dz = z - pp[i].z, d = dx * dx + dz * dz;
        if (d < best) best = d;
      }
      return Math.sqrt(best);
    }
    var placed = [];
    function free(x, z, pad, minPath) {
      if (pathDist(x, z) < (minPath || 1.9) + pad) return false;            /* the walkway stays clear */
      if (nearBed(x, z, 0.75 + pad)) return false;
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 1.4 + pad) return false;
      if (Math.hypot(x - 3.05, z - 13.4) < 2.8) return false;  /* where she starts */
      if (Math.hypot(x, z) > 26) return false;
      for (var ti = 0; ti < trees.length; ti++) {
        var tr = trees[ti];
        if (Math.hypot(x - tr.x, z - tr.z) < tr.r * 1.05 + 0.8 + pad) return false;
      }
      for (var q = 0; q < placed.length; q++) {
        if (Math.hypot(x - placed[q][0], z - placed[q][1]) < placed[q][2] + pad) return false;
      }
      return true;
    }
    function at(t, off) {                       /* a point `off` metres to the side of the path */
      var p = pathCurve.getPointAt(t), p2 = pathCurve.getPointAt(Math.min(1, t + 0.004));
      var tx = p2.x - p.x, tz = p2.z - p.z, tl = Math.hypot(tx, tz) || 1;
      var nx = -tz / tl, nz = tx / tl;
      return { x: p.x + nx * off, z: p.z + nz * off, yaw: Math.atan2(nx, nz) };
    }

    var COUNT = { lamp: 0, bench: 0, stone: 0, border: 0, flowers: 0 };

    /* ---- lamp posts: cards + ground pool + one shared glow sprite material, no point light */
    var lampTex = new THREE.TextureLoader().load(tx('prop-lamp'));
    lampTex.colorSpace = THREE.SRGBColorSpace; lampTex.anisotropy = 4;
    var lampMat = new THREE.MeshLambertMaterial({ map: lampTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
    var lampGeos = [], poolGeos = [];
    var glowMat = new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd79a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    var LAMP_T = [0.10, 0.20, 0.30, 0.40, 0.50, 0.60, 0.70, 0.80, 0.90, 0.97];
    for (var li = 0; li < LAMP_T.length; li++) {
      var side = li % 2 === 0 ? 1 : -1;
      var lp = at(LAMP_T[li], 1.95 * side);
      if (!free(lp.x, lp.z, 0.1, 1.45)) continue;
      var ly = surface(lp.x, lp.z), LH = 2.9, LW = LH * 0.141;
      var gA = new THREE.PlaneGeometry(LW, LH); gA.translate(0, LH / 2, 0);
      lampGeos.push(setColor(bake(gA, M4(lp.x, ly, lp.z, 0, lp.yaw, 0)), new THREE.Color(1, 1, 1)));
      var gB = new THREE.PlaneGeometry(LW, LH); gB.translate(0, LH / 2, 0);
      lampGeos.push(setColor(bake(gB, M4(lp.x, ly, lp.z, 0, lp.yaw + Math.PI / 2, 0)), new THREE.Color(1, 1, 1)));
      var pg = new THREE.PlaneGeometry(3.6, 3.6, 8, 8);
      pg.rotateX(-Math.PI / 2);
      var pp2 = pg.attributes.position;
      for (var vi = 0; vi < pp2.count; vi++) {
        pp2.setY(vi, surface(lp.x + pp2.getX(vi), lp.z + pp2.getZ(vi)) + 0.035 - ly);
      }
      pg.translate(lp.x, ly, lp.z);
      poolGeos.push(pg);
      var sp = new THREE.Sprite(glowMat);
      sp.position.set(lp.x, ly + LH * 0.86, lp.z);
      sp.scale.set(1.15, 1.15, 1.15);
      scene.add(sp);
      contactShadows.push({ x: lp.x, z: lp.z, r: 0.34, y: ly });
      placed.push([lp.x, lp.z, 1.3]);
      COUNT.lamp++;
    }
    if (lampGeos.length) {
      var lm2 = new THREE.Mesh(mergeAll(lampGeos), lampMat);
      lm2.castShadow = true; scene.add(lm2);
    }
    if (poolGeos.length) {
      var pm2 = new THREE.Mesh(mergeAll(poolGeos), new THREE.MeshBasicMaterial({
        map: warmPoolTex(), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending
      }));
      pm2.renderOrder = 3; pm2.frustumCulled = false; scene.add(pm2);
      /* the night pass walks `lanterns`; these carry a dummy light so nothing has to change
         there, and the shared glow material means one opacity update lights them all */
      lanterns.push({ light: { intensity: 0 }, pool: pm2, glow: { material: glowMat }, glass: null });
    }

    /* ---- benches: a card and a soft shadow, turned to face the walkway */
    var bTex2 = new THREE.TextureLoader().load(tx('prop-bench'));
    bTex2.colorSpace = THREE.SRGBColorSpace; bTex2.anisotropy = 4;
    var bMat2 = new THREE.MeshLambertMaterial({ map: bTex2, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
    var benchGeos = [], benchShad = [];
    /* benches go where there is real room: on the grass beyond the bed row, facing the beds,
       and one beside the pond. The beds are hers to plant in, so no bed pad gets shrunk. */
    var BENCH_AT = [[8.55, 9.55, -Math.PI / 2], [8.75, 6.30, -Math.PI / 2], [-1.50, 3.65, Math.PI], [8.30, 3.30, -Math.PI / 2]];
    for (var bi = 0; bi < BENCH_AT.length; bi++) {
      var bp = { x: BENCH_AT[bi][0], z: BENCH_AT[bi][1], yaw: BENCH_AT[bi][2] };
      if (!free(bp.x, bp.z, 0.3, 1.9)) continue;
      var by2 = surface(bp.x, bp.z), BH = 1.5, BW = BH * 1.609;
      var bg = new THREE.PlaneGeometry(BW, BH); bg.translate(0, BH / 2, 0);
      benchGeos.push(setColor(bake(bg, M4(bp.x, by2, bp.z, 0, bp.yaw + Math.PI, 0)), new THREE.Color(1, 1, 1)));
      var shg = new THREE.PlaneGeometry(BW * 0.92, BW * 0.30);
      shg.rotateX(-Math.PI / 2);
      benchShad.push(bake(shg, M4(bp.x + 0.3, by2 + 0.03, bp.z + 0.25)));
      placed.push([bp.x, bp.z, 1.6]);
      COUNT.bench++;
    }
    if (benchGeos.length) {
      var bm2 = new THREE.Mesh(mergeAll(benchGeos), bMat2);
      bm2.castShadow = true; scene.add(bm2);
      var shm = new THREE.Mesh(mergeAll(benchShad), new THREE.MeshBasicMaterial({ map: softDiscTex(0.5), transparent: true, depthWrite: false, color: 0x141a10, opacity: 0.5 }));
      shm.renderOrder = 3; scene.add(shm);
    }

    /* ---- stone clusters: a few stones together, merged into one mesh */
    var stoneGeos = [];
    for (var cl = 0; cl < 5; cl++) {
      var tcl = 0.10 + cl * 0.17, scl = cl % 2 === 0 ? 1 : -1;
      var cp = at(tcl, 4.6 * scl);
      if (!free(cp.x, cp.z, 0.7, 2.0)) continue;
      var n = 3;
      for (var st = 0; st < n; st++) {
        var ang = rr2(0, Math.PI * 2), rad = rr2(0.15, 0.55);
        var sxp = cp.x + Math.cos(ang) * rad, szp = cp.z + Math.sin(ang) * rad;
        var sy2 = surface(sxp, szp);
        var r0 = rr2(0.16, 0.30), g2 = new THREE.SphereGeometry(r0, 7, 5);
        g2.scale(1.25, rr2(0.6, 0.85), 1.0);
        stoneGeos.push(setColor(bake(g2, M4(sxp, sy2 + r0 * 0.35, szp, rr2(0, 1), rr2(0, 6), 0)), new THREE.Color(0.72 + rr() * 0.2, 0.72 + rr() * 0.2, 0.70 + rr() * 0.2)));
        COUNT.stone++;
      }
      placed.push([cp.x, cp.z, 1.1]);
    }
    if (stoneGeos.length) {
      var sm2 = new THREE.Mesh(mergeAll(stoneGeos), new THREE.MeshLambertMaterial({ map: PHOTO.stone2 || PHOTO.stone, vertexColors: true }));
      sm2.castShadow = true; sm2.receiveShadow = true; scene.add(sm2);
    }

    /* ---- flower borders: a short run of flower cards hugging the edge of the walkway */
    var dTex = new THREE.TextureLoader().load(tx('flower-daisy'));
    dTex.colorSpace = THREE.SRGBColorSpace;
    var borderGeos = [], borderStems = [];
    var BT = [0.10, 0.20, 0.34, 0.40, 0.50, 0.60, 0.68, 0.80];
    for (var bi2 = 0; bi2 < BT.length; bi2++) {
      var bside2 = bi2 % 2 === 0 ? 1 : -1;
      var c0 = at(BT[bi2], 1.95 * bside2);
      var p0 = pathCurve.getPointAt(BT[bi2]), p1 = pathCurve.getPointAt(Math.min(1, BT[bi2] + 0.004));
      var dirx = p1.x - p0.x, dirz = p1.z - p0.z, dl = Math.hypot(dirx, dirz) || 1;
      dirx /= dl; dirz /= dl;
      var ok = true, made = 0;
      for (var fi = 0; fi < 12; fi++) {
        var along = (fi / 11 - 0.5) * 2.0;
        var jitter = rr2(-0.18, 0.18);
        var fx = c0.x + dirx * along - dirz * jitter;
        var fz = c0.z + dirz * along + dirx * jitter;
        if (pathDist(fx, fz) < 1.35) continue;                 /* never in the walkway */
        if (nearBed(fx, fz, 0.35)) continue;
        if (Math.hypot(fx - POND.x, fz - POND.z) < POND.r + 0.8) continue;
        var fy = surface(fx, fz), fs2 = rr2(0.14, 0.22);
        /* a real stem: the head sits on it instead of floating over the soil, so a flower
           standing half a metre from her feet still reads as a plant and not a cut-out */
        var stemH = rr2(0.10, 0.17);
        var sg2 = new THREE.CylinderGeometry(0.0055, 0.0100, stemH, 4, 1);
        sg2.translate(0, stemH / 2, 0);
        borderStems.push(setColor(bake(sg2, M4(fx, fy - 0.01, fz, rr2(-0.09, 0.09), 0, rr2(-0.09, 0.09))), new THREE.Color('#54703a')));
        var fg = new THREE.PlaneGeometry(fs2, fs2);
        borderGeos.push(setColor(bake(fg, M4(fx, fy + stemH - 0.01, fz, rr2(-0.25, 0.25), rr2(0, 6.28), 0)), new THREE.Color(1, 1, 1)));
        made++; COUNT.flowers++;
      }
      if (made) { COUNT.border++; placed.push([c0.x, c0.z, 0.9]); } else ok = false;
    }
    if (borderGeos.length) {
      var fm5 = new THREE.Mesh(mergeAll(borderGeos), new THREE.MeshBasicMaterial({ map: dTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true }));
      fm5.receiveShadow = true; scene.add(fm5);
    }
    if (borderStems.length) {
      var sm5 = new THREE.Mesh(mergeAll(borderStems), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      sm5.castShadow = true; sm5.receiveShadow = true; scene.add(sm5);
    }

    /* scene counts stripped for the deploy */
  })();

  /* ---------------------------------------------------------------- shadows (blobs) */
  (function () {
    var geos = [];
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i];
      var r = t.r * 4.5 + 1.6;
      var g = new THREE.PlaneGeometry(r * 2, r * 2);
      geos.push(bake(g, M4(t.x, surface(t.x, t.z) + 0.05, t.z, -Math.PI / 2, 0, 0)));
    }
    var m = new THREE.Mesh(mergeAll(geos), new THREE.MeshBasicMaterial({
      map: softDiscTex(0.42), transparent: true, depthWrite: false, color: 0x1a2410, opacity: 0.5
    }));
    m.renderOrder = 2;
    m.frustumCulled = false;
    scene.add(m);
    window.__shadowMesh = m;
  })();

  /* ---------------------------------------------------------------- fireflies + butterflies */
  var fireflies = (function () {
    var N = 90, pos = new Float32Array(N * 3), ph = [];
    for (var i = 0; i < N; i++) {
      var a = rnd(0, TAU), r = rnd(2, 16);
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = rnd(0.4, 2.4); pos[i * 3 + 2] = Math.sin(a) * r;
      ph.push(rnd(0, TAU));
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var m = new THREE.PointsMaterial({
      map: glowTex(), color: 0xffe9a8, size: 0.17, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    });
    var p = new THREE.Points(g, m);
    p.frustumCulled = false;
    scene.add(p);
    return { pts: p, ph: ph, base: pos.slice(0) };
  })();

  var butterflies = [];
  (function () {
    /* one wing: forewing + hindwing as two separate lobes, each drawn full size in
       dark brown and then inset in warm orange, so the margin is crisp on the outside.
       The wing hinges at x=0 and extends along +x; image bottom maps to the insect's front. */
    var wingT = (function () {
      var sz = 256, g = cv(sz), x = g.x;
      x.clearRect(0, 0, sz, sz);
      var FORE = { cx: 132, cy: 186, rx: 118, ry: 56, rot: -0.18 };
      var HIND = { cx: 96, cy: 66, rx: 82, ry: 46, rot: 0.30 };
      var M = 0.13;
      function ell(o, k, fill) {
        x.beginPath();
        x.ellipse(o.cx, o.cy, o.rx * k, o.ry * k, o.rot, 0, TAU);
        x.fillStyle = fill; x.fill();
      }
      ell(FORE, 1, '#2b1a08'); ell(HIND, 1, '#2b1a08');
      ell(FORE, 1 - M, '#f0a03a'); ell(HIND, 1 - M, '#e08f2c');
      x.save();
      x.beginPath(); x.ellipse(FORE.cx, FORE.cy, FORE.rx * (1 - M), FORE.ry * (1 - M), FORE.rot, 0, TAU); x.clip();
      var grd = x.createLinearGradient(20, 140, 250, 235);
      grd.addColorStop(0, 'rgba(255,232,180,0.90)');
      grd.addColorStop(0.55, 'rgba(255,196,120,0.25)');
      grd.addColorStop(1, 'rgba(150,80,20,0.35)');
      x.fillStyle = grd; x.fillRect(0, 0, sz, sz);
      x.strokeStyle = 'rgba(52,28,10,0.90)';
      x.lineWidth = 5; x.lineCap = 'round';
      var veins = [
        [10, 168, 120, 232], [10, 172, 196, 214], [10, 176, 244, 190],
        [10, 158, 96, 96], [10, 152, 164, 62]
      ];
      for (var vi = 0; vi < veins.length; vi++) {
        var v = veins[vi];
        x.beginPath(); x.moveTo(v[0], v[1]);
        x.quadraticCurveTo((v[0] + v[2]) / 2, (v[1] + v[3]) / 2 - 12, v[2], v[3]);
        x.stroke();
      }
      x.restore();
      x.fillStyle = 'rgba(43,26,8,0.95)';
      x.beginPath(); x.ellipse(10, 156, 30, 40, 0, 0, TAU); x.fill();
      return tex(g.c, 0);
    })();
    var wingGeo = new THREE.PlaneGeometry(0.092, 0.088);
    wingGeo.rotateX(-Math.PI / 2);
    wingGeo.translate(0.046, 0, 0);
    var wingMat = new THREE.MeshLambertMaterial({ map: wingT, transparent: true, alphaTest: 0.30, side: THREE.DoubleSide, depthWrite: false, color: 0xffffff });
    var bodyGeo = new THREE.CylinderGeometry(0.0105, 0.0075, 0.050, 8);
    bodyGeo.rotateX(Math.PI / 2);
    var bodyMat = new THREE.MeshBasicMaterial({ color: 0x2e1c0c });
    var headGeo = new THREE.SphereGeometry(0.0105, 7, 6);
    var abdomenGeo = new THREE.SphereGeometry(0.0110, 8, 7);
    abdomenGeo.scale(1, 0.80, 1.5);
    var antGeo = new THREE.BufferGeometry();
    antGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0.004, 0.010, 0.034, 0.024, 0.036, 0.082,
      -0.004, 0.010, 0.034, -0.024, 0.036, 0.082
    ]), 3));
    var antMat = new THREE.LineBasicMaterial({ color: 0x241407, transparent: true, opacity: 0.9 });
    for (var i = 0; i < 7; i++) {
      var grp = new THREE.Group();
      var wl = new THREE.Mesh(wingGeo, wingMat);
      var wr = new THREE.Mesh(wingGeo, wingMat);
      wr.scale.x = -1;
      grp.add(wl); grp.add(wr);
      grp.add(new THREE.Mesh(bodyGeo, bodyMat));
      var ab = new THREE.Mesh(abdomenGeo, bodyMat);
      ab.position.z = -0.030;
      grp.add(ab);
      var hd = new THREE.Mesh(headGeo, bodyMat);
      hd.position.z = 0.026;
      grp.add(hd);
      grp.add(new THREE.Line(antGeo, antMat));
      var hx = rnd(-7.5, 7.5), hz = rnd(-4.5, 12.0);
      var u = {
        home: { x: hx, z: hz }, roam: rnd(2.4, 4.6),
        x: hx, z: hz, tx: hx, tz: hz,
        y: rnd(0.85, 1.45), speed: rnd(0.32, 0.55),
        state: 'cruise', timer: rnd(0.5, 2.5),
        flapPhase: rnd(0, TAU), flapRate: rnd(15, 21),
        bob: rnd(0, TAU), yaw: rnd(0, TAU), yawTo: rnd(0, TAU),
        wl: wl, wr: wr
      };
      bugTarget(u);
      grp.userData = u;
      grp.position.set(u.x, surface(u.x, u.z) + u.y, u.z);
      scene.add(grp);
      butterflies.push(grp);
    }
  })();

  /* ================================================================ store */
  var STORE_KEY = 'bahga.v1';
  var store = (function () {
    var d = { plots: {}, lineIdx: null, muted: false, pos: null, watered: {} };
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) { var j = JSON.parse(raw); if (j && j.v === 1 && j.d) d = j.d; }
    } catch (e) { }
    if (!d.plots) d.plots = {};
    return {
      d: d,
      save: function () {
        try { localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, d: d, t: Date.now() })); } catch (e) { }
      }
    };
  })();

  /* ================================================================ seeds */
  var SEEDS = [
    { id: 'rose', name: 'ورد', sub: 'بلوم أحمر', bloom: '#d2405c', leaf: '#3d6b30', h: 0.95, type: 'bush', card: 'flowering', flower: 'blossom' },
    { id: 'jasmine', name: 'ياسمين', sub: 'نجوم بيضة وريحة', bloom: '#f6f2df', leaf: '#4a7a3c', h: 1.30, type: 'climber', card: 'flowering', flower: 'blossom' },
    { id: 'basil', name: 'ريحان', sub: 'ورق غامق وريحة', bloom: '#e9e5c6', leaf: '#2c5528', h: 0.60, type: 'bush', card: 'broad', flower: 'blossom' },
    { id: 'mint', name: 'نعناع', sub: 'بينتشر على الأرض', bloom: '#dfe6cf', leaf: '#3f7a45', h: 0.38, type: 'spread', card: 'green', flower: 'blossom' },
    { id: 'tomato', name: 'طماطم', sub: 'حمرا بعد يومين', bloom: '#e8b93a', leaf: '#42703a', h: 1.15, type: 'vine', card: 'narrow', flower: 'daisy' },
    { id: 'sunflower', name: 'عبّاد الشمس', sub: 'طويل وبص على الشمس', bloom: '#f0c235', leaf: '#4c7a35', h: 1.35, type: 'tall', card: 'broad', flower: 'daisy' }
  ];
  var STAGE_AT = [0, 5, 14, 26, 40];       // effective growth hours per stage
  var STAGE_NAME = ['بذرة', 'برعم صغير', 'نبتة', 'براعم', 'مزهرة'];

  /* ================================================================ soil beds */
  var PLOTS = PLOT_POS;
  var plotMeshes = [], plotRing = null, plots = [];
  var SOIL_EMPTY = null, SOIL_DUG = null, DIG_GEO = null, DIG_MAT = null, digSpot = null;

  function soilTex() {
    var g = cv(256), x = g.x;
    x.fillStyle = '#5a4632'; x.fillRect(0, 0, 256, 256);
    var i;
    for (i = 0; i < 9000; i++) {
      x.fillStyle = pick(['#6b543c', '#4a3826', '#7a6146', '#3f2f1f', '#8a7358']);
      x.globalAlpha = rnd(0.3, 0.9);
      x.fillRect(rnd(0, 256), rnd(0, 256), rnd(1, 4), rnd(1, 4));
    }
    x.globalAlpha = 1;
    for (i = 0; i < 70; i++) {
      x.strokeStyle = 'rgba(40,28,16,.45)'; x.lineWidth = rnd(2, 6);
      var yy = rnd(0, 256);
      x.beginPath(); x.moveTo(0, yy); x.lineTo(256, yy + rnd(-6, 6)); x.stroke();
    }
    return tex(g.c, 1);
  }

  (function buildPlots() {
    var soilT = soilTex();
    var soilMap = PHOTO.soil2 || PHOTO.soil || soilT;
    var dugMap = PHOTO.soil || soilMap;
    var matEmpty = new THREE.MeshLambertMaterial({ map: soilMap, color: 0xf4ece0, bumpMap: soilMap, bumpScale: 0.34, vertexColors: true });
    var matDug = new THREE.MeshLambertMaterial({ map: dugMap, color: 0xc9b49a, bumpMap: dugMap, bumpScale: 0.44, vertexColors: true });
    SOIL_EMPTY = matEmpty; SOIL_DUG = matDug;
    for (var i = 0; i < PLOTS.length; i++) {
      var x = PLOTS[i][0], z = PLOTS[i][1], y = surface(x, z);
      var g = new THREE.PlaneGeometry(1.24, 1.24, 9, 9);
      var pos = g.attributes.position;
      for (var v = 0; v < pos.count; v++) {
        var ex = Math.abs(pos.getX(v) / 0.62), ez = Math.abs(pos.getY(v) / 0.62);
        var edge = Math.min(1, Math.max(ex, ez));
        pos.setZ(v, rnd(-0.026, 0.030) * (1 - edge * 0.75) + 0.014 * (1 - edge * edge));
      }
      g.computeVertexNormals();
      var sc = new Float32Array(pos.count * 3);
      for (var v2 = 0; v2 < pos.count; v2++) {
        var ex2 = Math.min(1, Math.abs(pos.getX(v2) / 0.62)), ez2 = Math.min(1, Math.abs(pos.getY(v2) / 0.62));
        var k = 0.56 + 0.44 * Math.cos(Math.max(ex2, ez2) * Math.PI * 0.5);
        sc[v2 * 3] = k; sc[v2 * 3 + 1] = k; sc[v2 * 3 + 2] = k;
      }
      g.setAttribute('color', new THREE.BufferAttribute(sc, 3));
      g.rotateX(-Math.PI / 2);
      var m = new THREE.Mesh(g, matEmpty);
      m.position.set(x, y + 0.045, z);
      m.rotation.y = rnd(0, 0.6);
      m.receiveShadow = true;
      scene.add(m);
      plots.push({ id: 'p' + i, x: x, z: z, y: y, mesh: m, matDug: matDug, matEmpty: matEmpty, plant: null });
      plotMeshes.push(m);
    }
    var edges = [];
    for (var e = 0; e < PLOTS.length; e++) {
      var ex = PLOTS[e][0], ez = PLOTS[e][1], ey = surface(ex, ez);
      for (var side = 0; side < 4; side++) {
        var bg = new THREE.BoxGeometry(side < 2 ? 1.34 : 0.06, 0.10, side < 2 ? 0.06 : 1.34);
        var ox = side === 0 ? 0 : (side === 1 ? 0 : (side === 2 ? -0.64 : 0.64));
        var oz = side === 0 ? -0.64 : (side === 1 ? 0.64 : 0);
        edges.push(setColor(bake(bg, M4(ex + ox, ey + 0.03, ez + oz)), new THREE.Color('#7a5a3a')));
      }
    }
    var edgeMesh = new THREE.Mesh(mergeAll(edges), new THREE.MeshLambertMaterial({ vertexColors: true }));
    edgeMesh.castShadow = true; edgeMesh.receiveShadow = true;
    scene.add(edgeMesh);
    /* terracotta pots: shared geometry, one merged mesh, one material. Their soil is a
       plot like any other, so a pot is plantable - but so is any open ground. */
    var potGeos = [], POT_R = 0.185, POT_H = 0.215;
    var potT = (function () {
      var g = cv(128), x = g.x, sd = 771103;
      function L(a, b) {
        sd = (sd + 0x6D2B79F5) | 0;
        var t = Math.imul(sd ^ sd >>> 15, 1 | sd);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return a + (((t ^ t >>> 14) >>> 0) / 4294967296) * (b - a);
      }
      x.fillStyle = '#96604a'; x.fillRect(0, 0, 128, 128);
      var cc = ['#a06a52', '#7f4a36', '#8d5742', '#7a4230', '#a9745c', '#6f3a28'];
      for (var i = 0; i < 2600; i++) {
        x.fillStyle = cc[Math.floor(L(0, cc.length))];
        x.globalAlpha = L(0.16, 0.5);
        x.fillRect(L(0, 128), L(0, 128), L(1, 3), L(1, 3));
      }
      x.globalAlpha = 1;
      for (var r = 0; r < 10; r++) {
        x.strokeStyle = 'rgba(70,36,24,.20)'; x.lineWidth = L(0.6, 1.6);
        var yy = L(0, 128);
        x.beginPath(); x.moveTo(0, yy); x.lineTo(128, yy + L(-2, 2)); x.stroke();
      }
      var t = tex(g.c, 1);
      return t;
    })();
    for (var q = 0; q < POT_POS.length; q++) {
      var qx = POT_POS[q][0], qz = POT_POS[q][1], qy = surface(qx, qz);
      potGeos.push(setColor(bake(new THREE.CylinderGeometry(POT_R, POT_R * 0.66, POT_H, 16, 1),
        M4(qx, qy + POT_H / 2, qz)), new THREE.Color('#ffffff')));
      potGeos.push(setColor(bake(new THREE.CylinderGeometry(POT_R * 1.13, POT_R * 1.03, 0.05, 16, 1),
        M4(qx, qy + POT_H - 0.010, qz)), new THREE.Color('#ffffff')));
      var sgeo = new THREE.CircleGeometry(POT_R * 0.90, 12);
      sgeo.rotateX(-Math.PI / 2);
      var sm = new THREE.Mesh(sgeo, matEmpty);
      sm.position.set(qx, qy + POT_H - 0.048, qz);
      sm.receiveShadow = true;
      scene.add(sm);
      plots.push({ id: 't' + q, x: qx, z: qz, y: qy + POT_H - 0.05, mesh: sm, matDug: matDug, matEmpty: matEmpty, plant: null, pot: true });
      plotMeshes.push(sm);
    }
    var potMesh = new THREE.Mesh(mergeAll(potGeos), new THREE.MeshLambertMaterial({ map: potT, vertexColors: true }));
    potMesh.castShadow = true; potMesh.receiveShadow = true;
    scene.add(potMesh);
    // highlight ring for the bed you are standing at
    var ringGeo = new THREE.RingGeometry(0.78, 0.92, 24);
    ringGeo.rotateX(-Math.PI / 2);
    plotRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.0, depthWrite: false }));
    plotRing.renderOrder = 3;
    scene.add(plotRing);
  })();

  /* ================================================================ plant shapes */
  /* ---------------------------------------------------------------- plant shapes
     Once she can dig anywhere, every plant is seen from about 1.25 m, so the shape has to
     hold up close: photographic leaf cards that taper and curl, a real bloom card instead
     of spheres, and stems that actually carry them. */
  var PLANT_LEAF_MATS = {}, PLANT_BLOOM_MATS = {}, PLANT_SPRIG_MATS = {}, SPRIG_TEX = null;

  /* try a texture file, and say so quietly if it is not there yet */
  function texTry(name, ok, fail) {
    new THREE.TextureLoader().load(tx(name), function (t) {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      ok(t);
    }, undefined, function () { if (fail) fail(); });
  }

  function sprigTex() {
    if (!SPRIG_TEX) {
      SPRIG_TEX = new THREE.Texture();
      texTry('sprig', function (t) { SPRIG_TEX = t; Object.keys(PLANT_SPRIG_MATS).forEach(function (k) { PLANT_SPRIG_MATS[k].map = t; PLANT_SPRIG_MATS[k].needsUpdate = true; }); }, null);
    }
    return SPRIG_TEX;
  }

  /* one shared sprig texture, with a per-seed override at tex/sprig-<seed>.webp */
  function plantSprigMat(seedId) {
    if (!PLANT_SPRIG_MATS[seedId]) {
      PLANT_SPRIG_MATS[seedId] = new THREE.MeshLambertMaterial({
        map: sprigTex(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true
      });
      texTry('sprig-' + seedId, function (t) { PLANT_SPRIG_MATS[seedId].map = t; PLANT_SPRIG_MATS[seedId].needsUpdate = true; }, null);
    }
    return PLANT_SPRIG_MATS[seedId];
  }

  function plantLeafMat(card) {
    if (!PLANT_LEAF_MATS[card]) {
      PLANT_LEAF_MATS[card] = new THREE.MeshLambertMaterial({
        map: card === 'green' ? PLANT_GREEN_TEX : PLANT_CARDS[card],
        transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true
      });
    }
    return PLANT_LEAF_MATS[card];
  }

  /* One material per seed, one card, texture from a file: drop a photographed head at
     tex/bloom-<seed>.webp and it replaces the placeholder flower card with no other change.
     Until that file exists the material tints the placeholder with the seed's own colour. */
  function plantBloomMat(seedId, flowerKind, bloomColor, side) {
    var key = seedId + (side ? ':s' : ':f');
    if (PLANT_BLOOM_MATS[key]) return PLANT_BLOOM_MATS[key];
    var mat = new THREE.MeshBasicMaterial({
      map: FLOWER[flowerKind], transparent: true, alphaTest: 0.24,
      side: THREE.DoubleSide, vertexColors: true
    });
    mat.userData.tint = bloomColor.clone().multiplyScalar(1.05);
    mat.color.copy(mat.userData.tint);
    PLANT_BLOOM_MATS[key] = mat;
    FLOWERMATS.push(mat);                      /* dims with the light at night, like the beds */
    function useFile(name, canFallBack) {
      texTry(name, function (t) {
        mat.map = t;
        mat.userData.tint = new THREE.Color(1, 1, 1);   /* a real head carries its own colour */
        mat.color.setRGB(1, 1, 1);
        mat.needsUpdate = true;
      }, function () {
        if (canFallBack) useFile('bloom-' + seedId, false);
      });
    }
    useFile('bloom-' + seedId + (side ? '-side' : ''), side);
    return mat;
  }

  /* one sprig: a stem with its leaves on a single card, base at (x,y,z) */
  function sprigCard(bucket, size, x, y, z, ry, tilt) {
    var g = new THREE.PlaneGeometry(size, size);
    g.translate(0, size * 0.42, 0);
    bucket.push(setColor(bake(g, M4(x, y, z, tilt, ry, rnd(-0.30, 0.30))), new THREE.Color(1, 1, 1)));
  }

  /* one leaf: base at (x,y,z), facing ry, tilted `tilt` from vertical, tapered to a tip
     and curled through its length */
  function leafCard(bucket, len, wid, x, y, z, ry, tilt, curl) {
    var g = new THREE.PlaneGeometry(wid, len, 1, 4);
    g.translate(0, len / 2, 0);
    var pos = g.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var f = clamp(pos.getY(i) / len, 0, 1);
      var shape = Math.sin(Math.PI * Math.pow(f, 0.62));
      pos.setX(i, pos.getX(i) * Math.max(0.10, shape));
      pos.setZ(i, curl * Math.sin(Math.PI * f));
    }
    g.computeVertexNormals();
    bucket.push(setColor(bake(g, M4(x, y, z, tilt, ry, 0)), new THREE.Color(1.18, 1.20, 1.14)));
  }

  function bloomCard(bucket, size, x, y, z, tint, n, baseYaw) {
    for (var k = 0; k < n; k++) {
      var g = new THREE.PlaneGeometry(size, size);
      bucket.push(setColor(bake(g, M4(x, y, z, -0.30 + k * 0.16, (baseYaw || 0) + k * 1.05 + rnd(0, 0.20), 0)), tint));
    }
  }

  /* one fruit: a card, because a photographed fruit beats a sphere */
  function fruitCard(bucket, size, x, y, z, yaw, n) {
    for (var k = 0; k < n; k++) {
      var g = new THREE.PlaneGeometry(size, size);
      bucket.push(setColor(bake(g, M4(x, y, z, -0.18, (yaw || 0) + k * 1.25, 0)), new THREE.Color(1, 1, 1)));
    }
  }

  /* one material per seed for fruit: tex/fruit-<seed>.webp; hidden if the file is missing */
  function plantFruitMat(seedId) {
    var key = seedId + ':fruit';
    if (PLANT_BLOOM_MATS[key]) return PLANT_BLOOM_MATS[key];
    var mat = new THREE.MeshBasicMaterial({
      transparent: true, alphaTest: 0.30, side: THREE.DoubleSide, vertexColors: true
    });
    mat.userData.tint = new THREE.Color(1, 1, 1);
    PLANT_BLOOM_MATS[key] = mat;
    FLOWERMATS.push(mat);
    texTry('fruit-' + seedId, function (t) {
      mat.map = t; mat.needsUpdate = true;
    }, function () { mat.visible = false; });
    return mat;
  }

  function buildPlant(seed, stage) {
    var grp = new THREE.Group();
    var stemGeos = [];
    var leafGeos = [];
    var bloomGeos = [], bloomSide = [], fruitGeos = [];
    var bloomC = new THREE.Color(seed.bloom);
    var stemC = new THREE.Color('#4d5f34');
    var H = seed.h * [0.06, 0.22, 0.5, 0.78, 1.0][stage];
    var t = seed.type;
    var card = seed.card || 'green';
    var flowerKind = seed.flower || 'blossom';
    var tint = new THREE.Color(1, 1, 1);

    if (stage === 0) {
      /* just planted: turned soil with clods, and a green sprout that reads at arm's length.
         Her eyes have to see a plant the second she taps the seed, not on day five. */
      stemGeos.push(setColor(bake(new THREE.SphereGeometry(0.115, 10, 7), M4(0, 0.020, 0, 0, 0, 0, 1, 0.36, 1)), new THREE.Color('#6a5138')));
      for (var c0 = 0; c0 < 6; c0++) {
        var ca = c0 * 1.05 + rnd(-0.28, 0.28);
        var cr = rnd(0.050, 0.098);
        stemGeos.push(setColor(bake(new THREE.SphereGeometry(rnd(0.012, 0.021), 5, 4),
          M4(Math.cos(ca) * cr, 0.028 + rnd(-0.005, 0.012), Math.sin(ca) * cr, 0, 0, 0)), new THREE.Color('#7d6344')));
      }
      var leanA = rnd(0, 6.283), h0 = 0.255;
      for (var s0 = 0; s0 < 2; s0++) {
        var ang0 = leanA + s0 * 2.6, lh0 = h0 * (s0 ? 0.86 : 1);
        var cyl0 = new THREE.CylinderGeometry(0.0045, 0.0090, lh0, 5, 1);
        cyl0.translate(0, lh0 / 2, 0);
        stemGeos.push(setColor(bake(cyl0, M4(Math.cos(ang0) * 0.014, 0.026, Math.sin(ang0) * 0.014,
          Math.cos(ang0 + 1.57) * 0.13, 0, Math.sin(ang0 + 1.57) * 0.13)), stemC));
      }
      /* leaves: one upright card for the shoot silhouette, then a fan of smaller ones.
         Brightened vertex colour so the green still reads against dark soil. */
      var cSprout = new THREE.Color(1.55, 1.60, 1.46);
      function sproutCard(sz, lx, ly, lz, ry, tilt) {
        var sg = new THREE.PlaneGeometry(sz, sz);
        sg.translate(0, sz * 0.42, 0);
        leafGeos.push(setColor(bake(sg, M4(lx, ly, lz, tilt, ry, rnd(-0.20, 0.20))), cSprout));
      }
      sproutCard(0.285, Math.cos(leanA) * 0.012, 0.062, Math.sin(leanA) * 0.012, leanA, -0.10);
      for (var l0 = 0; l0 < 4; l0++) {
        var la = leanA + 0.9 + l0 * 1.57 + rnd(-0.20, 0.20);
        var ly = 0.050 + 0.022 * (l0 % 2);
        sproutCard(0.225, Math.cos(la) * 0.018, ly, Math.sin(la) * 0.018, la, -0.95);
      }
      sproutCard(0.150, Math.cos(leanA + 2.4) * 0.014, 0.150, Math.sin(leanA + 2.4) * 0.014, leanA + 2.4, -0.50);
      var m0 = new THREE.Mesh(mergeAll(stemGeos), plantMat);
      m0.castShadow = true; m0.receiveShadow = true;
      grp.add(m0);
      var lm0 = new THREE.Mesh(mergeAll(leafGeos), plantSprigMat(seed.id));
      lm0.castShadow = true; lm0.receiveShadow = true;
      grp.add(lm0);
      return grp;
    }

    var stems = t === 'bush' ? 4 : (t === 'spread' ? 5 : (t === 'climber' ? 3 : 1));
    var sprigSize = (t === 'tall' ? 0.34 : (t === 'vine' ? 0.28 : (t === 'spread' ? 0.22 : 0.285))) * (0.62 + 0.38 * (stage / 4));

    /* a side shoot off a main stem, carrying its own leaves and a bloom at the tip */
    function addBranch(bx, bz, by, dirA, blen, tilt) {
      var dx = Math.cos(dirA), dz = Math.sin(dirA);
      var ux = dx * Math.sin(tilt), uz = dz * Math.sin(tilt), uy = Math.cos(tilt);
      var cyl2 = new THREE.CylinderGeometry(0.0035, 0.006, blen, 5, 1);
      cyl2.translate(0, blen / 2, 0);
      stemGeos.push(setColor(bake(cyl2, M4(bx, by, bz, Math.cos(dirA + 1.57) * tilt, 0, Math.sin(dirA + 1.57) * tilt)), stemC));
      for (var q = 1; q <= 3; q++) {
        var tt = q / 3.3;
        var bx2 = bx + ux * blen * tt, by2 = by + uy * blen * tt, bz2 = bz + uz * blen * tt;
        sprigCard(leafGeos, sprigSize * rnd(0.82, 1.0), bx2, by2, bz2, dirA + q * 2.0, -0.85);
        sprigCard(leafGeos, sprigSize * rnd(0.78, 0.96), bx2, by2, bz2, dirA + q * 2.0 + 1.05, -0.92);
      }
      if (stage >= 3) {
        var hy2 = rnd(-0.7, 0.7);
        bloomCard(bloomGeos, 0.135 * (stage >= 4 ? 1 : 0.6),
          bx + ux * blen, by + uy * blen, bz + uz * blen, tint, 1, hy2);
        bloomCard(bloomSide, 0.115 * (stage >= 4 ? 1 : 0.6),
          bx + ux * blen - 0.012, by + uy * blen, bz + uz * blen - 0.012, tint, 1, hy2 + 1.05);
      }
    }

    var i, a, rr;
    for (i = 0; i < stems; i++) {
      a = (i / stems) * TAU + rnd(-0.35, 0.35);
      rr = t === 'spread' ? rnd(0.10, 0.26) : rnd(0.02, 0.09);
      var lean = t === 'spread' ? 0.95 : (t === 'tall' ? 0.04 : rnd(0.10, 0.28));
      var sh = H * (t === 'tall' ? 1 : rnd(0.72, 1.06));
      var sx = Math.cos(a) * rr, sz = Math.sin(a) * rr;
      if (t === 'tall') {
        /* a sunflower stalk: four short segments, tapering, each nudged, so it is never a pole */
        var segs = 4, segH = sh / segs, oy = 0, ox = sx, oz = sz;
        var stalkC = new THREE.Color(seed.leaf).lerp(new THREE.Color('#ffffff'), 0.10);
        for (var sg = 0; sg < segs; sg++) {
          var r0 = 0.034 - 0.0075 * sg, r1 = 0.034 - 0.0075 * (sg + 1);
          var cg = new THREE.CylinderGeometry(r1, r0, segH * 1.05, 7, 1);
          cg.translate(0, segH / 2, 0);
          var wob = sg === 0 ? 0 : rnd(-0.020, 0.020);
          stemGeos.push(setColor(bake(cg, M4(ox + wob, oy, oz + wob * 0.7, wob * 9, 0, wob * 7)), stalkC));
          oy += segH * 0.99; ox += wob * 0.85; oz += wob * 0.6;
        }
      } else {
        var cyl = new THREE.CylinderGeometry(0.006, 0.011, sh, 6, 1);
        cyl.translate(0, sh / 2, 0);
        stemGeos.push(setColor(bake(cyl, M4(sx, 0, sz, Math.cos(a + 1.57) * lean, 0, Math.sin(a + 1.57) * lean)), stemC));
      }
      /* leaves attached up the stem, each facing its own way and drooping outward */
      var lv = t === 'tall' ? 8 : (t === 'vine' ? 7 : 7);
      for (var k = 0; k < lv; k++) {
        var f = lv > 1 ? k / (lv - 1) : 0;
        var hy = sh * (0.16 + 0.68 * f);
        var la = a + k * 2.1 + 0.6;
        var lr = 0.014;
        var sc2 = (0.74 + 0.52 * f) * rnd(0.88, 1.12);
        var lx2 = sx + Math.cos(la) * lr, lz2 = sz + Math.sin(la) * lr;
        sprigCard(leafGeos, sprigSize * sc2, lx2, hy, lz2, la, -0.86 - 0.10 * f);
        sprigCard(leafGeos, sprigSize * sc2 * rnd(0.86, 1.02), lx2, hy - sh * 0.02, lz2, la + 1.05, -0.92 - 0.10 * f);
      }
      /* a rose is a branching bush, not a pole: two shoots with their own blooms */
      if (t === 'bush' || t === 'climber') {
        addBranch(sx, sz, sh * 0.44, a + 0.9, sh * 0.34, 0.85);
        addBranch(sx, sz, sh * 0.68, a + Math.PI - 0.7, sh * 0.30, 0.80);
      }
      /* blooms: a card, not a sphere */
      if (stage >= 3) {
        var buds = stage >= 4 ? 1 : 0.6;
        if (t === 'tall') {
          bloomCard(bloomGeos, 0.26 * buds, sx, sh + 0.03, sz, tint, 2);
        } else {
          var nb = t === 'spread' ? 3 : 2;
          for (var b = 0; b < nb; b++) {
            var ba = a + b * 2.4;
            var br2 = t === 'spread' ? rnd(0.06, 0.13) : 0.05;
            var by = sh * (0.84 + 0.11 * b);
            var hy3 = rnd(-0.7, 0.7);
            bloomCard(bloomGeos, (t === 'vine' ? 0.085 : 0.135) * buds, sx + Math.cos(ba) * br2, by, sz + Math.sin(ba) * br2, tint, 1, hy3);
            bloomCard(bloomSide, (t === 'vine' ? 0.072 : 0.115) * buds, sx + Math.cos(ba) * br2 - 0.01, by, sz + Math.sin(ba) * br2 - 0.01, tint, 1, hy3 + 1.05);
          }
        }
      }
      /* tomato fruit: real spheres, because fruit is round */
      if (t === 'vine' && stage >= 3) {
        for (var fr = 0; fr < 3; fr++) {
          var fa = a + fr * 2.2, frr = 0.155 + 0.02 * fr;
          var fsz = 0.13 * (stage >= 4 ? 1 : 0.66);
          fruitCard(fruitGeos, fsz, sx + Math.cos(fa) * frr, sh * (0.34 + 0.15 * fr), sz + Math.sin(fa) * frr, fa, 2);
        }
      }
    }

    var stemMesh = new THREE.Mesh(mergeAll(stemGeos), plantMat);
    stemMesh.castShadow = true; stemMesh.receiveShadow = true;
    grp.add(stemMesh);
    if (leafGeos.length) {
      var lm = new THREE.Mesh(mergeAll(leafGeos), plantSprigMat(seed.id));
      lm.castShadow = true; lm.receiveShadow = true;
      grp.add(lm);
    }
    if (bloomGeos.length) {
      var bm = new THREE.Mesh(mergeAll(bloomGeos), plantBloomMat(seed.id, flowerKind, bloomC, false));
      bm.receiveShadow = true;
      grp.add(bm);
    }
    if (bloomSide.length) {
      var bs = new THREE.Mesh(mergeAll(bloomSide), plantBloomMat(seed.id, flowerKind, bloomC, true));
      bs.receiveShadow = true;
      grp.add(bs);
    }
    if (fruitGeos.length) {
      var fm4 = new THREE.Mesh(mergeAll(fruitGeos), plantFruitMat(seed.id));
      fm4.receiveShadow = true;
      grp.add(fm4);
    }
    return grp;
  }

  var plantMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  var plantColliders = [];

  function stageOf(growth) {
    var s = 0;
    for (var i = 0; i < STAGE_AT.length; i++) if (growth >= STAGE_AT[i]) s = i;
    return s;
  }
  function growthNow(p) {
    var g = p.growth || 0;
    var last = p.lastTick || Date.now();
    var hrs = Math.max(0, (Date.now() - last) / 3600000);
    var watered = (Date.now() - (p.wateredAt || 0)) < 8 * 3600000;
    return g + hrs * (watered ? 1 : 0.28);
  }

  function refreshPlant(p) {
    var rec = store.d.plots[p.id];
    if (!rec || !rec.seed) {
      if (p.plant) { scene.remove(p.plant); p.plant = null; }
      return;
    }
    var seed = null;
    for (var i = 0; i < SEEDS.length; i++) if (SEEDS[i].id === rec.seed) seed = SEEDS[i];
    if (!seed) return;
    var growth = growthNow(rec);
    var st = stageOf(growth);
    if (p.plant && p.plant.userData.stage === st && p.plant.userData.seed === seed.id) return;
    if (p.plant) scene.remove(p.plant);
    var obj = buildPlant(seed, st);
    obj.position.set(p.x, p.y + 0.03, p.z);
    obj.rotation.y = (p.id.charCodeAt(1) * 1.7) % TAU;
    obj.userData.stage = st; obj.userData.seed = seed.id;
    scene.add(obj);
    p.plant = obj;
  }

  function plotRecord(id) {
    if (!store.d.plots[id]) store.d.plots[id] = { seed: null, dug: false, plantedAt: 0, wateredAt: 0, growth: 0, lastTick: Date.now() };
    return store.d.plots[id];
  }

  function applyPlotLook(p) {
    var rec = store.d.plots[p.id] || {};
    p.mesh.material = rec.dug ? p.matDug : p.matEmpty;
  }

  /* ================================================================ plant anywhere */
  function digSpots() { if (!store.d.digs) store.d.digs = []; return store.d.digs; }

  function openGround(x, z) {
    if (Math.hypot(x, z) > 30) return false;
    if (pondDepth(x, z) > 0.02) return false;
    if (pathDist(x, z) < 0.85) return false;
    if (blockedAt(x, z)) return false;
    for (var i = 0; i < plots.length; i++) {
      if (Math.hypot(x - plots[i].x, z - plots[i].z) < 1.05) return false;
    }
    return true;
  }

  /* a patch a step in front of her, if the ground there is free */
  function openSpot() {
    if (digSpots().length >= DIG_MAX) return null;
    var sx = -Math.sin(view.yaw), sz = -Math.cos(view.yaw);
    var tries = [1.25, 1.05, 0.85];
    for (var i = 0; i < tries.length; i++) {
      var x = view.x + sx * tries[i], z = view.z + sz * tries[i];
      if (openGround(x, z)) return { x: x, z: z };
    }
    return null;
  }

  function makeDigPlot(x, z, id) {
    if (!DIG_GEO) {
      /* a flat turned patch, the same idea as a bed but small: a dome caught the bump map
         at a grazing angle and went almost black */
      var dg = new THREE.CircleGeometry(0.46, 18);
      dg.rotateX(-Math.PI / 2);
      var dcol = new Float32Array(dg.attributes.position.count * 3);
      for (var dv = 0; dv < dcol.length / 3; dv++) {
        var kk2 = 0.72 + 0.28 * Math.cos(Math.min(1, dv / (dcol.length / 3)) * 1.2);
        dcol[dv * 3] = kk2; dcol[dv * 3 + 1] = kk2; dcol[dv * 3 + 2] = kk2;
      }
      dg.setAttribute('color', new THREE.BufferAttribute(dcol, 3));
      DIG_GEO = dg;
      DIG_MAT = SOIL_DUG.clone();
      DIG_MAT.color.setHex(0xe6d3b8);
      DIG_MAT.bumpScale = 0.16;
    }
    var m = new THREE.Mesh(DIG_GEO, DIG_MAT);
    m.position.set(x, surface(x, z) + 0.052, z);
    m.rotation.y = (id.length * 1.7) % TAU;
    m.receiveShadow = true;
    scene.add(m);
    var p = { id: id, x: x, z: z, y: surface(x, z) + 0.02, mesh: m, matDug: SOIL_DUG, matEmpty: SOIL_EMPTY, plant: null, dig: true };
    plots.push(p);
    return p;
  }

  function tickGrowth() {
    var changed = false;
    for (var i = 0; i < plots.length; i++) {
      var p = plots[i], rec = store.d.plots[p.id];
      if (!rec || !rec.seed) continue;
      var g = growthNow(rec);
      var st = stageOf(g);
      rec.growth = g; rec.lastTick = Date.now();
      if (!p.plant || p.plant.userData.stage !== st) { refreshPlant(p); changed = true; }
    }
    if (changed) store.save();
  }

  /* ================================================================ seed sheet + prompts */
  var seedSheet = $('#seedSheet'), promptEl = $('#prompt'), reticle = $('#reticle');
  var activePlot = null, selectedSeed = null;

  (function buildSeedCards() {
    var grid = $('#seedGrid');
    SEEDS.forEach(function (s) {
      var d = document.createElement('div');
      d.className = 'seedCard';
      d.setAttribute('data-seed', s.id);
      d.innerHTML = '<span class="seedDot" style="background:' + s.bloom + '"></span>' +
        '<span><span class="seedName">' + s.name + '</span><br><span class="seedSub">' + s.sub + '</span></span>';
      d.addEventListener('click', function () { pickSeed(s); });
      grid.appendChild(d);
    });
  })();

  /* ================================================================ save box */
  var saveSheet = $('#saveSheet');
  function savedLines() { if (!store.d.saved) store.d.saved = []; return store.d.saved; }
  function renderSave() {
    var list = $('#saveList'); list.innerHTML = '';
    var arr = savedLines();
    if (!arr.length) {
      list.innerHTML = '<div class="emptyNote">لسه مفيش أسطر محفوظة. دوسي "احفظي السطر" على السطر اللي يعجبك.</div>';
    } else {
      arr.forEach(function (item, i) {
        var row = document.createElement('div'); row.className = 'savedRow';
        var t = document.createElement('div'); t.className = 'savedTxt'; t.textContent = item.t;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'savedDel';
        b.textContent = '✕'; b.setAttribute('aria-label', 'امسحي');
        b.addEventListener('click', function () { arr.splice(i, 1); store.save(); renderSave(); });
        row.appendChild(b); row.appendChild(t); list.appendChild(row);
      });
    }
    var pl = $('#savePlants'); pl.innerHTML = '';
    var any = false;
    for (var i = 0; i < plots.length; i++) {
      var rec = store.d.plots[plots[i].id];
      if (!rec || !rec.seed) continue;
      any = true;
      var seed = null;
      for (var k = 0; k < SEEDS.length; k++) if (SEEDS[k].id === rec.seed) seed = SEEDS[k];
      var st = stageOf(growthNow(rec));
      var row2 = document.createElement('div'); row2.className = 'plantRow';
      var when = '';
      if (rec.plantedAt) {
        var pd = new Date(rec.plantedAt);
        when = ar(pd.getDate()) + ' ' + MON[pd.getMonth()];
      }
      row2.innerHTML = '<span>' + (seed ? seed.name : rec.seed) + '</span><span>' + STAGE_NAME[st] +
        '</span><span class="pdate">' + when + '</span>';
      pl.appendChild(row2);
    }
    if (!any) pl.innerHTML = '<div class="emptyNote">لسه مغروش حاجة. روحي لأرض فاضية، احفري واغرسي بذرة.</div>';
  }
  function openSave() { renderSave(); saveSheet.classList.add('on'); }
  function closeSave() { saveSheet.classList.remove('on'); }
  $('#closeSave').addEventListener('click', closeSave);
  $('#boxBtn').addEventListener('click', function () {
    if (saveSheet.classList.contains('on')) closeSave(); else openSave();
  });
  $('#saveLine').addEventListener('click', function () {
    var _L = activeList(); var txt = _L[lineIdx % _L.length];
    var arr = savedLines(), found = -1;
    for (var i = 0; i < arr.length; i++) if (arr[i].t === txt) found = i;
    var btn = $('#saveLine');
    if (found >= 0) { btn.textContent = 'محفوظ ✓'; playSfx('save', 0.34); }
    else { arr.push({ t: txt, i: lineIdx, at: Date.now() }); store.save(); btn.textContent = 'اتحفظ ✓'; playSfx('save', 0.42); }
    setTimeout(function () { btn.textContent = 'احفظي السطر'; }, 1700);
  });

  function openSeeds() { seedSheet.classList.add('on'); document.body.classList.add('seeds'); updateSeedNote(); }
  function closeSeeds() { seedSheet.classList.remove('on'); document.body.classList.remove('seeds'); }
  $('#closeSeeds').addEventListener('click', closeSeeds);
  $('#bag').addEventListener('click', function () {
    playSfx('bag', 0.5);
    if (seedSheet.classList.contains('on')) closeSeeds(); else openSeeds();
  });

  function updateSeedNote() {
    var note = $('#seedNote');
    var rec = activePlot ? store.d.plots[activePlot.id] : null;
    if (activePlot && rec && rec.dug && !rec.seed) note.textContent = 'الأرض محفورة، اختاري بذرة وهتنزل فيها.';
    else if (activePlot && rec && rec.seed) note.textContent = 'في نبتة هنا بالفعل. روحي لأرض فاضية تانية.';
    else if (activePlot) note.textContent = 'احفري الأرض الأول (زرار احفري تحت).';
    else note.textContent = 'روحي لأي حتة فاضية في الحديقة، احفري، وبعدين اختاري بذرة.';
  }

  function pickSeed(seed) {
    selectedSeed = seed;
    playSfx('pick', 0.45);
    var target = null;
    if (activePlot) {
      var r = store.d.plots[activePlot.id];
      if (r && r.dug && !r.seed) target = activePlot;
    }
    if (!target) {
      for (var i = 0; i < plots.length; i++) {
        var rec = store.d.plots[plots[i].id];
        if (rec && rec.dug && !rec.seed) { target = plots[i]; break; }
      }
    }
    if (!target) { updateSeedNote(); $('#seedNote').textContent = 'مفيش أرض محفورة. اقفلي الشنطة، روحي لأرض فاضية واضغطي "احفري".'; return; }
    var rec2 = plotRecord(target.id);
    playSfx('plant', 0.55);
    rec2.seed = seed.id;
    rec2.plantedAt = Date.now();
    rec2.lastTick = Date.now();
    rec2.growth = 0;
    rec2.wateredAt = 0;
    store.save();
    refreshPlant(target);
    applyPlotLook(target);
    closeSeeds();
    updatePrompt(true);
  }

  function plantCollidersRefresh() {
    plantColliders.length = 0;
    for (var i = 0; i < plots.length; i++) {
      var rec = store.d.plots[plots[i].id];
      if (rec && rec.seed) plantColliders.push({ x: plots[i].x, z: plots[i].z, r: 0.45 });
    }
  }

  function updatePrompt(force) {
    var best = null, bestD = 2.4;
    for (var i = 0; i < plots.length; i++) {
      var d = Math.hypot(view.x - plots[i].x, view.z - plots[i].z);
      if (d < bestD) { bestD = d; best = plots[i]; }
    }
    activePlot = best;
    if (!best) {
      /* nothing at hand: open ground is plantable, so offer a fresh patch in front of her */
      var spot = openSpot();
      digSpot = spot;
      if (!spot) {
        promptEl.classList.remove('on'); reticle.classList.remove('on');
        plotRing.material.opacity = 0;
        return;
      }
      reticle.classList.add('on');
      plotRing.position.set(spot.x, surface(spot.x, spot.z) + 0.045, spot.z);
      plotRing.material.opacity = 0.45 + 0.2 * Math.sin(uTime.value * 3);
      promptEl.textContent = 'احفري هنا';
      promptEl.classList.add('on');
      promptEl.dataset.act = 'digNew';
      if (force) updateSeedNote();
      return;
    }
    digSpot = null;
    reticle.classList.add('on');
    plotRing.position.set(best.x, best.y + 0.05, best.z);
    plotRing.material.opacity = 0.55 + 0.25 * Math.sin(uTime.value * 3);
    var rec = store.d.plots[best.id] || {};
    var label = null;
    if (!rec.dug) label = 'احفري هنا';
    else if (!rec.seed) label = 'اغرسي بذرة';
    else if ((Date.now() - (rec.wateredAt || 0)) > 6 * 3600000 && stageOf(growthNow(rec)) < 4) label = 'اسقي';
    if (label) {
      promptEl.textContent = label;
      promptEl.classList.add('on');
      promptEl.dataset.act = label === 'احفري هنا' ? 'dig' : (label === 'اغرسي بذرة' ? 'plant' : 'water');
    } else {
      promptEl.classList.remove('on');
      promptEl.dataset.act = '';
    }
    if (force) updateSeedNote();
  }

  promptEl.addEventListener('click', function () {
    var act = promptEl.dataset.act;
    if (act === 'digNew') {
      var spot = digSpot || openSpot();
      if (!spot) return;
      var np = makeDigPlot(spot.x, spot.z, 'd' + Date.now().toString(36));
      var rec0 = plotRecord(np.id);
      rec0.dug = true;
      digSpots().push({ id: np.id, x: np.x, z: np.z });
      store.save();
      playDig(np);
      applyPlotLook(np);
      setTimeout(function () { updatePrompt(true); }, 1300);
      setTimeout(function () { openSeeds(); }, 1800);
      return;
    }
    if (!activePlot) return;
    var rec = plotRecord(activePlot.id);
    if (act === 'dig') {
      playDig(activePlot);
      /* beats: trowel rises + 3 swings (0-1200ms), soil lifts with the first swing, bed changes after the last swing, bag opens after the bed */
      setTimeout(function () {
        rec.dug = true;
        store.save();
        applyPlotLook(activePlot);
        updatePrompt(true);
      }, 1280);
      setTimeout(function () { openSeeds(); }, 1800);
    } else if (act === 'plant') {
      openSeeds();
    } else if (act === 'water') {
      playSfx('water', 0.55);
      rec.wateredAt = Date.now();
      rec.lastTick = Date.now();
      store.save();
      spawnWater(activePlot);
      updatePrompt(true);
    }
  });

  /* little watering splash */
  var drops = [];
  var digBusy = false;
  function playDig(p) {
    if (digBusy) return;
    digBusy = true;
    var el = document.getElementById('digTool');
    /* the sound must not depend on the gate having initialised audio */
    if (!digEl) { try { digEl = new Audio('audio/dig.mp3'); digEl.preload = 'auto'; digEl.volume = 0.9; } catch (e) {} }
    if (digEl && audioOn) { try { digEl.currentTime = 0; safePlay(digEl); } catch (e) {} }
    spawnDirt(p);
    if (el) {
      el.classList.add('on');
      /* the trowel is gone well before the seed sheet starts sliding up */
      setTimeout(function () { el.classList.remove('on'); }, 1250);
      var swings = 3, i = 0;
      (function swing() {
        if (i >= swings) {
          setTimeout(function () { el.classList.remove('on'); digBusy = false; }, 220);
          return;
        }
        el.classList.remove('swing');
        void el.offsetWidth;
        el.classList.add('swing');
        i++;
        setTimeout(swing, 400);
      })();
    } else {
      digBusy = false;
    }
  }

  function spawnDirt(p) {
    for (var i = 0; i < 18; i++) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x6a4a2c, transparent: true, opacity: 0.95, depthWrite: false }));
      var sc = rnd(0.05, 0.11);
      s.scale.set(sc, sc, 1);
      s.position.set(p.x + rnd(-0.22, 0.22), p.y + rnd(0.02, 0.12), p.z + rnd(-0.22, 0.22));
      s.userData.v = rnd(0.5, 1.5);
      s.userData.vx = rnd(-0.7, 0.7);
      s.userData.vz = rnd(-0.7, 0.7);
      s.userData.dirt = true;
      scene.add(s); drops.push(s);
    }
  }

  function spawnWater(p) {
    for (var i = 0; i < 14; i++) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x9fd6ff, transparent: true, opacity: 0.9, depthWrite: false }));
      s.scale.set(0.09, 0.09, 1);
      s.position.set(p.x + rnd(-0.4, 0.4), p.y + rnd(0.8, 1.3), p.z + rnd(-0.4, 0.4));
      s.userData.v = rnd(0.9, 1.9);
      scene.add(s); drops.push(s);
    }
  }

  function updateDrops(dt) {
    for (var i = drops.length - 1; i >= 0; i--) {
      var s = drops[i];
      s.position.y -= s.userData.v * dt;
      if (s.userData.dirt) {
        s.userData.v -= dt * 2.6;
        s.position.x += s.userData.vx * dt;
        s.position.z += s.userData.vz * dt;
      }
      s.material.opacity -= dt * (s.userData.dirt ? 0.9 : 1.4);
      if (s.material.opacity <= 0) { scene.remove(s); drops.splice(i, 1); }
    }
  }

  /* restore saved garden */
  (function restore() {
    var digs = digSpots();
    for (var q = 0; q < digs.length; q++) {
      if (!digs[q] || typeof digs[q].x !== 'number') continue;
      makeDigPlot(digs[q].x, digs[q].z, digs[q].id);
    }
    for (var i = 0; i < plots.length; i++) applyPlotLook(plots[i]);
    for (var k = 0; k < plots.length; k++) refreshPlant(plots[k]);
    plantCollidersRefresh();
  })();

  /* ---------------------------------------------------------------- view state */
  var view = {
    x: 3.05, z: 13.4, yaw: 0.0, pitch: -0.10,
    vx: 0, vz: 0, bob: 0, bobT: 0, moving: 0
  };
  var EYE = 1.62;
  var keys = {};
  /* one thumb, whole screen: sweeping turns her, pushing the thumb away from where it
     landed walks her that way (forward, back, sideways), so every direction moves her */
  var dragId = null, lookLast = { x: 0, y: 0 }, dragOrigin = { x: 0, y: 0 }, dragVec = { x: 0, y: 0 };
  var DRAG_MAX = 58;
  var stickEl = $('#stick'), knobEl = $('#knob');

  var tapStart = { x: 0, y: 0, t: 0, moved: 0 };
  function onDown(e) {
    if (dragId !== null) return;
    dragId = e.pointerId;
    tapStart.x = e.clientX; tapStart.y = e.clientY; tapStart.t = Date.now(); tapStart.moved = 0;
    lookLast.x = e.clientX; lookLast.y = e.clientY;
    dragOrigin.x = e.clientX; dragOrigin.y = e.clientY;
    dragVec.x = 0; dragVec.y = 0;
    hideHint();
  }
  function onMove(e) {
    if (e.pointerId !== dragId) return;
    var ddx = e.clientX - lookLast.x, ddy = e.clientY - lookLast.y;
    lookLast.x = e.clientX; lookLast.y = e.clientY;
    tapStart.moved += Math.abs(ddx) + Math.abs(ddy);
    if (Math.abs(ddx) + Math.abs(ddy) < 1.2) return;
    view.yaw -= ddx * 0.0092;                                  /* sweep turns her */
    view.pitch = clamp(view.pitch - ddy * 0.0022, -0.55, 0.45);
    var ox = e.clientX - dragOrigin.x, oy = e.clientY - dragOrigin.y;
    var L = Math.hypot(ox, oy);
    if (L > DRAG_MAX) { ox = ox / L * DRAG_MAX; oy = oy / L * DRAG_MAX; }
    dragVec.x = ox; dragVec.y = oy;
  }
  function onUp(e) {
    if (e.pointerId !== dragId) return;
    var wasTap = tapStart.moved < 10 && (Date.now() - tapStart.t) < 420;
    dragId = null; dragVec.x = 0; dragVec.y = 0;
    if (wasTap) handleTap(e.clientX, e.clientY);
  }
  canvas.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('pointercancel', onUp, { passive: true });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ================================================================ touch a plant or a tree */
  var sayEl = null, sayTimer = null;
  function say(text, ms) {
    if (!sayEl) sayEl = $('#say');
    if (!sayEl) return;
    sayEl.textContent = text;
    sayEl.classList.add('on');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { sayEl.classList.remove('on'); }, ms || 3400);
  }

  var TREE_LINES = [
    'شجرة ظل، قاعدة هنا من زمان',
    'شجرة كبيرة، تحتها أحلى قعدة',
    'الشجرة دي بتسمعك من غير ما تتكلم'
  ];

  function seedOf(id) {
    for (var k = 0; k < SEEDS.length; k++) if (SEEDS[k].id === id) return SEEDS[k];
    return null;
  }

  /* which planted thing is under her finger: a sphere test per plant and per tree, so the
     tap costs nothing to draw and cannot miss a merged tree mesh */
  function tapTarget(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    var nx = ((clientX - r.left) / r.width) * 2 - 1;
    var ny = -((clientY - r.top) / r.height) * 2 + 1;
    var ray = new THREE.Raycaster();
    ray.setFromCamera({ x: nx, y: ny }, camera);
    var o = ray.ray.origin, d = ray.ray.direction;
    var best = null, bestT = 1e9, v = new THREE.Vector3();
    function test(cx, cy, cz, rad, kind, ref) {
      v.set(cx, cy, cz).sub(o);
      var tca = v.dot(d);
      if (tca < 0) return;
      var dd = v.lengthSq() - tca * tca, r2 = rad * rad;
      if (dd > r2) return;
      var t0 = tca - Math.sqrt(r2 - dd);
      if (t0 < bestT) { bestT = t0; best = { kind: kind, ref: ref }; }
    }
    for (var i = 0; i < plots.length; i++) {
      var p = plots[i], rec = store.d.plots[p.id];
      if (!rec || !rec.seed) continue;
      var sd = seedOf(rec.seed);
      var hh = sd ? sd.h * 0.62 : 0.4;
      test(p.x, p.y + hh * 0.9, p.z, Math.max(0.32, hh * 0.8), 'plant', p);
    }
    for (var t = 0; t < trees.length; t++) {
      var tr = trees[t];
      test(tr.x, surface(tr.x, tr.z) + 1.7, tr.z, Math.max(1.15, (tr.cr || tr.r) * 1.15), 'tree', tr);
    }
    return best;
  }

  /* one short line: her water state, in her words, no paragraph */
  function plantLine(p) {
    var rec = store.d.plots[p.id];
    var sd = seedOf(rec.seed);
    var name = sd ? sd.name : 'النبتة';
    var st = stageOf(growthNow(rec));
    var thirsty = (Date.now() - (rec.wateredAt || 0)) > 6 * 3600000 && st < 4;
    var near = Math.hypot(view.x - p.x, view.z - p.z) < 2.4;
    if (thirsty) return near ? name + ' عطشانة' : name + ' عطشانة، قرّبي منها';
    if (st >= 4) return name + ' مزهرة ومبسوطة';
    return name + ' تمام';
  }

  function handleTap(clientX, clientY) {
    if (digBusy) return;
    var hit = tapTarget(clientX, clientY);
    if (!hit) return;
    if (hit.kind === 'plant') {
      say(plantLine(hit.ref), 3400);
      /* the answer ends at the action she already has: the prompt offers the same watering */
      if (Math.hypot(view.x - hit.ref.x, view.z - hit.ref.z) < 2.4) {
        activePlot = hit.ref;
        updatePrompt(true);
      }
    } else {
      say(TREE_LINES[Math.abs(trees.indexOf(hit.ref)) % TREE_LINES.length], 3400);
    }
  }

  window.addEventListener('keydown', function (e) { keys[e.key.toLowerCase()] = true; });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

  var hintTimer = null;
  function hideHint() {
    var h = $('#hint');
    if (h) h.style.opacity = '0';
    clearTimeout(hintTimer);
  }
  function showHint(ms) {
    var h = $('#hint');
    if (!h) return;
    h.style.opacity = '1';
    clearTimeout(hintTimer);
    hintTimer = setTimeout(hideHint, ms || 7000);
  }
  var helpBtn = $('#help');
  if (helpBtn) helpBtn.addEventListener('click', function () { showHint(7000); });

  function blockedAt(x, z) {
    if (Math.hypot(x, z) > 34) return true;
    if (pondDepth(x, z) > 0.22) return true;
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i];
      if (Math.hypot(x - t.x, z - t.z) < (t.cr || t.r) + 0.30) return true;
    }
    for (var k = 0; k < plantColliders.length; k++) {
      var pc = plantColliders[k];
      if (Math.hypot(x - pc.x, z - pc.z) < pc.r) return true;
    }
    return false;
  }

  function move(dt) {
    var fwd = 0, side = 0;
    if (keys['w'] || keys['arrowup']) fwd += 1;
    if (keys['s'] || keys['arrowdown']) fwd -= 1;
    if (keys['a'] || keys['arrowleft']) side -= 1;
    if (keys['d'] || keys['arrowright']) side += 1;
    if (dragId !== null) {
      var sx = dragVec.x / DRAG_MAX, sy = dragVec.y / DRAG_MAX;
      if (Math.abs(sx) < 0.12) sx = 0;
      if (Math.abs(sy) < 0.12) sy = 0;
      fwd += -sy;                                             /* push up walks forward */
      side += sx;                                             /* push right steps right */
    }
    var mag = Math.hypot(fwd, side);
    if (mag > 1) { fwd /= mag; side /= mag; mag = 1; }
    var speed = 2.15;
    var sinY = Math.sin(view.yaw), cosY = Math.cos(view.yaw);
    var dx = (-sinY * fwd + cosY * side) * speed * dt;
    var dz = (-cosY * fwd - sinY * side) * speed * dt;
    var nx = view.x + dx, nz = view.z + dz;
    if (!blockedAt(nx, view.z)) view.x = nx;
    if (!blockedAt(view.x, nz)) view.z = nz;
    view.moving = mag;
    view.bobT += dt * (4.6 + mag * 2.4) * mag;
    view.bob = Math.sin(view.bobT) * 0.028 * mag;
  }

  /* ---------------------------------------------------------------- day / night */
  var SUN = { rise: 6 + 20 / 60, set: 17 + 5 / 60 };
  var C = {
    dayTop: new THREE.Color('#3d8ecb'), dayHor: new THREE.Color('#cfe4ee'),
    nightTop: new THREE.Color('#060b1e'), nightHor: new THREE.Color('#16233f'),
    duskTop: new THREE.Color('#4a5a94'), duskHor: new THREE.Color('#f3a878')
  };
  var theme = { day: 1, night: 0 };
  var sunDirWorld = new THREE.Vector3(0.35, 0.62, 0.4).normalize();
  function computeSky(hour) {
    var t = hour;
    var rise = SUN.rise, set = SUN.set;
    var dayUp = smoothstep(rise - 0.35, rise + 0.75, t) * (1 - smoothstep(set - 0.85, set + 0.30, t));
    var dusk = Math.max(smoothstep(rise - 0.9, rise - 0.1, t) * (1 - smoothstep(rise + 0.1, rise + 1.1, t)),
      smoothstep(set - 1.0, set - 0.25, t) * (1 - smoothstep(set + 0.05, set + 0.9, t)));
    var top = C.nightTop.clone().lerp(C.dayTop, dayUp).lerp(C.duskTop, dusk * 0.75);
    var hor = C.nightHor.clone().lerp(C.dayHor, dayUp).lerp(C.duskHor, dusk * 0.85);
    return { dayUp: dayUp, dusk: dusk, top: top, hor: hor };
  }
  function applySky(hour) {
    var s = computeSky(hour);
    theme.day = s.dayUp; theme.night = 1 - s.dayUp;
    skyU.uTop.value.copy(s.top);
    skyU.uHor.value.copy(s.hor);
    fogCol.copy(s.hor).lerp(s.top, 0.35);
    scene.fog.color.copy(fogCol);
    scene.fog.density = lerp(0.0105, 0.008, s.dayUp);
    hemi.intensity = lerp(1.18, 0.72, s.dayUp);
    if (BG.day && BG.night) {
      /* crossfade through dusk, never a cut: the day painting is gone by the time the
         night one is fully in, and both are on screen together in between */
      var skyMix = smoothstep(0.16, 0.58, s.dayUp);
      BG.day.opacity = skyMix;
      BG.night.opacity = 1 - skyMix;
      if (BG.hazeDay) {
        fogCol.copy(BG.hazeNight).lerp(BG.hazeDay, skyMix);
        scene.fog.color.copy(fogCol);
      }
      if (BG.haze) BG.haze.material.opacity = 0.35 + 0.5 * s.dayUp;
      if (BG.gmask) {
        BG.gmask.material.opacity = 0.55 + 0.42 * (1 - s.dayUp);
        BG.gmask.material.color.copy(fogCol).multiplyScalar(0.85 + 0.15 * s.dayUp);
      }
    }
    var litN = (0.58 - s.dayUp) / 0.34;
    litN = litN < 0 ? 0 : (litN > 1 ? 1 : litN);
    for (var li = 0; li < lanterns.length; li++) {
      var LO = lanterns[li];
      if (LO.light) LO.light.intensity = 2.1 * litN;
      if (LO.pool) LO.pool.material.opacity = 0.8 * litN;
      if (LO.glow) LO.glow.material.opacity = 0.9 * litN;
    }
    dappleU.up.value = clamp((s.dayUp - 0.25) / 0.55, 0.0, 1.0);
    hemi.color.copy(new THREE.Color('#5d84ba').lerp(new THREE.Color('#bfe0ff'), s.dayUp));
    hemi.groundColor.setHex(0x3a4a2a);
    var ang0 = ((hour - 6) / 12) * Math.PI;
    var sunEl = Math.sin(ang0);
    var warm = clamp(1 - Math.max(sunEl, 0) * 1.7, 0, 1);
    sun.intensity = lerp(0.44, 2.6, s.dayUp) * (1 - warm * 0.3);
    var dayCol = new THREE.Color('#fff6e6').lerp(new THREE.Color('#ff9a55'), warm * 0.9);
    sun.color.copy(new THREE.Color('#8fa6d8').lerp(dayCol, s.dayUp));
    fill.intensity = lerp(0.46, 0.26, s.dayUp);
    var ang = ang0;
    var sd = new THREE.Vector3(-Math.cos(ang) * 0.62, Math.max(sunEl, -0.2) * 1.15, -0.42).normalize();
    if (sd.y > 0.72) { sd.y = 0.72; sd.normalize(); }
    skyU.uSunDir.value.copy(sd);
    sunDirWorld.copy(sd);
    sun.position.copy(sd).multiplyScalar(60);
    sunSprite.position.copy(sd).multiplyScalar(150);
    sunSprite.material.opacity = clamp(sunEl * 1.6, 0, 1);
    skyU.uGlow.value = clamp(sunEl * 1.4, 0.05, 1);
    var md = new THREE.Vector3(-sd.x, Math.max(-sd.y, 0.25), -sd.z).normalize();
    moonSprite.position.copy(md).multiplyScalar(150);
    moonSprite.material.opacity = clamp((1 - s.dayUp) * 0.95, 0, 1);
    stars.material.opacity = clamp((1 - s.dayUp) * 1.15 - 0.12, 0, 1);
    for (var fm = 0; fm < FLOWERMATS.length; fm++) {
      var FMm = FLOWERMATS[fm], FMk = 0.55 + 0.45 * s.dayUp, FMt = FMm.userData && FMm.userData.tint;
      if (FMt) FMm.color.setRGB(FMt.r * FMk, FMt.g * FMk, FMt.b * FMk);
      else FMm.color.setScalar(FMk);
    }
    /* the sand is a daylight photograph: without this it stays day-bright at 1am and reads as a white ribbon */
    if (PATH_MAT) PATH_MAT.color.setScalar(0.40 + 0.60 * s.dayUp);
    /* photographic foliage was shot in daylight, so the fill light alone makes it glow at
       night; pull it down with the light instead of letting it sit on top of the scene */
    var folN = 0.55 + 0.45 * s.dayUp;
    var fD = (function(){ var mm = location.search.match(/[?&]fdim=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.68; })();
    var fN = (function(){ var mm = location.search.match(/[?&]fdimN=([0-9.]+)/); return mm ? parseFloat(mm[1]) : 0.82; })();
    var fMul = fN + (fD - fN) * s.dayUp;
    for (var fo = 0; fo < FOLIAGEMATS.length; fo++) FOLIAGEMATS[fo].color.setScalar(folN * fMul);
    waterU.uSun.value.copy(sd);
    waterU.uRip.value = 0.32 + 0.68 * s.dayUp;
    waterU.uDeep.value.copy(new THREE.Color('#0a1c26').lerp(new THREE.Color('#0e2a33'), s.dayUp));
    waterU.uShallow.value.copy(new THREE.Color('#16303a').lerp(new THREE.Color('#2f6a6a'), s.dayUp));
    waterU.uSky.value.copy(s.hor).lerp(s.top, 0.62);
    for (var i = 0; i < clouds.length; i++) clouds[i].material.opacity = clamp(s.dayUp * 0.62 + 0.04, 0, 1);
    for (var k = 0; k < lanterns.length; k++) {
      var nightF = 1 - s.dayUp;
      if (lanterns[k].glass && lanterns[k].glass.material) lanterns[k].glass.material.emissiveIntensity = nightF * 1.5;
      lanterns[k].light.intensity = nightF * 1.35 * (location.search.indexOf('nolamplight') >= 0 ? 0 : 1);
    }
    fireflies.pts.material.opacity = clamp((1 - s.dayUp) * 0.95, 0, 1);
    var bugVis = s.dayUp > 0.15;
    for (var b = 0; b < butterflies.length; b++) butterflies[b].visible = bugVis;
    for (var bi = 0; bi < bees.length; bi++) bees[bi].visible = bugVis;
    var isNight = s.dayUp < 0.45;
    document.body.classList.toggle('night', isNight);
    var mt = document.querySelector('meta[name=theme-color]');
    if (mt) mt.setAttribute('content', isNight ? '#0e1522' : '#cfe4ee');
  }

  /* ---------------------------------------------------------------- clock + weather */
  var LOC = { lat: 30.0131, lon: 31.2089, city: 'الجيزة' };
  var weather = { temp: null, code: null, text: '', rain: false, cloudy: false };
  var WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function condText(code) {
    if (code === null || code === undefined) return '';
    if (code === 0) return 'صافي';
    if (code <= 2) return 'شمس وغيوم';
    if (code === 3) return 'غيوم';
    if (code === 45 || code === 48) return 'شبورة';
    if (code >= 51 && code <= 57) return 'رذاذ';
    if (code >= 61 && code <= 67) return 'مطر';
    if (code >= 71 && code <= 77) return 'تلج';
    if (code >= 80 && code <= 82) return 'مطر';
    if (code >= 95) return 'عاصفة';
    return 'سما';
  }
  function tickClock() {
    var d = new Date();
    $('#date').textContent = WD[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + MON[d.getMonth()] + ' ' + ar(d.getFullYear());
    var hh = d.getHours(), mm = d.getMinutes();
    $('#time').textContent = ar(('0' + (hh % 12 === 0 ? 12 : hh % 12)).slice(-2)) + ':' + ar(('0' + mm).slice(-2)) + ' ' + (hh < 12 ? 'ص' : 'م');
    var hasTemp = (typeof weather.temp === 'number' && isFinite(weather.temp));
    var tp = $('#temp'), sp = document.querySelector('.meta .sep'), cd = $('#cond');
    if (tp) tp.textContent = hasTemp ? ar(Math.round(weather.temp)) + '°' : '';
    if (sp) sp.style.display = hasTemp ? '' : 'none';
    if (cd) cd.textContent = hasTemp ? condText(weather.code) : 'الجو';
    var hr = (window.__forceHour !== undefined) ? window.__forceHour : (hh + mm / 60);
    applySky(hr);
  }

  function loadWeather() {
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + LOC.lat + '&longitude=' + LOC.lon +
      '&current=temperature_2m,weather_code&daily=sunrise,sunset&timezone=auto&forecast_days=1';
    fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.current) {
        weather.temp = j.current.temperature_2m;
        weather.code = j.current.weather_code;
        var sr = j.daily && j.daily.sunrise && j.daily.sunrise[0];
        var ss = j.daily && j.daily.sunset && j.daily.sunset[0];
        if (sr && ss) {
          SUN.rise = (+sr.slice(11, 13)) + (+sr.slice(14, 16)) / 60;
          SUN.set = (+ss.slice(11, 13)) + (+ss.slice(14, 16)) / 60;
        }
        weather.rain = (weather.code >= 51);
        weather.cloudy = weather.code >= 3;
        setAmbience();
        tickClock();
      }
    }).catch(function () {
      weather.temp = null; weather.code = null;
      weather.tries = (weather.tries || 0) + 1;
      tickClock();
      var wait = weather.tries < 3 ? 8000 : (weather.tries < 6 ? 30000 : 90000);
      setTimeout(loadWeather, wait);
    });
  }

  /* ---------------------------------------------------------------- daily lines */
  var LINES = ['كل يوم بيبدأ من أول وجديد، مهما كان امبارح.', 'خدي نفس عميق، الدنيا واسعة.'];
  /* أمثال مصرية — مجموعة لوحدها، زرار يبدّل بينها وبين سطر اليوم */
  var PROVERBS = [
    'الصبر مفتاح الفرج',
    'كل تأخيرة وفيها خيرة',
    'الجار قبل الدار',
    'اللي عايز الورد يصبر على الشوك',
    'إيد واحدة ما تسقفش',
    'القرش الأبيض لليوم الأسود',
    'الكلام من فضة والسكوت من دهب',
    'الحيطان ليها ودان',
    'اللي بيته من إزاز ما يحدفش الناس بالطوب',
    'باب النجار مخلع',
    'اللي يسأل ما يتوهش',
    'امشي عدل يحتار عدوك فيك',
    'اللي فات مات',
    'اللي يعيش ياما يشوف',
    'العين بصيرة والإيد قصيرة',
    'الجواب بيبان من عنوانه',
    'من طلب العلا سهر الليالي',
    'الحاجة أم الاختراع',
    'عصفور في اليد أحسن من عشرة على الشجرة',
    'اللي على راسه بطحة بيحسس عليها',
    'الطمع يقل ما جمع',
    'ضربني وبكى وسبقني واشتكى',
    'الطيور على أشكالها تقع',
    'الحركة بركة',
    'العلم نور',
    'الباب اللي يجيلك منه الريح سده واستريح',
    'الجمل ما بيشوفش حدبته',
    'اللي يشوف بلاوي غيره تهون عليه بلاويه',
    'القناعة كنز لا يفنى',
    'الصيت ولا الغنى',
    'العجلة من الشيطان والتأني من الرحمن',
    'من خرج من داره اتقل مقداره',
    'ابن الوز عوام',
    'كل شيء إذا زاد عن حده انقلب لضده',
    'من سار على الدرب وصل',
    'رضا الناس غاية لا تدرك',
    'المال السايب يعلم السرقة',
    'الوقت من ذهب'
  ];

  /* جمل للنساء: ست مصرية بتكلم صحبتها */
  var KIND = [
    'يومك طويل وأنا عارفة، بس خدي بالك من نفسك شوية النهاردة.',
    'لو حسّيتي إن طاقتك خلصت، يبقى محتاجة تقعدي مش محتاجة تكملي.',
    'مش كل حاجة لازم تتعمل النهاردة.',
    'البيت مش هيقع لو استريحتي ساعة.',
    'إنتي مش مقصّرة، إنتي بس تعبانة.',
    'في حاجات كتير عملتيها ومحدش شافها، وأنا شايفاها.',
    'الطفل اللي مش عارف ينام ده مش تقصير منك، ده طفل مش عارف ينام.',
    'لو يوم صعب خلاك تتنرفزي، فده اليوم اللي كان وحش، مش إنتي.',
    'اسمعي نفسك قبل ما تسمعي حد.',
    'الكلام اللي بيتقال عليكي مش بيحدد إنتي مين.',
    'جسمك بيتكلم معاكي، اسمعيه بدل ما تخاصميه.',
    'شوية صمت في اليوم بتعمل أكتر من ساعة كلام.',
    'لو الدنيا زحمة في دماغك، اعملي حاجة واحدة صغيرة وخلاص.',
    'مش مطلوب منك تكوني مبسوطة طول الوقت.',
    'زعلك ليه حق، متخبيش عنه.',
    'لما تحسي إنك لوحدك، افتكري إن في حد بيفكر فيكي دلوقتي.',
    'الشغل مش هيخلص، بس إنتي لازم تخلصي منه شوية.',
    'متقارنيش نفسك بحد، كل واحدة ماشية في طريقها.',
    'حاجات كتير عدّت عليكي وإنتي لسه واقفة، وده مش سهل.',
    'خدي نفس عميق، مش عشان حاجة، عشان إنتي محتاجة.',
    'لو حاسة إنك مش قادرة، ده مش ضعف، ده رصيد خلص ومحتاج يتزود.',
    'الكوباية الفاضية مش هتسقي حد.',
    'لو يومك كله مشي غلط، لسه في بكرة.',
    'متعتذريش عن تعبك.',
    'من حقك تقولي لأ من غير ما تشرحي.',
    'الراحة مش مكافأة، الراحة حق.',
    'في حاجات مش لازم تفهميها عشان تعدي.',
    'إنتي شايلة ناس كتير، ومن حقك حد يشيلك إنتي كمان شوية.',
    'لو حد زعّلك، متخليش زعله يبقى شغلك.',
    'يوم صعب مش معناه حياة صعبة.',
    'حبة حبة، ومش لازم كل حاجة تكون مظبوطة.',
    'غلطك مش هويتك.',
    'الشغل اللي بتعمليه في البيت مش بيبان، بس هو شغل حقيقي.',
    'لو عيطتي، ده مش بيخبّي حاجة، ده بيريّح.',
    'اللي بيحبك هيسمعك، واللي مش هيسمعك مش محتاج منك حاجة.',
    'إنتي مش مسؤولة عن مزاج كل اللي حواليكي.',
    'نفسك في حاجة؟ اعمليها لنفسك، ومتستنيش حد.',
    'الوقت اللي بتاخديه لنفسك مش مسروق من حد.',
    'متخليش يوم وحش ياخد منك الأسبوع.',
    'إنتي بتعملي أكتر مما بتقولي، وأكتر مما حد شايف.',
    'لو حسّيتي إنك خلاص، ارجعي بعد شوية، مش لازم دلوقتي.',
    'اللي يحبك يقولك، ومتستنيش إشارات.',
    'الحاجات الصغيرة اللي بتعمليها هي اللي مالية الدنيا.',
    'أنا عارفة إنك شايلة كتير، ومش لازم تشيلي أكتر من طاقتك.',
    'النهاردة مش مطلوب منك غير إنك تعدّي.',
    'لو محتاجة تبكي، ابكي، وأنا مش هسألك ليه.',
    'متقوليش "أنا كويسة" وإنتي مش كويسة.',
    'إنتي أقوى مما بتفتكري، بس ده مش معناه إنك تشتغلي أضعاف.',
    'خدي نص ساعة لنفسك، الدنيا مش هتقلب.',
    'ربنا يهوّن عليكي، ويبعتلك يوم أهدى.'
  ];

  var lineIdx = 0;
  fetch('lines365.json?v=9').then(function (r) { return r.json(); }).then(function (j) {
    if (Array.isArray(j) && j.length > 20) {
      LINES = j;
      /* the index must never be able to stop the line being written */
      try { lineIdx = (window.__forceLine !== undefined ? window.__forceLine : dayOfYear()) % j.length; } catch (e) { lineIdx = 0; }
      if (typeof lineIdx !== 'number' || !isFinite(lineIdx)) lineIdx = 0;
      showLine();
    }
  }).catch(function () { });
  /* a stored null is not a value: fall back to the day's line rather than trusting it */
  if (typeof store.d.lineIdx === 'number' && isFinite(store.d.lineIdx)) lineIdx = store.d.lineIdx;
  else lineIdx = 0;
  function dayOfYear() {
    var now = new Date(), start = new Date(now.getFullYear(), 0, 0);
    return Math.floor((now - start) / 86400000);
  }
  var lineMode = store.d.mode || 'lines';
  var SETS = { lines: null, proverbs: PROVERBS, kind: KIND };
  var SET_ORDER = ['lines', 'proverbs', 'kind'];
  var SET_NEXT = { lines: 'أمثال', proverbs: 'جمل', kind: 'سطور' };
  var SET_NEXT_LABEL = { lines: 'مثل تاني', proverbs: 'جملة تانية', kind: 'سطر تاني' };
  function activeList() {
    if (lineMode === 'proverbs') return PROVERBS;
    if (lineMode === 'kind') return KIND;
    return LINES;
  }
  /* this constant can never be emptied: an empty quote box must not be reachable */
  var FALLBACK_LINE = 'كل يوم بيبدأ من أول وجديد، مهما كان امبارح.';
  function showLine() {
    var el = $('#line'), L = activeList();
    if (!el) return;
    /* a stored null or a NaN index must never leave the box empty: treat it as absent */
    if (typeof lineIdx !== 'number' || !isFinite(lineIdx)) lineIdx = 0;
    if (!L || !L.length) { el.textContent = FALLBACK_LINE; return; }
    var txt = L[lineIdx % L.length];
    if (txt === undefined || txt === null || txt === '') txt = L[0] || FALLBACK_LINE;
    el.textContent = txt;
    var nb = $('#nextLine'), mb = $('#modeBtn');
    if (nb) nb.textContent = SET_NEXT_LABEL[lineMode] || 'سطر تاني';
    if (mb) mb.textContent = SET_NEXT[lineMode] || 'أمثال';
  }
  $('#nextLine').addEventListener('click', function () {
    var L = activeList();
    lineIdx = (lineIdx + 1) % L.length;
    store.d.lineIdx = lineIdx; store.save(); showLine();
  });
  /* the quote card starts hidden; the small bubble button on the right brings it back */
  (function () {
    var lc = $('#lineCard'), lb = $('#lineBtn');
    if (lc && lb) lb.addEventListener('click', function () { lc.classList.toggle('on'); hideHint(); });
  })();
  $('#modeBtn').addEventListener('click', function () {
    var cur = SET_ORDER.indexOf(lineMode);
    lineMode = SET_ORDER[(cur + 1) % SET_ORDER.length];
    store.d.mode = lineMode; lineIdx = 0; store.save(); showLine();
  });

  /* ---------------------------------------------------------------- bees */
  var bees = [];
  (function () {
    var wingT = (function () {
      var sz = 48, g = cv(sz), x = g.x;
      x.clearRect(0, 0, sz, sz);
      var grd = x.createRadialGradient(sz * 0.30, sz * 0.5, 2, sz * 0.30, sz * 0.5, sz * 0.48);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)');
      grd.addColorStop(0.55, 'rgba(240,244,250,0.30)');
      grd.addColorStop(1, 'rgba(240,244,250,0)');
      x.fillStyle = grd; x.fillRect(0, 0, sz, sz);
      return tex(g.c, 0);
    })();
    var wingGeo = new THREE.PlaneGeometry(0.038, 0.020);
    wingGeo.rotateX(-Math.PI / 2);
    wingGeo.translate(0.019, 0, 0);
    var wingMat = new THREE.MeshBasicMaterial({ map: wingT, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, depthWrite: false, opacity: 0.55, color: 0xffffff });
    var segDark = new THREE.SphereGeometry(0.0182, 9, 8); segDark.scale(1, 0.80, 0.85);
    var segYel = new THREE.SphereGeometry(0.0198, 9, 8); segYel.scale(1, 0.82, 0.80);
    var segHead = new THREE.SphereGeometry(0.0165, 9, 8); segHead.scale(1, 0.85, 0.95);
    var bodyMat = new THREE.MeshBasicMaterial({ color: 0x2a2013 });
    var yelMat = new THREE.MeshBasicMaterial({ color: 0xd8ac4e });
    for (var i = 0; i < 6; i++) {
      var grp = new THREE.Group();
      var wl = new THREE.Mesh(wingGeo, wingMat);
      var wr = new THREE.Mesh(wingGeo, wingMat);
      wr.scale.x = -1;
      grp.add(wl); grp.add(wr);
      var b1 = new THREE.Mesh(segDark, bodyMat); b1.position.z = -0.016; grp.add(b1);
      var b2 = new THREE.Mesh(segYel, yelMat); b2.position.z = 0.000; grp.add(b2);
      var b3 = new THREE.Mesh(segYel, yelMat); b3.position.z = 0.014; grp.add(b3);
      var b4 = new THREE.Mesh(segHead, bodyMat); b4.position.z = 0.026; grp.add(b4);
      var px = PLOT_POS[i % PLOT_POS.length][0] + rnd(-1.3, 1.3);
      var pz = PLOT_POS[i % PLOT_POS.length][1] + rnd(-1.3, 1.3);
      var u = {
        home: { x: px, z: pz }, roam: rnd(1.1, 2.0),
        x: px, z: pz, tx: px, tz: pz,
        y: rnd(0.34, 0.72), speed: rnd(1.5, 2.3),
        state: 'hover', timer: rnd(0.2, 0.9),
        flapPhase: rnd(0, TAU), flapRate: rnd(48, 62),
        bob: rnd(0, TAU), yaw: rnd(0, TAU), yawTo: rnd(0, TAU),
        wl: wl, wr: wr
      };
      bugTarget(u);
      grp.userData = u;
      grp.position.set(u.x, surface(u.x, u.z) + u.y, u.z);
      scene.add(grp);
      bees.push(grp);
    }
  })();

  function bugTarget(u) {
    for (var k = 0; k < 14; k++) {
      var x = u.home.x + rnd(-u.roam, u.roam), z = u.home.z + rnd(-u.roam, u.roam);
      if (pondDepth(x, z) > 0.06) continue;
      if (nearBed(x, z, 0.15)) { /* beds are fine to cross, just not to land in */ }
      u.tx = x; u.tz = z; return;
    }
    u.tx = u.home.x; u.tz = u.home.z;
  }

  /* wander + pause + dip for butterflies; hover + dart for bees.
     flap rate rises with height so it never reads as a spinning prop */
  function updateBugs(dt) {
    var t = uTime.value, i;
    for (i = 0; i < butterflies.length; i++) {
      var g = butterflies[i], u = g.userData;
      u.timer -= dt;
      if (u.timer <= 0) {
        if (u.state === 'cruise') { u.state = 'hover'; u.timer = rnd(0.35, 1.30); }
        else { u.state = 'cruise'; u.timer = rnd(1.5, 3.8); bugTarget(u); }
      }
      var dx = u.tx - u.x, dz = u.tz - u.z, dl = Math.hypot(dx, dz) || 1;
      if (u.state === 'cruise') {
        if (dl < 0.18) bugTarget(u);
        var sp = u.speed * (0.62 + 0.38 * Math.sin(t * 0.85 + u.bob));
        u.x += (dx / dl) * sp * dt + Math.sin(t * 2.30 + u.bob) * 0.30 * dt;
        u.z += (dz / dl) * sp * dt + Math.cos(t * 1.90 + u.bob * 1.4) * 0.30 * dt;
        u.yawTo = Math.atan2(dx, dz);
      } else {
        u.x += Math.sin(t * 0.75 + u.bob) * 0.16 * dt;
        u.z += Math.cos(t * 0.62 + u.bob) * 0.16 * dt;
      }
      var overBed = nearBed(u.x, u.z, 0.55);
      var yNow = u.y + Math.sin(t * 1.05 + u.bob) * 0.17 - (overBed ? 0.34 : 0);
      var lowF = clamp((1.55 - yNow) / 1.10, 0, 1);
      u.flapPhase += dt * u.flapRate * (1.0 - 0.42 * lowF);
      var flap = Math.sin(u.flapPhase);
      var open = 0.18 + 0.72 * Math.abs(flap);
      u.wl.rotation.z = open * (flap > 0 ? 1 : -1);
      u.wr.rotation.z = -u.wl.rotation.z;
      var dYaw = ((u.yawTo - u.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      u.yaw += dYaw * Math.min(1, dt * 3.2);
      g.position.set(u.x, surface(u.x, u.z) + yNow, u.z);
      g.rotation.set(0, u.yaw, Math.sin(u.flapPhase * 0.5) * 0.10);
    }
    for (i = 0; i < bees.length; i++) {
      var bg = bees[i], bu = bg.userData;
      bu.timer -= dt;
      if (bu.timer <= 0) {
        if (bu.state === 'hover') { bu.state = 'dart'; bu.timer = rnd(0.16, 0.34); bugTarget(bu); }
        else { bu.state = 'hover'; bu.timer = rnd(0.25, 1.10); }
      }
      if (bu.state === 'dart') {
        var bdx = bu.tx - bu.x, bdz = bu.tz - bu.z, bdl = Math.hypot(bdx, bdz) || 1;
        bu.x += (bdx / bdl) * bu.speed * dt;
        bu.z += (bdz / bdl) * bu.speed * dt;
        bu.yawTo = Math.atan2(bdx, bdz);
      } else {
        bu.x += Math.sin(t * 9.0 + bu.bob) * 0.05 * dt;
        bu.z += Math.cos(t * 8.0 + bu.bob) * 0.05 * dt;
      }
      bu.flapPhase += dt * bu.flapRate;
      var bflap = Math.sin(bu.flapPhase);
      bu.wl.rotation.z = 0.15 + 0.95 * Math.abs(bflap);
      bu.wr.rotation.z = -bu.wl.rotation.z;
      var bYaw = ((bu.yawTo - bu.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      bu.yaw += bYaw * Math.min(1, dt * 6.0);
      bg.position.set(bu.x, surface(bu.x, bu.z) + bu.y + Math.sin(t * 3.1 + bu.bob) * 0.035, bu.z);
      bg.rotation.set(0, bu.yaw, 0);
    }
  }

  /* ---------------------------------------------------------------- audio */
  var actx = null, musicGain = null, ambEls = {}, ambTarget = 'breeze', audioOn = true, musicTimer = null;
  var digEl = null, birdsEl = null, birdsDay = null, birdsNight = null, stepEl = null, stepClock = 0;
  var sfxEls = {};
  function playSfx(name, vol) {
    if (!audioOn) return;
    var a = sfxEls[name];
    if (!a) {
      try { a = new Audio('audio/sfx-' + name + '.mp3'); a.preload = 'auto'; sfxEls[name] = a; } catch (e) { return; }
    }
    try { a.pause(); a.currentTime = 0; a.volume = vol || 0.5; safePlay(a); } catch (e) {}
  }
  var CHORDS = [
    [261.63, 329.63, 392.00, 493.88],
    [220.00, 261.63, 329.63, 392.00],
    [174.61, 220.00, 261.63, 329.63],
    [196.00, 246.94, 293.66, 392.00]
  ];
  var BELL = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.5];

  function makeReverb(ctx, secs) {
    var rate = ctx.sampleRate, len = Math.floor(rate * secs);
    var buf = ctx.createBuffer(2, len, rate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < len; i++) d[i] = (RNG() * 2 - 1) * Math.pow(1 - i / len, 2.6) * 0.6;
    }
    var conv = ctx.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  function startAudio() {
    if (!digEl) {
      digEl = new Audio('audio/dig.mp3');
      digEl.preload = 'auto';
      digEl.volume = 0.9;
    }
    if (!stepEl) {
      stepEl = new Audio('audio/step.mp3');
      stepEl.preload = 'auto';
      stepEl.volume = 0.34;
    }
    if (!birdsDay) {
      birdsDay = new Audio('audio/birds-day.mp3');
      birdsDay.loop = true; birdsDay.preload = 'auto'; birdsDay.volume = 0;
      birdsNight = new Audio('audio/birds-night.mp3');
      birdsNight.loop = true; birdsNight.preload = 'auto'; birdsNight.volume = 0;
      try { safePlay(birdsDay); } catch (e) {}
      try { safePlay(birdsNight); } catch (e) {}
    }
    if (actx) { if (actx.state === 'suspended') safeResume(actx); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    musicGain = actx.createGain();
    musicGain.gain.value = 0.0;
    var master = actx.createGain(); master.gain.value = 1.0;
    var rev = makeReverb(actx, 3.2);
    var revGain = actx.createGain(); revGain.gain.value = 0.55;
    musicGain.connect(master); rev.connect(revGain); revGain.connect(master); master.connect(actx.destination);

    // ambient pad: slow chord pads
    var chordIdx = 0;
    function padChord() {
      if (!actx) return;
      var now = actx.currentTime;
      var notes = CHORDS[chordIdx % CHORDS.length]; chordIdx++;
      for (var i = 0; i < notes.length; i++) {
        var o = actx.createOscillator(), g = actx.createGain(), lp = actx.createBiquadFilter();
        o.type = i === 0 ? 'triangle' : 'sine';
        o.frequency.value = notes[i] * (i === 3 ? 2 : 1);
        lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.055 / (i * 0.4 + 1), now + 3.2);
        g.gain.linearRampToValueAtTime(0.0, now + 9.5);
        o.connect(lp); lp.connect(g); g.connect(musicGain); g.connect(rev);
        o.start(now); o.stop(now + 10.2);
      }
    }
    function bell() {
      if (!actx) return;
      var now = actx.currentTime + 0.02;
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine';
      o.frequency.value = pick(BELL) * (RNG() < 0.25 ? 0.5 : 1);
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.05, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);
      o.connect(g); g.connect(musicGain); g.connect(rev);
      o.start(now); o.stop(now + 3.6);
    }
    padChord();
    musicTimer = setInterval(function () {
      padChord();
      if (RNG() < 0.75) setTimeout(bell, rnd(600, 4200));
    }, 9000);
    setTimeout(bell, 2600);
    musicGain.gain.linearRampToValueAtTime(0.9, actx.currentTime + 4.0);

    // ambience recordings
    ['rain', 'forest', 'breeze', 'clear'].forEach(function (k) {
      var a = new Audio('audio/' + k + '.mp3');
      a.loop = true; a.preload = 'auto'; a.volume = 0;
      ambEls[k] = a;
      a.play().catch(function () { });
    });
    setAmbience();
  }

  function setAmbience() {
    /* one bed at a time: the other two are paused, not just faded to zero */
    var want = weather.rain ? 'rain' : (weather.cloudy ? 'forest' : 'clear');
    ambTarget = want;
    Object.keys(ambEls).forEach(function (k) {
      var a = ambEls[k];
      var target = (k === want && audioOn) ? (k === 'clear' ? 0.28 : 0.34) : 0;
      if (target > 0 && a.paused) { try { safePlay(a); } catch (e) {} }
      var step = function () {
        var v = a.volume;
        var nv = v + (target - v) * 0.08;
        a.volume = clamp(nv, 0, 1);
        if (Math.abs(a.volume - target) > 0.01) requestAnimationFrame(step);
        else if (target === 0 && !a.paused) { try { a.pause(); } catch (e) {} }
      };
      step();
    });
    setBirds();
  }

  /* birds: a daylight layer and a night layer, never both, and none in the rain */
  function setBirds() {
    if (!birdsDay || !birdsNight) return;
    var h = new Date().getHours() + new Date().getMinutes() / 60;
    var isDay = !(h < 6.2 || h > 17.2);
    var rainy = !!weather.rain;
    var dWant = (audioOn && !rainy && isDay) ? 0.22 : 0;
    var nWant = (audioOn && !rainy && !isDay) ? 0.18 : 0;
    [[birdsDay, dWant], [birdsNight, nWant]].forEach(function (pair) {
      var a = pair[0], t = pair[1];
      if (t > 0 && a.paused) { try { safePlay(a); } catch (e) {} }
      var fade = function () {
        var nv = a.volume + (t - a.volume) * 0.07;
        a.volume = clamp(nv, 0, 1);
        if (Math.abs(a.volume - t) > 0.01) requestAnimationFrame(fade);
        else if (t === 0 && !a.paused) { try { a.pause(); } catch (e) {} }
      };
      fade();
    });
  }

  $('#mute').addEventListener('click', function () {
    audioOn = !audioOn;
    store.d.muted = !audioOn; store.save();
    this.classList.toggle('off', !audioOn);
    this.querySelector('.cut').style.display = audioOn ? 'none' : '';
    if (musicGain && actx) musicGain.gain.linearRampToValueAtTime(audioOn ? 0.9 : 0.0, actx.currentTime + 0.6);
    setBirds();
    setAmbience();
  });

  /* ---------------------------------------------------------------- loop */
  var lastT = 0, frameN = 0, fpsT = 0, promptClock = 0;
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function frame(now) {
    var dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
    lastT = now;
    uTime.value += dt;

    frameN = (frameN || 0) + 1;
    if (frameN % 6 === 1) renderer.shadowMap.needsUpdate = true;
    move(dt);
    if (stepEl && audioOn && view.moving > 0.02) {
      /* one footfall per play; cadence follows speed, with a floor so a slow
         walk still gets soft steps instead of silence */
      stepClock += dt * (1.05 + view.moving * 0.85);
      if (stepClock >= 1) {
        stepClock = 0;
        try {
          stepEl.pause();
          stepEl.currentTime = 0;
          stepEl.playbackRate = 0.90 + RNG() * 0.20;
          stepEl.volume = 0.20 + RNG() * 0.12;
          safePlay(stepEl);
        } catch (e) {}
      }
    } else if (view.moving <= 0.02) {
      stepClock = 0.85;
    }

    var gy = surface(view.x, view.z);
    camera.position.set(view.x, gy + EYE + view.bob, view.z);
    camera.rotation.set(view.pitch, view.yaw, 0);

    sky.position.copy(camera.position);
    sun.target.position.set(view.x, gy, view.z);
    sun.position.set(view.x + sunDirWorld.x * 55, gy + sunDirWorld.y * 55, view.z + sunDirWorld.z * 55);
    sun.target.updateMatrixWorld();
    stars.position.copy(camera.position).multiplyScalar(0.92);
    for (var c = 0; c < clouds.length; c++) {
      clouds[c].position.x += clouds[c].userData.sp * dt;
      if (clouds[c].position.x > 140) clouds[c].position.x = -140;
    }

    // fireflies drift
    var fp = fireflies.pts.geometry.attributes.position;
    for (var i = 0; i < fp.count; i++) {
      var ph = fireflies.ph[i];
      fp.setX(i, fireflies.base[i * 3] + Math.sin(uTime.value * 0.32 + ph) * 1.7);
      fp.setY(i, fireflies.base[i * 3 + 1] + Math.sin(uTime.value * 0.47 + ph * 1.7) * 0.5);
      fp.setZ(i, fireflies.base[i * 3 + 2] + Math.cos(uTime.value * 0.27 + ph * 1.3) * 1.7);
    }
    fp.needsUpdate = true;

    updateBugs(dt);

    updateDrops(dt);
    promptClock += dt;
    if (promptClock > 0.25) { promptClock = 0; updatePrompt(false); }
    renderer.render(scene, camera);
    frameN++;
    if (!window.__firstFrame) { window.__firstFrame = true; onFirstFrame(); }
    requestAnimationFrame(frame);
  }

  function onFirstFrame() {
    var n = $('#loadnote');
    if (n) n.textContent = '';
    window.__ready = true;
  }

  window.__enterGarden = function () {
    startAudio();
    $('#gate').classList.add('gone');
    document.body.classList.remove('intro');
    showHint(9000);
    setTimeout(function () {
      var g = $('#gate'); if (g) g.style.display = 'none';
    }, 900);
  };
  var enterBtn = $('#enter');
  if (enterBtn && window.__texDone) { enterBtn.disabled = false; enterBtn.removeAttribute('aria-disabled'); }

  /* test hook: ?go skips the intro gate */
  if (location.search.indexOf('go') >= 0) {
    $('#gate').style.display = 'none';
    document.body.classList.remove('intro');
    showHint(9000);
    if (location.search.indexOf('night') >= 0) { window.__forceHour = 22; }
    if (location.search.indexOf('day') >= 0) { window.__forceHour = 11; }
    var mm2 = location.search.match(/[?&]l=(\d+)/);
    if (mm2) { window.__forceLine = parseInt(mm2[1], 10); }
  }
  setInterval(function () { tickGrowth(); plantCollidersRefresh(); if (typeof setBirds === 'function') setBirds(); }, 45000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { tickGrowth(); plantCollidersRefresh(); } });
  setInterval(function () {
    store.d.pos = { x: view.x, z: view.z, yaw: view.yaw };
    store.save();
  }, 6000);

  (function earlyTheme() {
    var h = new Date().getHours() + new Date().getMinutes() / 60;
    var night = (h < 6.2 || h > 17.2);
    if (night) document.body.classList.add('night');
    var mt = document.querySelector('meta[name=theme-color]');
    if (mt) mt.setAttribute('content', night ? '#0e1522' : '#cfe4ee');
  })();

  /* test hooks (screenshots only) */
  if (location.search.indexOf('sheet') >= 0) setTimeout(openSeeds, 700);
  if (location.search.indexOf('planttest') >= 0) setTimeout(function () {
    var gm = location.search.match(/[?&]g=(\d+)/);
    var grow = gm ? parseInt(gm[1], 10) : 30;
    var sid = (location.search.match(/[?&]s=([a-z]+)/) || [0, 'rose'])[1];
    var p = plots[0], r = plotRecord(p.id);
    r.dug = true; r.seed = sid; r.plantedAt = Date.now(); r.lastTick = Date.now(); r.growth = grow; r.wateredAt = Date.now();
    store.save(); applyPlotLook(p); refreshPlant(p); plantCollidersRefresh();
    view.x = p.x + 0.3; view.z = p.z + 2.0; view.yaw = 0.05; view.pitch = -0.28;
  }, 900);

  /* ---------------------------------------------------------------- boot */
  /* the view always opens on the approved frame: x 3.05, z 13.4, yaw 0, pitch -0.10.
     a saved position is deliberately not restored - she should open on the picture she
     agreed to, not on wherever she last stopped walking. plots and watered still persist. */
  if (store.d.muted) {
    audioOn = false;
    $('#mute').classList.add('off');
    var cut = $('#mute').querySelector('.cut'); if (cut) cut.style.display = '';
  }
  tickClock();
  setInterval(tickClock, 1000);
  loadWeather();
  setInterval(loadWeather, 900000);
  showLine();
  /* the card must not depend on boot order: write the line again once the world settles */
  setTimeout(showLine, 1200);
  setTimeout(showLine, 4000);
  window.__lines = function () { var L = activeList(); return { mode: lineMode, len: (L && L.length) || 0, idx: lineIdx, text: ($('#line') || {}).textContent }; };
  /* debug handles stripped for the deploy */
  if (location.search.indexOf('dbg2') >= 0) {
    var bb = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), new THREE.MeshLambertMaterial({ color: 0xcc2222 }));
    bb.position.set(view.x - 1.6, surface(view.x, view.z) + 2.4, view.z - 6);
    bb.castShadow = true; bb.receiveShadow = true; scene.add(bb);
  }
  if (location.search.indexOf('dbg') >= 0) {
    setTimeout(function () {
      var i = renderer.info;
      var d = 'calls=' + i.render.calls + ' tris=' + i.render.triangles + ' shadow=' + (renderer.shadowMap.enabled ? 1 : 0) + ' shadowmap=' + (sun.shadow.map ? sun.shadow.map.width : 'none') + ' sunI=' + sun.intensity.toFixed(2);
      $('#err').style.display = 'block'; $('#err').textContent = d;
    }, 2500);
  }
  window.__worldReady = true;
  (function () {
    var bad = [];
    scene.traverse(function (o) {
      if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      try {
        o.geometry.computeBoundingSphere();
        var r = o.geometry.boundingSphere && o.geometry.boundingSphere.radius;
        if (!isFinite(r)) {
          var nm = (o.name || o.type) + (o.material && o.material.map && o.material.map.image && o.material.map.image.src ? ' [' + String(o.material.map.image.src).split('/').pop() + ']' : '');
          bad.push(nm);
        }
      } catch (e) { bad.push((o.name || o.type) + ' threw'); }
    });
    if (bad.length && window.console) console.warn('NaN geometry: ' + bad.join(' | '));
    window.__badGeo = bad;
  })();
  requestAnimationFrame(frame);
}

/* let the entry gate paint before the heavy WebGL build blocks the main thread */
function setNote(t) { var n = document.getElementById('loadnote'); if (n) n.textContent = t; }
/* hold the entry gate until every image texture is decoded, not just until the
   first frame is drawn: an untextured garden reads as broken, not as loading */
function hookLoadManager() {
  if (typeof THREE === 'undefined' || !THREE.DefaultLoadingManager) return;
  var M = THREE.DefaultLoadingManager;
  /* every texture ships as webp; the call sites keep their old extension */
  var _load = THREE.TextureLoader.prototype.load;
  THREE.TextureLoader.prototype.load = function (url, a, b, c) {
    if (typeof url === 'string' && url.indexOf('tex/') === 0) url = url.replace(/\.(jpg|png)$/i, '.webp');
    return _load.call(this, url, a, b, c);
  };
  var t0 = performance.now(), done = false;
  var AD = ['\u0660','\u0661','\u0662','\u0663','\u0664','\u0665','\u0666','\u0667','\u0668','\u0669'];
  function ard(n) { return String(n).replace(/[0-9]/g, function (d) { return AD[+d]; }); }
  M.onProgress = function (url, loaded, total) {
    if (done) return;
    var pc = total ? Math.round(loaded * 100 / total) : 0;
    setNote('بنجهّز الحديقة… ' + ard(pc) + '\u066a');
  };
  M.onLoad = function () {
    if (done) return;
    done = true;
    window.__texDone = true;
    window.__texMs = Math.round(performance.now() - t0);
    /* two frames after the last texture lands, so the first thing she sees is textured */
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      setNote('');
      var eb = document.getElementById('enter');
      if (eb) { eb.disabled = false; eb.removeAttribute('aria-disabled'); }
      window.__texReady = true;
    }); });
  };
  M.onError = function () { /* a missing texture must not trap her behind the gate */ };
}
function startEngine() {
  setNote('بنجهّز الحديقة… ٢٠٪');
  var eb = document.getElementById('enter');
  if (eb) {
    eb.disabled = true;
    eb.setAttribute('aria-disabled', 'true');
    eb.addEventListener('click', function () {
      if (typeof window.__enterGarden === 'function' && window.__worldReady) window.__enterGarden();
    });
  }
  var failed = false;
  function fail(msg) {
    if (window.__worldReady) return;
    failed = true;
    setNote(msg || 'مش قادر أحمّل الحديقة. جربي تعملي تحديث للصفحة.');
  }
  setTimeout(function () { fail(); }, 25000);
  var sc = document.createElement('script');
  sc.src = 'three.min.js?v=20';
  sc.onload = function () {
    setNote('بنجهّز الحديقة… ٦٥٪');
    try { hookLoadManager(); } catch (e) { }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        try { bootBahga(); } catch (e) {
          if (window.console) console.error('boot failed', e);
          setNote('مش قادر أحمّل الحديقة. جربي تعملي تحديث للصفحة.');
        }
      });
    });
  };
  sc.onerror = function () { setNote('مش قادر أحمّل الحديقة. جربي تعملي تحديث للصفحة.'); };
  document.body.appendChild(sc);
}
if (document.readyState === 'complete') startEngine();
else window.addEventListener('load', startEngine);
