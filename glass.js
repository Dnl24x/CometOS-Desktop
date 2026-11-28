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

  // The first optical-glass prototype is deliberately limited to Control Centre.
  // Its WebGL layer re-renders the same procedural wallpaper through a displaced
  // lens, with a restrained Fresnel rim. Other UI surfaces are left untouched.
  const glassStyle = document.createElement("style");
  glassStyle.textContent = `
    #controlCentre {
      position: fixed;
      isolation: isolate;
      overflow: hidden;
      background: rgba(7,18,34,.22) !important;
      border: 1px solid rgba(225,242,255,.42) !important;
      box-shadow: 0 28px 82px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.56), inset 0 -1px 0 rgba(0,0,0,.22) !important;
      -webkit-backdrop-filter: none !important;
      backdrop-filter: none !important;
    }
    #controlCentre .control-glass-canvas {
      position: absolute;
      inset: 0;
      z-index: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      border-radius: inherit;
    }
    #controlCentre > :not(.control-glass-canvas) {
      position: relative;
      z-index: 1;
    }
    #controlCentre .control-centre-heading strong,
    #controlCentre .control-centre-heading span,
    #controlCentre .control-tile,
    #controlCentre .control-slider {
      text-shadow: 0 1px 5px rgba(0,0,0,.22);
    }
    #controlCentre .control-tile {
      background: linear-gradient(145deg,rgba(255,255,255,.20),rgba(255,255,255,.035)),rgba(8,23,42,.26) !important;
      border-color: rgba(235,246,255,.30) !important;
      box-shadow: inset 0 1px 0 rgba(255,255,255,.42), inset 0 -1px 0 rgba(0,0,0,.16), 0 7px 18px rgba(0,0,0,.12) !important;
      -webkit-backdrop-filter: blur(9px) saturate(155%);
      backdrop-filter: blur(9px) saturate(155%);
    }
    #controlCentre .control-tile.active {
      background: linear-gradient(145deg,rgba(157,211,255,.34),rgba(49,112,178,.20)),rgba(8,23,42,.24) !important;
      border-color: rgba(211,237,255,.52) !important;
    }
    #controlCentre .control-slider {
      background: linear-gradient(145deg,rgba(255,255,255,.14),rgba(255,255,255,.025)),rgba(5,18,34,.28) !important;
      border: 1px solid rgba(225,241,255,.20);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.24);
    }
  `;
  document.head.appendChild(glassStyle);

  const controlPanel = document.getElementById("controlCentre");
  if (controlPanel) {
    const lensCanvas = document.createElement("canvas");
    lensCanvas.className = "control-glass-canvas";
    lensCanvas.setAttribute("aria-hidden", "true");
    controlPanel.prepend(lensCanvas);

    const lensGl = lensCanvas.getContext("webgl2", {
      alpha: true, antialias: true, premultipliedAlpha: false,
      powerPreference: "high-performance"
    });

    if (lensGl) {
      const lensVertex = `#version 300 es
        out vec2 uv;
        void main() {
          vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
          uv = p;
          gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
        }`;
      const lensFragment = `#version 300 es
        precision highp float;
        in vec2 uv;
        out vec4 outColor;
        uniform vec2 resolution;
        uniform vec2 panelOrigin;
        uniform vec2 panelSize;
        uniform int midnight;

        float waveField(vec2 p) {
          float a = sin(p.x * 9.0 + sin(p.y * 4.0) * 1.8);
          float b = sin(p.x * 15.0 - p.y * 3.0 + sin(p.y * 6.0));
          float c = sin(p.y * 8.0 + p.x * 3.0);
          return a * .52 + b * .28 + c * .20;
        }
        vec3 wallpaper(vec2 p) {
          float wave = waveField(p);
          float bands = smoothstep(-.18,.22,wave);
          float glowA = exp(-distance(p,vec2(.20,.78))*3.2);
          float glowB = exp(-distance(p,vec2(.78,.28))*3.0);
          float glowC = exp(-distance(p,vec2(.54,.52))*4.2);
          vec3 deep=vec3(.012,.030,.065), ocean=vec3(.025,.105,.19);
          vec3 teal=vec3(.035,.34,.39), blue=vec3(.12,.27,.58), violet=vec3(.24,.16,.43);
          vec3 color=mix(deep,ocean,smoothstep(0.,1.,p.y));
          color=mix(color,blue,bands*.56);
          color=mix(color,teal,smoothstep(.35,.92,wave)*.48);
          color+=vec3(.025,.24,.30)*glowA+vec3(.16,.12,.38)*glowB+vec3(.08,.16,.31)*glowC;
          if(midnight==1) color*=.48;
          return clamp(color,0.,1.);
        }
        void main() {
          vec2 pixel = panelOrigin + vec2(uv.x, 1.0-uv.y) * panelSize;
          vec2 screenUV = vec2(pixel.x / resolution.x, 1.0-pixel.y / resolution.y);
          vec2 centered = (uv-.5) * vec2(panelSize.x/panelSize.y,1.0);
          float radius = length(centered);
          float lens = smoothstep(.82,.12,radius);
          float edge = min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y));
          float rim = 1.0-smoothstep(.012,.075,edge);
          float field = waveField(screenUV*vec2(2.2,1.7));
          vec2 bend = vec2(cos(screenUV.y*18.0+field*2.0),sin(screenUV.x*16.0-field*2.0));
          vec2 displaced = screenUV + bend * (.009*lens + .003) + (uv-.5)*.004*lens;
          vec3 color = wallpaper(clamp(displaced,0.0,1.0));
          float dispersion = rim*.0018;
          color.r = wallpaper(clamp(displaced+vec2(dispersion,0.0),0.0,1.0)).r;
          color.b = wallpaper(clamp(displaced-vec2(dispersion,0.0),0.0,1.0)).b;
          color = mix(color,vec3(.52,.68,.84),.13);
          float highlight = pow(1.0-abs(uv.x-.18)*.75,5.0)*.12
                          + pow(1.0-abs(uv.y-.02)*2.0,8.0)*.13;
          color += vec3(.72,.84,1.0)*(rim*.24+highlight);
          color *= 1.0-rim*.13;
          outColor = vec4(color,.88);
        }`;
      const compileLens = (type, source) => {
        const shader = lensGl.createShader(type);
        lensGl.shaderSource(shader, source);
        lensGl.compileShader(shader);
        if (!lensGl.getShaderParameter(shader,lensGl.COMPILE_STATUS)) {
          console.error("CometOS Control Centre glass shader:",lensGl.getShaderInfoLog(shader));
          lensGl.deleteShader(shader);
          return null;
        }
        return shader;
      };
      const lv=compileLens(lensGl.VERTEX_SHADER,lensVertex);
      const lf=compileLens(lensGl.FRAGMENT_SHADER,lensFragment);
      if(lv&&lf){
        const lp=lensGl.createProgram();
        lensGl.attachShader(lp,lv); lensGl.attachShader(lp,lf); lensGl.linkProgram(lp);
        if(lensGl.getProgramParameter(lp,lensGl.LINK_STATUS)){
          const lu={
            resolution:lensGl.getUniformLocation(lp,"resolution"),
            panelOrigin:lensGl.getUniformLocation(lp,"panelOrigin"),
            panelSize:lensGl.getUniformLocation(lp,"panelSize"),
            midnight:lensGl.getUniformLocation(lp,"midnight")
          };
          const renderLens=()=>{
            if(controlPanel.hidden) return;
            const rect=controlPanel.getBoundingClientRect();
            const dpr=Math.min(window.devicePixelRatio||1,1.5);
            const w=Math.max(1,Math.round(rect.width*dpr));
            const h=Math.max(1,Math.round(rect.height*dpr));
            if(lensCanvas.width!==w||lensCanvas.height!==h){lensCanvas.width=w;lensCanvas.height=h;}
            lensGl.viewport(0,0,w,h);
            lensGl.clearColor(0,0,0,0);
            lensGl.clear(lensGl.COLOR_BUFFER_BIT);
            lensGl.useProgram(lp);
            lensGl.uniform2f(lu.resolution,innerWidth,innerHeight);
            lensGl.uniform2f(lu.panelOrigin,rect.left,rect.top);
            lensGl.uniform2f(lu.panelSize,rect.width,rect.height);
            lensGl.uniform1i(lu.midnight,midnight);
            lensGl.drawArrays(lensGl.TRIANGLES,0,3);
          };
          const observer=new MutationObserver(records=>{
            if(records.some(record=>record.attributeName==="hidden")&&!controlPanel.hidden){
              requestAnimationFrame(renderLens);
            }
          });
          observer.observe(controlPanel,{attributes:true,attributeFilter:["hidden"]});
          window.addEventListener("resize",()=>requestAnimationFrame(renderLens));
          window.addEventListener("comet:wallpaper",()=>requestAnimationFrame(renderLens));
          controlPanel.addEventListener("transitionend",()=>requestAnimationFrame(renderLens));
          renderLens();
        }
      }
    } else {
      console.warn("CometOS: WebGL 2 unavailable for Control Centre glass.");
    }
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
