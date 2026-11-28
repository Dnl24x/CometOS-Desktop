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
    uniform vec4 controlRect;
    uniform vec2 controlMetrics;
    uniform int controlVisible;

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

    float roundedBox(vec2 p,vec2 halfSize,float radius) {
      vec2 q=abs(p)-halfSize+radius;
      return length(max(q,vec2(0.0)))+min(max(q.x,q.y),0.0)-radius;
    }

    vec2 roundedBoxNormal(vec2 p,vec2 halfSize,float radius) {
      vec2 q=abs(p)-halfSize+radius;
      vec2 outside=max(q,vec2(0.0));
      if(length(outside)>0.0001) return normalize(outside)*sign(p);
      if(q.x>q.y) return vec2(sign(p.x),0.0);
      return vec2(0.0,sign(p.y));
    }

    void main() {
      vec2 p=gl_FragCoord.xy/resolution;
      vec3 background=wallpaper(p);
      vec3 color=background;

      if(controlVisible==1) {
        float dpr=controlMetrics.y;
        vec2 halfSize=controlRect.zw*.5;
        vec2 panelPx=gl_FragCoord.xy-(controlRect.xy+halfSize);
        float radius=controlMetrics.x;
        float d=roundedBox(panelPx,halfSize,radius);
        float aa=max(fwidth(d),.5*dpr);
        float inside=1.0-smoothstep(-aa,aa,d);
        vec2 surfaceNormal=roundedBoxNormal(panelPx,halfSize,radius);

        // Match the clear-lens test: a neutral center and a soft 4–24 px bevel.
        float edgeDepth=max(-d,0.0);
        float bevel=smoothstep(0.0,4.0*dpr,edgeDepth)
                   *(1.0-smoothstep(17.0*dpr,24.0*dpr,edgeDepth));
        vec2 offset=vec2(-surfaceNormal.x*.0105*resolution.y/resolution.x,
                         -surfaceNormal.y*.0105)*bevel;
        vec3 refracted=wallpaper(clamp(p+offset,vec2(0.0),vec2(1.0)));
        color=mix(background,refracted,inside);

        float bodyAmount=inside*.055;
        color=mix(color,color*vec3(.91,.965,1.02)+vec3(.012,.019,.027),bodyAmount);

        vec2 reflectionP=(panelPx-vec2(-halfSize.x*.45,halfSize.y*.46))/resolution.y;
        float reflection=exp(-dot(reflectionP,reflectionP)*20.0);
        color+=vec3(.62,.76,.88)*reflection*inside*.12;

        float rim=1.0-smoothstep(aa,aa+2.8*dpr,abs(d));
        float facingLight=max(0.0,dot(normalize(vec2(-.58,.82)),surfaceNormal));
        float upperHighlight=pow(facingLight,7.0)*rim;
        float lowerShade=pow(max(0.0,dot(normalize(vec2(.48,-.88)),surfaceNormal)),5.0)*rim;
        color+=vec3(.82,.94,1.0)*upperHighlight*.34;
        color-=vec3(.10,.15,.20)*lowerShade*.13;

        float innerBevel=exp(-pow((d+.006*resolution.y)/(.006*resolution.y),2.0))*inside;
        color+=vec3(.30,.43,.53)*innerBevel*.075;
      }

      outColor=vec4(color,1.0);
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
    midnight: gl.getUniformLocation(program, "midnight"),
    controlRect: gl.getUniformLocation(program, "controlRect"),
    controlMetrics: gl.getUniformLocation(program, "controlMetrics"),
    controlVisible: gl.getUniformLocation(program, "controlVisible")
  };

  let midnight = 0;

  // Draw the tested clear-lens refraction into the wallpaper beneath Control Centre.
  const controlPanel=document.getElementById("controlCentre");
  if(controlPanel) {
    const glassStyle=document.createElement("style");
    glassStyle.textContent=`
      #controlCentre {
        isolation:isolate;
        overflow:hidden;
        background:
          linear-gradient(145deg,rgba(255,255,255,.14),rgba(255,255,255,.025) 38%,rgba(0,0,0,.055) 72%,rgba(255,255,255,.10)),
          rgba(15,27,43,.035) !important;
        border:1px solid rgba(248,252,255,.54) !important;
        box-shadow:
          0 24px 56px rgba(0,0,0,.32),
          inset 0 1.25px 1px rgba(255,255,255,.88),
          inset 0 -1.5px 2px rgba(0,0,0,.27),
          inset 0 0 9px rgba(0,0,0,.16) !important;
        -webkit-backdrop-filter:none !important;
        backdrop-filter:none !important;
      }
      #controlCentre::before,
      #controlCentre::after {
        content:"";
        position:absolute;
        inset:0;
        border-radius:inherit;
        pointer-events:none;
      }
      #controlCentre::before {
        z-index:0;
        background:
          radial-gradient(125% 78% at 12% -2%,rgba(255,255,255,.30),transparent 55%),
          linear-gradient(112deg,rgba(255,255,255,.12),transparent 24% 72%,rgba(175,220,255,.10));
        opacity:.9;
        mix-blend-mode:screen;
      }
      #controlCentre::after {
        z-index:3;
        border:0;
        box-shadow:
          inset 0 1px 0 rgba(255,255,255,.30),
          inset 0 -1px 0 rgba(0,0,0,.18),
          inset 1px 0 0 rgba(255,255,255,.10),
          inset -1px 0 0 rgba(175,215,255,.08);
      }
      #controlCentre > * {position:relative;z-index:1}
      #controlCentre .control-centre-heading strong {text-shadow:0 1px 8px rgba(0,0,0,.22)}
      #controlCentre .control-centre-heading span {color:rgba(245,249,255,.72)}
      #controlCentre .control-tile {
        position:relative;
        overflow:hidden;
        background:
          linear-gradient(145deg,rgba(255,255,255,.13),rgba(255,255,255,.025) 52%,rgba(0,0,0,.045)),
          rgba(22,37,55,.045) !important;
        border:1px solid rgba(250,253,255,.47) !important;
        box-shadow:
          0 5px 14px rgba(0,0,0,.17),
          inset 0 1px 1px rgba(255,255,255,.78),
          inset 0 -1.5px 2px rgba(0,0,0,.24),
          inset 0 0 6px rgba(0,0,0,.10) !important;
        -webkit-backdrop-filter:blur(1.2px) saturate(1.35);
        backdrop-filter:blur(1.2px) saturate(1.35);
        transition:transform .25s cubic-bezier(.22,1.2,.36,1),background .2s ease,border-color .2s ease;
      }
      #controlCentre .control-tile::before {
        content:"";
        position:absolute;
        inset:1px;
        border-radius:inherit;
        pointer-events:none;
        background:linear-gradient(155deg,rgba(255,255,255,.20),transparent 38% 78%,rgba(255,255,255,.07));
      }
      #controlCentre .control-tile > * {position:relative;z-index:1}
      #controlCentre .control-tile.active {
        background:
          radial-gradient(120% 90% at 15% 0%,rgba(255,255,255,.34),transparent 58%),
          linear-gradient(140deg,rgba(119,190,255,.34),rgba(70,139,205,.18) 56%,rgba(255,255,255,.13)),
          rgba(17,54,88,.20) !important;
        border-color:rgba(232,246,255,.62) !important;
        box-shadow:
          0 8px 19px rgba(0,0,0,.20),
          inset 0 1.5px 1px rgba(255,255,255,.90),
          inset 0 -2px 3px rgba(0,0,0,.22),
          0 0 14px rgba(125,193,255,.10) !important;
      }
      #controlCentre .control-tile:hover {transform:translateY(-1px) scale(1.012)}
      #controlCentre .control-slider {
        background:
          linear-gradient(145deg,rgba(255,255,255,.12),rgba(255,255,255,.025) 58%,rgba(0,0,0,.04)),
          rgba(18,31,48,.045) !important;
        border:1px solid rgba(246,251,255,.38);
        box-shadow:
          0 4px 11px rgba(0,0,0,.14),
          inset 0 1px 1px rgba(255,255,255,.70),
          inset 0 -1px 2px rgba(0,0,0,.20) !important;
        -webkit-backdrop-filter:blur(1px) saturate(1.35);
        backdrop-filter:blur(1px) saturate(1.35);
      }
      #controlCentre .control-slider input {accent-color:#e0f2ff}
    `;
    document.head.appendChild(glassStyle);

    const panelObserver=new MutationObserver(()=>requestAnimationFrame(resizeAndDraw));
    panelObserver.observe(controlPanel,{attributes:true,attributeFilter:["hidden"]});
    controlPanel.addEventListener("animationend",()=>requestAnimationFrame(resizeAndDraw));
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
    const panelRect=controlPanel?.getBoundingClientRect();
    const panelOpen=Boolean(controlPanel&&!controlPanel.hidden&&panelRect&&panelRect.width>0&&panelRect.height>0);
    if(panelOpen) {
      gl.uniform4f(uniforms.controlRect,
        panelRect.left*dpr,(innerHeight-panelRect.bottom)*dpr,panelRect.width*dpr,panelRect.height*dpr);
      gl.uniform2f(uniforms.controlMetrics,24*dpr,dpr);
      gl.uniform1i(uniforms.controlVisible,1);
    } else {
      gl.uniform4f(uniforms.controlRect,0,0,0,0);
      gl.uniform2f(uniforms.controlMetrics,24*dpr,dpr);
      gl.uniform1i(uniforms.controlVisible,0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  window.addEventListener("resize", resizeAndDraw);
  window.addEventListener("comet:wallpaper", event => {
    midnight = event.detail === "midnight" ? 1 : 0;
    resizeAndDraw();
  });

  resizeAndDraw();
})();
