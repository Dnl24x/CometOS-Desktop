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

  // Control Centre prototype 4: edge-weighted clear lens + layered glass.
  // Chromium can apply SVG url() filters to backdrop-filter; other engines use
  // the translucent blur fallback below.
  const controlPanel = document.getElementById("controlCentre");
  if (controlPanel) {
    const svgNS = "http://www.w3.org/2000/svg";
    const glassSvg = document.createElementNS(svgNS,"svg");
    glassSvg.setAttribute("aria-hidden","true");
    glassSvg.setAttribute("width","0");
    glassSvg.setAttribute("height","0");
    glassSvg.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;overflow:hidden";
    glassSvg.innerHTML = `
      <defs>
        <filter id="cometControlLens" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
          <feImage id="cometControlDisplacement" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="edgeMap"/>
          <feDisplacementMap in="SourceGraphic" in2="edgeMap" scale="24" xChannelSelector="R" yChannelSelector="G" result="bent"/>
          <feGaussianBlur in="bent" stdDeviation=".65" result="polished"/>
          <feColorMatrix in="polished" type="saturate" values="1.28"/>
        </filter>
      </defs>
    `;
    document.body.appendChild(glassSvg);

    const displacementImage = glassSvg.querySelector("#cometControlDisplacement");
    const mapCanvas = document.createElement("canvas");
    const mapContext = mapCanvas.getContext("2d",{willReadFrequently:true});

    const smoothstep = (a,b,x) => {
      const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
      return t*t*(3-2*t);
    };

    const updateDisplacementMap = () => {
      const rect=controlPanel.getBoundingClientRect();
      const width=Math.max(96,Math.min(640,Math.round(rect.width*1.5)));
      const height=Math.max(128,Math.min(900,Math.round(rect.height*1.5)));
      if(mapCanvas.width!==width||mapCanvas.height!==height){
        mapCanvas.width=width;
        mapCanvas.height=height;
      }
      const image=mapContext.createImageData(width,height);
      const data=image.data;
      const aspect=width/height;
      for(let y=0;y<height;y++){
        const v=(y+.5)/height;
        for(let x=0;x<width;x++){
          const u=(x+.5)/width;
          const nx=(u-.5)*aspect;
          const ny=v-.5;
          const radius=Math.sqrt(nx*nx+ny*ny);
          const cornerRadius=Math.min(.5,Math.min(rect.width,rect.height)*.11/Math.max(1,rect.height));
          const maxRadius=Math.sqrt((aspect*.5-cornerRadius)*(aspect*.5-cornerRadius)+(.5-cornerRadius)*(.5-cornerRadius));
          const edgeDistance=1-radius/Math.max(.001,maxRadius);
          const rim=smoothstep(.18,.02,edgeDistance);
          const lens=smoothstep(.72,.98,radius/Math.max(.001,maxRadius));
          const strength=rim*lens;
          const inv=1/Math.max(.0001,radius);
          const dx=nx*inv;
          const dy=ny*inv;
          const i=(y*width+x)*4;
          data[i]=Math.max(0,Math.min(255,128+dx*strength*74));
          data[i+1]=Math.max(0,Math.min(255,128+dy*strength*74));
          data[i+2]=128;
          data[i+3]=255;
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
          radial-gradient(130% 85% at 14% -4%,rgba(255,255,255,.19),transparent 54%),
          linear-gradient(145deg,rgba(255,255,255,.17),rgba(255,255,255,.035) 43%,rgba(255,255,255,.075) 100%),
          rgba(15,27,43,.105) !important;
        border:1px solid rgba(248,252,255,.48) !important;
        box-shadow:
          0 28px 62px rgba(0,0,0,.39),
          0 4px 12px rgba(0,0,0,.13),
          inset 0 1.5px 1px rgba(255,255,255,.86),
          inset 1.5px 0 2px rgba(255,255,255,.38),
          inset -1px 0 2px rgba(180,216,255,.18),
          inset 0 -2.5px 5px rgba(0,0,0,.31),
          inset 0 0 22px rgba(255,255,255,.075) !important;
        -webkit-backdrop-filter:blur(4px) saturate(1.72) contrast(1.08) brightness(1.06) !important;
        backdrop-filter:url(#cometControlLens) blur(2.2px) saturate(1.72) contrast(1.08) brightness(1.06) !important;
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
        border:1px solid rgba(242,249,255,.24);
        box-shadow:
          inset 0 1px 0 rgba(255,255,255,.54),
          inset 0 -1px 0 rgba(0,0,0,.12),
          inset 1px 0 0 rgba(255,255,255,.20),
          inset -1px 0 0 rgba(175,215,255,.13);
      }
      #controlCentre > * {position:relative;z-index:1}
      #controlCentre .control-centre-heading strong {text-shadow:0 1px 8px rgba(0,0,0,.22)}
      #controlCentre .control-centre-heading span {color:rgba(245,249,255,.72)}
      #controlCentre .control-tile {
        position:relative;
        overflow:hidden;
        background:
          radial-gradient(120% 90% at 15% 0%,rgba(255,255,255,.30),transparent 58%),
          linear-gradient(140deg,rgba(255,255,255,.20),rgba(255,255,255,.055) 56%,rgba(255,255,255,.14)),
          rgba(22,37,55,.19) !important;
        border:1px solid rgba(250,253,255,.47) !important;
        box-shadow:
          0 8px 18px rgba(0,0,0,.22),
          inset 0 1.5px 1px rgba(255,255,255,.82),
          inset 0 -2px 3px rgba(0,0,0,.25),
          inset 1px 0 1px rgba(255,255,255,.18) !important;
        -webkit-backdrop-filter:blur(2px) saturate(1.55);
        backdrop-filter:blur(2px) saturate(1.55);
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
          linear-gradient(145deg,rgba(255,255,255,.20),rgba(255,255,255,.045) 58%,rgba(255,255,255,.11)),
          rgba(18,31,48,.18) !important;
        border:1px solid rgba(246,251,255,.38);
        box-shadow:
          0 6px 15px rgba(0,0,0,.17),
          inset 0 1.5px 1px rgba(255,255,255,.72),
          inset 0 -1.5px 3px rgba(0,0,0,.20) !important;
        -webkit-backdrop-filter:blur(1.5px) saturate(1.5);
        backdrop-filter:blur(1.5px) saturate(1.5);
      }
      #controlCentre .control-slider input {accent-color:#e0f2ff}
    `;
    document.head.appendChild(glassStyle);

    const refreshLens=()=>{
      if(!controlPanel.hidden) updateDisplacementMap();
    };
    const panelObserver=new MutationObserver(records=>{
      if(records.some(record=>record.attributeName==="hidden")&&!controlPanel.hidden){
        requestAnimationFrame(refreshLens);
      }
    });
    panelObserver.observe(controlPanel,{attributes:true,attributeFilter:["hidden"]});
    window.addEventListener("resize",()=>requestAnimationFrame(refreshLens));
    controlPanel.addEventListener("transitionend",()=>requestAnimationFrame(refreshLens));
    refreshLens();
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
