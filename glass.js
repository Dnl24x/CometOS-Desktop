(() => {
  const canvas = document.getElementById("wallpaperCanvas");
  if (!canvas) return;

  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true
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
    uniform int palette;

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
      vec3 glowOne = vec3(.025,.24,.30);
      vec3 glowTwo = vec3(.16,.12,.38);
      vec3 glowThree = vec3(.08,.16,.31);

      if (palette == 1) {
        deep=vec3(.006,.012,.035); ocean=vec3(.012,.035,.095);
        teal=vec3(.025,.12,.28); blue=vec3(.055,.16,.42);
        glowOne=vec3(.015,.10,.30); glowTwo=vec3(.08,.08,.28); glowThree=vec3(.035,.09,.24);
      } else if (palette == 2) {
        deep=vec3(.008,.045,.055); ocean=vec3(.015,.16,.18);
        teal=vec3(.10,.48,.40); blue=vec3(.08,.36,.52);
        glowOne=vec3(.03,.34,.28); glowTwo=vec3(.04,.22,.34); glowThree=vec3(.08,.30,.32);
      } else if (palette == 3) {
        deep=vec3(.025,.012,.075); ocean=vec3(.10,.045,.24);
        teal=vec3(.26,.12,.48); blue=vec3(.25,.22,.66);
        glowOne=vec3(.20,.08,.42); glowTwo=vec3(.26,.08,.46); glowThree=vec3(.14,.10,.38);
      } else if (palette == 4) {
        deep=vec3(.07,.012,.055); ocean=vec3(.22,.035,.12);
        teal=vec3(.52,.12,.25); blue=vec3(.38,.10,.36);
        glowOne=vec3(.42,.08,.20); glowTwo=vec3(.34,.06,.26); glowThree=vec3(.38,.12,.28);
      } else if (palette == 5) {
        deep=vec3(.08,.025,.008); ocean=vec3(.28,.08,.02);
        teal=vec3(.70,.24,.06); blue=vec3(.55,.18,.08);
        glowOne=vec3(.55,.16,.035); glowTwo=vec3(.42,.09,.035); glowThree=vec3(.48,.18,.05);
      }

      vec3 color = mix(deep, ocean, smoothstep(.0,1.0,p.y));
      color = mix(color, blue, bands * .56);
      color = mix(color, teal, smoothstep(.35,.92,wave) * .48);
      color += glowOne * glowA;
      color += glowTwo * glowB;
      color += glowThree * glowC;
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
    palette: gl.getUniformLocation(program, "palette")
  };

  let palette = 0;

  // Render the same rounded-SDF bevel refraction as lens-test.html over the live wallpaper.
  const wallpaperSource = document.getElementById("wallpaperCanvas");
  const controlPanel = document.getElementById("controlCentre");
  const opticalSurfaces = new Map();
  const opticalInstallations = new WeakSet();
  window.addEventListener("comet:glass-refresh", event => {
    const target = event.detail?.surface;
    if (target) {
      const draw = opticalSurfaces.get(target);
      if (draw && target.getBoundingClientRect().width > 1) {
        draw();
      }
      return;
    }
    // Keep existing refresh behavior for non-drag events such as opening a window.
    for (const [surface, draw] of opticalSurfaces) {
      if (surface.closest("#appWindowBackdrop") && surface.getBoundingClientRect().width > 1) draw();
    }
  });
  let glassPower = 0.64;
  const glassVertexSource = `#version 300 es
    out vec2 uv;
    void main() {
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      uv=p;
      gl_Position=vec4(p*2.0-1.0,0.0,1.0);
    }`;
  const glassFragmentSource = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 outColor;
    uniform sampler2D backdrop;
    uniform vec2 resolution;
    uniform vec2 origin;
    uniform vec2 viewport;
    uniform float cornerRadius;
    uniform float glassPower;

    float roundedBox(vec2 p,vec2 halfSize,float radius) {
      vec2 q=abs(p)-halfSize+radius;
      return length(max(q,0.0))+min(max(q.x,q.y),0.0)-radius;
    }

    void main() {
      vec2 aspectP=(gl_FragCoord.xy-resolution*.5)/resolution.y;
      vec2 halfSize=vec2(resolution.x*.5/resolution.y,.5);
      float d=roundedBox(aspectP,halfSize,cornerRadius/resolution.y);
      float aa=max(fwidth(d),.0005);
      float inside=1.0-smoothstep(-aa,aa,d);

      vec2 q=abs(aspectP)-halfSize+cornerRadius/resolution.y;
      vec2 outsideCorner=max(q,vec2(0.0));
      vec2 sdfGradient;
      if(length(outsideCorner)>.00001) {
        sdfGradient=normalize(outsideCorner)*sign(aspectP);
      } else if(q.x>q.y) {
        sdfGradient=vec2(sign(aspectP.x),0.0);
      } else {
        sdfGradient=vec2(0.0,sign(aspectP.y));
      }
      vec2 surfaceNormal=normalize(sdfGradient+vec2(1e-6));

      float bevelDepthPx=max(-d*resolution.y,0.0);
      float bevelProfile=smoothstep(0.0,4.0,bevelDepthPx)
        *(1.0-smoothstep(17.0,24.0,bevelDepthPx));
      vec2 refractOffset=-surfaceNormal*(.0105*(.65+glassPower*.7)*bevelProfile);

      vec2 screenPixel=origin+vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y);
      vec2 baseUv=vec2(screenPixel.x/viewport.x,1.0-screenPixel.y/viewport.y);
      vec2 refractedUv=clamp(baseUv+vec2(refractOffset.x*viewport.y/viewport.x,refractOffset.y),vec2(0.0),vec2(1.0));
      vec3 background=texture(backdrop,baseUv).rgb;
      vec3 refracted=texture(backdrop,refractedUv).rgb;
      vec3 color=mix(background,refracted,inside);

      float bodyAmount=inside*.055;
      color=mix(color,color*vec3(.91,.965,1.02)+vec3(.012,.019,.027),bodyAmount);

      vec2 reflectionP=(q-vec2(-.34,.48))*vec2(1.05,1.15);
      float reflection=exp(-dot(reflectionP,reflectionP)*4.2);
      vec3 environmentTint=mix(vec3(.78,.90,1.0),background,.22);
      color+=environmentTint*reflection*inside*.12;

      float rim=1.0-smoothstep(aa,aa+.0032,abs(d));
      float facingLight=max(0.0,dot(normalize(vec2(-.58,.82)),surfaceNormal));
      float upperHighlight=pow(facingLight,6.0)*rim;
      float lowerShade=pow(max(0.0,dot(normalize(vec2(.48,-.88)),surfaceNormal)),5.0)*rim;
      color+=mix(vec3(.82,.94,1.0),background,.12)*upperHighlight*.48;
      color-=vec3(.10,.15,.20)*lowerShade*.20;

      float innerBevel=exp(-pow((d+.006)/.006,2.0))*inside;
      color+=mix(vec3(.30,.43,.53),background,.18)*innerBevel*.12;
      // Keep the live DOM visible; the shader adds only the lens edge and specular response.
      float glassAlpha=clamp(bevelProfile*.22+rim*.42+reflection*inside*.075+innerBevel*.14,0.0,.56);
      outColor=vec4(color,glassAlpha);
    }`;

  function compileGlassShader(gl, type, source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
      console.error("CometOS optical glass shader error:",gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function installOpticalGlass(surface, watchTarget=surface) {
    if(!surface||opticalInstallations.has(surface)) return opticalSurfaces.get(surface);
    // Mark before inserting the canvas: the body observer also sees that insertion.
    // Failed WebGL setup must not trigger an endless retry/insertion loop.
    opticalInstallations.add(surface);
    const layer=document.createElement("canvas");
    layer.className="comet-optical-glass";
    layer.setAttribute("aria-hidden","true");
    surface.insertBefore(layer,surface.firstChild);
    const glGlass=layer.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
    if(!glGlass) {
      console.warn("CometOS: WebGL 2 unavailable for optical glass; using translucent fallback.");
      return null;
    }
    const vertexShader=compileGlassShader(glGlass,glGlass.VERTEX_SHADER,glassVertexSource);
    const fragmentShader=compileGlassShader(glGlass,glGlass.FRAGMENT_SHADER,glassFragmentSource);
    if(!vertexShader||!fragmentShader) return null;
    const programGlass=glGlass.createProgram();
    glGlass.attachShader(programGlass,vertexShader);
    glGlass.attachShader(programGlass,fragmentShader);
    glGlass.linkProgram(programGlass);
    if(!glGlass.getProgramParameter(programGlass,glGlass.LINK_STATUS)) {
      console.error("CometOS optical glass program error:",glGlass.getProgramInfoLog(programGlass));
      return null;
    }

    const snapshotCanvas=document.createElement("canvas");
    const snapshotContext=snapshotCanvas.getContext("2d");
    const texture=glGlass.createTexture();
    glGlass.bindTexture(glGlass.TEXTURE_2D,texture);
    glGlass.texParameteri(glGlass.TEXTURE_2D,glGlass.TEXTURE_MIN_FILTER,glGlass.LINEAR);
    glGlass.texParameteri(glGlass.TEXTURE_2D,glGlass.TEXTURE_MAG_FILTER,glGlass.LINEAR);
    glGlass.texParameteri(glGlass.TEXTURE_2D,glGlass.TEXTURE_WRAP_S,glGlass.CLAMP_TO_EDGE);
    glGlass.texParameteri(glGlass.TEXTURE_2D,glGlass.TEXTURE_WRAP_T,glGlass.CLAMP_TO_EDGE);
    glGlass.pixelStorei(glGlass.UNPACK_FLIP_Y_WEBGL,true);
    glGlass.enable(glGlass.BLEND);
    glGlass.blendFunc(glGlass.SRC_ALPHA,glGlass.ONE_MINUS_SRC_ALPHA);
    const locations={
      backdrop:glGlass.getUniformLocation(programGlass,"backdrop"),
      resolution:glGlass.getUniformLocation(programGlass,"resolution"),
      origin:glGlass.getUniformLocation(programGlass,"origin"),
      viewport:glGlass.getUniformLocation(programGlass,"viewport"),
      cornerRadius:glGlass.getUniformLocation(programGlass,"cornerRadius"),
      glassPower:glGlass.getUniformLocation(programGlass,"glassPower")
    };
    let uploadedBackdropWidth = 0, uploadedBackdropHeight = 0;
    const uploadBackdrop = () => {
      if(!wallpaperSource||!wallpaperSource.width||!wallpaperSource.height) return false;
      const sourceWidth=wallpaperSource.width, sourceHeight=wallpaperSource.height;
      if(snapshotCanvas.width!==sourceWidth||snapshotCanvas.height!==sourceHeight) { snapshotCanvas.width=sourceWidth; snapshotCanvas.height=sourceHeight; }
      snapshotContext.drawImage(wallpaperSource,0,0,sourceWidth,sourceHeight);
      glGlass.bindTexture(glGlass.TEXTURE_2D,texture);
      glGlass.texImage2D(glGlass.TEXTURE_2D,0,glGlass.RGBA,glGlass.RGBA,glGlass.UNSIGNED_BYTE,snapshotCanvas);
      uploadedBackdropWidth=sourceWidth; uploadedBackdropHeight=sourceHeight;
      return true;
    };
    const draw=()=>{
      if(!wallpaperSource||!wallpaperSource.width||!wallpaperSource.height) return;
      const rect=surface.getBoundingClientRect();
      const layoutWidth=surface.offsetWidth, layoutHeight=surface.offsetHeight;
      if(layoutWidth<2||layoutHeight<2) return;
      if(uploadedBackdropWidth!==wallpaperSource.width||uploadedBackdropHeight!==wallpaperSource.height) { if(!uploadBackdrop()) return; }
      // Render at the window's full layout size, not its temporarily scaled animation size.
      // Keep one fixed pixel density during opening, dragging, and resting.
      const dpr=Math.min(window.devicePixelRatio||1,1.75);
      const width=Math.max(1,Math.round(layoutWidth*dpr)), height=Math.max(1,Math.round(layoutHeight*dpr));
      if(layer.width!==width||layer.height!==height) { layer.width=width; layer.height=height; }
      glGlass.viewport(0,0,width,height);
      glGlass.clearColor(0,0,0,0); glGlass.clear(glGlass.COLOR_BUFFER_BIT);
      glGlass.useProgram(programGlass); glGlass.activeTexture(glGlass.TEXTURE0); glGlass.bindTexture(glGlass.TEXTURE_2D,texture);
      glGlass.uniform1i(locations.backdrop,0);
      glGlass.uniform2f(locations.resolution,width,height);
      glGlass.uniform2f(locations.origin,rect.left*dpr,rect.top*dpr);
      glGlass.uniform2f(locations.viewport,wallpaperSource.width,wallpaperSource.height);
      glGlass.uniform1f(locations.cornerRadius,Math.min(24*dpr,width*.22,height*.22));
      glGlass.uniform1f(locations.glassPower,glassPower);
      glGlass.drawArrays(glGlass.TRIANGLES,0,3);
    };

    // Pre-upload the wallpaper and warm the shader on a 1px target before the window opens.
    if(uploadBackdrop()) {
      layer.width=1; layer.height=1; glGlass.viewport(0,0,1,1);
      glGlass.clearColor(0,0,0,0); glGlass.clear(glGlass.COLOR_BUFFER_BIT);
      glGlass.useProgram(programGlass); glGlass.activeTexture(glGlass.TEXTURE0); glGlass.bindTexture(glGlass.TEXTURE_2D,texture);
      glGlass.uniform1i(locations.backdrop,0); glGlass.uniform2f(locations.resolution,1,1);
      glGlass.uniform2f(locations.origin,0,0);
      glGlass.uniform2f(locations.viewport,wallpaperSource.width,wallpaperSource.height);
      glGlass.uniform1f(locations.cornerRadius,.02); glGlass.uniform1f(locations.glassPower,glassPower);
      glGlass.drawArrays(glGlass.TRIANGLES,0,3);
    }
    opticalSurfaces.set(surface,draw);
    const observer=new ResizeObserver(()=>requestAnimationFrame(()=>draw()));
    observer.observe(surface);
    const attrObserver=new MutationObserver(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>draw())));
    attrObserver.observe(watchTarget,{attributes:true,attributeFilter:["hidden","class"]});
    surface.addEventListener("animationend",()=>requestAnimationFrame(()=>draw()));
    window.addEventListener("resize",()=>requestAnimationFrame(()=>draw()));
    window.addEventListener("comet:wallpaper",()=>{
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        uploadBackdrop();
        draw();
      }));
    });
    requestAnimationFrame(()=>draw());
    return draw;
  }

  const settingsBackdrop=document.getElementById("settingsBackdrop");
  const settingsSurface=settingsBackdrop?.querySelector(".settings-modal");
  const appWindowBackdrop=document.getElementById("appWindowBackdrop");
  const appWindowSurface=appWindowBackdrop?.querySelector(".app-window");
  if(controlPanel) installOpticalGlass(controlPanel);
  if(settingsSurface) installOpticalGlass(settingsSurface,settingsBackdrop);
  if(appWindowSurface) installOpticalGlass(appWindowSurface,appWindowBackdrop);
  const dockSurface=document.querySelector(".dock");
  if(dockSurface) installOpticalGlass(dockSurface);
  document.querySelectorAll(".desktop-icon .folder-icon, .desktop-icon .bin-icon").forEach(surface=>installOpticalGlass(surface));
  // App windows use native backdrop-filter so the live desktop is blurred directly.

  const installStartMenuSurface=()=>{
    document.querySelectorAll(".start-menu.liquid-surface").forEach(surface=>installOpticalGlass(surface));
  };
  const startMenuObserver=new MutationObserver(()=>requestAnimationFrame(installStartMenuSurface));
  startMenuObserver.observe(document.body,{childList:true,subtree:true});
  installStartMenuSurface();
  window.addEventListener("comet:glass-power",event=>{
    const next=Number(event.detail);
    glassPower=Number.isFinite(next)?Math.max(0,Math.min(1,next)):glassPower;
    for(const draw of opticalSurfaces.values()) requestAnimationFrame(draw);
  });
  const glassStyle=document.createElement("style");
    glassStyle.textContent=`
      .start-menu { isolation:isolate; }
      /* The dock's WebGL canvas is a visual overlay, never a flex child. */
      .dock { position:relative; isolation:isolate; }
      .dock > canvas.comet-optical-glass {
        position:absolute;
        inset:0;
        z-index:0;
        display:block;
        width:100%;
        height:100%;
        pointer-events:none;
      }
      .dock > :not(canvas.comet-optical-glass) {
        position:relative;
        z-index:1;
      }
      .start-menu > canvas.comet-optical-glass {
        position:absolute;inset:0;z-index:-1;width:100%;height:100%;display:block;pointer-events:none;
      }
      #controlCentre {
        isolation:isolate;
        overflow:hidden;
        background:
          linear-gradient(145deg,rgba(255,255,255,.055),rgba(255,255,255,.012) 48%,rgba(255,255,255,.035)),
          rgba(255,255,255,.035) !important;
        border:1px solid rgba(248,252,255,.42) !important;
        box-shadow:
          0 24px 56px rgba(0,0,0,.32),
          inset 0 1px 1px rgba(255,255,255,.58),
          inset 0 -1px 1px rgba(0,0,0,.16) !important;
        -webkit-backdrop-filter:blur(1px) saturate(1.12) !important;
        backdrop-filter:blur(1px) saturate(1.12) !important;
      }
      #controlCentre > canvas.comet-optical-glass,
      #appWindowBackdrop .app-window > canvas.comet-optical-glass,
      #settingsBackdrop .settings-modal > canvas.comet-optical-glass,
      .dock-app > canvas.comet-optical-glass,
      .desktop-icon .folder-icon > canvas.comet-optical-glass,
      .desktop-icon .bin-icon > canvas.comet-optical-glass {
        position:absolute;inset:0;z-index:0;width:100%;height:100%;display:block;pointer-events:none;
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
          radial-gradient(125% 78% at 12% -2%,rgba(255,255,255,.11),transparent 55%),
          linear-gradient(112deg,rgba(255,255,255,.035),transparent 24% 72%,rgba(175,220,255,.03));
        opacity:.72;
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
      #controlCentre > canvas.comet-optical-glass,
      #appWindowBackdrop .app-window > canvas.comet-optical-glass,
      #settingsBackdrop .settings-modal > canvas.comet-optical-glass,
      .dock-app > canvas.comet-optical-glass,
      .desktop-icon .folder-icon > canvas.comet-optical-glass,
      .desktop-icon .bin-icon > canvas.comet-optical-glass {position:absolute;z-index:0}
      body.liquid-icons-off .dock-app > canvas.comet-optical-glass,
      body.liquid-icons-off .desktop-icon .folder-icon > canvas.comet-optical-glass,
      body.liquid-icons-off .desktop-icon .bin-icon > canvas.comet-optical-glass {display:none!important}
      #controlCentre .control-centre-heading strong {text-shadow:0 1px 8px rgba(0,0,0,.22)}
      #controlCentre .control-centre-heading span {color:rgba(245,249,255,.72)}
      #controlCentre .control-tile {
        position:relative;
        overflow:hidden;
        background:
          linear-gradient(145deg,rgba(255,255,255,.09),rgba(255,255,255,.018) 58%,rgba(0,0,0,.025)),
          rgba(255,255,255,.055) !important;
        border:1px solid rgba(250,253,255,.47) !important;
        box-shadow:
          0 5px 14px rgba(0,0,0,.17),
          inset 0 1px 1px rgba(255,255,255,.52),
          inset 0 -1px 1px rgba(0,0,0,.14) !important;
        -webkit-backdrop-filter:none;
        backdrop-filter:none;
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
          radial-gradient(120% 90% at 15% 0%,rgba(255,255,255,.20),transparent 58%),
          linear-gradient(140deg,rgba(119,190,255,.20),rgba(70,139,205,.10) 56%,rgba(255,255,255,.07)),
          rgba(255,255,255,.04) !important;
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
        -webkit-backdrop-filter:none;
        backdrop-filter:none;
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

      /* Keep the full-screen layer neutral: the window itself must sample the live desktop. */
      #appWindowBackdrop {
        background:rgba(4,10,22,.10) !important;
        -webkit-backdrop-filter:none !important;
        backdrop-filter:none !important;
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
          radial-gradient(125% 75% at 12% -4%,rgba(255,255,255,.23),transparent 58%),
          linear-gradient(145deg,rgba(255,255,255,.11),rgba(var(--glass-accent-rgb),.045) 52%,rgba(var(--glass-accent-rgb),.085)),
          rgba(var(--glass-tint-rgb),.14) !important;
        border:1px solid rgba(245,251,255,.38) !important;
        box-shadow:
          0 28px 78px rgba(0,0,0,.36),
          0 4px 16px rgba(0,0,0,.16),
          inset 0 1.3px 0 rgba(255,255,255,.74),
          inset 0 -1px 0 rgba(0,0,0,.20) !important;
        -webkit-backdrop-filter:blur(25px) saturate(195%) contrast(1.08) !important;
        backdrop-filter:blur(25px) saturate(190%) contrast(1.07) !important;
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
          linear-gradient(112deg,rgba(255,255,255,.10),transparent 25% 72%,rgba(var(--glass-accent-rgb),.10));
      }
      #appWindowBackdrop .app-window::after {
        z-index:2;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.24),inset 0 -1px 0 rgba(0,0,0,.16);
      }
      #appWindowBackdrop .app-window > * {position:relative;z-index:1}
      #appWindowBackdrop .app-window-header {
        flex:0 0 54px;
        height:54px;
        background:linear-gradient(180deg,rgba(255,255,255,.065),rgba(255,255,255,.018)) !important;
        border-bottom:1px solid rgba(248,252,255,.22) !important;
      }
      #appWindowBackdrop .app-window-header h2 {font-size:13px;font-weight:650;text-shadow:0 1px 8px rgba(0,0,0,.22)}
      #appWindowBackdrop .app-window-content {
        background:transparent !important;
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
      #settingsBackdrop {
        background:rgba(4,10,22,.28) !important;
        -webkit-backdrop-filter:none !important;
        backdrop-filter:none !important;
      }
      #settingsBackdrop .settings-modal {
        position:relative;
        isolation:isolate;
        overflow:hidden;
        color:#f5f9ff;
        background:radial-gradient(125% 75% at 12% -4%,rgba(255,255,255,.22),transparent 58%),linear-gradient(145deg,rgba(255,255,255,.10),rgba(var(--glass-accent-rgb),.045) 55%,rgba(var(--glass-accent-rgb),.08)),rgba(var(--glass-tint-rgb),.12) !important;
        border:1px solid rgba(245,251,255,.42) !important;
        box-shadow:0 28px 72px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,255,255,.72),inset 0 -1px 0 rgba(0,0,0,.18) !important;
        -webkit-backdrop-filter:blur(24px) saturate(195%) contrast(1.07) !important;
        backdrop-filter:blur(28px) saturate(190%) contrast(1.06) !important;
      }
      #settingsBackdrop .settings-modal::before {
        content:"";
        position:absolute;inset:0;z-index:0;border-radius:inherit;pointer-events:none;
        background:radial-gradient(125% 75% at 12% -4%,rgba(255,255,255,.22),transparent 58%),linear-gradient(110deg,rgba(255,255,255,.08),transparent 40% 75%,rgba(var(--glass-accent-rgb),.09));
      }
      #settingsBackdrop .settings-modal > * {position:relative;z-index:1}
      #settingsBackdrop .settings-modal > canvas.comet-optical-glass {position:absolute;inset:0;z-index:0;width:100%;height:100%;display:block;pointer-events:none}
      .dock > canvas.comet-optical-glass {position:absolute;inset:0;z-index:0;width:100%;height:100%;display:block;pointer-events:none}
      .start-menu > canvas.comet-optical-glass {position:absolute;inset:0;z-index:0;width:100%;height:100%;display:block;pointer-events:none}
      .start-menu {isolation:isolate;overflow:hidden}
      .start-menu::after {content:"";position:absolute;inset:0;z-index:2;border-radius:inherit;pointer-events:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.34),inset 0 -1px 0 rgba(0,0,0,.18),inset 1px 0 0 rgba(255,255,255,.10),inset -1px 0 0 rgba(175,215,255,.08)}
      .start-menu > * {position:relative;z-index:1}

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
    gl.uniform1i(uniforms.palette, palette);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  window.addEventListener("resize", resizeAndDraw);
  const wallpaperPalettes = {
    silver:  { index:0, accent:"115,190,255", tint:"22,48,78" },
    midnight:{ index:1, accent:"105,145,255", tint:"12,20,48" },
    aurora:  { index:2, accent:"90,230,200", tint:"12,55,58" },
    violet:  { index:3, accent:"185,145,255", tint:"38,22,72" },
    rose:    { index:4, accent:"255,145,190", tint:"66,20,48" },
    sunset:  { index:5, accent:"255,185,105", tint:"68,32,18" }
  };
  window.addEventListener("comet:wallpaper", event => {
    const selected = wallpaperPalettes[event.detail] || wallpaperPalettes.silver;
    palette = selected.index;
    document.documentElement.style.setProperty("--glass-accent-rgb", selected.accent);
    document.documentElement.style.setProperty("--glass-tint-rgb", selected.tint);
    resizeAndDraw();
  });

  resizeAndDraw();
})();
