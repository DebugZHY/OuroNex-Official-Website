(function () {
  'use strict';

  var canvas = document.querySelector('.hero-demo__optics');
  var app = document.querySelector('.hero-demo__app');
  if (!app) return;
  var finishIntro;
  // The liquid has struck the frame and the window is nearly opaque at this point.
  var greetingStart = 1.25;
  app.sidaIntroFinished = new Promise(function (resolve) { finishIntro = resolve; });

  function releaseDemo() {
    if (!finishIntro) return;
    finishIntro();
    finishIntro = null;
  }

  // Without optics, follow the same point on the window's CSS reveal timeline.
  function useWindowReveal() {
    if (!finishIntro) return;
    var observer = new MutationObserver(check);
    var timer;
    function check() {
      clearTimeout(timer);
      if (document.hidden || document.body.classList.contains('gate-locked')) return;
      var animation = app.getAnimations && app.getAnimations().find(function (item) {
        return item.animationName === 'hero-workspace-reveal' && item.playState !== 'finished';
      });
      if (animation && animation.currentTime < greetingStart * 1000) {
        timer = setTimeout(check, Math.max(32, greetingStart * 1000 - animation.currentTime));
        return;
      }
      observer.disconnect();
      app.removeEventListener('animationend', check);
      app.removeEventListener('animationcancel', check);
      document.removeEventListener('visibilitychange', check);
      releaseDemo();
    }
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    app.addEventListener('animationend', check);
    app.addEventListener('animationcancel', check);
    document.addEventListener('visibilitychange', check);
    check();
  }

  if (!canvas || !window.ResizeObserver) return useWindowReveal();
  var gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
  if (!gl) return useWindowReveal();

  var vertex = `
    attribute vec2 aPoint;
    void main() { gl_Position = vec4(aPoint, 0.0, 1.0); }
  `;
  // Distances are measured in the unscaled preview's CSS pixels.
  var fragment = `
    precision highp float;
    uniform vec2 uResolution;
    uniform float uScale;
    uniform vec4 uBox;
    uniform vec2 uSource;
    uniform float uTime;
    uniform float uStrength;

    const float PI = 3.14159265;
    const float HIT = 0.8;
    const float RADIUS = 16.0;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                 mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a*noise(p);
        p = p*2.03 + vec2(17.3, 9.1);
        a *= 0.5;
      }
      return v;
    }
    // Incandescence ramp: dull red crust through orange and yellow to white heat.
    vec3 heat(float t) {
      t = max(t, 0.0);
      vec3 c = mix(vec3(0.10,0.005,0.0), vec3(0.85,0.07,0.0), smoothstep(0.0,0.32,t));
      c = mix(c, vec3(1.0,0.36,0.03), smoothstep(0.28,0.58,t));
      c = mix(c, vec3(1.0,0.70,0.20), smoothstep(0.55,0.82,t));
      c = mix(c, vec3(1.0,0.94,0.80), smoothstep(0.82,1.08,t));
      return c * (0.25 + 2.4*t*t);
    }
    float segment(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p-a, ba = b-a;
      return length(pa - ba*clamp(dot(pa,ba)/max(dot(ba,ba),1e-3), 0.0, 1.0));
    }

    void main() {
      vec2 p = vec2(gl_FragCoord.x, uResolution.y-gl_FragCoord.y) / uScale;
      vec2 size = uResolution / uScale;
      float l = uBox.x, top = uBox.y, r = uBox.z, H = uBox.w-uBox.y;
      float xi = uSource.x;
      float t = uTime;
      float hit = smoothstep(HIT-0.02, HIT+0.05, t);
      float since = max(t-HIT, 0.0);
      float flash = hit*exp(-since*3.2);
      float breathe = 0.92 + 0.08*sin(t*1.3) + 0.04*sin(t*3.1+1.0);
      vec3 E = vec3(0.0);

      // Signed distance to the window edge, and arc length from the impact point.
      vec2 c = vec2((l+r)*0.5, top+H*0.5);
      vec2 q = abs(p-c) - vec2((r-l)*0.5,H*0.5) + RADIUS;
      float d = length(max(q,0.0)) + min(max(q.x,q.y),0.0) - RADIUS;
      float lx = l+RADIUS, rx = r-RADIUS;
      float ty = top+RADIUS, by = uBox.w-RADIUS;
      float quarter = PI*RADIUS*0.5;
      float horizontal = rx-lx, vertical = by-ty;
      float perimeter = 2.0*(horizontal+vertical)+4.0*quarter;
      float arc;
      if (p.y < ty) {
        arc = clamp(p.x,lx,rx)-lx;
        if (p.x > rx) arc += RADIUS*atan(p.x-rx,ty-p.y);
        if (p.x < lx) arc -= RADIUS*atan(lx-p.x,ty-p.y);
      } else if (p.y > by) {
        arc = horizontal+2.0*quarter+vertical + rx-clamp(p.x,lx,rx);
        if (p.x > rx) arc -= RADIUS*atan(p.x-rx,p.y-by);
        if (p.x < lx) arc += RADIUS*atan(lx-p.x,p.y-by);
      } else {
        arc = p.x > c.x ? horizontal+quarter+p.y-ty : perimeter-quarter-(p.y-ty);
      }
      float clockwise = mod(arc-(xi-lx),perimeter);
      float as = min(clockwise,perimeter-clockwise);
      // Fade travelling ripples into a spatially anchored pool before either lower corner.
      float blendDepth = clamp(vertical*0.17,55.0,125.0);
      float pool = smoothstep(by-blendDepth,by,p.y);
      float poolPhase = noise(vec2((p.x-l)*0.021,4.2))*6.283;
      float shimmer = sin(t*0.72+poolPhase);
      float tide = mix(0.5+0.5*sin(t*0.68-as*0.004),0.5+0.18*shimmer,pool);
      float reach = since*890.0+170.0*(1.0-exp(-since*3.0));
      float onSide = smoothstep(ty-2.0,ty+30.0,p.y);
      float interior = 1.0-smoothstep(-6.0,0.0,d);
      float lowerRimDistance = vertical+horizontal+2.0*quarter;
      float arrival = mix(as, lowerRimDistance, pool);
      float taper = smoothstep(0.0,mix(36.0,150.0,pool),reach-arrival);
      float current = sin(as*0.021-t*2.5)+0.55*sin(as*0.043-t*4.1);
      d -= onSide*(0.6+0.9*tide)*mix(current,0.24*shimmer,pool);

      // The bead of liquid steel hugging the outside of the window edge.
      float thick = mix(12.0, 6.8, onSide) + 19.0*exp(-as/58.0) + 4.0*exp(-as/260.0);
      float localWidth = 0.98+0.025*shimmer+0.06*(noise(vec2((p.x-l)*0.025,3.6))-0.5);
      thick *= mix(0.85+0.3*noise(vec2((as-70.0*t)*0.03,5.0)),localWidth,pool);
      thick *= 1.0 + (1.0-pool)*0.35*exp(-pow(abs(reach-as-12.0)/10.0, 2.0));
      thick *= sqrt(clamp((reach-arrival)/14.0, 0.0, 1.0)) * mix(1.0, taper*taper, onSide) * hit;
      // The upward-facing lip radiates most strongly; the corners roll out of the light.
      float topLip = (1.0-smoothstep(top,ty,p.y))
                   * smoothstep(l-18.0,l+RADIUS,p.x)
                   * (1.0-smoothstep(r-RADIUS,r+18.0,p.x));
      float layer = 0.0;
      if (thick > 0.4 && d > -3.0 && d < thick+2.0) {
        layer = smoothstep(-2.2, -1.0, d) * (1.0-smoothstep(thick-0.9, thick+0.6, d));
        float across = clamp((d+1.5)/(thick+1.5), 0.0, 1.0);
        float dome = sqrt(max(4.0*across*(1.0-across),0.0));
        float u = as - 70.0*t;
        float n1 = fbm(vec2(u*0.045, across*1.7 + 3.1));
        float n2 = noise(vec2(u*0.16, across*5.0 - t*0.6));
        float patina = noise(vec2((p.x-l)*0.048,across*1.7));
        n1 = mix(n1,0.45+0.14*patina+0.035*shimmer,pool);
        n2 = mix(n2,0.48+0.13*patina+0.055*shimmer,pool);
        float crust = smoothstep(0.48, 0.72, n1);
        float temp = 0.85 + 0.20*dome + 0.09*(n2-0.5) - 0.08*crust;
        vec3 liquid = heat(temp) * (0.70+0.50*dome) * (0.96+0.04*breathe);
        float glint = pow(max(0.0, 1.0-abs(across-0.62)*4.0), 3.0) * smoothstep(0.55, 0.9, n2) * (1.0-crust);
        liquid += glint * vec3(1.0, 0.92, 0.75) * 1.6;
        liquid += topLip * vec3(1.7,1.28,0.73) * dome * (0.58+0.42*n2);
        E += liquid * layer;
      }

      // Light thrown off the bead, warming the window's upper rim from inside.
      float rimHeat = mix(1.0, taper, onSide) * smoothstep(-10.0, 30.0, reach-arrival) * hit;
      float outside = max(d-thick, 0.0);
      float halo = d > -1.5
        ? exp(-outside/5.5)*0.80 + exp(-outside/26.0)*0.33 + exp(-outside/82.0)*0.10
        : exp(d/8.0)*0.36 + exp(d/52.0)*0.05;
      vec3 haloColor = mix(vec3(1.0, 0.28, 0.04), vec3(1.0, 0.62, 0.22), exp(-outside/10.0));
      E += haloColor * halo * rimHeat * (1.0-layer) * breathe;
      float radiance = topLip * rimHeat * (1.0-layer) * breathe;
      float airGap = max(top-p.y-thick,0.0);
      float outward = 1.0-smoothstep(top-2.0,top+2.0,p.y);
      E += radiance * outward * (vec3(1.8,1.18,0.46)*exp(-airGap/9.0)
                               + vec3(0.65,0.28,0.06)*exp(-airGap/32.0));

      // Heat haze and lit smoke rising off the top edge; below the edge it only
      // lingers beside the window, fading out within a short distance.
      float above = top-p.y;
      float lift = above > 0.0 ? 1.0 : (1.0-interior)*exp(above/60.0);
      if (lift > 0.002) {
        float rise = max(above, 0.0);
        float spread = smoothstep(0.0, 40.0, reach-abs(p.x-xi)+20.0) * smoothstep(l-90.0, l, p.x) * (1.0-smoothstep(r, r+90.0, p.x));
        if (spread > 0.0 && hit > 0.0) {
          float smoke = fbm(vec2(p.x*0.008, p.y*0.012 + t*0.35));
          float wisp = fbm(vec2(p.x*0.02 + smoke*2.0, p.y*0.03 + t*0.6));
          float haze = exp(-rise/147.0) * (0.12 + 1.8*smoothstep(0.10,0.52,smoke*wisp)) * spread * hit;
          E += mix(vec3(1.0, 0.42, 0.08), vec3(0.75, 0.12, 0.06), smoothstep(0.0, 260.0, rise)) * haze * 0.55 * breathe * lift;
        }
        float fan = exp(-rise/240.0) * exp(-pow((p.x-xi)/(size.x*0.42), 2.0)) * hit;
        E += vec3(0.86, 0.16, 0.09) * fan * 0.25 * breathe * lift;
      }

      // Glow pooled around the strike point, with a white flash at impact.
      vec2 ip = p - vec2(xi, top);
      float ri = length(ip*vec2(1.0, 1.6));
      float dim = mix(1.0, 0.45, interior);
      E += vec3(1.0, 0.45, 0.10) * (exp(-ri/38.0)*1.9 + exp(-ri/115.0)*0.72 + exp(-ri/355.0)*0.30) * hit * breathe * dim;
      E += vec3(1.0, 0.8, 0.55) * flash * (exp(-ri/60.0)*2.2 + exp(-ri/380.0)*0.55) * dim;

      // The pouring stream: it thins as it accelerates, twists and carries travelling pulses.
      float y0 = uSource.y;
      float yImpact = top-3.0;
      float head = mix(y0-30.0, yImpact, pow(clamp((t-0.1)/(HIT-0.1), 0.0, 1.0), 1.75));
      float flow = p.y - 470.0*t;
      float xs = xi + 8.4*(noise(vec2(flow*0.008, 2.0))-0.5) + 1.6*(noise(vec2(flow*0.03, 7.0))-0.5) + 1.2*sin(p.y*0.021 - t*2.7);
      float dx = p.x-xs;
      float w = mix(20.0,43.0,smoothstep(350.0,850.0,r-l))*pow(1.0 + max(p.y-y0, 0.0)/40.0, -0.2);
      w *= 0.86 + 0.3*noise(vec2(flow*0.022, 11.0)) + 0.1*sin(flow*0.05);
      float on = step(y0-40.0, p.y) * (1.0-smoothstep(head-1.0, head+1.0, p.y)) * (1.0-smoothstep(yImpact-2.0, yImpact+4.0, p.y));
      float sa = dx/w;
      float core = (1.0-smoothstep(0.85, 1.05, abs(sa))) * on;
      if (core > 0.0) {
        float dome = sqrt(max(1.0-sa*sa, 0.0));
        float sn = fbm(vec2(sa*1.6 + 4.0, flow*0.034));
        float ropes = noise(vec2(sa*2.5 + flow*0.01, flow*0.09));
        vec3 stream = heat((0.72 + 0.34*dome)*(0.82 + 0.3*sn) - 0.12*smoothstep(0.55, 0.85, ropes)*(1.0-dome)) * (0.6+0.4*dome);
        stream += vec3(1.0, 0.95, 0.85) * pow(max(0.0, 1.0-abs(sa+0.4)*3.2), 4.0) * smoothstep(0.45, 0.8, sn) * 1.1;
        E += stream * core;
      }
      float sOut = max(abs(dx)-w, 0.0);
      E += vec3(1.0, 0.4, 0.07) * (exp(-sOut/7.0)*0.75 + exp(-sOut/34.0)*0.36 + exp(-sOut/130.0)*0.15) * on * (1.0-core);
      if (t < HIT) {
        float blob = length((p-vec2(xs, head-w*1.2))/vec2(1.0, 1.6)) - w*1.4;
        float cover = 1.0-smoothstep(-0.5, 1.0, blob);
        E += heat(1.05)*cover + vec3(1.0, 0.5, 0.15)*exp(-max(blob, 0.0)/18.0)*0.9*(1.0-cover);
      }

      // The side feeds cool as they pass the lower corners and approach the section floor.
      float belowCorner = p.y-by;
      if (belowCorner > 0.0) {
        float distanceToFloor = max(size.y-by,1.0);
        float descent = clamp(belowCorner/distanceToFloor,0.0,1.0);
        float cooling = (1.0-smoothstep(0.0,1.0,descent))*exp(-1.6*descent);
        float flank = p.x < c.x ? -1.0 : 1.0;
        // Give the bead time to become visible at both corners before either side drains.
        float arrival = smoothstep(0.0,32.0,reach-lowerRimDistance-90.0-belowCorner);
        float drift = sin(t*1.25-belowCorner*0.035+flank)*smoothstep(0.0,32.0,belowCorner);
        float axis = (flank < 0.0 ? l : r)+flank*(3.0+1.8*drift);
        float width = mix(3.8,1.0,descent);
        float offset = abs(p.x-axis)/width;
        float surface = 1.0-smoothstep(0.18,1.12,offset);
        float grain = noise(vec2(p.x-axis,belowCorner*0.09-t*4.2));
        E += arrival*cooling*(surface*heat(0.78-0.28*descent+0.07*grain)
                           + vec3(0.32,0.09,0.018)*exp(-offset*0.6));
      }

      // The overscan feathers the horizontal boundary outside the content.
      float edge = smoothstep(0.0, 235.0, min(p.x, size.x-p.x));
      E *= uStrength * edge;
      vec3 color = 1.0 - exp(-E*1.25);
      gl_FragColor = vec4(color, clamp(max(color.r, max(color.g, color.b)), 0.0, 1.0));
    }
  `;

  function compile(type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  var vert = compile(gl.VERTEX_SHADER, vertex);
  var frag = compile(gl.FRAGMENT_SHADER, fragment);
  if (!vert || !frag) return useWindowReveal();
  var program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return useWindowReveal();
  gl.useProgram(program);
  var buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var point = gl.getAttribLocation(program, 'aPoint');
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);

  var resolution = gl.getUniformLocation(program, 'uResolution');
  var scale = gl.getUniformLocation(program, 'uScale');
  var box = gl.getUniformLocation(program, 'uBox');
  var source = gl.getUniformLocation(program, 'uSource');
  var time = gl.getUniformLocation(program, 'uTime');
  var strength = gl.getUniformLocation(program, 'uStrength');
  var hero = canvas.closest('#home');
  var demo = canvas.closest('.hero-demo');

  var preview = app.closest('.hero-demo__viewport');
  var copy = hero.querySelectorAll('.hero-title__lockup, .hero-title__rest, .hero-description-line, .hero-actions > *');
  var stage;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var frame = 0;
  var sizeDirty = true;
  var usable = true;
  var inView = true;
  var lastDraw = 0;
  var drawSparks = window.createHeroImpactSparks && window.createHeroImpactSparks(gl);
  var impact = {time: 0, x: 0, y: 0, width: 0, height: 0, scale: 1, strength: 1};
  var revealAnimation;
  var revealDirty = true;
  var clock = 0;
  var revealEnd = 1.9;
  var introEnd = 4.5;
  var ambientInterval = 1000/30;

  function resize() {
    var demoBox = demo.getBoundingClientRect();
    var zoom = demoBox.height ? demo.offsetHeight/demoBox.height : 1;
    var reach = (demoBox.top-hero.getBoundingClientRect().top)*zoom;
    canvas.style.setProperty('--light-reach', Math.round(reach)+'px');
    canvas.style.setProperty('--light-depth', Math.ceil(hero.offsetHeight-reach)+'px');
    var width = canvas.clientWidth;
    var height = canvas.clientHeight;
    if (!width || !height) return false;
    var area = canvas.getBoundingClientRect();
    // The viewport is the resting frame and does not move with the iframe reveal.
    var previewBox = preview.getBoundingClientRect();
    if (!area.width || !area.height || !previewBox.width || !app.offsetWidth) return false;
    var unit = width/area.width;
    var previewScale = Math.min(1, previewBox.width*unit/app.offsetWidth);
    var ratio = Math.min(window.devicePixelRatio || 1, 1, 1400/width);
    var pixelWidth = Math.round(width*ratio);
    var pixelHeight = Math.round(height*ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(resolution, canvas.width, canvas.height);
    impact.scale = canvas.width/width*previewScale;
    gl.uniform1f(scale, impact.scale);
    var left = (previewBox.left-area.left)*unit;
    var right = (previewBox.right-area.left)*unit;
    var verticalUnit = canvas.height/area.height/impact.scale;
    impact.y = (previewBox.top-area.top)*verticalUnit;
    impact.width = canvas.width;
    impact.height = canvas.height;
    impact.bounds = [left/previewScale, impact.y, right/previewScale, (previewBox.bottom-area.top)*verticalUnit];
    gl.uniform4fv(box, impact.bounds);
    // Pour beside the headline and buttons when the window leaves a lane for it.
    var lane = left;
    copy.forEach(function (node) {
      var rect = node.getBoundingClientRect();
      if (rect.width) lane = Math.max(lane, (rect.right-area.left)*unit);
    });
    var x = left + (right-left)*(right-left < 680 ? 0.90 : 0.82);
    if (lane+40 <= right-48) x = Math.max(x, lane+40);
    impact.x = x/previewScale;
    gl.uniform2f(source, impact.x, -22);
    return true;
  }

  function render(now) {
    frame = 0;
    if (!usable || document.hidden || document.body.classList.contains('gate-locked') ||
        (stage && stage.dataset.sceneActive === 'false')) {
      lastDraw = 0;
      return;
    }
    if (sizeDirty) {
      if (!resize()) return;
      sizeDirty = false;
      lastDraw = 0;
    }
    if (!inView) return;
    if (revealDirty) {
      revealAnimation = app.getAnimations().find(function (item) {
        return item.animationName === 'hero-workspace-reveal';
      });
      revealDirty = false;
    }
    var animation = revealAnimation;
    // The pour keeps time with the window reveal, then runs on its own clock.
    if (!reduced.matches && clock >= introEnd && lastDraw && now-lastDraw < ambientInterval-1) {
      queue();
      return;
    }
    if (reduced.matches) {
      clock = 6;
    } else if (animation && animation.playState !== 'finished' && (animation.currentTime || 0) < revealEnd*1000) {
      clock = (animation.currentTime || 0)/1000;
    } else {
      if (clock < revealEnd) clock = revealEnd;
      if (lastDraw) clock += Math.min(now-lastDraw, 66)/1000;
    }
    lastDraw = reduced.matches ? 0 : now;
    gl.uniform1f(time, clock);
    gl.uniform1f(strength, reduced.matches ? 0.8 : 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (drawSparks && clock >= 0.8) {
      impact.time = clock;
      impact.strength = reduced.matches ? 0.28 : 0.88;
      drawSparks.draw(impact);
    }
    if (!canvas.hasAttribute('data-rendered')) canvas.dataset.rendered = 'true';
    if (clock >= greetingStart) releaseDemo();
    if (!reduced.matches && !(animation && animation.playState === 'paused')) queue();
  }

  function queue() {
    if (usable && !frame) frame = requestAnimationFrame(render);
  }

  var sizes = new ResizeObserver(function () { sizeDirty = true; queue(); });
  sizes.observe(hero);
  sizes.observe(demo);
  sizes.observe(preview);
  var visibility = window.IntersectionObserver && new IntersectionObserver(function (entries) {
    inView = entries[0].isIntersecting;
    if (!inView) lastDraw = 0;
    queue();
  });
  if (visibility) visibility.observe(canvas);
  function refreshReveal(event) {
    if (event.target !== app || event.animationName !== 'hero-workspace-reveal') return;
    revealDirty = true;
    queue();
  }
  app.addEventListener('animationstart', refreshReveal);
  app.addEventListener('animationcancel', refreshReveal);
  var state = new MutationObserver(function () { sizeDirty = true; revealDirty = true; queue(); });
  state.observe(document.body, { attributes: true, attributeFilter: ['class','data-home-theatre'] });
  function connectScene() {
    stage = hero.closest('.home-scene-track');
    if (stage) state.observe(stage, { attributes: true, attributeFilter: ['data-scene-phase','data-scene-active'] });
    queue();
  }
  if (document.readyState === 'loading' || document.readyState === 'interactive') {
    document.addEventListener('DOMContentLoaded', connectScene, { once: true });
  } else {
    connectScene();
  }
  reduced.addEventListener('change', queue);
  document.addEventListener('visibilitychange', queue);
  canvas.addEventListener('webglcontextlost', function () {
    usable = false;
    delete canvas.dataset.rendered;
    sizes.disconnect();
    app.removeEventListener('animationstart', refreshReveal);
    app.removeEventListener('animationcancel', refreshReveal);
    if (visibility) visibility.disconnect();
    state.disconnect();
    document.removeEventListener('visibilitychange', queue);
    reduced.removeEventListener('change', queue);
    useWindowReveal();
  }, { once: true });
  queue();
})();
