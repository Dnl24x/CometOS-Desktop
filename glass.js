(() => {
  const canvas = document.getElementById("wallpaperCanvas");
  if (!canvas) return;

  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "high-performance"
  });

  if (!gl) {
    console.warn("CometOS: WebGL 2 unavailable. Using fallback wallpaper.");
    const ctx = canvas.getContext("2d");
    const paintFallback = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(innerWidth * dpr);
      canvas.height = Math.round(innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const gradient = ctx.createLinearGradient(0, 0, innerWidth, innerHeight);
      gradient.addColorStop(0, "#dedede");
      gradient.addColorStop(.5, "#777");
      gradient.addColorStop(1, "#bcbcbc");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, innerWidth, innerHeight);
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
    }
  `;

  const fragmentSource = `#version 300 es
    precision highp float;
    out vec4 outColor;
    uniform vec2 resolution;
    uniform int midnight;

    float waveField(vec2 p) {
      float a = sin(p.x * 9.0 + sin(p.y * 4.0) * 1.8);
      float b = sin(p.x * 15.0 - p.y * 3.0 + sin(p.y * 6.0));
      float c = sin(p.y * 8.0 + p.x * 3.0);
      return a * .52 + b * .28 + c * .20;
    }

    vec3 wallpaper(vec2 p) {
      float wave = waveField(p);
      float bands = smoothstep(-.18, .22, wave);
      float glowA = exp(-distance(p, vec2(.20,.78)) * 3.2);
      float glowB = exp(-distance(p, vec2(.78,.28)) * 3.0);
      float glowC = exp(-distance(p, vec2(.54,.52)) * 4.2);

      vec3 deep = vec3(.012,.030,.065);
      vec3 ocean = vec3(.025,.105,.19);
      vec3 teal = vec3(.035,.34,.39);
      vec3 blue = vec3(.12,.27,.58);
      vec3 violet = vec3(.24,.16,.43);

      vec3 color = mix(deep, ocean, smoothstep(.0,1.0,p.y));
      color = mix(color, blue, bands * .56);
      color = mix(color, teal, smoothstep(.35,.92,wave) * .48);
      color += vec3(.025,.24,.30) * glowA;
      color += vec3(.16,.12,.38) * glowB;
      color += vec3(.08,.16,.31) * glowC;
      if (midnight == 1) color *= .48;
      return clamp(color, 0.0, 1.0);
    }

    void main() {
      vec2 p = gl_FragCoord.xy / resolution;
      outColor = vec4(wallpaper(p), 1.0);
    }
  `;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error("CometOS shader error:", gl.getShaderInfoLog(shader));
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
    console.error("CometOS program error:", gl.getProgramInfoLog(program));
    return;
  }

  gl.useProgram(program);
  const uniforms = {
    resolution: gl.getUniformLocation(program, "resolution"),
    midnight: gl.getUniformLocation(program, "midnight")
  };

  let midnight = 0;

  // Control Centre prototype 2: filter the real browser backdrop instead of
  // painting a second, wallpaper-only image over the panel. Chromium applies the
  // SVG displacement filter to the backdrop when url() filters are supported;
  // standard backdrop-filter remains as a graceful fallback.
  const glassSvg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  glassSvg.setAttribute("aria-hidden","true");
  glassSvg.setAttribute("width","0");
  glassSvg.setAttribute("height","0");
  glassSvg.style.position="fixed";
  glassSvg.style.pointerEvents="none";
  glassSvg.innerHTML = `
    <filter id="cometLiquidGlass" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".009 .014" numOctaves="2" seed="8" result="surfaceNoise"/>
      <feDisplacementMap in="SourceGraphic" in2="surfaceNoise" scale="17" xChannelSelector="R" yChannelSelector="G" result="bentBackdrop"/>
      <feGaussianBlur in="bentBackdrop" stdDeviation=".28" result="softBackdrop"/>
      <feSpecularLighting in="surfaceNoise" surfaceScale="3.5" specularConstant=".48" specularExponent="24" lighting-color="#dceeff" result="edgeLight">
        <feDistantLight azimuth="225" elevation="58"/>
      </feSpecularLighting>
      <feComposite in="edgeLight" in2="softBackdrop" operator="in" result="surfaceGlint"/>
      <feBlend in="softBackdrop" in2="surfaceGlint" mode="screen"/>
    </filter>
  `;
  document.body.appendChild(glassSvg);

  const glassStyle = document.createElement("style");
  glassStyle.textContent = `
    #controlCentre {
      isolation: isolate;
      overflow: hidden;
      background:
        linear-gradient(145deg,rgba(255,255,255,.16),rgba(255,255,255,.025) 48%,rgba(90,165,235,.10)),
        rgba(9,22,40,.28) !important;
      border: 1px solid rgba(225,241,255,.40) !important;
      box-shadow:
        0 26px 76px rgba(0,0,0,.38),
        inset 0 1px 0 rgba(255,255,255,.58),
        inset 0 -1px 0 rgba(0,0,0,.22),
        inset 1px 0 0 rgba(255,255,255,.16) !important;
      -webkit-backdrop-filter: url(#cometLiquidGlass) blur(1.2px) saturate(1.7) contrast(1.06) !important;
      backdrop-filter: url(#cometLiquidGlass) blur(1.2px) saturate(1.7) contrast(1.06) !important;
    }
    #controlCentre .control-tile {
      background:
        linear-gradient(145deg,rgba(255,255,255,.20),rgba(255,255,255,.035)),
        rgba(10,27,48,.24) !important;
      border: 1px solid rgba(235,246,255,.31) !important;
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.44),
        inset 0 -1px 0 rgba(0,0,0,.16),
        0 7px 18px rgba(0,0,0,.12) !important;
      -webkit-backdrop-filter: blur(7px) saturate(1.55);
      backdrop-filter: blur(7px) saturate(1.55);
    }
    #controlCentre .control-tile.active {
      background:
        linear-gradient(145deg,rgba(180,222,255,.38),rgba(72,139,205,.16)),
        rgba(10,27,48,.22) !important;
      border-color: rgba(220,241,255,.54) !important;
    }
    #controlCentre .control-slider {
      background: linear-gradient(145deg,rgba(255,255,255,.13),rgba(255,255,255,.02)),rgba(5,18,34,.24) !important;
      border: 1px solid rgba(225,241,255,.22);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.28);
    }
  `;
  document.head.appendChild(glassStyle);

  function resizeAndDraw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const width = Math.round(innerWidth * dpr);
    const height = Math.round(innerHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.useProgram(program);
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1i(uniforms.midnight, midnight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  window.addEventListener("resize", resizeAndDraw);
  window.addEventListener("comet:wallpaper", event => {
    midnight = event.detail === "midnight" ? 1 : 0;
    resizeAndDraw();
  });

  resizeAndDraw();
})();
