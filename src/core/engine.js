(function () {
  'use strict';

  const NT = window.NT = window.NT || {};
  const M = NT.Math;
  const {
    Vec3, clamp, randRange, mat4, mat4Multiply, mat4Perspective, mat4LookAt,
    mat4FromTransform, mat3NormalFromMat4, cameraBasis, colorHex
  } = M;

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader) || 'Erreur de compilation shader';
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }

  function createProgram(gl, vertexSource, fragmentSource) {
    const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program) || 'Erreur de liaison shader';
      gl.deleteProgram(program);
      throw new Error(message);
    }
    return program;
  }

  class Transform {
    constructor(position = new Vec3(), rotation = new Vec3(), scale = new Vec3(1, 1, 1)) {
      this.position = position;
      this.rotation = rotation;
      this.scale = scale;
      this.matrix = mat4();
    }
    updateMatrix() { mat4FromTransform(this.matrix, this.position, this.rotation, this.scale); return this.matrix; }
    set(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      this.position.set(x, y, z); this.rotation.set(rx, ry, rz); this.scale.set(sx, sy, sz); return this;
    }
  }

  class Material {
    constructor(options = {}) {
      this.color = options.color instanceof Float32Array ? options.color : colorHex(options.color ?? 0xffffff);
      this.emissive = options.emissive instanceof Float32Array ? options.emissive : colorHex(options.emissive ?? 0x000000).subarray(0, 3);
      this.pattern = options.pattern ?? 0;
      this.metallic = options.metallic ?? 0.25;
      this.translucency = clamp(options.translucency ?? 0,0,1);
      this.alpha = options.alpha ?? this.color[3] ?? 1;
      this.doubleSided = Boolean(options.doubleSided);
      this.additive = Boolean(options.additive);
      this.depthWrite = options.depthWrite !== false;
      this.pulse = options.pulse ?? 0;
    }
    clone(overrides = {}) {
      return new Material({
        color: overrides.color ?? new Float32Array(this.color),
        emissive: overrides.emissive ?? new Float32Array(this.emissive),
        pattern: overrides.pattern ?? this.pattern,
        metallic: overrides.metallic ?? this.metallic,
        translucency: overrides.translucency ?? this.translucency,
        alpha: overrides.alpha ?? this.alpha,
        doubleSided: overrides.doubleSided ?? this.doubleSided,
        additive: overrides.additive ?? this.additive,
        depthWrite: overrides.depthWrite ?? this.depthWrite,
        pulse: overrides.pulse ?? this.pulse,
      });
    }
  }

  class Mesh {
    constructor(gl, vertices, indices, name = 'mesh', keepSource = true, weights = null) {
      this.gl = gl;
      this.name = name;
      if (keepSource) {
        this.vertices = vertices;
        this.indices = indices;
      }
      this.count = indices.length;
      this.indexType = indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      this.vao = gl.createVertexArray();
      this.vbo = gl.createBuffer();
      this.ibo = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      const stride = 8 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 6 * 4);
      if (weights) {
        this.weightBuffer = gl.createBuffer();
        this.bindWeights();
        gl.bufferData(gl.ARRAY_BUFFER, weights, gl.STATIC_DRAW);
      }
      gl.bindVertexArray(null);
      this.triangles = Math.floor(indices.length / 3);
    }
    bindWeights() {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER,this.weightBuffer);
      gl.enableVertexAttribArray(10);
      gl.vertexAttribPointer(10,1,gl.UNSIGNED_BYTE,true,1,0);
    }
    static merge(gl, parts) {
      const length = parts.reduce((sum, p) => sum + p.mesh.vertices.length, 0);
      const vertices = new Float32Array(length);
      const Index = length / 8 > 65535 ? Uint32Array : Uint16Array;
      const indices = new Index(parts.reduce((sum, p) => sum + p.mesh.count, 0));
      const n = new Float32Array(9);
      let offset = 0, index = 0;
      for (const { mesh, matrix:m } of parts) {
        const base = offset / 8;
        const v = mesh.vertices;
        mat3NormalFromMat4(n, m);
        for (let i = 0; i < v.length; i += 8, offset += 8) {
          // Même passage dans le repère monde que le vertex shader, une fois par secteur.
          for (let j = 0; j < 3; j++) {
            vertices[offset+j] = m[j]*v[i] + m[j+4]*v[i+1] + m[j+8]*v[i+2] + m[j+12];
            vertices[offset+3+j] = n[j]*v[i+3] + n[j+3]*v[i+4] + n[j+6]*v[i+5];
          }
          vertices[offset+6] = v[i+6];
          vertices[offset+7] = v[i+7];
        }
        for (const local of mesh.indices) indices[index++] = base + local;
      }
      return new Mesh(gl, vertices, indices, 'arena-batch', false);
    }
    dispose() {
      const gl = this.gl;
      gl.deleteBuffer(this.vbo); gl.deleteBuffer(this.ibo); gl.deleteVertexArray(this.vao);
      if (this.weightBuffer) gl.deleteBuffer(this.weightBuffer);
      if (this.actorBatch) {
        gl.deleteBuffer(this.actorBatch.buffer);
        gl.deleteVertexArray(this.actorBatch.vao);
        this.actorBatch = null;
      }
    }
  }

  function pushFace(vertices, indices, corners, normal) {
    const base = vertices.length / 8;
    const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 0; i < 4; i++) {
      const c = corners[i], uv = uvs[i];
      vertices.push(c[0], c[1], c[2], normal[0], normal[1], normal[2], uv[0], uv[1]);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const Geometry = {
    cube() {
      const v = [], i = [];
      pushFace(v, i, [[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]], [0,0,1]);
      pushFace(v, i, [[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]], [0,0,-1]);
      pushFace(v, i, [[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]], [-1,0,0]);
      pushFace(v, i, [[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]], [1,0,0]);
      pushFace(v, i, [[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]], [0,1,0]);
      pushFace(v, i, [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]], [0,-1,0]);
      return { vertices: new Float32Array(v), indices: new Uint16Array(i) };
    },
    plane() {
      const v = new Float32Array([
        -.5,0,-.5, 0,1,0, 0,0,
         .5,0,-.5, 0,1,0, 1,0,
         .5,0, .5, 0,1,0, 1,1,
        -.5,0, .5, 0,1,0, 0,1,
      ]);
      return { vertices: v, indices: new Uint16Array([0,2,1,0,3,2]) };
    },
    cylinder(segments = 10, topRadius = .5, bottomRadius = .5, cap = true) {
      const v = [], i = [];
      for (let s = 0; s <= segments; s++) {
        const a = s / segments * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const slope = bottomRadius - topRadius;
        const nx = ca, ny = slope, nz = sa;
        const nl = Math.hypot(nx, ny, nz);
        v.push(ca * bottomRadius, -.5, sa * bottomRadius, nx/nl, ny/nl, nz/nl, s/segments, 0);
        v.push(ca * topRadius, .5, sa * topRadius, nx/nl, ny/nl, nz/nl, s/segments, 1);
      }
      for (let s = 0; s < segments; s++) {
        const base = s * 2;
        i.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
      if (cap) {
        let center = v.length / 8;
        v.push(0,-.5,0, 0,-1,0, .5,.5);
        for (let s = 0; s <= segments; s++) {
          const a = s / segments * Math.PI * 2;
          v.push(Math.cos(a)*bottomRadius,-.5,Math.sin(a)*bottomRadius, 0,-1,0, (Math.cos(a)+1)/2,(Math.sin(a)+1)/2);
        }
        for (let s = 0; s < segments; s++) i.push(center, center+s+1, center+s+2);
        center = v.length / 8;
        v.push(0,.5,0, 0,1,0, .5,.5);
        for (let s = 0; s <= segments; s++) {
          const a = s / segments * Math.PI * 2;
          v.push(Math.cos(a)*topRadius,.5,Math.sin(a)*topRadius, 0,1,0, (Math.cos(a)+1)/2,(Math.sin(a)+1)/2);
        }
        for (let s = 0; s < segments; s++) i.push(center, center+s+2, center+s+1);
      }
      const Index = v.length / 8 > 65535 ? Uint32Array : Uint16Array;
      return { vertices: new Float32Array(v), indices: new Index(i) };
    },
    sphere(latitudes = 8, longitudes = 12) {
      const v = [], i = [];
      for (let lat = 0; lat <= latitudes; lat++) {
        const theta = lat / latitudes * Math.PI;
        const sy = Math.cos(theta), ring = Math.sin(theta);
        for (let lon = 0; lon <= longitudes; lon++) {
          const phi = lon / longitudes * Math.PI * 2;
          const x = ring * Math.cos(phi), z = ring * Math.sin(phi);
          v.push(x*.5, sy*.5, z*.5, x, sy, z, lon/longitudes, lat/latitudes);
        }
      }
      for (let lat = 0; lat < latitudes; lat++) {
        for (let lon = 0; lon < longitudes; lon++) {
          const a = lat * (longitudes + 1) + lon;
          const b = a + longitudes + 1;
          i.push(a,a+1,b,b,a+1,b+1);
        }
      }
      return { vertices: new Float32Array(v), indices: new Uint16Array(i) };
    },
    torus(majorSegments = 16, minorSegments = 6, majorRadius = .38, minorRadius = .12) {
      const v = [], i = [];
      for (let a = 0; a <= majorSegments; a++) {
        const u = a / majorSegments * Math.PI * 2;
        const cu = Math.cos(u), su = Math.sin(u);
        for (let b = 0; b <= minorSegments; b++) {
          const w = b / minorSegments * Math.PI * 2;
          const cw = Math.cos(w), sw = Math.sin(w);
          const r = majorRadius + minorRadius * cw;
          const x = r * cu, y = minorRadius * sw, z = r * su;
          const nx = cw * cu, ny = sw, nz = cw * su;
          v.push(x,y,z,nx,ny,nz,a/majorSegments,b/minorSegments);
        }
      }
      const row = minorSegments + 1;
      for (let a = 0; a < majorSegments; a++) {
        for (let b = 0; b < minorSegments; b++) {
          const p = a * row + b, q = (a + 1) * row + b;
          i.push(p,p+1,q,q,p+1,q+1);
        }
      }
      return { vertices: new Float32Array(v), indices: new Uint16Array(i) };
    },
    prism() {
      const v = [], i = [];
      const points = [[-.5,-.5],[.5,-.5],[0,.5]];
      for (let face = 0; face < 2; face++) {
        const z = face ? .5 : -.5, nz = face ? 1 : -1;
        const base = v.length / 8;
        for (const p of points) v.push(p[0],p[1],z,0,0,nz,p[0]+.5,p[1]+.5);
        if (face) i.push(base,base+1,base+2); else i.push(base,base+2,base+1);
      }
      for (let e = 0; e < 3; e++) {
        const a = points[e], b = points[(e+1)%3];
        const dx=b[0]-a[0], dy=b[1]-a[1], len=Math.hypot(dx,dy), nx=dy/len, ny=-dx/len;
        const base=v.length/8;
        v.push(a[0],a[1],-.5,nx,ny,0,0,0,b[0],b[1],-.5,nx,ny,0,1,0,b[0],b[1],.5,nx,ny,0,1,1,a[0],a[1],.5,nx,ny,0,0,1);
        i.push(base,base+1,base+2,base,base+2,base+3);
      }
      return { vertices:new Float32Array(v), indices:new Uint16Array(i) };
    }
  };

  const MAIN_VERTEX = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPosition;
    layout(location=1) in vec3 aNormal;
    layout(location=2) in vec2 aUv;
    layout(location=3) in mat4 iModel;
    layout(location=7) in vec4 iColor;
    layout(location=8) in vec4 iGlow;
    layout(location=9) in vec3 iSurface;
    layout(location=10) in float aWeight;
    layout(location=11) in mat4 iJoint;
    uniform mat4 uJoint;
    uniform mat4 uViewProj;
    uniform mat4 uModel;
    uniform mat3 uNormalMatrix;
    uniform bool uInstanced;
    uniform vec4 uColor;
    uniform vec3 uEmissive;
    uniform float uPattern, uMetallic, uPulse, uTranslucency;
    uniform mat4 uLightClip;
    out vec4 vLightClip;
    flat out vec4 vColor, vGlow;
    flat out vec3 vSurface;
    out vec3 vWorldPosition;
    out vec3 vNormal;
    out vec2 vUv;
    void main() {
      mat4 model = uInstanced ? iModel : uModel;
      // Les VAO rigides ont un poids nul. Seuls les tissus proches ont un second os.
      if (aWeight > 0.) {
        mat4 joint = uInstanced ? iJoint : uJoint;
        model = model * (1. - aWeight) + joint * aWeight;
      }
      vColor = uInstanced ? iColor : uColor;
      vGlow = uInstanced ? iGlow : vec4(uEmissive,uPattern);
      vSurface = uInstanced ? iSurface : vec3(uMetallic,uPulse,uTranslucency);
      vec4 world = model * vec4(aPosition, 1.0);
      vWorldPosition = world.xyz;
      vLightClip = uLightClip * world;
      mat3 normal = uNormalMatrix;
      if (uInstanced || aWeight > 0.) {
        mat3 m = mat3(model);
        normal = mat3(cross(m[1],m[2]),cross(m[2],m[0]),cross(m[0],m[1]));
      }
      vNormal = normalize(normal * aNormal);
      vUv = aUv;
      gl_Position = uViewProj * world;
    }
  `;

  const MAIN_FRAGMENT = `#version 300 es
    precision highp float;
    in vec3 vWorldPosition;
    in vec3 vNormal;
    in vec2 vUv;
    flat in vec4 vColor, vGlow;
    flat in vec3 vSurface;
    #define uColor vColor
    #define uEmissive vGlow.rgb
    #define uPattern vGlow.a
    #define uMetallic vSurface.x
    #define uPulse vSurface.y
    uniform sampler2D uIron;
    uniform sampler2D uReceiver;
    uniform sampler2D uMembrane;
    uniform sampler2D uIvory;
    uniform bool uMasonry;
    uniform sampler2D uField;
    uniform sampler2D uContact;
    uniform float uTime;
    uniform vec3 uCameraPosition;
    uniform vec3 uFogColor;
    uniform vec2 uFogRange;
    uniform vec3 uAmbient;
    uniform vec3 uLightPositions[4];
    uniform vec3 uLightColors[4];
    uniform float uLightPowers[4];
    uniform int uShaftCount;
    uniform vec4 uShaftRect[4];
    uniform vec4 uShaft[4]; // x, z, hauteur, inverse du rayon
    uniform vec4 uSlope[4]; // inclinaison, position de l’œil dans la section
    uniform vec4 uDust[4]; // couleur diffusée, horloge du brouillard
    out vec4 outColor;

    uniform highp sampler2DShadow uGateMap;
    uniform bool uGateShadows;
    uniform float uHaze;
    in vec4 vLightClip;

    // Courbe filmique rationnelle. Le pied garde le détail des noirs et
    // l’épaule comprime les éclats métalliques avant la sortie écran.
    vec3 filmic(vec3 radiance) {
      vec3 x = max(radiance,vec3(0.));
      return x*(x+.34)/(x*(x+.84)+.46);
    }
    float gateVisibility() {
      if (!uGateShadows || vLightClip.w <= .4) return 1.;
      vec3 ndc = vLightClip.xyz / vLightClip.w;
      float border = max(abs(ndc.x), abs(ndc.y));
      if (border >= 1. || ndc.z >= 1.) return 1.;
      vec3 q = ndc*.5+.5;
      q.z -= .000035;
      // Comparaison de profondeur filtrée par les quatre texels voisins.
      float shadow = 1.-texture(uGateMap,q);
      return 1.-.78*shadow*(1.-smoothstep(.82,1.,border));
    }
    // Diffusion simple dans la poussière. L’épaisseur optique et la
    // contribution de la lampe s’arrêtent au premier fragment visible.
    vec3 atmosphere(vec3 color, vec3 ray, float depth, vec3 bounce, float ground) {
      float nearFog = uFogRange.x;
      float range = max(uFogRange.y-nearFog,1.);
      float path = max(0.,depth-nearFog)/range;
      float density = .62+.38*ground;
      float tau = 4.*path*path + uHaze*density*max(0.,depth-2.)*.0065;
      float transmission = exp(-tau);
      if (uHaze==0.) return mix(uFogColor+.13*bounce,color,transmission);
      vec3 gate = uLightPositions[1]-uCameraPosition;
      float projection = dot(ray,gate);
      vec3 offset = gate - ray*clamp(projection,0.,depth);
      float mu = clamp(projection*inversesqrt(max(.01,dot(gate,gate))),-1.,1.);
      // Henyey-Greenstein, g=0,38. La phase privilégie le contre-jour.
      float h = 1.1444-.76*mu;
      float phase = .8556*inversesqrt(h)/h;
      float source = uLightPowers[1]*.015*phase/(1.+.12*dot(offset,offset));
      vec3 dust = uFogColor + .13*bounce + uHaze*vec3(.035,.044,.055)*density;
      return mix(dust,color,transmission) +
             uHaze*uLightColors[1]*source*smoothstep(1.,9.,depth);
    }

    // Projection à l'échelle du monde pour les grandes faces du bâti.
    vec2 wallUV(vec3 n) {
      return abs(n.y) > .5 ? vWorldPosition.xz :
             abs(n.x) > .5 ? vWorldPosition.zy : vWorldPosition.xy;
    }

    // Gradient de la hauteur estimée par l'albédo. Les deux dérivées sont
    // ramenées dans le plan tangent, même sur une face inclinée ou articulée.
    vec3 surfaceNormal(vec3 n, float height, float depth) {
      vec3 dx = dFdx(vWorldPosition), dy = dFdy(vWorldPosition);
      vec3 a = cross(dy,n), b = cross(n,dx);
      float det = dot(dx,a);
      vec3 slope = (dFdx(height)*a + dFdy(height)*b)*depth;
      // Borner les reflets rasants et les triangles presque vus de profil.
      float k = max(max(abs(det),.000000001),2.1*length(slope));
      return normalize(n - sign(det)*slope/k);
    }

    // Intégrale de la densité parabolique dans un cylindre oblique.
    // On coupe la traversée au premier solide vu, même si l’œil est dans le faisceau.
    vec3 shaft(int i, vec3 ray, float depth) {
      vec4 rect = uShaftRect[i];
      if (any(greaterThan(abs(gl_FragCoord.xy-rect.xy),rect.zw))) return vec3(0.);
      vec4 lamp = uShaft[i];
      vec2 p = uSlope[i].zw;
      vec2 v = (ray.xz - ray.y * uSlope[i].xy) * lamp.w;
      float a = max(.000001, dot(v,v));
      float b = dot(p,v), c = dot(p,p)-1.;
      if ((b >= 0. && c >= 0.) || b*b <= a*c) return vec3(0.);
      // Sur le segment visible la distance décroît encore, mais le dernier
      // point reste à l'extérieur du rayon. Le faisceau est derrière le mur.
      float slopeAtEnd = b + depth*a;
      if (slopeAtEnd <= 0. && c + depth*(b+slopeAtEnd) >= 0.) return vec3(0.);
      float middle = -b/a;
      vec2 nearest = p + middle*v;
      float density = max(0.,1. - dot(nearest, nearest));
      float radius = sqrt(density/a);
      float lo = max(0.,middle-radius), hi = min(depth,middle+radius);
      if (ray.y > .00001) hi = min(hi,(lamp.z-uCameraPosition.y)/ray.y);
      else if (ray.y < -.00001) lo = max(lo,(lamp.z-uCameraPosition.y)/ray.y);
      else if (uCameraPosition.y >= lamp.z) return vec3(0.);
      if (ray.y < -.00001) hi = min(hi,(-1.-uCameraPosition.y)/ray.y);
      if (hi <= lo) return vec3(0.);
      float lengthInFog = hi-lo;
      float t = .5*(hi+lo);
      float height = clamp((uCameraPosition.y+t*ray.y)/lamp.z,0.,1.);
      float integrated = lengthInFog*(density-a*((t-middle)*(t-middle)+lengthInFog*lengthInFog/12.));
      float slit = nearest.x*16.+nearest.y*9.;
      float motes = sin(17.*height+slit*.27+uDust[i].a);
      float ribs = .84+.13*sin(slit+motes*.33)+.06*motes;
      float power = (.36+height*height*1.65) * (1.-smoothstep(.88,1.,height));
      return uDust[i].rgb * min(integrated,4.) * ribs * power;
    }
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 eye = uCameraPosition - vWorldPosition;
      float distanceToCamera = length(eye);
      vec3 viewDir = eye / max(distanceToCamera,.0001);
      // L’iris vit dans le plan du disque et reste visible depuis les deux faces.
      if (uPattern == 7.0) {
        vec2 p = (vUv-.5)*2.;
        float radius = length(p);
        float angle = atan(p.y,p.x+.00001);
        float distortion = texture(uReceiver, vUv*1.6 + vec2(0.,uTime*.023)).g-.5;
        float filament = sin(17.*angle + 12.*radius + 7.*distortion - uTime*.6);
        float lens = radius + .035*filament + .09*distortion;
        float slit = length(p*vec2(4.6,1.35));
        float corona = .15/(.15+abs(lens-.54)*3.);
        float rays = .5+.5*filament;
        vec3 light = normalize(uEmissive+.001)*(.5+corona*1.75+rays*.65);
        light += vec3(.96,.65,.42)*pow(rays,6.)*corona;
        float intensity = (1.-.86*smoothstep(.72,.96,lens)) * (.44+rays*.37);
        outColor = vec4(filmic(light),uColor.a*intensity*smoothstep(.39,.91,slit));
        return;
      }
      float thinness = 1.;
      vec3 albedo = uColor.rgb;
      float polish = 1.0;
      float emission = 1.;
      if (uPattern == 5.) {
        // Une plaque fait deux mètres. Le voile indépendant casse la symétrie
        // des joints sans déplacer les boulons ou les fentes des grilles.
        vec2 uv = wallUV(normal);
        vec3 tile = texture(uIron,uv*.25).rgb;
        float dust = textureLod(uReceiver,uv*.089+vec2(.31,.14),4.).g;
        float oxide = clamp((tile.r-tile.b)*3.,0.,1.);
        float cavity = smoothstep(.055,.34,tile.g);
        vec3 pigment = max(vec3(.055),tile*3.25-.35);
        albedo *= pigment*(.82+1.15*dust);
        albedo += vec3(.08,.021,.004)*oxide;
        normal = surfaceNormal(normal,tile.g,uMasonry ? .009 : .0065);
        polish = mix(.06,(.22+tile.g*1.55)*(1.-.72*oxide),cavity);
        if (uMasonry) polish *= .28;
        emission = .18+.7*cavity;
      } else if (uPattern == 1. || uPattern == 6. || uPattern == 8.) {
        // Les passerelles de 50 m gardent le même grain que les petits rails.
        // Les armes et les ennemis gardent leurs propres coordonnées en mouvement.
        bool fixedSteel = uPattern == 1. && uMetallic > .2;
        vec3 steel = texture(uReceiver,fixedSteel ? wallUV(normal)*.52 : vUv).rgb;
        float grain = clamp((steel.g-.17)*3.1,.05,1.);
        // Un peu d'acier nu apparaît au bord des pièces usinées.
        vec2 border = min(vUv,1.-vUv);
        float edgeWear = 1.-smoothstep(.0,.034,min(border.x,border.y));
        float bare = fixedSteel ? 0. : edgeWear*(.24+grain)*uMetallic;
        albedo *= max(vec3(.16),steel*3.45-.17);
        albedo += vec3(.26,.25,.24)*bare;
        polish = .23+grain*.87+bare*.45;
        emission = .46+grain*.68;
        normal = surfaceNormal(normal,steel.g,uPattern == 6. ? .00074 : .007);
      } else if (uPattern == 9.) {
        // Les pores et les fissures du masque restent mats dans les reflets.
        vec3 bone = texture(uIvory,vec2(vUv.x*2.+.42,vUv.y)).rgb;
        float mineral = smoothstep(.3,.88,bone.g);
        albedo *= max(vec3(.09),bone*vec3(1.73,1.93,2.1)-.37);
        polish = .08+.31*mineral;
        emission = .33+mineral*.73;
        normal = surfaceNormal(normal,bone.g,.0024);
      } else if (uPattern == 2.) {
        // Les coordonnées suivent les articulations. La couture du cylindre
        // rejoint les mêmes texels aux deux extrémités, en répétition miroir.
        vec3 tissue = texture(uMembrane,vec2(vUv.x*2.+.35,vUv.y)).rgb;
        float fibre = dot(tissue,vec3(.5,.4,.1));
        float ridge = smoothstep(.16,.53,fibre);
        albedo *= mix(vec3(.35,.18,.13),vec3(1.47,1.54,1.42),ridge);
        albedo.gb += vec2(.15,.115)*smoothstep(.26,.58,tissue.g);
        thinness = .34+.66*ridge;
        polish = .44+ridge*1.42;
        emission = .4+.66*ridge;
        normal = surfaceNormal(normal,fibre,.004);
      } else if (uPattern > 2.5 && uPattern < 3.5) {
        float rune = smoothstep(.78, .98, abs(sin(vWorldPosition.x * 5.0) * sin(vWorldPosition.z * 5.0)));
        albedo += rune * uEmissive * (.25 + .25 * sin(uTime * 2.4));
      } else if (uPattern > 3.5) {
        float band = .65 + .35 * sin((vWorldPosition.y + vWorldPosition.x) * 13.0 + uTime * 4.0);
        albedo *= band;
      }
      // Champ indirect du secteur. Les contacts suivent les créatures au sol.
      vec2 uvField = vWorldPosition.xz / 72.0 + .5;
      vec4 field = texture(uField,uvField);
      float ground = 1.0-smoothstep(.04,1.35,vWorldPosition.y);
      float contact = 1.0;
      if (uPattern == 5.0 && vWorldPosition.y < .05 && normal.y > .7)
        contact -= .78 * texture(uContact,uvField).r;
      float occlusion = mix(1.0,field.a,ground)*contact;
      vec3 bounce = field.rgb * smoothstep(.015,.09,uAmbient.r);
      vec3 sky = vec3(.12,.17,.22) * (.5+.5*normal.y);
      vec3 lighting = uAmbient + sky + bounce * (.65+.28*normal.y);
      vec3 specular = vec3(0.0);
      float wet = clamp(uMetallic*.74+polish*.23,0.,1.);
      float gloss = mix(14.,72.,wet);
      for (int index = 0; index < 4; index++) {
        if (uLightPowers[index] <= 0.0) continue;
        vec3 toLight = uLightPositions[index] - vWorldPosition;
        float distanceSq = max(dot(toLight, toLight), .03);
        vec3 lightDir = toLight * inversesqrt(distanceSq);
        float cosine = dot(normal, lightDir);
        float diffuse = max(cosine, 0.);
        float attenuation = uLightPowers[index] / (1.0 + distanceSq * .075);
        if (index == 1) attenuation *= gateVisibility();
        vec3 flux = uLightColors[index]*attenuation;
        vec3 response = vec3(diffuse);
        if (vSurface.z > 0.) {
          // Diffusion locale approchée par une enveloppe et une transmission
          // rouge. La densité des cicatrices freine la lumière traversante.
          float wrap = max(0.,(cosine+.4)/1.4);
          float back = max(0.,dot(-lightDir,viewDir));
          float through = back*back*(1.-diffuse);
          response += vSurface.z*thinness*vec3(1.,.32,.19)*(.6*(wrap-diffuse)+.29*through);
        }
        lighting += flux * response;
        vec3 halfDir = normalize(lightDir + viewDir);
        float align = max(dot(normal,halfDir),0.);
        specular += flux * pow(align,gloss);
      }
      float rim = 1.0 - clamp(dot(normal, viewDir), 0.0, 1.0);
      rim *= rim*rim;
      float pulse = uPulse == 0. ? 1. : 1.0 + uPulse * (.35 + .25 * sin(uTime * 3.0 + vWorldPosition.y * 2.0));
      vec3 edge = vec3(.18,.29,.36) + bounce * .7;
      vec3 color = (albedo * lighting + specular * polish * mix(.05,.29,wet) + edge * rim * (.18+.52*wet)) * occlusion;
      color += uEmissive * (pulse*emission);
      if (uPattern == 6.0) color += albedo * .33;
      color = atmosphere(color,-viewDir,distanceToCamera,bounce,ground);
      if (uColor.a >= .995 && distanceToCamera > 1.) {
        vec3 scatter = vec3(0.);
        for (int i=0; i<uShaftCount; i++) scatter += shaft(i,-viewDir,distanceToCamera);
        color += scatter * smoothstep(1.,3.,distanceToCamera);
      }
      outColor = vec4(filmic(color), uColor.a);
    }
  `;

  const PARTICLE_VERTEX = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPosition;
    layout(location=1) in vec4 aColor;
    layout(location=2) in float aSize;
    uniform mat4 uViewProj;
    uniform vec3 uCameraPosition;
    out vec4 vColor;
    void main() {
      vec4 clip = uViewProj * vec4(aPosition, 1.0);
      gl_Position = clip;
      float d = max(distance(aPosition, uCameraPosition), .25);
      gl_PointSize = clamp(aSize * 120.0 / d, 1.0, 72.0);
      vColor = aColor;
    }
  `;

  const PARTICLE_FRAGMENT = `#version 300 es
    precision highp float;
    in vec4 vColor;
    out vec4 outColor;
    void main() {
      vec2 p = gl_PointCoord * 2.0 - 1.0;
      float d = dot(p,p);
      if (d > 1.0) discard;
      float alpha = (1.0 - smoothstep(.18, 1.0, d)) * vColor.a;
      outColor = vec4(vColor.rgb, alpha);
    }
  `;

  class Camera {
    constructor() {
      this.position = new Vec3(0, 1.72, 8);
      this.yaw = 0;
      this.pitch = 0;
      this.fov = 82;
      this.near = .04;
      this.far = 130;
      this.forward = new Vec3(0, 0, -1);
      this.right = new Vec3(1, 0, 0);
      this.up = new Vec3(0, 1, 0);
      this.view = mat4();
      this.projection = mat4();
      this.viewProjection = mat4();
      this.target = new Vec3();
      this.eye = new Vec3();
      this.shake = new Vec3();
      this.roll = 0;
    }
    update(aspect) {
      cameraBasis(this.yaw, this.pitch, this.forward, this.right, this.up);
      this.target.copy(this.position).add(this.forward);
      const eye = this.eye.copy(this.position).add(this.shake);
      const target = _cameraTarget.copy(eye).add(this.forward);
      mat4LookAt(this.view, eye, target, this.up);
      mat4Perspective(this.projection, this.fov * Math.PI / 180, aspect, this.near, this.far);
      mat4Multiply(this.viewProjection, this.projection, this.view);
      this.frustumX = Math.hypot(1, this.projection[0]);
      this.frustumY = Math.hypot(1, this.projection[5]);
    }
    // Une sphère qui touche un bord du champ reste dessinée en entier.
    seesSphere(position, radius) {
      const m = this.view, { x, y, z } = position;
      const depth = -(m[2]*x + m[6]*y + m[10]*z + m[14]);
      if (depth + radius < this.near || depth - radius > this.far) return false;
      const side = m[0]*x + m[4]*y + m[8]*z + m[12];
      const up = m[1]*x + m[5]*y + m[9]*z + m[13];
      return Math.abs(side * this.projection[0]) <= depth + radius * this.frustumX &&
             Math.abs(up * this.projection[5]) <= depth + radius * this.frustumY;
    }
  }

  // Geometry is immutable. A separate VAO keeps instance divisors out of single draws.
  class ActorBatch {
    constructor(gl, mesh) {
      this.mesh = mesh;
      this.count = this.capacity = 0;
      this.stride = mesh.weightBuffer ? 43 : 27;
      this.data = new Float32Array(this.stride * 16);
      this.vao = gl.createVertexArray();
      this.buffer = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      for (const [location,size,offset] of [[0,3,0],[1,3,3],[2,2,6]]) {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location,size,gl.FLOAT,false,32,offset*4);
      }
      if (mesh.weightBuffer) mesh.bindWeights();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      for (let i=0; i<7; i++) {
        gl.enableVertexAttribArray(i+3);
        gl.vertexAttribPointer(i+3,i===6 ? 3 : 4,gl.FLOAT,false,this.stride*4,i*16);
        gl.vertexAttribDivisor(i+3,1);
      }
      if (mesh.weightBuffer) for (let i=0; i<4; i++) {
        gl.enableVertexAttribArray(i+11);
        gl.vertexAttribPointer(i+11,4,gl.FLOAT,false,this.stride*4,108+i*16);
        gl.vertexAttribDivisor(i+11,1);
      }
    }
    append(model, material, joint) {
      const i = this.count++ * this.stride;
      if (i >= this.data.length) {
        const larger = new Float32Array(i*2);
        larger.set(this.data);
        this.data = larger;
      }
      const d = this.data;
      d.set(model,i);
      d.set(material.color,i+16);
      d[i+19] = material.alpha;
      d.set(material.emissive,i+20);
      d[i+23] = material.pattern;
      d[i+24] = material.metallic;
      d[i+25] = material.pulse;
      d[i+26] = material.translucency;
      if (this.mesh.weightBuffer) d.set(joint || model,i+27);
    }
    flush(gl) {
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
      if (this.data.byteLength !== this.capacity) {
        this.capacity = this.data.byteLength;
        gl.bufferData(gl.ARRAY_BUFFER,this.capacity,gl.STREAM_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER,0,this.data,0,this.count*this.stride);
      gl.drawElementsInstanced(gl.TRIANGLES,this.mesh.count,this.mesh.indexType,0,this.count);
      this.count = 0;
    }
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext('webgl2', {
        // Autoriser la présentation basse latence du canevas opaque si disponible.
        desynchronized: true,
        alpha: false, antialias: false, depth: true, stencil: false,
        powerPreference: 'high-performance', preserveDrawingBuffer: false
      });
      if (!this.gl) throw new Error('WebGL2 indisponible');
      const gl = this.gl;
      this.program = createProgram(gl, MAIN_VERTEX, MAIN_FRAGMENT);
      this.particleProgram = createProgram(gl, PARTICLE_VERTEX, PARTICLE_FRAGMENT);
      this.uniforms = {};
      for (const name of ['uShaftRect','uLightClip','uGateShadows','uHaze','uTranslucency','uShaftCount','uShaft','uSlope','uDust','uInstanced','uViewProj','uModel','uJoint','uNormalMatrix','uColor','uEmissive','uPattern','uMetallic','uPulse','uTime','uCameraPosition','uFogColor','uFogRange','uAmbient','uLightPositions','uLightColors','uLightPowers']) {
        this.uniforms[name] = gl.getUniformLocation(this.program, name);
      }
      this.particleUniforms = {
        viewProjection: gl.getUniformLocation(this.particleProgram, 'uViewProj'),
        cameraPosition: gl.getUniformLocation(this.particleProgram, 'uCameraPosition')
      };
      this.renderScale = 1;
      this.maxPixelRatio = 1.75;
      this.clearColor = new Float32Array([.015,.01,.013,1]);
      this.fogColor = new Float32Array([.025,.012,.017]);
      this.fogRange = new Float32Array([28, 72]);
      this.ambient = new Float32Array([.095,.07,.08]);
      this.lightPositions = new Float32Array(12);
      this.lightColors = new Float32Array(12);
      this.lightPowers = new Float32Array([1,1,1,1]);
      this.shaftRects = new Float32Array(16);
      this.shafts = new Float32Array(16);
      this.slopes = new Float32Array(16);
      this.dust = new Float32Array(16);
      this.shaftDetail = 1;
      this.shaftBudget = 0;
      this.normalMatrix = new Float32Array(9);
      this.currentMesh = null;
      this.drawCalls = 0;
      this.triangles = 0;
      this.time = 0;
      this.camera = null;
      this._initState();
      this._initIron();
      this._initFields();
      this._initGateShadow();
      // Mesurer le canevas après la mise en page, sans la forcer à chaque tir.
      if (typeof ResizeObserver === 'function') {
        this.viewportObserver = new ResizeObserver(entries => {
          const box = entries[0].contentRect;
          this.cssWidth = box.width;
          this.cssHeight = box.height;
        });
        this.viewportObserver.observe(canvas);
      }
      this.batches = [];
      this.overlays = [];
      this.meshes = this._createMeshes();
      this.defaultMaterial = new Material({ color: 0xffffff });
    }
    _initState() {
      const gl = this.gl;
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.frontFace(gl.CCW);
      gl.disable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearDepth(1);
    }
    _initIron() {
      const gl = this.gl;
      gl.useProgram(this.program);
      gl.uniform1i(gl.getUniformLocation(this.program, 'uIron'), 0);
      gl.uniform1i(gl.getUniformLocation(this.program, 'uReceiver'), 1);
      gl.uniform1i(gl.getUniformLocation(this.program, 'uMembrane'), 5);
      gl.uniform1i(gl.getUniformLocation(this.program, 'uIvory'), 6);
      this.masonryUniform = gl.getUniformLocation(this.program, 'uMasonry');
      this.anisotropy = gl.getExtension?.('EXT_texture_filter_anisotropic');
      this.ironTexture = gl.createTexture();
      this.receiverTexture = gl.createTexture();
      this._loadSurface('receiver', 1, this.receiverTexture);
      this.membraneTexture = gl.createTexture();
      this._loadSurface('membrane', 5, this.membraneTexture);
      this.ivoryTexture = gl.createTexture();
      this._loadSurface('ivory', 6, this.ivoryTexture);
      this.setSectorSurface('sanctum');
    }
    setSectorSurface(id) {
      const surface = id === 'nave' ? 'sutures' : id === 'ossuary' ? 'grate' : 'iron';
      if (this.sectorSurface === surface) return;
      this.sectorSurface = surface;
      this._loadSurface(surface, 0, this.ironTexture);
    }
    _loadSurface(name, unit, texture) {
      // Un seul revêtement de secteur résident, même après de nombreuses reprises.
      const gl = this.gl, flag = unit ? name+'Ready' : 'ironReady';
      this[flag] = false;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (!unit && this.anisotropy) {
        const ext=this.anisotropy;
        gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(2,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      }
      // Valeur moyenne de repli pendant le décodage, ou sans accès aux images.
      const grey = {ivory:180, membrane:87, receiver:95}[name] ?? 112;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([grey,grey,grey,255]));
      gl.activeTexture(gl.TEXTURE0);
      // Les images file: de Chrome sont opaques pour WebGL. L’édition autonome
      // fournit les mêmes octets en URL data. Le dossier brut garde le pixel neutre.
      const inline = window.location?.protocol === 'file:' ? NT.portableTextures?.[name] : null;
      if (window.location?.protocol === 'file:' && !inline) return;
      const image = new Image();
      image.onload = () => {
        if ((!unit && name !== this.sectorSurface) || gl.isContextLost() || !gl.isTexture(texture)) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE0);
        this[flag] = true;
      };
      image.src = inline || 'assets/' + name + '.webp';
    }
    _createMeshes() {
      const gl = this.gl;
      const build = (data, name) => new Mesh(gl, data.vertices, data.indices, name);
      return {
        cube: build(Geometry.cube(), 'cube'),
        plane: build(Geometry.plane(), 'plane'),
        cylinder6: build(Geometry.cylinder(6), 'cylinder6'),
        cylinder8: build(Geometry.cylinder(8), 'cylinder8'),
        cylinder12: build(Geometry.cylinder(12), 'cylinder12'),
        cone6: build(Geometry.cylinder(6, 0, .5), 'cone6'),
        cone8: build(Geometry.cylinder(8, 0, .5), 'cone8'),
        sphere6: build(Geometry.sphere(5, 7), 'sphere6'),
        sphere8: build(Geometry.sphere(7, 10), 'sphere8'),
        sphere12: build(Geometry.sphere(10, 16), 'sphere12'),
        torus: build(Geometry.torus(18, 7), 'torus'),
        torusLow: build(Geometry.torus(12, 5), 'torusLow'),
        fieldRing: build(Geometry.torus(48, 5, .496, .004), 'fieldRing'),
        prism: build(Geometry.prism(), 'prism')
      };
    }
    batchStatic(parts) {
      const draws = [], groups = new Map(), identity = mat4();
      const flush = () => {
        for (const [material, group] of groups) {
          if (group.length === 1) draws.push(group[0]);
          else draws.push({ mesh:Mesh.merge(this.gl, group), matrix:identity, material, batched:true });
        }
        groups.clear();
      };
      for (const part of parts) {
        const material = part.material;
        if (material.alpha < 1 || material.additive || !material.depthWrite) {
          // Aucun solide ne doit traverser une couche transparente lors du regroupement.
          flush();
          draws.push(part);
          continue;
        }
        if (!groups.has(material)) groups.set(material, []);
        groups.get(material).push(part);
      }
      flush();
      this.currentMesh = null;
      return draws;
    }
    // Mesurer seulement les périodes de jeu continu. Garder les menus nets
    // et ignorer la première image après une pause ou un changement d'onglet.
    adaptResolution(enabled, playing, elapsed) {
      if (!enabled || !playing || this.ceiling !== this.renderScale) {
        this.ceiling = this.renderScale;
        this.scaled = this.renderScale;
        this.sampleTime = this.sampleCount = this.fastWindows = 0;
        this.measuring = !!enabled && playing;
        return;
      }
      if (!this.measuring || !(elapsed > 0 && elapsed < 200)) {
        this.measuring = true;
        this.sampleTime = this.sampleCount = this.fastWindows = 0;
        return;
      }
      this.sampleTime += elapsed;
      this.sampleCount++;
      if (this.sampleTime < 1600 || this.sampleCount < 15) return;
      const frame = this.sampleTime / this.sampleCount;
      this.sampleTime = this.sampleCount = 0;
      // Une fenêtre lente suffit pour descendre, trois rapides pour remonter.
      this.fastWindows = frame < 17.6 ? this.fastWindows + 1 : 0;
      if (frame > 20) {
        this.scaled = Math.max(Math.min(.65, this.ceiling), this.scaled - (frame > 30 ? .15 : .08));
      } else if (this.fastWindows >= 3) {
        this.scaled = Math.min(this.ceiling, this.scaled + .06);
        this.fastWindows = 0;
      }
    }
    resize() {
      const scale = this.ceiling === this.renderScale ? this.scaled : this.renderScale;
      const dpr = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio) * scale;
      const width = Math.max(1, Math.round((this.cssWidth || this.canvas.clientWidth) * dpr));
      const height = Math.max(1, Math.round((this.cssHeight || this.canvas.clientHeight) * dpr));
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width; this.canvas.height = height;
      }
      this.gl.viewport(0, 0, width, height);
      return width / height;
    }
    _initFields() {
      const gl = this.gl;
      this.fields = new Map();
      this.contacts = new Uint8Array(144*144);
      for (const [unit,name] of [[2,'uField'],[3,'uContact']]) {
        gl.uniform1i(gl.getUniformLocation(this.program,name),unit);
        gl.activeTexture(gl.TEXTURE0+unit);
        gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        if (unit === 2) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
        else gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,144,144,0,gl.RED,gl.UNSIGNED_BYTE,this.contacts);
      }
      gl.activeTexture(gl.TEXTURE0);
    }
    _bakeField(arena) {
      // RGB = lumière indirecte, A = ombrage au pied des solides. 4 texels par mètre.
      const bytes = new Uint8ClampedArray(288*288*4);
      for (let i=3;i<bytes.length;i+=4) bytes[i] = 255;
      for (const {position:[x,y,z],color,power} of arena.lamps) {
        const rgb = colorHex(color);
        // Au-delà de 18 m la contribution est exactement nulle.
        const end = Math.min(288,Math.ceil((x+54)*4));
        for (let row=Math.max(0,Math.floor((z+18)*4)); row<Math.min(288,(z+54)*4); row++) {
          const dz = (row+.5)/4-36-z;
          for (let column=Math.max(0,Math.floor((x+18)*4)); column<end; column++) {
            const dx = (column+.5)/4-36-x;
            const falloff = Math.max(0,1/(1+.075*(dx*dx+dz*dz+y*y*.2))-.04);
            const intensity = power*148*falloff;
            const offset = (row*288+column)*4;
            for (let c=0;c<3;c++) bytes[offset+c] += rgb[c]*intensity;
          }
        }
      }
      for (const {min,max} of arena.colliders) {
        if (max.y < .4 || min.y > .3) continue;
        // Les pieds portent une pénombre étirée à l’opposé de la porte.
        const origin = arena.sector?.gate?.position || [0,4,-7];
        const awayX = (min.x+max.x)*.5-origin[0], awayZ = (min.z+max.z)*.5-origin[2];
        const factor = Math.min(4.5,max.y*1.35)/Math.max(1,Math.hypot(awayX,awayZ));
        const sx=awayX*factor, sz=awayZ*factor;
        for (let row=Math.max(0,Math.floor((min.z+34+Math.min(sz,0))*4));row<Math.min(288,(max.z+38+Math.max(sz,0))*4);row++) {
          const z = (row+.5)/4-36;
          for (let col=Math.max(0,Math.floor((min.x+34+Math.min(sx,0))*4));col<Math.min(288,(max.x+38+Math.max(sx,0))*4);col++) {
            const x = (col+.5)/4-36;
            const i = (row*288+col)*4+3;
            for (let k=0;k<=8;k++) {
              const u=x-sx*k/8, v=z-sz*k/8;
              const dx = Math.max(0,min.x-u,u-max.x), dz = Math.max(0,min.z-v,v-max.z);
              const shadow = (k===0?173:130-k*9)*Math.exp(-(dx*dx+dz*dz)*(k===0?2:24/(1+k)));
              bytes[i] = Math.min(bytes[i],255-shadow);
            }
          }
        }
      }
      return new Uint8Array(bytes.buffer);
    }
    _updateFields(arena,actors) {
      const gl = this.gl;
      const sector = arena.sector.id;
      if (sector !== this.litSector) {
        if (!this.fields.has(sector)) this.fields.set(sector,this._bakeField(arena));
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,288,288,0,gl.RGBA,gl.UNSIGNED_BYTE,this.fields.get(sector));
        this.litSector = sector;
      }
      const data = this.contacts;
      if (this.contactIdle && !actors.length) {
        gl.activeTexture(gl.TEXTURE0);
        return;
      }
      this.contactIdle = !actors.length;
      data.fill(0);
      for (const actor of actors) {
        if (!actor.alive || actor.spawnTimer > 0) continue;
        const x = (actor.position.x+36)*2-.5, z = (actor.position.z+36)*2-.5;
        const size = 1.4+actor.radius*2.7;
        const strength = actor.config.flying ? 95 : 250;
        for (let v=Math.max(0,Math.ceil(z-size)); v<=Math.min(143,z+size); v++) {
          for (let u=Math.max(0,Math.ceil(x-size)); u<=Math.min(143,x+size); u++) {
            const shade = Math.max(0,1-((u-x)**2+(v-z)**2)/(size*size));
            data[v*144+u] = Math.max(data[v*144+u],strength*shade*shade);
          }
        }
      }
      gl.activeTexture(gl.TEXTURE3);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,144,144,gl.RED,gl.UNSIGNED_BYTE,data);
      gl.activeTexture(gl.TEXTURE0);
    }
    // La lumière principale est fixe. Une carte pour le décor du secteur courant.
    _initGateShadow() {
      const gl = this.gl;
      const program = createProgram(gl, `#version 300 es
        layout(location=0) in vec3 position;
        uniform mat4 uLightClip, uModel;
        void main(){ gl_Position = uLightClip * uModel * vec4(position,1.); }`,
        `#version 300 es
        precision highp float;
        void main(){}`);
      this.shadow = {
        program, matrix:mat4(), texture:gl.createTexture(), buffer:gl.createFramebuffer(),
        light:gl.getUniformLocation(program,'uLightClip'), model:gl.getUniformLocation(program,'uModel'),
        size:0, builds:0, draws:0
      };
      gl.uniform1i(gl.getUniformLocation(this.program,'uGateMap'),4);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D,this.shadow.texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,1,1,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
    }
    _gateShadow(arena) {
      const s=this.shadow, gl=this.gl;
      s.draws=0;
      if (!arena?.staticDraws || arena.game?.settings?.gateShadows===false || s.failed) return false;
      // Le profil choisi fixe le budget, sans réallouer lors de l’adaptation en jeu.
      const size=this.renderScale < .8 ? 512 : 1024;
      if (s.geometry===arena.staticDraws && s.open===arena.shortcutOpen && s.size===size) return true;
      gl.bindFramebuffer(gl.FRAMEBUFFER,s.buffer);
      if (size!==s.size) {
        gl.activeTexture(gl.TEXTURE4);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
        gl.activeTexture(gl.TEXTURE0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,s.texture,0);
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) {
          s.failed=true;
          gl.bindFramebuffer(gl.FRAMEBUFFER,null);
          return false;
        }
        s.size=size;
      }
      const l=this.lightPositions, eye=new Vec3(l[3],l[4],l[5]);
      const view=mat4LookAt(mat4(),eye,new Vec3(0,1.25,2),new Vec3(0,1,0));
      mat4Multiply(s.matrix,mat4Perspective(mat4(),Math.PI*.65,1,.4,80),view);
      gl.viewport(0,0,size,size);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(s.program);
      gl.uniformMatrix4fv(s.light,false,s.matrix);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.6,3);
      const cast=part=>{
        const m=part.material;
        if (!m.depthWrite || m.alpha<.995 || m.additive || m.pattern===3 || m.pattern===7) return;
        gl.bindVertexArray(part.mesh.vao);
        gl.uniformMatrix4fv(s.model,false,part.matrix||part.transform.updateMatrix());
        gl.drawElements(gl.TRIANGLES,part.mesh.count,part.mesh.indexType,0);
        s.draws++;
      };
      for (const part of arena.staticDraws) cast(part);
      for (const door of arena.dynamicParts) {
        if (door.tag!=='shortcut') continue;
        door.update(door);
        cast(door);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,this.canvas.width,this.canvas.height);
      s.geometry=arena.staticDraws;
      s.open=arena.shortcutOpen;
      s.builds++;
      return true;
    }
    _boundShaft(m,j) {
      // Projeter les huit coins du prisme oblique une fois par lampe.
      // Si le prisme coupe le plan de l’œil, garder tout l’écran par sécurité.
      const w=this.canvas.width, h=this.canvas.height, r=this.shaftRects;
      const radius=1/this.shafts[j+3], top=this.shafts[j+2];
      let left=w,right=0,bottom=h,upper=0;
      for(let i=0;i<8;i++){
        const drop=i&4 ? top+1 : 0, y=top-drop;
        const x=this.shafts[j]-drop*this.slopes[j]+(i&1 ? radius : -radius);
        const z=this.shafts[j+1]-drop*this.slopes[j+1]+(i&2 ? radius : -radius);
        const depth=m[3]*x+m[7]*y+m[11]*z+m[15];
        if(depth<=0){left=bottom=0;right=w;upper=h;break;}
        const px=.5*w*(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/depth);
        const py=.5*h*(1+(m[1]*x+m[5]*y+m[9]*z+m[13])/depth);
        left=Math.min(left,px);right=Math.max(right,px);
        bottom=Math.min(bottom,py);upper=Math.max(upper,py);
      }
      r[j]=(left+right)*.5;r[j+1]=(bottom+upper)*.5;
      r[j+2]=(right-left)*.5+1;r[j+3]=(upper-bottom)*.5+1;
    }
    _lightShafts(arena, camera, time) {
      const game = arena?.game, settings = game?.settings;
      if (!arena || settings?.volumetricLight === false) return 0;
      // Réserver deux faisceaux à l'action, fondre les deux autres sous charge
      // prolongée. La pause à 10 Hz ne doit pas réduire la qualité du jeu.
      const dt = game?.lastFrame - game?.lastRender;
      if (game?.state === 'playing' && dt > 0 && dt < 250) {
        this.shaftBudget = clamp(this.shaftBudget + (dt>24 ? dt : dt<19 ? -dt*.55 : 0),0,1800);
        if (this.shaftBudget >= 1800) this.shaftDetail = Math.max(0,this.shaftDetail-.04);
        if (this.shaftBudget <= 0) this.shaftDetail = Math.min(1,this.shaftDetail+.02);
      }
      if (this.lampSource !== arena.lamps) {
        this.lampSource = arena.lamps;
        // Réserver les faisceaux aux lanternes hautes visibles depuis l'entrée.
        const entry = arena.sector.startPosition?.[2] || 0;
        const score = l=>l.power + .28*l.position[1] - .025*Math.abs(l.position[2]-5)
          - (entry && Math.sign(entry)*(entry-l.position[2])<4 ? 1.5 : 0);
        const sorted = arena.lamps.filter(l=>l.position[1]>2 && l.power>0)
          .sort((a,b)=>score(b)-score(a));
        const opposite = sorted.findIndex(l=>l.position[0]*sorted[0].position[0]<0);
        if (opposite>1) sorted.splice(1,0,sorted.splice(opposite,1)[0]);
        this.shaftLamps = sorted.slice(0,4);
      }
      const slope = this.slopes, {x,y,z} = camera.eye;
      const calm = settings?.reducedMotion || settings?.reducedFlashes;
      const level = (settings?.reducedFlashes ? .5 : 1) * (game?.currentModifier?.id === 'blackout' ? .12 : 1);
      const count = Math.min(this.shaftLamps.length,this.shaftDetail>0 ? 4 : 2);
      for (let i=0;i<count;i++) {
        const {position:[lx,h,lz],color,power} = this.shaftLamps[i], j=i*4;
        const inv = 1/(.92+h*.21);
        this.shafts[j]=lx; this.shafts[j+1]=lz; this.shafts[j+2]=h; this.shafts[j+3]=inv;
        const sx = slope[j] = Math.sign(lx)*Math.min(.77,Math.abs(lx)*.095);
        const sz = slope[j+1] = -.28;
        slope[j+2]=(x-lx-sx*(y-h))*inv;
        slope[j+3]=(z-lz-sz*(y-h))*inv;
        const strength = level * (i<2 ? 1 : this.shaftDetail) * power * .046 / 255;
        this.dust[j]=(color>>16)*strength;
        this.dust[j+1]=((color>>8)&255)*strength;
        this.dust[j+2]=(color&255)*strength;
        this.dust[j+3]=calm ? 0 : time*.47;
      }
      return count;
    }
    begin(camera, time, arena, actors) {
      if (arena) this._updateFields(arena,actors);
      const gl = this.gl;
      this.time = time;
      this.camera = camera;
      const aspect = this.resize();
      camera.update(aspect);
      const gateShadows = this._gateShadow(arena);
      gl.clearColor(this.clearColor[0], this.clearColor[1], this.clearColor[2], this.clearColor[3]);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.program);
      gl.uniformMatrix4fv(this.uniforms.uViewProj, false, camera.viewProjection);
      gl.uniform1i(this.uniforms.uGateShadows,gateShadows ? 1 : 0);
      gl.uniform1i(this.masonryUniform,this.sectorSurface === 'sutures' ? 1 : 0);
      if (gateShadows) gl.uniformMatrix4fv(this.uniforms.uLightClip,false,this.shadow.matrix);
      const settings=arena?.game?.settings;
      const haze=arena?.game?.currentModifier?.id==='blackout' ? .16 : settings?.reducedFlashes ? .5 : 1;
      gl.uniform1f(this.uniforms.uHaze,settings?.volumetricLight===false ? 0 : haze);
      gl.uniform1f(this.uniforms.uTime, time);
      gl.uniform3f(this.uniforms.uCameraPosition, camera.eye.x, camera.eye.y, camera.eye.z);
      const shafts = this.shaftCount = this._lightShafts(arena,camera,time);
      gl.uniform1i(this.uniforms.uShaftCount,shafts);
      if (shafts) {
        for(let i=0;i<shafts;i++) this._boundShaft(camera.viewProjection,i*4);
        gl.uniform4fv(this.uniforms.uShaftRect,this.shaftRects);
        gl.uniform4fv(this.uniforms.uShaft,this.shafts);
        gl.uniform4fv(this.uniforms.uSlope,this.slopes);
        gl.uniform4fv(this.uniforms.uDust,this.dust);
      }
      gl.uniform3fv(this.uniforms.uFogColor, this.fogColor);
      gl.uniform2fv(this.uniforms.uFogRange, this.fogRange);
      gl.uniform3fv(this.uniforms.uAmbient, this.ambient);
      gl.uniform3fv(this.uniforms.uLightPositions, this.lightPositions);
      gl.uniform3fv(this.uniforms.uLightColors, this.lightColors);
      gl.uniform1fv(this.uniforms.uLightPowers, this.lightPowers);
      this.currentMesh = null;
      this.drawCalls = 0;
      this.triangles = 0;
    }
    setLight(index, position, color, power) {
      const offset = index * 3;
      this.lightPositions[offset] = position.x;
      this.lightPositions[offset + 1] = position.y;
      this.lightPositions[offset + 2] = position.z;
      if (color instanceof Float32Array || Array.isArray(color)) {
        this.lightColors[offset] = color[0]; this.lightColors[offset+1] = color[1]; this.lightColors[offset+2] = color[2];
      } else {
        const c = colorHex(color);
        this.lightColors[offset] = c[0]; this.lightColors[offset+1] = c[1]; this.lightColors[offset+2] = c[2];
      }
      this.lightPowers[index] = power;
    }
    setAtmosphere({ clearColor, fogColor, fogNear, fogFar, ambient } = {}) {
      if (clearColor) this.clearColor.set(clearColor.length > 4 ? clearColor.subarray(0,4) : clearColor);
      if (fogColor) this.fogColor.set(fogColor.length > 3 ? fogColor.subarray(0,3) : fogColor);
      if (fogNear !== undefined) this.fogRange[0] = fogNear;
      if (fogFar !== undefined) this.fogRange[1] = fogFar;
      if (ambient) this.ambient.set(ambient.length > 3 ? ambient.subarray(0,3) : ambient);
    }
    beginActors() {
      this.collecting = true;
      this.instanceDraws = this.instanceCount = this.overlayCount = 0;
    }
    _queueActor(mesh, model, material, joint) {
      if (material.alpha < .995 || material.additive || !material.depthWrite || material.doubleSided) {
        const item = this.overlays[this.overlayCount++] ??= { matrix:new Float32Array(16) };
        item.matrix.set(model);
        if (mesh.weightBuffer) (item.joint ??= new Float32Array(16)).set(joint || model);
        item.mesh = mesh;
        item.material = material;
        return;
      }
      const batch = mesh.actorBatch ??= new ActorBatch(this.gl,mesh);
      if (!batch.count) this.batches.push(batch);
      batch.append(model,material,joint);
    }
    endActors() {
      const gl = this.gl;
      this.collecting = false;
      gl.uniform1i(this.uniforms.uInstanced,1);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      for (const batch of this.batches) {
        this.triangles += batch.mesh.triangles * batch.count;
        this.instanceCount += batch.count;
        this.instanceDraws++;
        this.drawCalls++;
        batch.flush(gl);
      }
      this.batches.length = 0;
      gl.uniform1i(this.uniforms.uInstanced,0);
      this.currentMesh = null;
      for (let i=0; i<this.overlayCount; i++) {
        const item = this.overlays[i];
        this.draw(item.mesh,item.matrix,item.material,item.joint);
        item.mesh = item.material = null;
      }
    }
    draw(mesh, modelMatrix, material = this.defaultMaterial, joint = null) {
      if (this.collecting) return this._queueActor(mesh,modelMatrix,material,joint);
      const gl = this.gl;
      if (this.currentMesh !== mesh) {
        gl.bindVertexArray(mesh.vao);
        this.currentMesh = mesh;
      }
      if (material.doubleSided) gl.disable(gl.CULL_FACE);
      const transparent = material.alpha < .995 || material.additive;
      if (!material.depthWrite || transparent) gl.depthMask(false);
      if (transparent) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, material.additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      }
      mat3NormalFromMat4(this.normalMatrix, modelMatrix);
      gl.uniformMatrix4fv(this.uniforms.uModel, false, modelMatrix);
      if (mesh.weightBuffer) gl.uniformMatrix4fv(this.uniforms.uJoint, false, joint || modelMatrix);
      gl.uniformMatrix3fv(this.uniforms.uNormalMatrix, false, this.normalMatrix);
      gl.uniform4f(this.uniforms.uColor, material.color[0], material.color[1], material.color[2], material.alpha);
      gl.uniform3fv(this.uniforms.uEmissive, material.emissive);
      if (this.lastPattern !== material.pattern) gl.uniform1f(this.uniforms.uPattern,this.lastPattern = material.pattern);
      if (this.lastMetallic !== material.metallic) gl.uniform1f(this.uniforms.uMetallic,this.lastMetallic = material.metallic);
      if (this.lastTissue !== material.translucency) gl.uniform1f(this.uniforms.uTranslucency,this.lastTissue = material.translucency);
      if (this.lastPulse !== material.pulse) gl.uniform1f(this.uniforms.uPulse,this.lastPulse = material.pulse);
      gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
      this.drawCalls++;
      this.triangles += mesh.triangles;
      if (material.doubleSided) gl.enable(gl.CULL_FACE);
      if (!material.depthWrite || transparent) gl.depthMask(true);
      if (transparent) gl.disable(gl.BLEND);
    }
    drawTransform(mesh, transform, material) { this.draw(mesh, transform.updateMatrix(), material); }
    clearDepth() {
      this.gl.uniform1i(this.uniforms.uShaftCount,0);
      this.gl.uniform1i(this.uniforms.uGateShadows,0);
      this.gl.uniform1f(this.uniforms.uHaze,0);
      this.gl.clear(this.gl.DEPTH_BUFFER_BIT);
    }
    beginParticlePass() {
      const gl = this.gl;
      gl.useProgram(this.particleProgram);
      gl.uniformMatrix4fv(this.particleUniforms.viewProjection, false, this.camera.viewProjection);
      gl.uniform3f(this.particleUniforms.cameraPosition, this.camera.position.x, this.camera.position.y, this.camera.position.z);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    }
    endParticlePass() {
      const gl = this.gl;
      gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
      gl.useProgram(this.program);
      this.currentMesh = null;
    }
  }

  function modelMatrixBetween(out, a, b, radius = .05) {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const length = Math.hypot(ux, uy, uz) || .0001;
    const yx = ux / length, yy = uy / length, yz = uz / length;
    let refx = 0, refy = Math.abs(yy) > .96 ? 0 : 1, refz = Math.abs(yy) > .96 ? 1 : 0;
    let xx = refy * yz - refz * yy;
    let xy = refz * yx - refx * yz;
    let xz = refx * yy - refy * yx;
    const xl = Math.hypot(xx,xy,xz) || 1;
    xx/=xl; xy/=xl; xz/=xl;
    const zx = xy*yz - xz*yy;
    const zy = xz*yx - xx*yz;
    const zz = xx*yy - xy*yx;
    out[0]=xx*radius; out[1]=xy*radius; out[2]=xz*radius; out[3]=0;
    out[4]=yx*length; out[5]=yy*length; out[6]=yz*length; out[7]=0;
    out[8]=zx*radius; out[9]=zy*radius; out[10]=zz*radius; out[11]=0;
    out[12]=(a.x+b.x)*.5; out[13]=(a.y+b.y)*.5; out[14]=(a.z+b.z)*.5; out[15]=1;
    return out;
  }

  class ParticleSystem {
    constructor(renderer, maxParticles = 1800) {
      this.renderer = renderer;
      this.gl = renderer.gl;
      this.maxParticles = maxParticles;
      this.particles = [];
      this.data = new Float32Array(maxParticles * 8);
      const gl = this.gl;
      this.vao = gl.createVertexArray();
      this.buffer = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      const stride = 8 * 4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,stride,0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,stride,3*4);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,1,gl.FLOAT,false,stride,7*4);
      gl.bindVertexArray(null);
    }
    spawn(options) {
      if (this.particles.length >= this.maxParticles) this.particles.shift();
      const color = options.color instanceof Float32Array ? options.color : colorHex(options.color ?? 0xffffff);
      this.particles.push({
        position: (options.position || new Vec3()).clone(),
        velocity: (options.velocity || new Vec3()).clone(),
        color: new Float32Array([color[0],color[1],color[2],options.alpha ?? 1]),
        size: options.size ?? .14,
        life: options.life ?? .6,
        maxLife: options.life ?? .6,
        gravity: options.gravity ?? 0,
        drag: options.drag ?? 0,
        fade: options.fade !== false,
        shrink: options.shrink ?? .25,
        floorBounce: options.floorBounce ?? 0,
        floorHeight: options.floorHeight,
        emissive: options.emissive !== false
      });
    }
    burst(position, options = {}) {
      const {spray, direction, normal, settings} = options;
      const calm = spray && settings?.reducedMotion;
      const dim = spray && settings?.reducedFlashes;
      const dry = spray === 'flesh' && settings?.gore === false;
      const count = Math.min(options.count ?? 12, spray ? 14 : this.maxParticles);
      const limit = spray ? Math.min(this.maxParticles-this.particles.length,
        calm ? 2 : dry ? 3 : dim ? Math.ceil(count/2) : count) : count;
      let axis, right, up, edge;
      if (spray && direction?.lengthSq() > 1e-10) {
        axis = direction.clone().normalize();
        if (normal) {
          // Réflexion adoucie vers la normale, même au ras de la paroi.
          axis.addScaled(normal, .85 - 2*axis.dot(normal)).normalize();
        }
        right = Vec3.cross(axis, Math.abs(axis.y) > .95 ? new Vec3(1,0,0) : new Vec3(0,1,0)).normalize();
        up = Vec3.cross(right, axis);
        edge = Math.cos(spray === 'metal' ? .48 : spray === 'muzzle' ? .31 : .76);
      }
      for (let index = 0; index < count; index++) {
        const speed = randRange(options.speedMin ?? .8, options.speedMax ?? 4.5);
        const theta = Math.random() * Math.PI * 2;
        const y = axis ? randRange(edge,1) : randRange(options.verticalMin ?? -.1, options.verticalMax ?? 1);
        const size = randRange(options.sizeMin ?? .06, options.sizeMax ?? .18);
        const life = randRange(options.lifeMin ?? .3, options.lifeMax ?? .85);
        // Garder les cinq tirages existants par point, même avec les effets réduits.
        if (index >= limit) continue;
        const flat = Math.sqrt(Math.max(0, 1 - y*y));
        const velocity = axis
          ? axis.clone().scale(y).addScaled(right,Math.cos(theta)*flat).addScaled(up,Math.sin(theta)*flat).scale(speed*(calm ? .25 : 1))
          : new Vec3(Math.cos(theta)*flat*speed, y*speed, Math.sin(theta)*flat*speed);
        if (direction && !axis) velocity.addScaled(direction, options.directional ?? 1.5);
        this.spawn({
          position, velocity, color: dry ? 0x918b82 : options.color ?? 0xd14c48,
          size: size*(dim ? .6 : 1),
          life: calm ? Math.min(.14,life) : life,
          gravity: options.gravity ?? 7, drag: options.drag ?? 1.2,
          alpha: (options.alpha ?? 1)*(dim ? .24 : 1),
          floorBounce: options.floorBounce ?? .2, floorHeight: options.floorHeight,
          shrink: options.shrink ?? .25
        });
      }
    }
    update(dt) {
      for (let index = this.particles.length - 1; index >= 0; index--) {
        const p = this.particles[index];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(index,1); continue; }
        p.velocity.y -= p.gravity * dt;
        const damping = Math.exp(-p.drag * dt);
        p.velocity.scale(damping);
        p.position.addScaled(p.velocity, dt);
        const floor = (p.floorHeight?.(p.position.x,p.position.z) ?? 0) + .015;
        if (p.position.y < floor && p.floorBounce > 0) {
          p.position.y = floor;
          if (p.velocity.y < 0) p.velocity.y = -p.velocity.y * p.floorBounce;
          p.velocity.x *= .72; p.velocity.z *= .72;
        }
      }
    }
    draw(arena, calm) {
      let count = Math.min(this.particles.length, this.maxParticles);
      for (let index = 0; index < count; index++) {
        const p = this.particles[index], offset = index * 8;
        const t = clamp(p.life / p.maxLife, 0, 1);
        this.data[offset] = p.position.x; this.data[offset+1] = p.position.y; this.data[offset+2] = p.position.z;
        this.data[offset+3] = p.color[0]; this.data[offset+4] = p.color[1]; this.data[offset+5] = p.color[2];
        this.data[offset+6] = p.fade ? p.color[3] * Math.min(1, t * 2) : p.color[3];
        this.data[offset+7] = p.size * (p.shrink + (1-p.shrink)*t);
      }
      // Poussière et diffusion des lampes dans le tampon des impacts, sans tirage aléatoire.
      if (arena) {
        const cold = arena.sector.id === 'ossuary';
        const clock = calm ? 0 : this.renderer.time;
        for (const {position,color,power} of arena.lamps) {
          if (count === this.maxParticles) break;
          const i = count++*8;
          this.data.set(position,i);
          this.data[i+3] = (color>>16)/255;
          this.data[i+4] = ((color>>8)&255)/255;
          this.data[i+5] = (color&255)/255;
          this.data[i+6] = .045*power;
          this.data[i+7] = 8.5;
        }
        // Une part de la poussière suit les volumes, sans ajouter de points
        // au budget de l'arène. Les impacts du joueur passent toujours avant.
        const {shaftCount,shafts,slopes,dust} = this.renderer;
        const lit = arena.game?.settings?.reducedFlashes ? 0 : (shaftCount || 0)*16;
        if (!calm) for (let k=1; k<=240 && count<this.maxParticles; k++) {
          if (k<=lit) {
            const j=((k-1)>>4)*4, h=shafts[j+2];
            const drop=(k*.618+clock*(.041+.005*(k%5)))%1;
            const r=(.21+.12*(k%5))/shafts[j+3];
            const i=count++*8;
            this.data[i]=shafts[j]-drop*h*slopes[j]+r*Math.cos(k*2.7+clock*.18);
            this.data[i+1]=h*(1-drop);
            this.data[i+2]=shafts[j+1]-drop*h*slopes[j+1]+r*Math.sin(k*2.7+clock*.18);
            this.data[i+3]=dust[j]*6;
            this.data[i+4]=dust[j+1]*6;
            this.data[i+5]=dust[j+2]*6;
            this.data[i+6]=.58*Math.min(1,drop*6,(1-drop)*5);
            this.data[i+7]=.21+.041*(k%3);
            continue;
          }
          const y = 9-(k*13.71+clock*(.25+.04*(k%6)))%9;
          const i = count++*8;
          this.data[i] = (k*27.441)%48-24+.42*Math.cos(k+clock*.45);
          this.data[i+1] = y;
          this.data[i+2] = (k*31.583)%54-27+.46*Math.sin(k*2+clock*.35);
          this.data[i+3] = cold ? .46:1;
          this.data[i+4] = cold ? .88:.61;
          this.data[i+5] = cold ? 1:.36;
          this.data[i+6] = .32*Math.min(1,y,9-y);
          this.data[i+7] = .14+.033*(k%4);
        }
      }
      if (!count) return;
      const gl = this.gl;
      this.renderer.beginParticlePass();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, count*8);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.bindVertexArray(null);
      this.renderer.endParticlePass();
      this.renderer.drawCalls++;
    }
    clear() { this.particles.length = 0; }
  }

  const INPUT_ACTIONS = Object.freeze(Object.fromEntries(Object.entries({
    moveForward:{label:'Avancer',codes:['KeyW','KeyZ','ArrowUp']},
    moveBack:{label:'Reculer',codes:['KeyS','ArrowDown']},
    moveLeft:{label:'Aller à gauche',codes:['KeyA','KeyQ','ArrowLeft']},
    moveRight:{label:'Aller à droite',codes:['KeyD','ArrowRight']},
    sprint:{label:'Courir',codes:['ShiftLeft','ShiftRight']},
    jump:{label:'Sauter',codes:['Space']},
    reload:{label:'Recharger',codes:['KeyR']},
    grenade:{label:'Grenade',codes:['KeyG']},
    ability:{label:'Capacité',codes:['KeyC']},
    melee:{label:'Coup de crosse',codes:['KeyV']},
    interact:{label:'Interagir',codes:['KeyE']},
    nextWave:{label:'Office suivant',codes:['Enter','KeyF']},
    weapon1:{label:'Arme 1',codes:['Digit1']},
    weapon2:{label:'Arme 2',codes:['Digit2']},
    weapon3:{label:'Arme 3',codes:['Digit3']},
    weapon4:{label:'Arme 4',codes:['Digit4']},
    weapon5:{label:'Arme 5',codes:['Digit5']},
    weapon6:{label:'Arme 6',codes:['Digit6']},
    fire:{label:'Tirer',codes:['Mouse0']},
    aim:{label:'Viser',codes:['Mouse2']}
  }).map(([id, action]) => [id, Object.freeze({label:action.label,codes:Object.freeze(action.codes)})])));
  const INPUT_CODES = new Set([
    ...Array.from({length:26},(_,i)=>'Key'+String.fromCharCode(65+i)),
    ...Array.from({length:10},(_,i)=>'Digit'+i), ...Array.from({length:10},(_,i)=>'Numpad'+i),
    ...Array.from({length:5},(_,i)=>'Mouse'+i),
    'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter','NumpadEnter',
    'ShiftLeft','ShiftRight','ControlLeft','ControlRight','CapsLock','Backspace','Delete','Insert','Home','End','PageUp','PageDown',
    'Backquote','Minus','Equal','BracketLeft','BracketRight','Backslash','IntlBackslash','Semicolon','Quote','Comma','Period','Slash',
    'NumLock','NumpadAdd','NumpadSubtract','NumpadMultiply','NumpadDivide','NumpadDecimal'
  ]);
  const INPUT_LABELS = {Mouse0:'Clic gauche',Mouse1:'Clic milieu',Mouse2:'Clic droit',Mouse3:'Souris 4',Mouse4:'Souris 5',Space:'Espace',Enter:'Entrée',NumpadEnter:'Entrée pavé',ShiftLeft:'Maj gauche',ShiftRight:'Maj droite',ControlLeft:'Ctrl gauche',ControlRight:'Ctrl droite',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Backspace:'Retour arrière',Delete:'Suppr',Home:'Début',End:'Fin',PageUp:'Page ↑',PageDown:'Page ↓'};

  class Input {
    static get ACTIONS() { return INPUT_ACTIONS; }
    static defaultBindings() { return Object.fromEntries(Object.keys(INPUT_ACTIONS).map(id => [id, ''])); }
    static isBindingCode(code) { return typeof code === 'string' && INPUT_CODES.has(code); }
    static validateBindings(value) {
      const bindings = Input.defaultBindings();
      const invalid = error => ({ bindings:Input.defaultBindings(), valid:false, error });
      if (value === undefined) return { bindings, valid:true, error:null };
      try {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid('Configuration de commandes invalide.');
        const prototype = Object.getPrototypeOf(value);
        if (prototype !== null && (Object.getPrototypeOf(prototype) !== null || !Object.hasOwn(prototype, 'hasOwnProperty'))) return invalid('Prototype de commandes interdit.');
        for (const key of Reflect.ownKeys(value)) {
          if (typeof key !== 'string' || !Object.hasOwn(INPUT_ACTIONS, key)) return invalid('Action de commande inconnue.');
          const descriptor = Object.getOwnPropertyDescriptor(value, key);
          if (!descriptor || !Object.hasOwn(descriptor, 'value')) return invalid('Configuration de commandes illisible.');
          const code = descriptor.value;
          if (typeof code !== 'string' || (code !== '' && !Input.isBindingCode(code))) return invalid('Touche réservée ou inconnue pour ' + INPUT_ACTIONS[key].label + '.');
          bindings[key] = code;
        }
        const owners = new Map();
        for (const [id, action] of Object.entries(INPUT_ACTIONS)) {
          for (const code of bindings[id] ? [bindings[id]] : action.codes) {
            if (owners.has(code)) return invalid('Conflit entre ' + INPUT_ACTIONS[owners.get(code)].label + ' et ' + action.label + '.');
            owners.set(code, id);
          }
        }
        return { bindings, valid:true, error:null };
      } catch { return invalid('Configuration de commandes illisible.'); }
    }
    static bindingLabel(action, bindings) {
      if (!Object.hasOwn(INPUT_ACTIONS, action)) return '';
      const definition = INPUT_ACTIONS[action];
      if (!definition) return '';
      const normalized = Input.validateBindings(bindings).bindings;
      const codes = normalized[action] ? [normalized[action]] : definition.codes;
      return codes.map(code => INPUT_LABELS[code] || code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Pavé ')).join(' / ');
    }
    constructor(canvas) {
      this.canvas = canvas;
      this.keys = new Set();
      this.pressed = new Set();
      this.released = new Set();
      this.mouseButtons = new Set();
      this.mousePressed = new Set();
      this.mouseReleased = new Set();
      this.virtualKeys = new Set();
      this.virtualPressed = new Set();
      this.virtualMouseButtons = new Set();
      this.virtualMousePressed = new Set();
      this._touchResets = [];
      this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
      this.pointerLocked = false;
      this.lockRequestPending = false;
      this.touchCapable = Boolean(
        (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
        window.matchMedia?.('(any-pointer: coarse)').matches
      );
      const primaryPointerIsCoarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
      const primaryPointerIsFine = Boolean(window.matchMedia?.('(pointer: fine)').matches);
      this.touchMode = this.touchCapable && primaryPointerIsCoarse && !primaryPointerIsFine;
      this.enabled = true;
      this.onLockChange = null;
      this.setBindings(Input.defaultBindings());
      this._bind();
      this._bindTouchControls();
    }
    _bind() {
      window.addEventListener('keydown', event => {
        if (!this._canCapture(event) || event.repeat || !this._activeBindingCodes.has(event.code)) return;
        if (!this.keys.has(event.code)) this.pressed.add(event.code);
        this.keys.add(event.code);
        event.preventDefault();
      }, { passive: false });
      window.addEventListener('keyup', event => {
        // A release must clear gameplay state even after focus moves to a menu.
        this.keys.delete(event.code);
        this.released.add(event.code);
      });
      window.addEventListener('mousedown', event => {
        if (!this._canCapture(event, true) || !this._activeBindingCodes.has('Mouse'+event.button)) return;
        if (!this.mouseButtons.has(event.button)) this.mousePressed.add(event.button);
        this.mouseButtons.add(event.button);
        event.preventDefault();
      });
      window.addEventListener('mouseup', event => {
        this.mouseButtons.delete(event.button); this.mouseReleased.add(event.button);
        if (this._canCapture(event, true) && this._activeBindingCodes.has('Mouse'+event.button)) event.preventDefault();
      });
      window.addEventListener('auxclick', event => {
        if (this._canCapture(event, true) && this._activeBindingCodes.has('Mouse'+event.button)) event.preventDefault();
      });
      window.addEventListener('mousemove', event => {
        if (this.pointerLocked && this.enabled) { this.mouseDX += event.movementX || 0; this.mouseDY += event.movementY || 0; }
      });
      window.addEventListener('wheel', event => {
        if (!this._canCapture(event, true)) return;
        this.wheel += Math.sign(event.deltaY);
        event.preventDefault();
      }, { passive: false });
      window.addEventListener('blur', () => {
        this.clearPhysicalInputs();
        this.clearVirtualInputs();
      });
      document.addEventListener('pointerlockchange', () => {
        this.pointerLocked = document.pointerLockElement === this.canvas;
        if (!this.pointerLocked) this.clearPhysicalInputs();
        this.lockRequestPending = false;
        document.dispatchEvent(new CustomEvent('nt-pointer-lock-change', { detail: { locked: this.pointerLocked } }));
        if (this.onLockChange) this.onLockChange(this.pointerLocked);
      });
      document.addEventListener('pointerlockerror', () => {
        this.lockRequestPending = false;
        document.dispatchEvent(new CustomEvent('nt-pointer-lock-error'));
      });
      this.canvas.addEventListener('contextmenu', event => event.preventDefault());
      window.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch' || event.pointerType === 'pen') {
          this._activateTouchMode();
          return;
        }
        if (event.pointerType === 'mouse') {
          const changed = this._activateMouseMode();
          if (changed && event.target === this.canvas && this.enabled && !this.pointerLocked) this.requestLock();
        }
      }, { capture: true });
    }

    _isFormControl(target) {
      return Boolean(target?.isContentEditable || target?.closest?.('input, select, textarea, button, [contenteditable]:not([contenteditable="false"])'));
    }

    _canCapture(event, mouse = false) {
      if (!this.enabled || event.defaultPrevented || event.isComposing || event.metaKey || event.altKey || this._isFormControl(event.target)) return false;
      return this.pointerLocked || (this.touchMode && document.body?.classList.contains('game-active')) || (mouse && event.target === this.canvas);
    }

    setBindings(value) {
      const result = Input.validateBindings(value);
      this.bindings = { ...result.bindings };
      this._boundCodes = Object.create(null);
      this._activeBindingCodes = new Set();
      for (const [id, action] of Object.entries(INPUT_ACTIONS)) {
        const codes = this.bindings[id] ? [this.bindings[id]] : action.codes;
        for (const canonical of action.codes) this._boundCodes[canonical] = codes;
        for (const code of codes) this._activeBindingCodes.add(code);
      }
      this.clearPhysicalInputs();
      return result;
    }

    clearPhysicalInputs() {
      this.keys.clear(); this.pressed.clear(); this.released.clear();
      this.mouseButtons.clear(); this.mousePressed.clear(); this.mouseReleased.clear();
      this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    }

    _physicalHeld(canonical) {
      return (this._boundCodes[canonical] || [canonical]).some(code => code.startsWith('Mouse') ? this.mouseButtons.has(Number(code.slice(5))) : this.keys.has(code));
    }

    _consumePhysical(canonical) {
      let result = false;
      for (const code of this._boundCodes[canonical] || [canonical]) {
        const mouse = code.startsWith('Mouse'), value = mouse ? Number(code.slice(5)) : code;
        const pressed = mouse ? this.mousePressed : this.pressed;
        if (pressed.delete(value)) result = true;
      }
      return result;
    }

    _setTouchMode(active) {
      const next = Boolean(active);
      if (this.touchMode === next) return false;
      this.touchMode = next;
      document.body?.classList.toggle('touch-mode', next);
      if (!next) this.clearVirtualInputs();
      if (next && document.pointerLockElement) this.exitLock();
      document.dispatchEvent(new CustomEvent('nt-input-mode-change', { detail: { touchMode: next } }));
      return true;
    }

    _activateTouchMode() { return this._setTouchMode(true); }
    _activateMouseMode() { return this._setTouchMode(false); }

    _bindTouchControls() {
      const root = document.getElementById('touch-controls');
      const move = document.getElementById('touch-move');
      const knob = document.getElementById('touch-move-knob');
      const look = document.getElementById('touch-look');
      if (!root || !move || !knob || !look) return;

      let movePointer = null;
      const resetMove = () => {
        movePointer = null;
        knob.style.transform = 'translate(-50%, -50%)';
        for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) this.setVirtualKey(code, false);
      };
      const updateMove = event => {
        const rect = move.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width * .5);
        const dy = event.clientY - (rect.top + rect.height * .5);
        const radius = Math.max(28, Math.min(rect.width, rect.height) * .34);
        const length = Math.hypot(dx, dy) || 1;
        const scale = Math.min(1, radius / length);
        const x = dx * scale, y = dy * scale;
        knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
        const nx = x / radius, ny = y / radius;
        this.setVirtualKey('KeyA', nx < -.22);
        this.setVirtualKey('KeyD', nx > .22);
        this.setVirtualKey('KeyW', ny < -.22);
        this.setVirtualKey('KeyS', ny > .22);
      };
      move.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' || movePointer !== null) return;
        event.preventDefault();
        this._activateTouchMode();
        movePointer = event.pointerId;
        move.setPointerCapture?.(event.pointerId);
        updateMove(event);
      });
      move.addEventListener('pointermove', event => {
        if (event.pointerId !== movePointer) return;
        event.preventDefault();
        updateMove(event);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        move.addEventListener(type, event => {
          if (movePointer !== null && event.pointerId !== movePointer) return;
          resetMove();
        });
      }

      let lookPointer = null, lookX = 0, lookY = 0;
      look.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' || lookPointer !== null) return;
        event.preventDefault();
        this._activateTouchMode();
        lookPointer = event.pointerId;
        lookX = event.clientX;
        lookY = event.clientY;
        look.setPointerCapture?.(event.pointerId);
      });
      look.addEventListener('pointermove', event => {
        if (event.pointerId !== lookPointer) return;
        event.preventDefault();
        this.addLookDelta((event.clientX - lookX) * 1.15, (event.clientY - lookY) * 1.15);
        lookX = event.clientX;
        lookY = event.clientY;
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        look.addEventListener(type, event => {
          if (lookPointer !== null && event.pointerId !== lookPointer) return;
          lookPointer = null;
        });
      }
      this._touchResets.push(resetMove, () => { lookPointer = null; });

      root.querySelectorAll('[data-key], [data-mouse], [data-wheel]').forEach(button => {
        const pointers = new Set();
        const reset = () => {
          pointers.clear();
          if (button.dataset.key) this.setVirtualKey(button.dataset.key, false);
          if (button.dataset.mouse !== undefined) this.setVirtualMouse(Number(button.dataset.mouse), false);
          button.classList.remove('pressed');
        };
        const release = event => { if (pointers.delete(event.pointerId) && !pointers.size) reset(); };
        this._touchResets.push(reset);
        button.addEventListener('pointerdown', event => {
          if (event.pointerType === 'mouse' && !this.touchMode) return;
          if (pointers.has(event.pointerId)) return;
          event.preventDefault();
          this._activateTouchMode();
          pointers.add(event.pointerId);
          button.setPointerCapture?.(event.pointerId);
          button.classList.add('pressed');
          if (button.dataset.key) this.setVirtualKey(button.dataset.key, true);
          if (button.dataset.mouse !== undefined) this.setVirtualMouse(Number(button.dataset.mouse), true);
          if (button.dataset.wheel) this.addWheel(Number(button.dataset.wheel));
        });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release);
      });
    }

    setVirtualKey(code, active) {
      if (active) {
        if (!this.virtualKeys.has(code)) this.virtualPressed.add(code);
        this.virtualKeys.add(code);
      } else this.virtualKeys.delete(code);
    }

    setVirtualMouse(button, active) {
      if (active) {
        if (!this.virtualMouseButtons.has(button)) this.virtualMousePressed.add(button);
        this.virtualMouseButtons.add(button);
      } else this.virtualMouseButtons.delete(button);
    }

    addLookDelta(dx, dy) {
      if (!this.enabled) return;
      this.mouseDX += Number(dx) || 0;
      this.mouseDY += Number(dy) || 0;
    }

    addWheel(delta) { this.wheel += Math.sign(Number(delta) || 0); }

    clearVirtualInputs() {
      this.virtualKeys.clear();
      this.virtualPressed.clear();
      this.virtualMouseButtons.clear();
      this.virtualMousePressed.clear();
      for (const reset of this._touchResets) reset();
    }

    requestLock() {
      if (this.touchMode || this.pad?.active) return Promise.resolve(true);
      if (!this.canvas.requestPointerLock) {
        document.dispatchEvent(new CustomEvent('nt-pointer-lock-error'));
        return Promise.resolve(false);
      }
      this.lockRequestPending = true;
      return new Promise(resolve => {
        let settled = false;
        const finish = value => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          document.removeEventListener('pointerlockchange', onChange);
          document.removeEventListener('pointerlockerror', onError);
          this.lockRequestPending = false;
          resolve(value);
        };
        const onChange = () => finish(document.pointerLockElement === this.canvas);
        const onError = () => finish(false);
        const timeout = setTimeout(() => finish(document.pointerLockElement === this.canvas), 900);
        document.addEventListener('pointerlockchange', onChange);
        document.addEventListener('pointerlockerror', onError);
        try {
          const result = this.canvas.requestPointerLock();
          result?.catch?.(() => finish(false));
        } catch {
          finish(false);
          document.dispatchEvent(new CustomEvent('nt-pointer-lock-error'));
        }
      });
    }

    exitLock() {
      this.lockRequestPending = false;
      if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
    }

    combatReady() { return this.touchMode || this.pointerLocked || !!this.pad?.active; }
    key(code) { return this._physicalHeld(code) || this.virtualKeys.has(code); }
    keyAny(...codes) { return codes.some(code => this.key(code)); }
    consume(code) {
      const physical = this._consumePhysical(code);
      const result = physical || this.virtualPressed.has(code);
      this.virtualPressed.delete(code);
      return result;
    }
    mouse(button) { return this._physicalHeld('Mouse'+button) || this.virtualMouseButtons.has(button); }
    consumeMouse(button) {
      const physical = this._consumePhysical('Mouse'+button);
      const result = physical || this.virtualMousePressed.has(button);
      this.virtualMousePressed.delete(button);
      return result;
    }
    endFrame() {
      this.pressed.clear(); this.released.clear(); this.mousePressed.clear(); this.mouseReleased.clear();
      this.virtualPressed.clear(); this.virtualMousePressed.clear();
      this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    }
  }

  class SaveStore {
    constructor(key, defaults = {}) {
      this.key = key;
      this.defaults = structuredCloneSafe(defaults);
      this.status = { available:true, dirty:false, recovered:false, conflict:false, futureVersion:null, error:null };
      this.recoveryBackup = null;
      this._lastRaw = null;
      this._hasRead = false;
      this.data = this.load();
    }
    _notify() {
      if (typeof document !== 'undefined' && typeof CustomEvent === 'function') {
        document.dispatchEvent(new CustomEvent('nt-save-status', { detail:{ ...this.status } }));
      }
    }
    _normalize(raw, strict = false) {
      const issues = [];
      const invalid = path => { issues.push(path || 'racine'); };
      const plain = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
      const forbidden = key => ['__proto__', 'prototype', 'constructor'].includes(key);
      const limits = {
        'settings.sensitivity':[.25,2.5], 'settings.volume':[0,1], 'settings.fov':[65,105],
        'settings.renderScale':[.55,1.5], 'settings.hudScale':[.75,1.3], 'settings.shakeIntensity':[0,1]
      };
      const checkTree = (value, path = '', depth = 0) => {
        if (depth > 12) { invalid(path); return false; }
        if (typeof value === 'number') return Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER;
        if (typeof value === 'string') return value.length <= 4096;
        if (value === null || typeof value === 'boolean') return true;
        if (!value || typeof value !== 'object' || (Array.isArray(value) && value.length > 128)) return false;
        return Object.entries(value).every(([key, entry]) => !forbidden(key) && checkTree(entry, path + '.' + key, depth + 1));
      };
      const equalData = (a, b) => {
        if (a === b) return true;
        if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
        const keys = Object.keys(a);
        return keys.length === Object.keys(b).length && keys.every(key => Object.prototype.hasOwnProperty.call(b, key) && equalData(a[key], b[key]));
      };
      const walk = (value, template, path = '') => {
        if (path === 'progression' && NT.Progression) {
          const result = NT.Progression.normalize(value, { strict });
          if (result.repaired) invalid(path);
          return result.data;
        }
        if (path === 'settings.bindings') {
          const result = Input.validateBindings(value);
          if (!result.valid) invalid(path);
          return result.bindings;
        }
        if (path === 'activeRun') {
          if (value === null) return null;
          if (!plain(value) || ![1,2].includes(value.version) || !checkTree(value, path)) { invalid(path); return null; }
          const validator = NT.NexusGame?.prototype?._validateActiveRun;
          if (!validator) return structuredCloneSafe(value);
          let canonical;
          try { canonical = validator.call(NT.NexusGame.prototype, value); } catch { canonical = null; }
          if (!canonical) { invalid(path); return null; }
          if (Number.isFinite(value.savedAt) && value.savedAt >= 0) canonical.savedAt = value.savedAt;
          // Migration explicite du checkpoint v1 : comparer d’abord son contrat
          // historique complet, sans accepter des valeurs invalides sous prétexte
          // de migration. La seule extension légitime est v2 + story:null.
          const compared = value.version === 1 && canonical.version === 2
            ? { ...canonical, version:1 } : canonical;
          if (compared !== canonical) delete compared.story;
          if (!equalData(value, compared)) invalid(path);
          return canonical;
        }
        if (plain(template)) {
          if (!plain(value)) { invalid(path); return structuredCloneSafe(template); }
          const result = {};
          if (path === 'codex.enemyKills') {
            for (const [key, count] of Object.entries(value)) {
              if (forbidden(key) || (NT.Data?.ENEMIES && !Object.prototype.hasOwnProperty.call(NT.Data.ENEMIES, key) && !Object.prototype.hasOwnProperty.call(NT.QuarterBosses || {},key)) || !Number.isInteger(count) || count < 0 || count > 1e9) { invalid(path + '.' + key); continue; }
              result[key] = count;
            }
            return result;
          }
          for (const key of Object.keys(value)) {
            if (forbidden(key) || !Object.prototype.hasOwnProperty.call(template, key)) invalid(path + '.' + key);
          }
          for (const [key, fallback] of Object.entries(template)) {
            if (forbidden(key)) continue;
            result[key] = Object.prototype.hasOwnProperty.call(value, key)
              ? walk(value[key], fallback, path ? path + '.' + key : key)
              : structuredCloneSafe(fallback);
          }
          return result;
        }
        if (typeof template === 'number') {
          let [min, max] = limits[path] || [0, 1e12];
          if (path.startsWith('meta.')) max = NT.Data?.META_UPGRADES?.[path.slice(5)]?.max ?? 5;
          if (path === 'version') {
            if (!Number.isInteger(value) || value < 1 || value > template) invalid(path);
            return template;
          }
          if (path === 'quarter.wave') max = 12;
          const whole = path === 'quarter.wave' || path === 'shards' || path.startsWith('meta.') || ['records.bestWave','records.bestScore','records.lifetimeKills','records.bossKills','records.headshots','records.runs'].includes(path);
          if (typeof value !== 'number' || !Number.isFinite(value)) { invalid(path); return template; }
          const bounded = clamp(whole ? Math.floor(value) : value, min, max);
          if (bounded !== value) invalid(path);
          return bounded;
        }
        if (typeof value !== typeof template || (template === null && value !== null)) { invalid(path); return structuredCloneSafe(template); }
        return value;
      };
      if (!checkTree(raw)) invalid('structure');
      if (strict && Object.prototype.hasOwnProperty.call(this.defaults, 'version') && !Object.prototype.hasOwnProperty.call(raw || {}, 'version')) invalid('version');
      const data = walk(plain(raw) ? raw : {}, this.defaults);
      if (!plain(raw)) invalid('racine');
      return { data, repaired:issues.length > 0, error:strict && issues.length ? 'Sauvegarde invalide : ' + [...new Set(issues)].slice(0, 5).join(', ') : null };
    }
    load() {
      let raw = null;
      try {
        raw = localStorage.getItem(this.key);
        this._lastRaw = raw;
        this._hasRead = true;
        if (raw === null) return structuredCloneSafe(this.defaults);
        if (raw.length > 262144) throw new Error('Sauvegarde trop volumineuse.');
        const parsed = JSON.parse(raw);
        if (Number.isInteger(parsed?.version) && Number.isInteger(this.defaults.version) && parsed.version > this.defaults.version) {
          // Une ancienne application ne migre jamais un format plus récent vers le bas.
          // Le brut reste en mémoire ET sur disque ; même la clé de secours reste intacte.
          this.recoveryBackup = raw;
          this.status.futureVersion = parsed.version;
          this.status.error = 'Sauvegarde d’une version plus récente : mettez le jeu à jour avant toute écriture.';
          return structuredCloneSafe(this.defaults);
        }
        const result = this._normalize(parsed);
        if (result.repaired) this._preserveRecovery(raw);
        return result.data;
      } catch (error) {
        if (raw !== null) this._preserveRecovery(raw);
        else { this.status.available = false; this.status.error = String(error.message || error); }
        return structuredCloneSafe(this.defaults);
      } finally { this._notify(); }
    }
    _preserveRecovery(raw) {
      this.recoveryBackup = raw;
      this.status.recovered = true;
      this.status.dirty = true;
      this.status.error = 'Sauvegarde réparée ; une copie de récupération est conservée.';
      try { localStorage.setItem(this.key + ':recovery', raw); } catch { /* Copie encore disponible en mémoire. */ }
    }
    checkExternalChanges() {
      if (this.status.conflict || this.status.futureVersion !== null) return true;
      try {
        const raw = localStorage.getItem(this.key);
        if (!this._hasRead || raw !== this._lastRaw) {
          // Ne pas adopter la nouvelle valeur comme base : le brouillon local doit
          // rester exportable, mais seul un rechargement pourra autoriser des écritures.
          Object.assign(this.status, { available:true, dirty:true, conflict:true, error:'Progression modifiée dans un autre onglet. Exportez votre copie puis rechargez le jeu.' });
          if (raw !== null && raw.length <= 262144) {
            try {
              const parsed = JSON.parse(raw);
              if (Number.isInteger(parsed?.version) && Number.isInteger(this.defaults.version) && parsed.version > this.defaults.version) {
                this.status.futureVersion = parsed.version;
                this.recoveryBackup = raw;
              }
            } catch { /* Même une suppression/corruption externe ne sera pas écrasée. */ }
          }
          this._notify();
          return true;
        }
        return false;
      } catch (error) {
        Object.assign(this.status, { available:false, dirty:true, error:String(error.message || error) });
        this._notify();
        return true;
      }
    }
    save() {
      try {
        // Contrôle synchrone au plus près de l’écriture, même sans événement storage.
        // localStorage n’offre pas de transaction inter-onglets : ce garde détecte
        // un instantané périmé, sans prétendre verrouiller deux écritures simultanées.
        if (this.checkExternalChanges()) return false;
        const result = this._normalize(this.data);
        if (result.repaired) this.status.recovered = true;
        // Conserver l’identité de la racine : les transactions UI peuvent encore la restaurer.
        for (const key of Object.keys(this.data)) delete this.data[key];
        Object.assign(this.data, result.data);
        const encoded = JSON.stringify(this.data);
        localStorage.setItem(this.key, encoded);
        this._lastRaw = encoded;
        Object.assign(this.status, { available:true, dirty:false, error:null });
        return true;
      } catch (error) {
        Object.assign(this.status, { available:false, dirty:true, error:String(error.message || error) });
        return false;
      } finally { this._notify(); }
    }
    exportJSON() { return JSON.stringify(this._normalize(this.data).data, null, 2); }
    importJSON(text) {
      if (typeof text !== 'string' || text.length > 262144) return { ok:false, error:'Fichier de sauvegarde invalide ou supérieur à 256 Ko.' };
      let candidate;
      try {
        const parsed = JSON.parse(text);
        candidate = this._normalize(parsed, true);
        if (candidate.error) return { ok:false, error:candidate.error };
        if (this.checkExternalChanges()) return { ok:false, error:this.status.error || 'Sauvegarde protégée : rechargez le jeu.' };
        const encoded = JSON.stringify(candidate.data);
        localStorage.setItem(this.key, encoded);
        this._lastRaw = encoded;
      } catch (error) {
        if (candidate) {
          Object.assign(this.status, { available:false, dirty:true, error:String(error.message || error) });
          this._notify();
        }
        return { ok:false, error:candidate ? 'Stockage indisponible : import non appliqué.' : 'Le fichier ne contient pas une sauvegarde JSON valide.' };
      }
      this.data = candidate.data;
      Object.assign(this.status, { available:true, dirty:false, recovered:false, error:null });
      this._notify();
      return { ok:true, persisted:true };
    }
    reset() { this.data = structuredCloneSafe(this.defaults); this.save(); }
  }

  function structuredCloneSafe(value) { return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value)); }
  function deepMerge(target, source) {
    if (!source || typeof source !== 'object') return target;
    for (const [key, value] of Object.entries(source)) {
      if (['__proto__', 'prototype', 'constructor'].includes(key)) continue;
      if (value && typeof value === 'object' && !Array.isArray(value)) target[key] = deepMerge(target[key] && typeof target[key] === 'object' ? target[key] : {}, value);
      else target[key] = value;
    }
    return target;
  }

  function createPart(mesh, material, position = [0,0,0], rotation = [0,0,0], scale = [1,1,1], options = {}) {
    return {
      mesh, material,
      position: new Vec3(position[0],position[1],position[2]),
      rotation: new Vec3(rotation[0],rotation[1],rotation[2]),
      scale: new Vec3(scale[0],scale[1],scale[2]),
      phase: options.phase ?? 0,
      animation: options.animation ?? null,
      visible: options.visible !== false,
      tag: options.tag || ''
    };
  }

  const _cameraTarget = new Vec3();

  NT.Engine = {
    Transform, Material, Mesh, Geometry, Camera, Renderer, ParticleSystem, Input, SaveStore,
    createPart, modelMatrixBetween, structuredCloneSafe, deepMerge
  };
})();
