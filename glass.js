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
      vec2 p=gl_FragCoord.xy/resolution;
      outColor=vec4(wallpaper(p),1.0);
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

  // Apply the bevel map to the real backdrop so desktop elements refract with the wallpaper.
  const controlPanel=document.getElementById("controlCentre");
  if(controlPanel) {
    const svgNS="http://www.w3.org/2000/svg";
    const glassSvg=document.createElementNS(svgNS,"svg");
    glassSvg.setAttribute("aria-hidden","true");
    glassSvg.setAttribute("width","0");
    glassSvg.setAttribute("height","0");
    glassSvg.style.cssText="position:fixed;left:0;top:0;pointer-events:none;overflow:hidden";
    glassSvg.innerHTML=`
      <defs>
        <filter id="cometControlLens" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
          <feImage id="cometControlDisplacement" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="edgeMap"/>
          <feDisplacementMap in="SourceGraphic" in2="edgeMap" scale="26" xChannelSelector="R" yChannelSelector="G" result="bent"/>
          <feGaussianBlur in="bent" stdDeviation=".35" result="polished"/>
          <feColorMatrix in="polished" type="saturate" values="1.18"/>
        </filter>
      </defs>
    `;
    document.body.appendChild(glassSvg);
    const displacementImage=glassSvg.querySelector("#cometControlDisplacement");
    const mapCanvas=document.createElement("canvas");
    const mapContext=mapCanvas.getContext("2d");
    const smoothstep=(a,b,x)=>{
      const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
      return t*t*(3-2*t);
    };
    const updateDisplacementMap=()=>{
      const rect=controlPanel.getBoundingClientRect();
      const width=Math.max(96,Math.min(640,Math.round(rect.width*1.5)));
      const height=Math.max(128,Math.min(900,Math.round(rect.height*1.5)));
      if(mapCanvas.width!==width||mapCanvas.height!==height){mapCanvas.width=width;mapCanvas.height=height;}
      const image=mapContext.createImageData(width,height),data=image.data;
      const mapScale=width/Math.max(rect.width,1);
      const radius=24*mapScale,halfW=width*.5,halfH=height*.5;
      const bevelStart=4*mapScale,bevelFadeStart=17*mapScale,bevelEnd=24*mapScale;
      for(let y=0;y<height;y++){
        for(let x=0;x<width;x++){
          const px=x+.5,py=y+.5;
          const qx=Math.abs(px-halfW)-(halfW-radius);
          const qy=Math.abs(py-halfH)-(halfH-radius);
          const outside=Math.hypot(Math.max(qx,0),Math.max(qy,0));
          const inside=Math.min(Math.max(qx,qy),0);
          const signedDistance=outside+inside-radius;
          const edgeDepth=-signedDistance;
          const strength=smoothstep(0,bevelStart,edgeDepth)
            *(1-smoothstep(bevelFadeStart,bevelEnd,edgeDepth));
          let nx=0,ny=0;
          if(qx>0&&qy>0){
            const length=Math.max(.001,Math.hypot(qx,qy));
            nx=Math.sign(px-halfW)*qx/length;
            ny=Math.sign(py-halfH)*qy/length;
          }else if(qx>qy) nx=Math.sign(px-halfW);
          else ny=Math.sign(py-halfH);
          const bend=strength*128,i=(y*width+x)*4;
          data[i]=Math.max(0,Math.min(255,128+nx*bend));
          data[i+1]=Math.max(0,Math.min(255,128+ny*bend));
          data[i+2]=128;data[i+3]=255;
        }
      }
      mapContext.putImageData(image,0,0);
      displacementImage.setAttribute("href",mapCanvas.toDataURL("image/png"));
    };
    const glassStyle=document.createElement("style");
    glassStyle.textContent=`
      #controlCentre {
        isolation:isolate;
        overflow:hidden;
        background:
          linear-gradient(145deg,rgba(255,255,255,.14),rgba(255,255,255,.025) 38%,rgba(0,0,0,.055) 72%,rgba(255,255,255,.10)),
          rgba(15,27,43,.16) !important;
        border:1px solid rgba(248,252,255,.54) !important;
        box-shadow:
          0 24px 56px rgba(0,0,0,.32),
          inset 0 1.25px 1px rgba(255,255,255,.88),
          inset 0 -1.5px 2px rgba(0,0,0,.27),
          inset 0 0 9px rgba(0,0,0,.16) !important;
        -webkit-backdrop-filter:blur(14px) saturate(1.55) contrast(1.08) brightness(1.06) !important;
        backdrop-filter:url(#cometControlLens) blur(1.2px) saturate(1.48) contrast(1.06) brightness(1.04) !important;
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
          rgba(22,37,55,.18) !important;
        border:1px solid rgba(250,253,255,.47) !important;
        box-shadow:
          0 5px 14px rgba(0,0,0,.17),
          inset 0 1px 1px rgba(255,255,255,.78),
          inset 0 -1.5px 2px rgba(0,0,0,.24),
          inset 0 0 6px rgba(0,0,0,.10) !important;
        -webkit-backdrop-filter:blur(8px) saturate(1.4);
        backdrop-filter:blur(8px) saturate(1.4);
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
          rgba(18,31,48,.14) !important;
        border:1px solid rgba(246,251,255,.38);
        box-shadow:
          0 4px 11px rgba(0,0,0,.14),
          inset 0 1px 1px rgba(255,255,255,.70),
          inset 0 -1px 2px rgba(0,0,0,.20) !important;
        -webkit-backdrop-filter:blur(7px) saturate(1.38);
        backdrop-filter:blur(7px) saturate(1.38);
      }
      #controlCentre .control-slider input {accent-color:#e0f2ff}
      #controlCentre input[type="range"],
      #settingsBackdrop input[type="range"] {
        -webkit-appearance:none;
        appearance:none;
        width:100%;
        height:18px;
        margin:8px 0 0;
        border:0;
        border-radius:999px;
        background:linear-gradient(90deg,rgba(248,252,255,.96) var(--range-fill,50%),rgba(10,20,34,.62) var(--range-fill,50%));
        background-size:100% 6px;
        background-position:center;
        background-repeat:no-repeat;
        accent-color:#f1f8ff;
        cursor:pointer;
      }
      #controlCentre input[type="range"]::-webkit-slider-runnable-track,
      #settingsBackdrop input[type="range"]::-webkit-slider-runnable-track {
        height:6px;border:0;border-radius:999px;background:transparent;
      }
      #controlCentre input[type="range"]::-webkit-slider-thumb,
      #settingsBackdrop input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance:none;
        width:16px;height:16px;margin-top:-5px;border:1px solid rgba(255,255,255,.8);border-radius:50%;
        background:linear-gradient(145deg,#fff,#dcecff);
        box-shadow:0 2px 7px rgba(0,0,0,.34),inset 0 1px 1px rgba(255,255,255,.95);
      }
      #controlCentre input[type="range"]::-moz-range-track,
      #settingsBackdrop input[type="range"]::-moz-range-track {height:6px;border:0;border-radius:999px;background:transparent}
      #controlCentre input[type="range"]::-moz-range-thumb,
      #settingsBackdrop input[type="range"]::-moz-range-thumb {
        width:14px;height:14px;border:1px solid rgba(255,255,255,.8);border-radius:50%;
        background:linear-gradient(145deg,#fff,#dcecff);box-shadow:0 2px 7px rgba(0,0,0,.34);
      }
      #controlCentre input[type="range"]:focus-visible,
      #settingsBackdrop input[type="range"]:focus-visible {outline:2px solid rgba(231,246,255,.95);outline-offset:4px}

      #appWindowBackdrop {
        background:rgba(4,10,22,.18) !important;
        -webkit-backdrop-filter:blur(3px) saturate(112%) !important;
        backdrop-filter:blur(3px) saturate(112%) !important;
      }
      #appWindowBackdrop .app-window {
        position:relative;
        isolation:isolate;
        overflow:hidden;
        width:min(620px,calc(100vw - 48px)) !important;
        height:min(520px,calc(100vh - 48px)) !important;
        max-height:calc(100vh - 48px) !important;
        color:#f4f8ff;
        background:
          linear-gradient(145deg,rgba(255,255,255,.20),rgba(255,255,255,.055) 44%,rgba(115,174,235,.12)),
          rgba(12,25,43,.38) !important;
        border:1px solid rgba(245,251,255,.38) !important;
        box-shadow:
          0 28px 78px rgba(0,0,0,.36),
          0 4px 16px rgba(0,0,0,.16),
          inset 0 1.3px 0 rgba(255,255,255,.74),
          inset 0 -1px 0 rgba(0,0,0,.20) !important;
        -webkit-backdrop-filter:blur(24px) saturate(175%) contrast(1.04) !important;
        backdrop-filter:blur(24px) saturate(175%) contrast(1.04) !important;
      }
      #appWindowBackdrop .app-window::before,
      #appWindowBackdrop .app-window::after {
        content:"";
        position:absolute;
        inset:0;
        border-radius:inherit;
        pointer-events:none;
      }
      #appWindowBackdrop .app-window::before {
        z-index:0;
        background:
          radial-gradient(130% 80% at 12% -4%,rgba(255,255,255,.24),transparent 55%),
          linear-gradient(112deg,rgba(255,255,255,.10),transparent 25% 72%,rgba(165,215,255,.07));
      }
      #appWindowBackdrop .app-window::after {
        z-index:2;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.24),inset 0 -1px 0 rgba(0,0,0,.16);
      }
      #appWindowBackdrop .app-window > * {position:relative;z-index:1}
      #appWindowBackdrop .app-window-header {
        flex:0 0 54px;
        height:54px;
        background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.035)) !important;
        border-bottom:1px solid rgba(248,252,255,.22) !important;
      }
      #appWindowBackdrop .app-window-header h2 {font-size:13px;font-weight:650;text-shadow:0 1px 8px rgba(0,0,0,.22)}
      #appWindowBackdrop .app-window-content {
        background:linear-gradient(180deg,rgba(255,255,255,.025),rgba(7,18,32,.12)) !important;
        scrollbar-color:rgba(225,240,255,.5) rgba(7,18,32,.22);
      }
      #appWindowBackdrop .app-window.is-maximized {
        width:100% !important;height:100% !important;max-height:none !important;
      }
      #appWindowBackdrop .notes-area,
      #appWindowBackdrop .browser-form input {
        color:#f7fbff;
        background:rgba(8,20,36,.28) !important;
        border:1px solid rgba(241,248,255,.24) !important;
        box-shadow:inset 0 1px 2px rgba(0,0,0,.20),inset 0 1px 0 rgba(255,255,255,.12);
        -webkit-backdrop-filter:blur(12px) saturate(150%);
        backdrop-filter:blur(12px) saturate(150%);
      }
      #appWindowBackdrop .browser-form button,
      #appWindowBackdrop input[type="file"]::file-selector-button {
        padding:9px 14px;
        border:1px solid rgba(246,251,255,.38);
        border-radius:999px;
        color:#f7fbff;
        background:linear-gradient(145deg,rgba(255,255,255,.24),rgba(255,255,255,.08)),rgba(28,64,104,.42);
        box-shadow:0 5px 14px rgba(0,0,0,.17),inset 0 1px 0 rgba(255,255,255,.42);
        cursor:pointer;
      }
      #appWindowBackdrop input[type="file"]::file-selector-button {margin-right:10px}
      #appWindowBackdrop audio {color-scheme:dark;accent-color:#e0f2ff}
      #settingsBackdrop .settings-modal {
        position:relative;
        isolation:isolate;
        overflow:hidden;
        color:#f5f9ff;
        background:linear-gradient(145deg,rgba(255,255,255,.18),rgba(255,255,255,.045) 48%,rgba(120,180,235,.10)),rgba(12,25,43,.42) !important;
        border:1px solid rgba(245,251,255,.36) !important;
        box-shadow:0 28px 72px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,255,255,.68),inset 0 -1px 0 rgba(0,0,0,.18) !important;
        -webkit-backdrop-filter:blur(22px) saturate(170%) contrast(1.04) !important;
        backdrop-filter:blur(22px) saturate(170%) contrast(1.04) !important;
      }
      #settingsBackdrop .settings-modal::before {
        content:"";
        position:absolute;inset:0;z-index:0;border-radius:inherit;pointer-events:none;
        background:radial-gradient(125% 75% at 12% -4%,rgba(255,255,255,.22),transparent 58%),linear-gradient(110deg,rgba(255,255,255,.08),transparent 40% 75%,rgba(165,215,255,.06));
      }
      #settingsBackdrop .settings-modal > * {position:relative;z-index:1}
      @media (max-width:620px) {
        #appWindowBackdrop {padding:12px}
        #appWindowBackdrop .app-window {width:calc(100vw - 24px) !important;height:calc(100vh - 24px) !important;max-height:calc(100vh - 24px) !important}
        #appWindowBackdrop .app-window-content {padding:16px}
        #appWindowBackdrop .app-window.is-maximized {width:100% !important;height:100% !important}
      }
    `;
    document.head.appendChild(glassStyle);

    const syncRangeFill=input=>{
      const min=Number(input.min||0),max=Number(input.max||100),value=Number(input.value||min);
      const fill=max>min?Math.max(0,Math.min(100,(value-min)/(max-min)*100)):0;
      input.style.setProperty("--range-fill",fill+"%");
    };
    controlPanel.querySelectorAll('input[type="range"]').forEach(input=>{
      syncRangeFill(input);
      input.addEventListener("input",()=>syncRangeFill(input));
    });
    document.querySelectorAll('#settingsBackdrop input[type="range"]').forEach(input=>{
      syncRangeFill(input);
      input.addEventListener("input",()=>syncRangeFill(input));
    });

    const refreshLens=()=>{
      if(!controlPanel.hidden) updateDisplacementMap();
      resizeAndDraw();
    };
    const panelObserver=new MutationObserver(()=>requestAnimationFrame(refreshLens));
    panelObserver.observe(controlPanel,{attributes:true,attributeFilter:["hidden"]});
    window.addEventListener("resize",()=>requestAnimationFrame(refreshLens));
    controlPanel.addEventListener("animationend",()=>requestAnimationFrame(refreshLens));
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
