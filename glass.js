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

  // Control Centre prototype 3: clear, live-backdrop glass.
  // The browser's backdrop compositor supplies the real pixels behind the panel;
  // the moving reflection and nested edge optics are layered above that material.
  const glassStyle = document.createElement("style");
  glassStyle.textContent = `
    #controlCentre {
      position: fixed;
      isolation: isolate;
      overflow: hidden;
      background:
        radial-gradient(125% 100% at var(--glass-x,18%) var(--glass-y,0%), rgba(255,255,255,.13), transparent 48%),
        linear-gradient(145deg, rgba(255,255,255,.105), rgba(255,255,255,.012) 42%, rgba(125,190,255,.045)),
        rgba(12,24,40,.105) !important;
      border: 1px solid rgba(235,246,255,.36) !important;
      box-shadow:
        0 26px 80px rgba(0,0,0,.34),
        0 2px 8px rgba(0,0,0,.12),
        inset 0 1px 0 rgba(255,255,255,.62),
        inset 0 -1px 0 rgba(0,0,0,.16),
        inset 1px 0 0 rgba(255,255,255,.22),
        inset -1px 0 0 rgba(180,218,255,.12) !important;
      -webkit-backdrop-filter: blur(3px) saturate(1.85) brightness(1.12) contrast(1.035) !important;
      backdrop-filter: blur(3px) saturate(1.85) brightness(1.12) contrast(1.035) !important;
      transition: border-color .28s ease, box-shadow .28s ease;
    }
    #controlCentre::before,
    #controlCentre::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
    }
    #controlCentre::before {
      z-index: 0;
      background:
        radial-gradient(115% 75% at var(--glass-x,18%) var(--glass-y,0%), rgba(255,255,255,.20), transparent 54%),
        linear-gradient(118deg, rgba(255,255,255,.12), transparent 25% 68%, rgba(151,205,255,.075)),
        linear-gradient(180deg, rgba(255,255,255,.095), transparent 23% 78%, rgba(0,0,0,.075));
      opacity: .88;
      mix-blend-mode: screen;
    }
    #controlCentre::after {
      z-index: 2;
      border: 1px solid rgba(240,248,255,.24);
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.42),
        inset 0 -1px 0 rgba(0,0,0,.10),
        inset 1px 0 0 rgba(255,255,255,.13),
        inset -1px 0 0 rgba(178,218,255,.10);
      background:
        linear-gradient(105deg, rgba(255,255,255,.13), transparent 17% 83%, rgba(185,220,255,.09)),
        linear-gradient(180deg, rgba(255,255,255,.08), transparent 12%);
    }
    #controlCentre > * {
      position: relative;
      z-index: 1;
    }
    #controlCentre .control-centre-heading strong {
      text-shadow: 0 1px 10px rgba(0,0,0,.22);
      letter-spacing: -.025em;
    }
    #controlCentre .control-centre-heading span {
      color: rgba(238,246,255,.68);
    }
    #controlCentre .control-tile {
      position: relative;
      overflow: hidden;
      background:
        radial-gradient(130% 100% at 18% 0%, rgba(255,255,255,.18), transparent 58%),
        linear-gradient(145deg, rgba(255,255,255,.105), rgba(255,255,255,.018)),
        rgba(15,29,47,.12) !important;
      border: 1px solid rgba(239,247,255,.27) !important;
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.42),
        inset 0 -1px 0 rgba(0,0,0,.13),
        0 5px 16px rgba(0,0,0,.10) !important;
      -webkit-backdrop-filter: blur(1.5px) saturate(1.65);
      backdrop-filter: blur(1.5px) saturate(1.65);
    }
    #controlCentre .control-tile.active {
      background:
        radial-gradient(120% 100% at 18% 0%, rgba(255,255,255,.24), transparent 60%),
        linear-gradient(145deg, rgba(120,190,255,.29), rgba(57,125,197,.13)),
        rgba(21,57,91,.12) !important;
      border-color: rgba(218,240,255,.48) !important;
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.52),
        inset 0 -1px 0 rgba(0,0,0,.12),
        0 5px 17px rgba(0,0,0,.11) !important;
    }
    #controlCentre .control-tile:hover {
      border-color: rgba(245,250,255,.48) !important;
      background-color: rgba(255,255,255,.10) !important;
    }
    #controlCentre .control-slider {
      background:
        linear-gradient(145deg, rgba(255,255,255,.105), rgba(255,255,255,.018)),
        rgba(9,22,38,.12) !important;
      border: 1px solid rgba(236,246,255,.22);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.30), inset 0 -1px 0 rgba(0,0,0,.10);
      -webkit-backdrop-filter: blur(1px) saturate(1.5);
      backdrop-filter: blur(1px) saturate(1.5);
    }
    #controlCentre .control-slider input {
      accent-color: #d8efff;
    }
    @media (prefers-reduced-motion: reduce) {
      #controlCentre { transition: none; }
    }
  `;
  document.head.appendChild(glassStyle);

  const controlPanel = document.getElementById("controlCentre");
  if (controlPanel) {
    const setGlassLight = event => {
      const rect = controlPanel.getBoundingClientRect();
      const x = Math.max(0,Math.min(100,((event.clientX-rect.left)/rect.width)*100));
      const y = Math.max(0,Math.min(100,((event.clientY-rect.top)/rect.height)*100));
      controlPanel.style.setProperty("--glass-x",x.toFixed(1)+"%");
      controlPanel.style.setProperty("--glass-y",y.toFixed(1)+"%");
    };
    controlPanel.addEventListener("pointermove",setGlassLight,{passive:true});
    controlPanel.addEventListener("pointerleave",()=>{
      controlPanel.style.setProperty("--glass-x","18%");
      controlPanel.style.setProperty("--glass-y","0%");
    });
    const panelObserver=new MutationObserver(records=>{
      if(records.some(record=>record.attributeName==="hidden")&&!controlPanel.hidden){
        controlPanel.style.setProperty("--glass-x","18%");
        controlPanel.style.setProperty("--glass-y","0%");
      }
    });
    panelObserver.observe(controlPanel,{attributes:true,attributeFilter:["hidden"]});
  }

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
