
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
      vec2 p = vec2(
        (gl_VertexID << 1) & 2,
        gl_VertexID & 2
      );

      uv = p;
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }
  `;

  const fragmentSource = `#version 300 es
    precision highp float;

    in vec2 uv;
    out vec4 outColor;

    uniform vec2 resolution;
    uniform float clockTime;
    uniform float refraction;
    uniform int panelCount;
    uniform vec4 panels[32];
    uniform int midnight;

    // Smooth flowing wallpaper
    float waveField(vec2 p) {
      float a = sin(p.x * 9.0 + sin(p.y * 4.0) * 1.8);
      float b = sin(p.x * 15.0 - p.y * 3.0 + sin(p.y * 6.0));
      float c = sin(p.y * 8.0 + p.x * 3.0);

      return a * .52 + b * .28 + c * .20;
    }

    vec3 wallpaper(vec2 p) {
      float wave = waveField(p);
      float bands = smoothstep(-.12, .12, wave);

      float shade = mix(.20, .82, bands);
      shade += .10 * sin(p.x * 3.5 + p.y * 2.0);
      shade = clamp(shade, .12, .92);

      if (midnight == 1) {
        shade = shade * .42 + .025;
      }

      return vec3(shade);
    }

    // Rounded rectangle distance field, measured in pixels
    float roundedBox(vec2 p, vec2 halfSize, float radius) {
      vec2 q = abs(p) - halfSize + radius;

      return length(max(q, 0.0))
        + min(max(q.x, q.y), 0.0)
        - radius;
    }

    void main() {
      vec2 p = gl_FragCoord.xy / resolution;
      vec3 color = wallpaper(p);

      for (int i = 0; i < 32; i++) {
        if (i >= panelCount) break;

        vec4 r = panels[i];

        vec2 panelSize = r.zw * resolution;
        vec2 panelPosition = (p - r.xy) * resolution;

        float radius = min(
          24.0,
          min(panelSize.x, panelSize.y) * .18
        );

        vec2 centered = panelPosition - panelSize * .5;

        float distanceToEdge = roundedBox(
          centered,
          panelSize * .5,
          radius
        );

        // Ignore pixels outside the rounded panel
        if (distanceToEdge > 1.0) continue;

        // Rounded lens coverage
        float coverage = 1.0 - smoothstep(
          -1.0,
          1.0,
          distanceToEdge
        );

        // Distortion is strongest near the edges
        float insideDistance = max(0.0, -distanceToEdge);

        float edgeStrength = 1.0 - smoothstep(
          0.0,
          34.0,
          insideDistance
        );

        vec2 radial = centered / max(length(centered), 1.0);

        float lensStrength = refraction * edgeStrength;

        vec2 bendPixels = radial
          * lensStrength
          * (2.0 + 4.0 * edgeStrength);

        // Very subtle moving optical variation
        float ripple = sin(
          panelPosition.x * .018
          + panelPosition.y * .012
          + clockTime * .35
        );

        bendPixels *= 1.0 + ripple * .08;

        vec2 refractedPoint = clamp(
          p + bendPixels / resolution,
          vec2(.001),
          vec2(.999)
        );

        vec3 refracted = wallpaper(refractedPoint);

        // Thin luminous edge reflection
        float rim = exp(
          -abs(distanceToEdge) / 1.8
        );

        // Broad, subtle reflection across the glass
        vec2 local = panelPosition / max(panelSize, vec2(1.0));

        float reflectionLine = local.x * .72 + local.y * .28;

        float reflection = pow(
          max(
            0.0,
            1.0 - abs(reflectionLine - .23) * 3.0
          ),
          9.0
        );

        // Gentle top-edge illumination
        float topLight = 1.0 - smoothstep(
          .72,
          .98,
          local.y
        );

        vec3 lensColor = refracted;

        lensColor += vec3(.085) * rim;
        lensColor += vec3(.035) * reflection;
        lensColor += vec3(.022) * topLight;

        // Keep the optical effect subtle
        color = mix(color, lensColor, coverage);
      }

      outColor = vec4(color, 1.0);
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
    clockTime: gl.getUniformLocation(program, "clockTime"),
    refraction: gl.getUniformLocation(program, "refraction"),
    panelCount: gl.getUniformLocation(program, "panelCount"),
    panels: gl.getUniformLocation(program, "panels[0]"),
    midnight: gl.getUniformLocation(program, "midnight")
  };

  let refraction = .72;
  let midnight = 0;

  const startTime = performance.now();

  window.addEventListener("comet:glass-power", event => {
    refraction = Math.max(0, Math.min(1, Number(event.detail) || 0));
  });

  window.addEventListener("comet:wallpaper", event => {
    midnight = event.detail === "midnight" ? 1 : 0;
  });

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    const width = Math.round(innerWidth * dpr);
    const height = Math.round(innerHeight * dpr);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;

      gl.viewport(0, 0, width, height);
    }
  }

  function draw() {
    resize();

    gl.useProgram(program);

    const rects = [
      ...document.querySelectorAll(".glass-panel, .glass-card")
    ]
      .map(element => element.getBoundingClientRect())
      .filter(box =>
        box.width > 2 &&
        box.height > 2 &&
        box.right > 0 &&
        box.bottom > 0 &&
        box.left < innerWidth &&
        box.top < innerHeight
      )
      .slice(0, 32)
      .map(box => [
        box.left / innerWidth,
        1 - box.bottom / innerHeight,
        box.width / innerWidth,
        box.height / innerHeight
      ]);

    const packed = new Float32Array(32 * 4);

    rects.forEach((rect, index) => {
      packed.set(rect, index * 4);
    });

    gl.uniform2f(
      uniforms.resolution,
      canvas.width,
      canvas.height
    );

    gl.uniform1f(
      uniforms.clockTime,
      (performance.now() - startTime) / 1000
    );

    gl.uniform1f(uniforms.refraction, refraction);
    gl.uniform1i(uniforms.panelCount, rects.length);
    gl.uniform4fv(uniforms.panels, packed);
    gl.uniform1i(uniforms.midnight, midnight);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    requestAnimationFrame(draw);
  }

  draw();
})();
