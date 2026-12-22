import * as THREE from 'three'

// Girdle and dome dimensions in mm. Keep the lower edge inside the bezel
// and vary crown height for stones that rely on a curved light path.
function oval(height: number) {
  const section = [
    new THREE.Vector2(0, -1.05),
    new THREE.Vector2(4.75, -1.05),
    new THREE.Vector2(4.99, -0.88),
    new THREE.Vector2(5, 0.06),
  ]
  for (let j = 48; j >= 0; j--) {
    const r = j / 48
    section.push(new THREE.Vector2(5 * r, 0.14 + height * (1 - r * r) * (1 + 0.18 * r * r)))
  }
  const g = new THREE.LatheGeometry(section, 144)
  g.scale(1, 1, 1.2)
  return g
}

const vertexShader = /* glsl */ `
  varying vec3 point;
  varying vec3 surface;
  varying vec3 eye;
  void main() {
    point = position;
    surface = normal;
    vec4 world = modelMatrix * vec4(position, 1.);
    vec3 toEye = isOrthographic
      ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])
      : cameraPosition - world.xyz;
    eye = inverse(mat3(modelMatrix)) * toEye;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

// All mineral fields use object coordinates. Only the reflected cards, light
// bands and refracted paths move as the viewer rotates around the stone.
const fields = /* glsl */ `
  #include <common>
  varying vec3 point;
  varying vec3 surface;
  varying vec3 eye;
  uniform mat4 modelMatrix;
  uniform sampler2D studio;
  uniform vec3 bodyColor;

  float fleck(vec2 p) {
    vec3 v = fract(vec3(p.xyx) * vec3(0.1031,0.11369,0.13787));
    v += dot(v, v.yzx + 19.19);
    return fract((v.x + v.y) * v.z);
  }
  float field(vec2 p) {
    vec2 f = fract(p);
    f = f*f*(3.-2.*f);
    vec2 i = floor(p);
    return mix(mix(fleck(i), fleck(i+vec2(1,0)), f.x),
               mix(fleck(i+vec2(0,1)), fleck(i+vec2(1)), f.x), f.y);
  }
  float mineral(vec2 p) {
    mat2 octave = mat2(1.724,1.22,-1.22,1.724);
    float x = 0.;
    float scale = 0.52;
    for(int j=0;j<5;j++) {
      x += scale * field(p);
      p = octave*p + vec2(14.13,19.87);
      scale *= .5;
    }
    return x;
  }

  // Grain scalar and distance to a neighboring grain, for pyrite specks,
  // quartz crystals and narrow matrix seams between turquoise nodules.
  vec2 crystals(vec2 p) {
    vec2 q = floor(p), f = fract(p);
    float d=10., d2=10., tint=0.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) {
      vec2 c = vec2(float(i),float(j));
      vec2 cell = q+c;
      vec2 r = c + vec2(fleck(cell),fleck(cell+13.62)) - f;
      float k = dot(r,r);
      if(k<d) {
        d2=d;
        d=k;
        tint=fleck(cell+3.98);
      } else d2=min(d2,k);
    }
    return vec2(tint, sqrt(d2)-sqrt(d));
  }
  vec3 hue(float h) {
    return .5 + .5*cos(vec3(0.,-2.094,2.094)+6.283*h);
  }
  vec3 lightFrom(vec3 d, float blur) {
    return textureLod(studio,equirectUv(normalize(mat3(modelMatrix)*d)),blur).rgb;
  }
  float band(float d, float width) {
    float w = max(width, fwidth(d)*.55);
    return exp(-d*d/(w*w))*width/w;
  }
`

const star = /* glsl */ `
  // Three families of parallel inclusions produce six rays. Project the
  // viewing half-vector onto the dome, then test against each fiber axis.
  vec2 delta = p/5. - halfDir.xz*vec2(1.08,1.28);
  float glint = 0.;
  for(int k=0;k<3;k++) {
    float a = .43 + 1.0472*float(k);
    float d = dot(delta,vec2(cos(a),sin(a)));
    glint += .65*band(d,.013) + .18*band(d,.043) + .085*band(d,.104);
  }
  float dist = length(delta);
  float glow = .21*exp(-7.*dist);
  vec3 flash = mix(vec3(.69,.39,.17),vec3(.65,.83,1.),step(.06,bodyColor.b));
  albedo *= (.46+1.13*clouds)*(.55+.95*pow(ndv,2.));
  emission = flash*(glint*exp(-1.65*dist) + glow)*(.75+.5*grain);
  gloss = .012;
`

const chatoyant = /* glsl */ `
  float d = p.x/5. - halfDir.x*1.18;
  float hair = field(p * vec2(.62,30.));
  float silk = .72 + .38*hair + .17*grain;
  float tangent = dot(n,normalize(vec3(0.,1.,halfDir.z)));
  float gleam = silk*mix(.23,1.,smoothstep(.1,1.,tangent));
`

const granite = /* glsl */ `
  vec2 q = mineralPoint + .14*vec2(field(mineralPoint*6.),field(mineralPoint*6.+31.));
  vec2 crystal = crystals(q*vec2(2.9,3.4));
  float textureFine = field(q*16.);
  float soil = .57*crystal.x+.33*field(q*3.6)+.10*textureFine;
  vec3 quartz = mix(vec3(.10,.077,.068),vec3(.72,.63,.53),smoothstep(.25,.76,soil));
  vec3 mica = vec3(.019,.014,.012)*(.52+1.5*textureFine);
  vec3 stone = mix(mica,quartz,smoothstep(.255,.35,soil));
  albedo = stone*(.62+.43*textureFine+.27*grain);
  albedo *= mix(.63,1.,smoothstep(.0,.042,crystal.y));
`

// Assemble the selected material only. The generated GPU program for a simple
// jade or pearl has no star, vein or crystal loops.
const patterns: Record<string, string> = {
  'star-sapphire': star,
  'black-star-sapphire': star,
  'cats-eye':
    chatoyant +
    /* glsl */ `
    albedo *= silk*(.28 + .82*band(d,.54));
    emission = gleam*(vec3(1.,.40,.075)*(.44*band(d,.17) + .20*band(d,.47))
      + vec3(1.,.82,.45)*1.62*band(d,.041));
    gloss=.023;
  `,
  'brown-tiger-eye':
    chatoyant +
    /* glsl */ `
    float layers = mineral(vec2(.24*p.x,2.*p.y));
    float fiber = field(.6*p*vec2(.4,24.));
    float b = d+.41*(layers-.52)+.082*sin(7.*p.y+layers);
    float stripe = .24 + .63*layers + .31*fiber;
    albedo *= vec3(.65,.44,.29)*stripe;
    emission = gleam*stripe*(vec3(.96,.32,.048)*band(b,.34)
      + vec3(.87,.54,.23)*.32*band(b+.05,.132))*(.32+.85*fiber);
    gloss=.016;
  `,
  pearl: /* glsl */ `
    // Broad subsurface nacre with thin-film color changes near grazing angles.
    float phase = 1.64*ndv + .64*clouds + .08*field(20.*p);
    vec3 nacre = mix(vec3(1.),.45+1.1*hue(phase),.24);
    albedo *= nacre * (.31 + .58*ndv);
    emission = .18*vec3(1.,.87,.73)*pow(1.-ndv,1.3)
      + .12*nacre*lightFrom(reflection,5.9)
      + .71*vec3(1.,.97,.95)*pow(max(0.,dot(n,halfDir)),104.);
    gloss=.085;
    blur=4.05;
  `,
  carnelian: /* glsl */ `
    float silk = mineral(p*vec2(.57,1.32)+clouds*.8);
    albedo *= (.53+.44*silk+.34*clouds)*mix(.45,1.,ndv);
    emission = vec3(.11,.012,.002)*silk*pow(1.-ndv,.73);
  `,
  jasper: /* glsl */ `
    vec2 warp = vec2(mineral(p*.53),mineral(p*.54+18.3));
    float agate = p.y - .39*p.x + 3.4*warp.x + .47*warp.y;
    float vein = sin(agate*9.37 + 3.*clouds);
    float streak = field(vec2(1.31*agate, p.x*.45));
    albedo *= .24+1.42*streak;
    albedo = mix(albedo,vec3(.016,.006,.004),smoothstep(.23,.81,vein)*.93);
    albedo = mix(albedo,vec3(.47,.22,.115),smoothstep(.73,.97,-vein)*streak);
    albedo *= .49+.86*clouds+.25*grain;
  `,
  'black-jade': /* glsl */ `
    albedo *= .57 + .92*clouds;
    albedo += vec3(.008,.008,.006)*max(0.,clouds-.5);
    gloss=.021;
  `,
  jade: /* glsl */ `
    vec2 haze = vec2(mineral(p*.8),mineral(p*.9+8.61));
    float inclusions = mineral(.7*p+2.4*haze);
    albedo *= .51 + .63*clouds + .45*inclusions;
    emission = vec3(.085,.117,.027)*(1.-ndv)*inclusions;
    blur=3.5;
  `,
  bloodstone: /* glsl */ `
    float iron = mineral(p*2.+clouds);
    albedo *= .55+.76*clouds;
    albedo = mix(albedo, vec3(.29,.017,.009),smoothstep(.70,.8,iron));
    gloss=.017;
  `,
  hematite: /* glsl */ `
    albedo *= .13;
    gloss=.094;
    blur=4.27;
    emission = .033*lightFrom(reflection,5.);
  `,
  turquoise: /* glsl */ `
    vec2 matrix = crystals(.30*p+ .58*vec2(clouds,mineral(p*.65+4.23)) + field(p*10.)*.042);
    float vein = smoothstep(.009,.078,matrix.y);
    float stain = smoothstep(.39,.68,mineral(p*1.3+11.81));
    albedo *= .73+.37*matrix.x+.25*clouds;
    albedo = mix(albedo,vec3(.115,.043,.019)*(.48+grain), (1.-vein)*(.32+.68*stain));
    gloss=.018;
  `,
  'lapis-lazuli': /* glsl */ `
    vec2 crystal = crystals(p*9.+clouds);
    float pyrite = smoothstep(.957,.995,crystal.x)*smoothstep(.08,.37,crystal.y);
    albedo *= .57+.78*clouds;
    albedo = mix(albedo,vec3(.62,.31,.033),pyrite*clouds*.83);
    emission = .084*pyrite*vec3(1.,.61,.12)*lightFrom(reflection,3.);
    gloss=.016;
  `,
  marble: /* glsl */ `
    float seam = p.y*.24+.17*p.x+.87*mineral(.72*p)+.37*clouds;
    float vein = abs(fract(seam)-.5);
    albedo *= .75+.33*clouds+.17*grain;
    albedo *= 1.-.39*band(vein,.023)-.12*band(vein,.073);
    blur=3.1;
  `,
  'granite-natural': 'vec2 mineralPoint=p;' + granite + 'albedo *= .95;',
  'granite-composite':
    /* glsl */ `
    // Trace through the white spinel cap to the granitic layer at the girdle.
    vec3 ray = refract(-v,n,1./1.72);
    float depth = max(0.,point.y) / max(.2,-ray.y);
    vec2 mineralPoint = p+ray.xz*depth;
  ` +
    granite +
    /* glsl */ `
    albedo = mix(albedo,vec3(.44,.40,.39),.21);
    gloss=.055;
    blur=1.35;
  `,
  opal: /* glsl */ `
    vec3 ray = refract(-v,n,1./1.45);
    vec2 deep = p+.25*ray.xz;
    float shard = crystals(deep*2.7+clouds*.5).x;
    float diffraction = dot(halfDir,normalize(vec3(shard-.4,.53,clouds-.47)));
    float phase = 1.69*diffraction+shard*.86+clouds;
    float play = smoothstep(.43,.84,field(deep*2.8 + shard)) * smoothstep(.15,.81,diffraction);
    albedo *= (.62+.51*clouds)*(.64+.36*ndv);
    emission = .58*pow(hue(phase),vec3(2.))*play;
    gloss=.029;
  `,
}

export function createCabochon(id: string, color: string, env: THREE.Texture): THREE.Object3D {
  const height = id.includes('star-sapphire') ? 2.74 : id === 'cats-eye' ? 2.46 : 2.01
  const material = new THREE.ShaderMaterial({
    uniforms: {
      studio: { value: env },
      bodyColor: { value: new THREE.Color(color) },
    },
    vertexShader,
    fragmentShader:
      fields +
      /* glsl */ `
      void main() {
        vec3 v=normalize(eye), n=normalize(surface);
        vec3 reflection=reflect(-v,n);
        float ndv=clamp(dot(n,v),0.,1.);
        vec2 p=point.xz;
        float edge=length(p/vec2(5.,6.));
        vec3 white = lightFrom(vec3(0.,1.,0.),8.);
        white /= max(.01,white.g);
        vec3 key = normalize(vec3(-.21 - .42*(white.r-white.b),1.,-.39));
        vec3 halfDir = normalize(key + .67*v);
        float clouds = mineral(p*.61+3.1);
        float filterWidth = max(length(dFdx(p)),length(dFdy(p)));
        float grain = mix(fleck(floor(p*61.)),.5,smoothstep(.027,.13,filterWidth));
        vec3 albedo=bodyColor;
        vec3 emission=vec3(0.);
        float gloss=.024;
        float blur=2.4;
        ${patterns[id] ?? ''}
        vec3 reflected = lightFrom(reflection,blur);
        float fresnel = gloss + (.55-gloss)*pow(1.-ndv,5.);
        float diffuse = .37 + .84*max(0.,dot(n,key));
        float occlusion = 1.-.54*smoothstep(.83,1.,edge);
        vec3 light = white*diffuse*albedo*(1.-fresnel)+emission;
        // The underside seen through an open shank is flat and shaded by
        // the gallery. Do not repeat the dome's star or fire on that face.
        vec3 back = .32*albedo*white+.008*reflected;
        vec3 top = light+fresnel*reflected;
        gl_FragColor = vec4(mix(back,top,smoothstep(-.7,.08,n.y))*occlusion,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new THREE.Mesh(oval(height), material)
  mesh.name = id
  mesh.position.y = 14
  return mesh
}
