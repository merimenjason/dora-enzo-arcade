// Custom GLSL shaders for Crown of the Gasing's handcrafted diorama aesthetic.
// Includes: interactive acoustic-ripple bowl shader, atmospheric twilight sky dome, and kinetic spin-aura shader.

import * as THREE from 'three';

export function createBowlShaderMaterial(
  texture: THREE.Texture,
  rimColorHex: number,
  bowlRadius: number,
  modeId: number // 0=teak, 1=whirlpool, 2=monsoon, 3=astrolabe, 4=kiln, 5=voiddeck, 6=gong
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uRadius: { value: bowlRadius },
      uMode: { value: modeId },
      uRimColor: { value: new THREE.Color(rimColorHex) },
      uLightDir: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() },
      // Up to 4 live shockwave ripples: (x, z, currentRadius, strength)
      uWave0: { value: new THREE.Vector4(0, 0, -10, 0) },
      uWave1: { value: new THREE.Vector4(0, 0, -10, 0) },
      uWave2: { value: new THREE.Vector4(0, 0, -10, 0) },
      uWave3: { value: new THREE.Vector4(0, 0, -10, 0) },
      uWaveColor: { value: new THREE.Color(0xffd466) },
      uBodies: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
      uWaveTints: { value: Array.from({ length: 4 }, () => new THREE.Color()) },
      uWind: { value: new THREE.Vector3() },
      uFury: { value: 0 },
      uAstrolabeAngle: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mv = viewMatrix * wp;
        vViewPos = cameraPosition - wp.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uRadius;
      uniform float uMode;
      uniform vec3 uRimColor;
      uniform vec3 uLightDir;
      uniform vec4 uWave0;
      uniform vec4 uWave1;
      uniform vec4 uWave2;
      uniform vec4 uWave3;
      uniform vec3 uWaveColor;
      uniform float uAstrolabeAngle;
      uniform vec4 uBodies[6];
      uniform vec3 uWaveTints[4];
      uniform vec3 uWind;
      uniform float uFury;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      float ringContribution(vec2 p, vec4 w) {
        if (w.w <= 0.001) return 0.0;
        float d = length(p - w.xy);
        float edge = d - w.z; float band = 0.84 * exp(-edge * edge * 31.) + .25 * exp(-edge * edge * 2.4);
        return band * w.w;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);
        float rn = clamp(dist / uRadius, 0.0, 1.0);

        // Compute top-down planar UV so textures stay razor sharp across curved bowl
        vec2 mapUv = (p / (uRadius * 2.0)) + 0.5;

        // Rotating inner brass ring for Astrolabe arena!
        if (abs(uMode - 3.0) < 0.2 && rn > 0.235 && rn < 0.635) {
          float s = sin(uAstrolabeAngle);
          float c = cos(uAstrolabeAngle);
          vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
          mapUv = (rp / (uRadius * 2.0)) + 0.5;
        }

        // Subtle animated glaze swirl on Whirlpool arena
        if (abs(uMode - 1.0) < 0.2) {
          float ang = uTime * 0.22 * (1.0 - rn * 0.6);
          float s = sin(ang);
          float c = cos(ang);
          vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
          mapUv = (rp / (uRadius * 2.0)) + 0.5;
        }

        vec3 albedo = texture2D(uMap, clamp(mapUv, 0.002, 0.998)).rgb;

        vec3 N = normalize(vNormal); if(N.y<0.)N=-N;
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(uLightDir);
        vec3 H = normalize(vec3(.19,.89,-.78) + V);


        // Warm handcrafted wrap-diffuse shading
        float wrapDiff = clamp((dot(N, L) + 0.42) / 1.42, 0.0, 1.0);
        float specPow = abs(uMode - 1.0) < 0.2 || abs(uMode - 6.0) < 0.2 ? 48.0 : 24.0;
        float spec = pow(max(dot(N, H), 0.0), specPow) * (abs(uMode - 6.0) < 0.2 ? 0.24 : 0.045);

        // Warm Fresnel rim glow around curved edges
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        vec3 color = albedo * (0.26 + 0.74 * wrapDiff) + vec3(1.0, 0.92, 0.78) * spec;
        color += uRimColor * fresnel * 0.22;
        // Broken highlights on the lacquer: window mullions and sunset.
        vec3 reflected = reflect(-V,N);
        float pane = smoothstep(.68,.98,reflected.y) * smoothstep(.76,.95,cos(reflected.x*42.));
        color += vec3(.048,.031,.015) * pane;

        // Arena-specific living surface effects
        if (abs(uMode - 2.0) < 0.2) {
          // Monsoon wet sheen ripples
          float rip = sin(dist * 5.0 - uTime * 5.5) * 0.5 + 0.5;
          color += vec3(0.32, 0.65, 0.72) * rip * 0.06;
          // Chevron flow matches the simulation's exact force vector.
          vec2 q = vec2(dot(p,uWind.xy),dot(p,vec2(-uWind.y,uWind.x)));
          vec2 cell=mod(q-vec2(uTime*(1.35+uWind.z*2.4),0.),vec2(3.45,3.1))-vec2(1.725,1.55);
          float arrow=(1.-smoothstep(.062,.092,abs(cell.x+.69*abs(cell.y))))*(1.-smoothstep(.48,.54,abs(cell.y)));
          color += vec3(.36,.83,1.)*arrow*(.22+.58*uWind.z);
        } else if (abs(uMode - 4.0) < 0.2) {
          // Dragon Kiln pulsing molten ember veins
          float pulse = 0.55 + 0.45 * sin(uTime * 3.1 + dist * 0.8);
          float warmMask = smoothstep(0.45, 0.82, albedo.r - albedo.b);
          color += vec3(1.0, 0.36, 0.08) * warmMask * pulse * 0.65;
        } else if (abs(uMode - 6.0) < 0.2) {
          // Imperial Gong golden sheen
          float shimmer = 0.5 + 0.5 * sin(dist * 3.2 - uTime * 2.2);
          color += vec3(0.98, 0.78, 0.32) * shimmer * 0.07 * (1.0 - rn * 0.5);
        }

        color = mix(color,color*vec3(1.32,.53,.63),uFury*rn);
        // Projected contact shadows hug the bowl even at the lip. Offset
        // the second lobe to pick up height without a shadow map lookup.
        for (int i=0; i<6;i++){
          vec4 b=uBodies[i];
          if (b.z<=0.)continue;
          vec2 q=(p-b.xy)/b.z;
          float contact=exp(-dot(q,q)*1.37);
          q+=vec2(.43,.36);
          color*=1.-b.w*(contact*.49+.29*exp(-dot(q,q)*1.06));
        }
        // Dynamic live clash / gong shockwave ripples!
        color += uWaveTints[0]*ringContribution(p,uWave0)
               + uWaveTints[1]*ringContribution(p,uWave1)
               + uWaveTints[2]*ringContribution(p,uWave2)
               + uWaveTints[3]*ringContribution(p,uWave3);
        // Subtle center medallion highlight & outer bowl depth vignette
        float centerGlow = exp(-rn * rn * 18.0) * 0.14;
        color += uRimColor * centerGlow;
        color *= 1.0 - smoothstep(0.92, 1.04, rn) * 0.22;

        gl_FragColor = vec4(color*.86, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createSkyDomeMaterial(topHex: string, bottomHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uBottom: { value: new THREE.Color(bottomHex) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform float uTime;
      varying vec3 vDir;

      void main() {
        float h = clamp(vDir.y * 0.65 + 0.38, 0.0, 1.0);
        vec3 col = mix(uBottom, uTop, pow(h, 0.78));
        // Soft hand-painted twilight cloud wisps
        float band = sin(vDir.x * 5.0 + uTime * 0.08) * cos(vDir.z * 4.0 - uTime * 0.06);
        float cloud = smoothstep(0.18, 0.55, h) * (1.-smoothstep(.35,.75,h)) * smoothstep(0.25, 0.8, band);
        col += mix(uBottom, vec3(1.0, 0.88, 0.72), 0.45) * cloud * 0.14;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createSpinAuraMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uIntensity: { value: 0.5 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float d = (r - .72) * 7.; float ring = exp(-d*d);
        float streaks = 0.6 + 0.4 * sin(ang * 6.0 - uTime * 16.0);
        float alpha = ring * streaks * uIntensity * (1.-smoothstep(.84,1.,r));
        gl_FragColor = vec4(uColor * 1.35, alpha);
      }
    `,
  });
}

// Warm and cool strip lights reflected by curved brass, approximated in
// view space. No environment-map baking pass required at startup or on HMR.
function stripLights(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_fragment_end>',
    /* glsl */ `
    #include <lights_fragment_end>
    vec3 r = reflect(-geometryViewDir,normal);
    float longStrip = smoothstep(.46,.62,r.y)*(1.-smoothstep(.64,.76,r.y));
    float edgeStrip = smoothstep(.77,.94,-r.x);
    float glint = pow(max(0.,dot(r, normalize(vec3(.57,.14,.68)))),58.);
    vec3 strips = vec3(1.,.82,.54)*(longStrip*.95+glint*3.2)
                + vec3(.63,.84,1.)*edgeStrip*1.26;
    reflectedLight.indirectSpecular+=material.specularColorBlended*(.25+strips*(1.-material.roughness));
  `
  );
}

export function lightSculptures(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial)
      o.material.onBeforeCompile = stripLights;
  });
}

export function createVignette() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: 'varying vec2 v; void main(){v=uv-.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: /* glsl */ `
      varying vec2 v;
      void main(){
        vec2 p=v*vec2(1.42,1.);
        float vignette=smoothstep(.27,.87,length(p));
        gl_FragColor=vec4(.064,.017,.066,vignette*.63);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  quad.renderOrder = 99;
  return quad;
}

// Edge-only shell so invulnerability and guards never cover the equipment.
export function createGuardMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTint: { value: new THREE.Color() }, uPulse: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 n,v;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform float uPulse;
      varying vec3 n,v;
      void main(){
        float edge=1.-abs(dot(normalize(n),normalize(v)));
        gl_FragColor=vec4(uTint, (.038+edge*edge*1.27)*uPulse);
        #include <colorspace_fragment>
      }`,
  });
}
