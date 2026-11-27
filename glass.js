(() => {
  const canvas = document.getElementById("wallpaperCanvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power"
  });

  if (!gl) {
    // Simple fallback for browsers without WebGL 2.
    const ctx = canvas.getContext("2d");
    const paintFallback = () => {
      const width = canvas.width = window.innerWidth * devicePixelRatio;
      const height = canvas.height = window.innerHeight * devicePixelRatio;
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

      const gradient = ctx.createLinearGradient(0, 0, window.innerWidth, window.innerHeight);
      gradient.addColorStop(0, "#c6c6c6");
      gradient.addColorStop(.48, "#565656");
      gradient.addColorStop(1, "#a5a5a5");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

      ctx.globalAlpha = .45;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(window.innerWidth * (i * .24), 0);
        ctx.bezierCurveTo(
          window.innerWidth * (i * .24 + .2), window.innerHeight * .3,
          window.innerWidth * (i * .24 - .15), window.innerHeight * .68,
          window.innerWidth * (i * .24 + .08), window.innerHeight
        );
        ctx.lineWidth = window.innerWidth * .12;
        ctx.strokeStyle = i % 2 ? "#333" : "#ddd";
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    paintFallback();
    window.addEventListener("resize", paintFallback);
    return;
  }

  const vertexSource = `#version 300 es
    out vec2 uv;
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      uv = p;
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;

  const fragmentSource = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 outColor;

    uniform vec2 resolution;
    uniform float clockTime;
    uniform float refraction;
    uniform int panelCount;
    uniform vec4 panels[16];
    uniform int midnight;

    float waveField(vec2 p) {
      float broad = sin(p.x * 12.0 + sin(p.y * 5.0) * 2.0);
      float fine = sin(p.x * 23.0 - p.y * 2.2 + sin(p.y * 8.0) * 1.6);
      return broad * .65 + fine * .35;
    }

    vec3 wallpaper(vec2 p) {
      float wave = waveField(p);
      float bands = smoothstep(-.08, .08, wave);
      float sideLight = smoothstep(0.0, .55, p.x) * (1.0 - smoothstep(.62, 1.0, p.x));
      float shade = mix(.24, .78, bands);
      shade += .17 * sideLight;
      shade += .08 * sin(p.x * 4.3 + p.y * 2.0);
      shade = clamp(shade, .13, .88);

      if (midnight == 1) {
        shade *= .48;
        shade += .12;
      }
      return vec3(shade);
    }

    void main() {
      vec2 p = gl_FragCoord.xy / resolution;
      vec3 color = wallpaper(p);

      for (int i = 0; i < 16; i++) {
        if (i >= panelCount) break;
        vec4 r = panels[i];

        if (p.x >= r.x && p.y >= r.y && p.x <= r.x + r.z && p.y <= r.y + r.w) {
          vec2 local = (p - r.xy) / r.zw;
          float edgeDist = min(min(local.x, 1.0-local.x), min(local.y, 1.0-local.y));
          float edge = 1.0 - smoothstep(0.0, .15, edgeDist);
          float centerWave = sin(local.y * 11.0 + clockTime * .45) * .45
                           + cos(local.x * 9.0 - clockTime * .3) * .35;

          vec2 bend = vec2(
            centerWave * edge * .018 * refraction,
            sin(local.x * 12.0 + clockTime * .25) * edge * .012 * refraction
          );

          vec2 refractedPoint = clamp(p + bend, vec2(.001), vec2(.999));
          color = wallpaper(refractedPoint);
        }
      }

      outColor = vec4(color, 1.0);
    }`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vertexShader = compile(gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertexShader || !fragmentShader) return;

  const program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return;
  }

  gl.useProgram(program);
  const uniforms = {
    resolution: gl.getUniformLocation(program, "resolution"),
    clockTime: gl.getUniformLocation(program, "clockTime"),
    refraction: gl.getUniformLocation(program, "refraction"),
    panelCount: gl.getUniformLocation(program, "panelCount"),
    panels: gl.getUniformLocation(program, "panels[0]"),
    midnight: gl.getUniformLocation(program, "midnight")
  };

  let refraction = .64;
  let midnight = 0;
  const startTime = performance.now();

  window.addEventListener("comet:glass-power", event => {
    refraction = Number(event.detail);
  });
  window.addEventListener("comet:wallpaper", event => {
    midnight = event.detail === "midnight" ? 1 : 0;
  });

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const width = Math.round(window.innerWidth * dpr);
    const height = Math.round(window.innerHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  }

  function draw() {
    resize();
    gl.useProgram(program);

    const rects = [...document.querySelectorAll(".glass-panel, .glass-card")]
      .slice(0, 16)
      .map(element => {
        const box = element.getBoundingClientRect();
        const width = window.innerWidth;
        const height = window.innerHeight;
        return [
          box.left / width,
          1 - (box.bottom / height),
          box.width / width,
          box.height / height
        ];
      });

    const packed = new Float32Array(16 * 4);
    rects.forEach((rect, index) => packed.set(rect, index * 4));

    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.clockTime, (performance.now() - startTime) / 1000);
    gl.uniform1f(uniforms.refraction, refraction);
    gl.uniform1i(uniforms.panelCount, rects.length);
    gl.uniform4fv(uniforms.panels, packed);
    gl.uniform1i(uniforms.midnight, midnight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    requestAnimationFrame(draw);
  }

  draw();
})();