/* ==========================================================================
   OuroNex hero impact sparks

   A separate WebGL1 point pass drawn over the existing hero framebuffer.
   The caller supplies the time and impact point; this module owns no clock.

     var sparks = window.createHeroImpactSparks(gl);
     sparks.draw({
       time: seconds,        // fixed value under reduced motion
       scale: pxPerCssPixel, // framebuffer pixels per CSS pixel
       width: fbWidth, height: fbHeight,
       x: cssX, y: cssY,     // impact, CSS px from the top-left
       strength: 0..1,
       bounds: [left, top, right, bottom], // optional, CSS px; enables corner fans
       cornerTimes: [tl, tr, bl, br]        // optional absolute seconds; otherwise
                                           // derived from bounds/x and the hero front
     });

   The burst is analytic: a deterministic particle table is uploaded once and
   the vertex shader evaluates position = origin + v*t + 0.5*g*t^2.  One
   POINTS draw call covers the 0.8 s burst, the continuous sprays and, when
   bounds are supplied, four small independently phased corner fans.
   ========================================================================== */

(function (global) {
  'use strict';

  var BURST_COUNT = 560;
  var SPRAY_COUNT = 1840;
  var PARTICLE_COUNT = BURST_COUNT + SPRAY_COUNT;
  var CORNER_FAN_COUNT = 80;
  var CORNER_PARTICLE_COUNT = 4 * CORNER_FAN_COUNT;
  var TOTAL_PARTICLE_COUNT = PARTICLE_COUNT + CORNER_PARTICLE_COUNT;
  var FLOATS_PER_PARTICLE = 10;
  var GRAVITY = 1180.0;
  var SEED = 0x6d2b79f5;

  var vertexSource = [
    'attribute vec4 aMotion;',   // direction.xy, speed, period (0 = one-shot burst; <0 = corner spark)
    'attribute vec4 aTiming;',   // phase/delay, life, streak length, streak width
    'attribute vec2 aLook;',     // intensity, copper/amber tint
    'uniform float uTime;',
    'uniform float uScale;',
    'uniform vec2 uResolution;',
    'uniform vec2 uImpact;',
    'uniform vec4 uBox;',
    'uniform vec4 uCornerTimes;',
    'uniform float uStrength;',
    'uniform float uMaxPoint;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'varying float vLength;',
    'varying float vWidth;',
    'varying float vAngle;',
    'void main() {',
    '  float period = aMotion.w;',
    '  float phase = aTiming.x;',
    '  float life = max(0.001, aTiming.y);',
    '  float age;',
    '  vec2 vel;',
    '  vec2 css;',
    '  float sideCut;',
    '  if (period < 0.0) {',
    '    float sx = aMotion.x < 0.0 ? -1.0 : 1.0;',
    '    float sy = aMotion.y < 0.0 ? -1.0 : 1.0;',
    '    float cx = sx < 0.0 ? uBox.x + 16.0 : uBox.z - 16.0;',
    '    float cy = sy < 0.0 ? uBox.y + 16.0 : uBox.w - 16.0;',
    '    vec2 origin = vec2(cx, cy) + vec2(sx, sy) * 11.3137085;',
    '    float cornerTime = sy < 0.0 ? (sx < 0.0 ? uCornerTimes.x : uCornerTimes.y)',
    '      : (sx < 0.0 ? uCornerTimes.z : uCornerTimes.w);',
    '    float elapsed = uTime - cornerTime - phase;',
    '    age = elapsed < 0.0 ? -1.0 : mod(elapsed, -period);',
    '    if (age < 0.0 || age > life) {',
    '      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
    '      gl_PointSize = 0.0;',
    '      vAlpha = 0.0;',
    '      vColor = vec3(0.0);',
    '      vLength = 1.0;',
    '      vWidth = 1.0;',
    '      vAngle = 0.0;',
    '      return;',
    '    }',
    '    vec2 dir = aMotion.xy;',
    '    float speed = aMotion.z;',
    '    vel = dir * speed + vec2(0.0, ' + GRAVITY.toFixed(1) + ' * age);',
    '    css = origin + dir * speed * age',
    '      + vec2(0.0, 0.5 * ' + GRAVITY.toFixed(1) + ' * age * age);',
    '    float drop = css.y - origin.y;',
    '    sideCut = 1.0 - smoothstep(160.0, 280.0, max(drop, 0.0));',
    '  } else {',
    '    float launchClock = uTime - 0.8 - phase;',
    '    float cycle = floor(launchClock / max(period, 0.001));',
    '    age = period > 0.0 ? mod(launchClock, period) : uTime - phase;',
    '    if (launchClock < 0.0 && period > 0.0) age = -1.0;',
    '    if (age < 0.0 || age > life) {',
    '      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
    '      gl_PointSize = 0.0;',
    '      vAlpha = 0.0;',
    '      vColor = vec3(0.0);',
    '      vLength = 1.0;',
    '      vWidth = 1.0;',
    '      vAngle = 0.0;',
    '      return;',
    '    }',
    '    float swing = period > 1.65 ? 0.34 * sin(cycle * 2.17 + period * 9.3) : 0.0;',
    '    float turn = cos(swing);',
    '    float tilt = sin(swing);',
    '    vec2 dir = mat2(turn, tilt, -tilt, turn) * aMotion.xy;',
    '    float speed = aMotion.z * (1.0 + 0.12 * sin(cycle * 1.73 + phase) * step(1.65, period));',
    '    vel = dir * speed + vec2(0.0, ' + GRAVITY.toFixed(1) + ' * age);',
    '    css = uImpact + dir * speed * age',
    '      + vec2(0.0, 0.5 * ' + GRAVITY.toFixed(1) + ' * age * age);',
    '    float drop = css.y - uImpact.y;',
    '    sideCut = 1.0 - smoothstep(26.0, 64.0, drop);',
    '  }',
    '  vec2 px = css * uScale;',
    '  gl_Position = vec4(px.x / uResolution.x * 2.0 - 1.0,',
    '    1.0 - px.y / uResolution.y * 2.0, 0.0, 1.0);',
    '  float fadeIn = smoothstep(0.0, 0.035, age);',
    '  float fadeOut = 1.0 - smoothstep(0.58, 1.0, age / life);',
    '  float alpha = clamp(fadeIn * fadeOut * sideCut * aLook.x * uStrength, 0.0, 1.0);',
    '  float heat = clamp(1.0 - age / life, 0.0, 1.0);',
    '  vec3 copper = mix(vec3(1.0, 0.24, 0.025), vec3(1.0, 0.56, 0.12), aLook.y);',
    '  vec3 whiteHot = vec3(1.35, 1.28, 1.08);',
    '  vColor = mix(copper, whiteHot, pow(heat, 1.7));',
    '  vAlpha = alpha;',
    '  vLength = aTiming.z + length(vel) * 0.022;',
    '  vWidth = aTiming.w;',
    '  vAngle = atan(vel.y, vel.x);',
    '  float pointCss = max(vLength, vWidth) + 2.0;',
    '  gl_PointSize = clamp(pointCss * uScale, 1.0, uMaxPoint);',
    '}'
  ].join('\n');

  var fragmentSource = [
    'precision mediump float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'varying float vLength;',
    'varying float vWidth;',
    'varying float vAngle;',
    'void main() {',
    '  if (vAlpha <= 0.002) discard;',
    '  vec2 p = gl_PointCoord * 2.0 - 1.0;',
    '  float c = cos(vAngle);',
    '  float s = sin(vAngle);',
    '  vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);',
    '  float maxSize = max(vLength, vWidth);',
    '  float hx = max(vLength / (maxSize + 2.0), 0.015);',
    '  float hy = max(vWidth / (maxSize + 2.0), 0.015);',
    '  float rx = q.x / hx;',
    '  float ry = q.y / hy;',
    '  float rr = rx * rx + ry * ry;',
    '  float edge = 1.0 - smoothstep(0.84, 1.0, rr);',
    '  float core = exp(-rr * 2.4);',
    '  float halo = exp(-rr * 0.78) * 0.38;',
    '  float alpha = (core + halo) * edge * vAlpha;',
    '  if (alpha <= 0.002) discard;',
    '  vec3 color = vColor * (0.72 + 1.25 * core);',
    '  gl_FragColor = vec4(color * alpha, alpha);',
    '}'
  ].join('\n');

  function makeShader(gl, type, source) {
    var shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function makeProgram(gl) {
    var vs = makeShader(gl, gl.VERTEX_SHADER, vertexSource);
    var fs = makeShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return null;
    }
    var program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    return program;
  }

  /* Deterministic table: one burst at t = 0.8, then a continuous upward fan. */
  function buildParticles() {
    var data = new Float32Array(TOTAL_PARTICLE_COUNT * FLOATS_PER_PARTICLE);
    var offset = 0;
    var seed = SEED >>> 0;
    function random() {
      seed = (seed + 0x6d2b79f5) >>> 0;
      var value = seed;
      value = Math.imul(value ^ (value >>> 15), 1 | value);
      value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    }
    function particle(dx, dy, speed, period, phase, life, length, width, intensity, tint) {
      data[offset++] = dx;
      data[offset++] = dy;
      data[offset++] = speed;
      data[offset++] = period;
      data[offset++] = phase;
      data[offset++] = life;
      data[offset++] = length;
      data[offset++] = width;
      data[offset++] = intensity;
      data[offset++] = tint;
    }

    var i;
    for (i = 0; i < BURST_COUNT; i += 1) {
      var burstAngle = -Math.PI * 0.5 + (random() * 2.0 - 1.0) * 1.38;
      var burstSpeed = 310 + Math.pow(random(), 0.54) * 1100;
      particle(
        Math.cos(burstAngle),
        Math.sin(burstAngle),
        burstSpeed,
        0.0,
        0.8,
        0.85 + random() * 0.95,
        8.0 + random() * 28.0,
        0.9 + random() * 2.0,
        0.72 + random() * 0.58,
        random()
      );
    }

    // Overlapping volleys share launch direction and timing within each group.
    var packets = Array.from({ length: 17 }, function (_, group) {
      var side = group % 2 ? 1 : -1;
      return {
        angle: -Math.PI * 0.5 + side * (0.23 + random() * 0.98),
        period: 1.85 + random() * 2.0,
        delay: group * 0.083 + random() * 0.19,
        speed: 740 + random() * 380
      };
    });
    for (i = 0; i < SPRAY_COUNT; i += 1) {
      var jet = i % 5 < 3;
      var packet = packets[i % packets.length];
      var angle = jet ? packet.angle + (random() - 0.5) * 0.28 : -Math.PI * random();
      var speed = jet ? packet.speed * (0.77 + random() * 0.52) : 170 + 660 * random();
      var life = jet ? 0.70 + random() * 0.52 : 0.32 + random() * 0.47;
      var period = jet ? packet.period : life + random() * 0.55;
      var delay = jet ? packet.delay + random() * 0.16 : random() * period;
      particle(Math.cos(angle), Math.sin(angle), speed, period, delay, life,
        (jet ? 8 : 3) + random() * 20, 0.72 + random() * 1.65,
        (jet ? 0.76 : 0.42) + random() * 0.42, random());
    }

    // Corner fans use their own deterministic stream so the main burst and
    // spray above keep the original random sequence and output exactly.
    var cornerSeed = 0x9e3779b9 >>> 0;
    function cornerRandom() {
      cornerSeed = (cornerSeed + 0x6d2b79f5) >>> 0;
      var value = cornerSeed;
      value = Math.imul(value ^ (value >>> 15), 1 | value);
      value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    }
    for (var corner = 0; corner < 4; corner += 1) {
      var sx = corner === 0 || corner === 2 ? -1 : 1;
      var sy = corner < 2 ? -1 : 1;
      for (var spark = 0; spark < CORNER_FAN_COUNT; spark += 1) {
        var dx = sx * 0.9271 + (cornerRandom() * 2 - 1) * 0.18;
        var dy = sy * 0.7071 + (sy < 0 ? -0.12 : 0.25)
          + (cornerRandom() * 2 - 1) * 0.18;
        var magnitude = Math.sqrt(dx * dx + dy * dy);
        var speed = (sy < 0 ? 90 : 110) + cornerRandom() * (sy < 0 ? 170 : 200);
        var interval = 1.28 + 0.16*corner + 0.43*(spark % 3) + cornerRandom()*0.12;
        var delay = (spark % 3)*0.28 + cornerRandom()*0.19;
        particle(dx / magnitude, dy / magnitude, speed, -interval,
          delay, 0.45 + cornerRandom() * 0.45,
          3 + cornerRandom() * 12, 0.6 + cornerRandom() * 0.9,
          0.35 + cornerRandom() * 0.45, cornerRandom());
      }
    }
    return data;
  }

  function attributeState(gl, location) {
    return {
      location: location,
      enabled: gl.getVertexAttrib(location, gl.VERTEX_ATTRIB_ARRAY_ENABLED),
      buffer: gl.getVertexAttrib(location, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),
      size: gl.getVertexAttrib(location, gl.VERTEX_ATTRIB_ARRAY_SIZE),
      type: gl.getVertexAttrib(location, gl.VERTEX_ATTRIB_ARRAY_TYPE),
      normalized: gl.getVertexAttrib(location, gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),
      stride: gl.getVertexAttrib(location, gl.VERTEX_ATTRIB_ARRAY_STRIDE),
      offset: gl.getVertexAttribOffset(location, gl.VERTEX_ATTRIB_ARRAY_POINTER)
    };
  }

  /* Only state this pass actually changes is captured.  When the OES VAO
     extension is present the caller's attribute state is not queried at all:
     our attributes live in a private VAO and restoring the previous binding
     restores every pointer/enabled flag in one call. */
  function snapshot(gl, locations, useVao, vaoBindingEnum) {
    var state = {
      useVao: useVao,
      program: gl.getParameter(gl.CURRENT_PROGRAM),
      viewport: gl.getParameter(gl.VIEWPORT),
      blend: gl.getParameter(gl.BLEND),
      blendEquationRgb: gl.getParameter(gl.BLEND_EQUATION_RGB),
      blendEquationAlpha: gl.getParameter(gl.BLEND_EQUATION_ALPHA),
      blendSrcRgb: gl.getParameter(gl.BLEND_SRC_RGB),
      blendDstRgb: gl.getParameter(gl.BLEND_DST_RGB),
      blendSrcAlpha: gl.getParameter(gl.BLEND_SRC_ALPHA),
      blendDstAlpha: gl.getParameter(gl.BLEND_DST_ALPHA),
      depthTest: gl.getParameter(gl.DEPTH_TEST)
    };
    if (useVao) {
      state.vao = gl.getParameter(vaoBindingEnum);
    } else {
      state.arrayBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      state.attributes = locations.map(function (location) { return attributeState(gl, location); });
    }
    return state;
  }

  function restore(gl, state, vaoExt) {
    if (state.useVao) {
      vaoExt.bindVertexArrayOES(state.vao);
    } else {
      state.attributes.forEach(function (attribute) {
        if (attribute.buffer) {
          gl.bindBuffer(gl.ARRAY_BUFFER, attribute.buffer);
          gl.vertexAttribPointer(attribute.location, attribute.size, attribute.type,
            attribute.normalized, attribute.stride, attribute.offset);
        }
        if (attribute.enabled) gl.enableVertexAttribArray(attribute.location);
        else gl.disableVertexAttribArray(attribute.location);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, state.arrayBuffer);
    }
    gl.useProgram(state.program);
    gl.viewport(state.viewport[0], state.viewport[1], state.viewport[2], state.viewport[3]);
    gl.blendEquationSeparate(state.blendEquationRgb, state.blendEquationAlpha);
    gl.blendFuncSeparate(state.blendSrcRgb, state.blendDstRgb, state.blendSrcAlpha, state.blendDstAlpha);
    if (state.blend) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
    if (state.depthTest) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
  }

  function number(value, fallback) {
    return typeof value === 'number' && isFinite(value) ? value : fallback;
  }

  var FRONT_HIT = 0.8;
  var CORNER_RADIUS = 16;
  var FRONT_LINEAR = 890;
  var FRONT_EASE = 170;
  var FRONT_RATE = 3;

  /* Invert home-hero-light.js's front:
       reach = since*890 + 170*(1 - exp(-3*since))
     Newton is monotonic here and converges in a few iterations. */
  function cornerArrivalForDistance(distance) {
    var target = Math.max(0, distance);
    var since = target / FRONT_LINEAR;
    for (var i = 0; i < 14; i += 1) {
      var decay = Math.exp(-FRONT_RATE * since);
      var reach = FRONT_LINEAR * since + FRONT_EASE * (1 - decay) - target;
      var slope = FRONT_LINEAR + FRONT_EASE * FRONT_RATE * decay;
      var next = since - reach / slope;
      if (!isFinite(next) || next < 0) next = since * 0.5;
      if (Math.abs(next - since) < 1e-8) {
        since = next;
        break;
      }
      since = next;
    }
    return FRONT_HIT + since;
  }

  function boundsFrom(value) {
    if (!value || value.length < 4) return null;
    var left = number(value[0], NaN);
    var top = number(value[1], NaN);
    var right = number(value[2], NaN);
    var bottom = number(value[3], NaN);
    if (!isFinite(left) || !isFinite(top) || !isFinite(right) || !isFinite(bottom)) return null;
    if (right <= left || bottom <= top) return null;
    return [left, top, right, bottom];
  }

  /* Order is top-left, top-right, bottom-left, bottom-right; seconds. */
  function cornerTimesFrom(value) {
    if (!value || value.length < 4) return null;
    var result = [];
    for (var i = 0; i < 4; i += 1) {
      var time = number(value[i], NaN);
      if (!isFinite(time)) return null;
      result.push(time);
    }
    return result;
  }

  function deriveCornerTimes(bounds, x) {
    var left = bounds[0];
    var top = bounds[1];
    var right = bounds[2];
    var bottom = bounds[3];
    var lx = left + CORNER_RADIUS;
    var rx = right - CORNER_RADIUS;
    var ty = top + CORNER_RADIUS;
    var by = bottom - CORNER_RADIUS;
    if (rx < lx || by < ty) return null;
    var xi = Math.min(rx, Math.max(lx, x));
    var horizontal = rx - lx;
    var vertical = by - ty;
    var quarter = Math.PI * CORNER_RADIUS * 0.5;
    var leftDistance = xi - lx;
    var rightDistance = rx - xi;
    return [
      cornerArrivalForDistance(leftDistance + quarter*0.5),
      cornerArrivalForDistance(rightDistance + quarter*0.5),
      cornerArrivalForDistance(vertical + horizontal + 2*quarter),
      cornerArrivalForDistance(vertical + horizontal + 2*quarter)
    ];
  }

  function createHeroImpactSparks(gl) {
    if (!gl || typeof gl.createShader !== 'function' || (gl.isContextLost && gl.isContextLost())) {
      return { draw: function () {} };
    }

    var previousArrayBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    var previousProgram = gl.getParameter(gl.CURRENT_PROGRAM);
    var program = makeProgram(gl);
    if (!program) {
      gl.bindBuffer(gl.ARRAY_BUFFER, previousArrayBuffer);
      return { draw: function () {} };
    }

    var locations = [
      gl.getAttribLocation(program, 'aMotion'),
      gl.getAttribLocation(program, 'aTiming'),
      gl.getAttribLocation(program, 'aLook')
    ];
    if (locations.some(function (location) { return location < 0; })) {
      gl.deleteProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, previousArrayBuffer);
      return { draw: function () {} };
    }

    var buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, previousArrayBuffer);
      return { draw: function () {} };
    }
    var data = buildParticles();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, previousArrayBuffer);

    var uniforms = {
      time: gl.getUniformLocation(program, 'uTime'),
      scale: gl.getUniformLocation(program, 'uScale'),
      resolution: gl.getUniformLocation(program, 'uResolution'),
      impact: gl.getUniformLocation(program, 'uImpact'),
      box: gl.getUniformLocation(program, 'uBox'),
      cornerTimes: gl.getUniformLocation(program, 'uCornerTimes'),
      strength: gl.getUniformLocation(program, 'uStrength'),
      maxPoint: gl.getUniformLocation(program, 'uMaxPoint')
    };
    var pointRange = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
    var maxPoint = pointRange && pointRange[1] ? pointRange[1] : 64;
    var stride = FLOATS_PER_PARTICLE * 4;
    var vaoExt = gl.getExtension && gl.getExtension('OES_vertex_array_object');
    var vaoBindingEnum = (vaoExt && vaoExt.VERTEX_ARRAY_BINDING_OES) || 0x85b5;
    var vao = null;

    function bindAttributes() {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(locations[0]);
      gl.vertexAttribPointer(locations[0], 4, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(locations[1]);
      gl.vertexAttribPointer(locations[1], 4, gl.FLOAT, false, stride, 16);
      gl.enableVertexAttribArray(locations[2]);
      gl.vertexAttribPointer(locations[2], 2, gl.FLOAT, false, stride, 32);
    }

    if (vaoExt && typeof vaoExt.createVertexArrayOES === 'function') {
      try {
        vao = vaoExt.createVertexArrayOES();
      } catch (error) {
        vao = null;
      }
    }
    if (vao) {
      var previousVao = gl.getParameter(vaoBindingEnum);
      vaoExt.bindVertexArrayOES(vao);
      bindAttributes();
      vaoExt.bindVertexArrayOES(previousVao || null);
      gl.bindBuffer(gl.ARRAY_BUFFER, previousArrayBuffer);
    }

    /* uMaxPoint is part of this program, never the caller's, so set it once. */
    gl.useProgram(program);
    gl.uniform1f(uniforms.maxPoint, maxPoint);
    gl.useProgram(previousProgram);

    var lastBounds, lastTimes, lastX, bounds, cornerTimes;
    function draw(options) {
      if (gl.isContextLost && gl.isContextLost()) return;
      var opts = options || {};
      var strength = Math.max(0, number(opts.strength, 1));
      if (strength <= 0.001) return;

      var width = Math.max(1, number(opts.width, gl.drawingBufferWidth || 1));
      var height = Math.max(1, number(opts.height, gl.drawingBufferHeight || 1));
      var scale = Math.max(0.001, number(opts.scale, 1));
      var time = number(opts.time, 0);
      var x = number(opts.x, width / scale * 0.5);
      var y = number(opts.y, height / scale * 0.55);

      // The hero publishes a new bounds array whenever the frame is measured.
      if (opts.bounds !== lastBounds || opts.cornerTimes !== lastTimes || x !== lastX) {
        lastBounds = opts.bounds;
        lastTimes = opts.cornerTimes;
        lastX = x;
        bounds = boundsFrom(lastBounds);
        cornerTimes = bounds && (cornerTimesFrom(lastTimes) || deriveCornerTimes(bounds, x));
        if (!cornerTimes) bounds = null;
      }

      var state = snapshot(gl, locations, !!vao, vaoBindingEnum);
      try {
        gl.useProgram(program);
        if (vao) vaoExt.bindVertexArrayOES(vao);
        else bindAttributes();

        gl.uniform1f(uniforms.time, time);
        gl.uniform1f(uniforms.scale, scale);
        gl.uniform2f(uniforms.resolution, width, height);
        gl.uniform2f(uniforms.impact, x, y);
        gl.uniform1f(uniforms.strength, strength);
        if (bounds) {
          gl.uniform4f(uniforms.box, bounds[0], bounds[1], bounds[2], bounds[3]);
          gl.uniform4f(uniforms.cornerTimes, cornerTimes[0], cornerTimes[1],
            cornerTimes[2], cornerTimes[3]);
        } else {
          gl.uniform4f(uniforms.box, 0, 0, 0, 0);
          gl.uniform4f(uniforms.cornerTimes, 0, 0, 0, 0);
        }

        gl.viewport(0, 0, width, height);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.ONE, gl.ONE);
        if (bounds) {
          var start = time >= 2.6 ? BURST_COUNT : 0;
          gl.drawArrays(gl.POINTS, start, TOTAL_PARTICLE_COUNT - start);
        } else {
          gl.drawArrays(gl.POINTS, 0, PARTICLE_COUNT);
        }
      } finally {
        restore(gl, state, vaoExt);
      }
    }

    return { draw: draw };
  }

  global.createHeroImpactSparks = createHeroImpactSparks;
  if (typeof module === 'object' && module.exports) {
    module.exports = { createHeroImpactSparks: createHeroImpactSparks };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
