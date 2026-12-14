/**
 * WebGL2 Real-Time 3D Volumetric Cloud Sea, Rain-Night Sky & Rotating Milky Way Engine
 * Native 1920x1080 GPU-accelerated shader for 《停电夜的星光来电》
 */
class WebGLSky3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    if (!this.gl) {
      throw new Error('WebGL2 context unavailable');
    }
    this._initProgram();
  }

  _compile(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      throw new Error('Shader compile error: ' + log);
    }
    return sh;
  }

  _initProgram() {
    const gl = this.gl;
    const vsSrc = `#version 300 es
      in vec2 aPos;
      out vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;

    const fsSrc = `#version 300 es
      precision highp float;
      in vec2 vUv;
      out vec4 fragColor;

      uniform vec2 uRes;
      uniform float uTime;
      uniform float uMode;        // 0 = storm sky, 1 = attic clearing sky, 2 = 3D cloud-sea & Milky Way fly-through
      uniform float uFlyProgress; // 0..1 ascending through roof -> clouds -> galaxy
      uniform float uCamYaw;
      uniform float uCamPitch;
      uniform float uCamRoll;
      uniform float uLightning;   // 0..1 storm flash
      uniform float uStarBright;  // 0..1.5 star intensity
      uniform float uWarmGlow;    // 0..1 warm golden celestial aura

      // Hash & smooth value noise
      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      vec2 hash22(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * noise2(p);
          p = rot * p * 2.03 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      // Plush wool-felt soft cloud FBM with gentle fibrous micro-texture
      float feltCloud(vec2 p, float t) {
        float base = fbm(p * 0.85 + vec2(t * 0.04, -t * 0.025));
        float puff = fbm(p * 1.9 - vec2(t * 0.03, t * 0.02));
        float fiber = noise2(p * 26.0) * 0.055;
        return smoothstep(0.36, 0.78, base * 0.68 + puff * 0.32 + fiber);
      }

      mat2 rot2(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, -s, s, c);
      }

      // Multi-layer 3D starfield using branch-cut-free stereographic hemisphere projection!
      vec3 renderStars(vec3 rd, float t, float bright) {
        vec3 col = vec3(0.0);
        // Smooth branch-cut-free 3D projection (zero atan discontinuity seam!)
        vec3 srd = rd;
        srd.xy = rot2(t * 0.012) * srd.xy;
        vec2 skyUv = srd.xy / (abs(srd.z) + 0.85);

        for (int layer = 0; layer < 4; layer++) {
          float fl = float(layer);
          float scale = 28.0 + fl * 26.0;
          vec2 p = skyUv * scale + vec2(fl * 13.7 + t * (0.04 + fl * 0.015), fl * 7.3);
          vec2 id = floor(p);
          vec2 gv = fract(p) - 0.5;
          vec2 rnd = hash22(id + fl * 19.1);

          vec2 off = (rnd - 0.5) * 0.72;
          float d = length(gv - off);

          float prob = hash21(id * 1.7 + fl * 31.0);
          float thresh = 0.72 + fl * 0.04;
          if (prob > thresh) {
            float size = mix(0.020, 0.072, pow(rnd.x, 3.0)) * (1.0 - fl * 0.14);
            float twinkle = 0.68 + 0.32 * sin(t * (2.2 + rnd.y * 5.0) + rnd.x * 62.8);
            float star = smoothstep(size, 0.0, d) * twinkle;
            float flare = 0.0;
            if (rnd.x > 0.88 && layer < 2) {
              vec2 dv = gv - off;
              flare = (exp(-abs(dv.x) * 65.0) * exp(-abs(dv.y) * 10.0) +
                       exp(-abs(dv.y) * 65.0) * exp(-abs(dv.x) * 10.0)) * 0.55 * twinkle;
            }
            vec3 starCol = mix(
              vec3(0.68, 0.84, 1.0),
              vec3(1.0, 0.86, 0.62),
              rnd.y
            );
            if (prob > 0.96) starCol = mix(starCol, vec3(1.0, 0.95, 0.80), 0.7);
            col += starCol * (star * 1.45 + flare) * (1.0 + (1.0 - fl * 0.2));
          }
        }
        return col * bright;
      }

      // Volumetric Milky Way galaxy band with continuous 3D coordinates (ZERO seam!)
      vec3 renderMilkyWay(vec3 rd, float t, float warmGlow) {
        vec3 grd = rd;
        grd.xy = rot2(-0.48 + t * 0.012) * grd.xy;
        grd.xz = rot2(0.28 + t * 0.014) * grd.xz;

        float band = exp(-pow(grd.y * 3.4, 2.0));
        // Continuous branch-cut-free coordinates along galactic band
        vec2 nCoord = vec2(grd.x * 2.8 + grd.z * 1.1 + t * 0.025, grd.y * 6.2);

        float neb1 = fbm(nCoord * 1.35);
        float neb2 = fbm(nCoord * 2.85 + vec2(4.2, -1.8));
        float dustRift = smoothstep(0.42, 0.72, fbm(nCoord * 2.1 + vec2(0.0, 2.5)));

        vec3 deepIndigo = vec3(0.04, 0.09, 0.24);
        vec3 celestialBlue = vec3(0.22, 0.44, 0.82);
        vec3 lilacNebula = vec3(0.46, 0.34, 0.72);
        vec3 warmStarGold = vec3(1.0, 0.78, 0.42);

        vec3 mw = mix(deepIndigo, celestialBlue, neb1);
        mw = mix(mw, lilacNebula, smoothstep(0.45, 0.85, neb2) * 0.55);
        mw = mix(mw, warmStarGold, smoothstep(0.55, 0.92, neb1 * neb2 * 1.65) * (0.72 + warmGlow * 0.45));

        float riftMask = 1.0 - dustRift * 0.52 * exp(-pow(grd.y * 8.0, 2.0));
        float intensity = band * (0.42 + 0.78 * neb1) * riftMask;

        float core = exp(-length(vec2(grd.y * 3.8, (grd.x - 0.12) * 1.6)) * 2.1);
        mw += warmStarGold * core * (0.48 + warmGlow * 0.35);

        return mw * intensity * 1.25;
      }

      // Golden shooting star / meteor with tapered spark trail (graceful 1-2 at a time!)
      vec3 renderMeteors(vec2 uv, float t, float strength) {
        vec3 col = vec3(0.0);
        if (strength <= 0.001) return col;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float period = 5.2 + fi * 2.45;
          float phase = fract((t + fi * 3.15) / period);
          // Meteor lives briskly for ~1.1s across the sky
          if (phase > 0.14 && phase < 0.38) {
            float life = (phase - 0.14) / 0.24;
            float fade = sin(life * 3.14159265);
            float cyc = floor((t + fi * 3.15) / period);
            vec2 startPos = vec2(
              mix(-0.25, 0.85, hash21(vec2(fi + 3.0, cyc))),
              mix(0.20, 0.56, hash21(vec2(fi + 17.0, cyc)))
            );
            vec2 dir = normalize(vec2(-0.86 - 0.08 * sin(fi * 2.1), -0.36 - 0.08 * cos(fi)));
            float travel = 0.78;
            vec2 head = startPos + dir * (life * travel);
            float trailLen = 0.22 * (0.35 + 0.65 * fade);
            vec2 tail = head - dir * trailLen;

            vec2 pa = uv - head;
            vec2 ba = tail - head;
            float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
            float dist = length(pa - ba * h);

            float width = mix(0.0038, 0.0004, h);
            float core = smoothstep(width, 0.0, dist) * (1.0 - h);
            float halo = exp(-dist * 75.0) * (1.0 - h * 0.88) * 0.55;
            float headGlow = exp(-length(uv - head) * 58.0) * 1.45;

            float spark = smoothstep(0.88, 0.99, noise2(uv * 95.0 + vec2(t * 7.0, fi * 9.0))) *
                          exp(-dist * 45.0) * (1.0 - h * 0.5) * 0.75;

            vec3 mCol = mix(vec3(1.0, 0.97, 0.85), vec3(1.0, 0.72, 0.30), h);
            col += mCol * (core * 2.1 + halo + headGlow + spark) * fade;
          }
        }
        return col * strength;
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
        float t = uTime;

        // Build 3D camera ray
        vec3 rd = normalize(vec3(uv, 1.15));
        rd.xy = rot2(uCamRoll) * rd.xy;
        rd.yz = rot2(uCamPitch) * rd.yz;
        rd.xz = rot2(uCamYaw) * rd.xz;

        // Base sky gradient
        float horizon = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 zenithCol = mix(vec3(0.025, 0.055, 0.13), vec3(0.015, 0.035, 0.10), clamp(uMode * 0.5, 0.0, 1.0));
        vec3 horizCol  = mix(vec3(0.08, 0.14, 0.26), vec3(0.06, 0.13, 0.27), clamp(uMode * 0.5, 0.0, 1.0));
        vec3 col = mix(horizCol, zenithCol, pow(horizon, 0.72));

        // Subtle silver-blue moon glow behind clouds in storm/attic modes
        vec3 moonDir = normalize(vec3(0.32, 0.34, 0.88));
        float moonDot = max(dot(rd, moonDir), 0.0);
        col += vec3(0.38, 0.56, 0.86) * pow(moonDot, 10.0) * (0.28 + 0.35 * step(0.5, uMode));

        // Mode 0: Rainstorm sky with billowing dark blue-indigo clouds & lightning illumination
        if (uMode < 0.5) {
          vec2 cUv = rd.xy / (abs(rd.y) + 0.55) * 1.4;
          float c1 = fbm(cUv + vec2(t * 0.09, -t * 0.02));
          float c2 = fbm(cUv * 2.1 + vec2(t * 0.16, t * 0.03));
          float stormCloud = smoothstep(0.32, 0.82, c1 * 0.65 + c2 * 0.35);

          vec3 cloudDark = vec3(0.04, 0.08, 0.16);
          vec3 cloudRim  = vec3(0.18, 0.30, 0.50);
          vec3 flashCol  = vec3(0.75, 0.89, 1.0) * uLightning * (0.65 + 0.8 * c2);

          vec3 cCol = mix(cloudDark, cloudRim, smoothstep(0.35, 0.9, c2)) + flashCol;
          col = mix(col, cCol, stormCloud * 0.88);
          col += vec3(0.45, 0.68, 0.98) * uLightning * 0.42;

          // Subtle stars barely peeking if uStarBright > 0
          if (uStarBright > 0.01) {
            col += renderStars(rd, t, uStarBright * (1.0 - stormCloud * 0.85));
          }
        }
        // Mode 1: Post-rain Attic Skylight Clear Starry Sky + Milky Way peeking through parting clouds
        else if (uMode < 1.5) {
          col += renderMilkyWay(rd, t, uWarmGlow) * (0.75 * uStarBright);
          col += renderStars(rd, t, uStarBright * 1.15);
          col += renderMeteors(uv, t, 0.72 * uStarBright);

          // Parting wispy wool clouds near edges
          vec2 cUv = uv * 1.7 + vec2(t * 0.035, 0.1);
          float edgeMask = smoothstep(0.28, 0.88, length(uv * vec2(0.85, 1.15)));
          float wisp = feltCloud(cUv, t) * edgeMask * 0.62;
          vec3 cloudTint = mix(vec3(0.12, 0.20, 0.38), vec3(0.68, 0.78, 0.96), 0.38);
          col = mix(col, cloudTint, wisp);
        }
        // Mode 2: EPIC 3D FLY-THROUGH — Ascending above roof eaves, bursting through volumetric felt cloud sea into 3D Rotating Milky Way!
        else {
          float p = clamp(uFlyProgress, 0.0, 1.0);

          // Deep radiant Milky Way & dense multi-depth starfield
          float galaxyFade = smoothstep(0.06, 0.52, p);
          col = mix(vec3(0.018, 0.036, 0.095), vec3(0.008, 0.018, 0.055), pow(horizon, 0.65));
          col += renderMilkyWay(rd, t, uWarmGlow) * (0.55 + 1.15 * galaxyFade) * uStarBright;
          col += renderStars(rd, t, (0.65 + 1.15 * galaxyFade) * uStarBright);

          // Warm golden celestial mist where Grandpa's gentle voice dwells
          float heavenGlow = exp(-length(uv - vec2(0.0, 0.14)) * 2.4) * uWarmGlow * smoothstep(0.40, 0.92, p);
          col += vec3(1.0, 0.78, 0.42) * heavenGlow * 0.18;

          // Multi-plane 3D Volumetric Wool-Felt Cloud Sea!
          // Camera climbs from below clouds (p=0.0..0.32), bursts through (p=0.32..0.52),
          // then glides above an endless velvet-blue moonlit cloud sea in the lower third!
          float camAlt = mix(-0.30, 1.95, smoothstep(0.0, 0.82, p));
          for (int k = 0; k < 5; k++) {
            float fk = float(k);
            float planeY = 0.02 + fk * 0.16;
            float dy = planeY - camAlt;
            if (dy * rd.y > 0.015) {
              float dist = dy / rd.y;
              if (dist > 0.2 && dist < 24.0) {
                vec2 hitXZ = rd.xz * dist + vec2(0.0, t * (0.24 + fk * 0.05) + p * 3.8);
                float density = feltCloud(hitXZ * (0.45 + fk * 0.06), t + fk * 4.0);
                float distFade = exp(-dist * 0.17) * smoothstep(0.2, 1.1, dist);
                float centerPart = 1.0;
                if (abs(dy) < 0.40) {
                  centerPart = smoothstep(0.18, 0.92, length(uv) + 0.18);
                }
                // Keep upper sky crystal clear once we soar above clouds (p > 0.55)
                float upperClear = 1.0 - smoothstep(0.45, 0.78, p) * smoothstep(-0.08, 0.25, uv.y);
                float alpha = density * distFade * centerPart * upperClear * (0.46 - fk * 0.05);

                float topLit = smoothstep(0.28, 0.85, density);
                vec3 cloudUnder = vec3(0.04, 0.08, 0.19);
                vec3 cloudTop   = mix(vec3(0.32, 0.46, 0.74), vec3(0.96, 0.78, 0.48), 0.28 + uWarmGlow * 0.34);
                vec3 cCol = mix(cloudUnder, cloudTop, topLit);

                col = mix(col, cCol, clamp(alpha, 0.0, 0.85));
              }
            }
          }

          // Brief silky cloud-passage mist right when bursting through the cloud deck (p ~ 0.30..0.44)
          float mistBurst = exp(-pow((p - 0.35) * 11.0, 2.0)) * 0.30;
          col = mix(col, vec3(0.62, 0.74, 0.92), mistBurst * (0.6 + 0.4 * fbm(uv * 3.0 + t * 0.3)));

          // Radiant golden meteor shower soaring across the Milky Way
          col += renderMeteors(uv, t, smoothstep(0.35, 0.68, p) * 1.15);
        }

        // Gentle filmic tone mapping (ACES-like curve preserving warm starlight golds)
        col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
        col = pow(clamp(col, 0.0, 1.0), vec3(0.96));

        fragColor = vec4(col, 1.0);
      }
    `;

    const vs = this._compile(gl.VERTEX_SHADER, vsSrc);
    const fs = this._compile(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + gl.getProgramInfoLog(prog));
    }
    this.prog = prog;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1
    ]), gl.STATIC_DRAW);

    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.u = {
      uRes: gl.getUniformLocation(prog, 'uRes'),
      uTime: gl.getUniformLocation(prog, 'uTime'),
      uMode: gl.getUniformLocation(prog, 'uMode'),
      uFlyProgress: gl.getUniformLocation(prog, 'uFlyProgress'),
      uCamYaw: gl.getUniformLocation(prog, 'uCamYaw'),
      uCamPitch: gl.getUniformLocation(prog, 'uCamPitch'),
      uCamRoll: gl.getUniformLocation(prog, 'uCamRoll'),
      uLightning: gl.getUniformLocation(prog, 'uLightning'),
      uStarBright: gl.getUniformLocation(prog, 'uStarBright'),
      uWarmGlow: gl.getUniformLocation(prog, 'uWarmGlow')
    };
  }

  render(params) {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.prog);
    gl.uniform2f(this.u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.u.uTime, params.time || 0);
    gl.uniform1f(this.u.uMode, params.mode ?? 0);
    gl.uniform1f(this.u.uFlyProgress, params.flyProgress ?? 0);
    gl.uniform1f(this.u.uCamYaw, params.camYaw ?? 0);
    gl.uniform1f(this.u.uCamPitch, params.camPitch ?? 0);
    gl.uniform1f(this.u.uCamRoll, params.camRoll ?? 0);
    gl.uniform1f(this.u.uLightning, params.lightning ?? 0);
    gl.uniform1f(this.u.uStarBright, params.starBright ?? 1.0);
    gl.uniform1f(this.u.uWarmGlow, params.warmGlow ?? 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}

window.WebGLSky3D = WebGLSky3D;
