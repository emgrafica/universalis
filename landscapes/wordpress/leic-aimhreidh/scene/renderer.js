import { settings, seasonAt } from './settings.js';
import phasianus from './phasianus.js';

const color = `
uniform highp sampler2DArray photos;
uniform int season;
uniform float phase;
uniform float blendWindow;

vec3 hsb(vec3 c) {
  float v = max(max(c.r,c.g),c.b), d = v-min(min(c.r,c.g),c.b), h = 0.;
  if (d > 0.) {
    if (v == c.r) h = (c.g-c.b)/d;
    else if (v == c.g) h = 2.+(c.b-c.r)/d;
    else h = 4.+(c.r-c.g)/d;
  }
  return vec3(fract(h/6.),v > 0. ? d/v : 0.,v);
}

vec3 rgb(vec3 c) {
  vec3 chroma = clamp(abs(fract(c.x+vec3(1.,2./3.,1./3.))*6.-3.)-1.,0.,1.);
  return c.z*mix(vec3(1.),chroma,c.y);
}

vec3 seasonal(vec2 uv) {
  vec3 from = texture(photos,vec3(uv,float(season))).rgb;
  if (phase <= 0.) return from;
  vec3 a = hsb(from);
  float opening = (1.-a.y)*(1.-blendWindow);
  float blend = smoothstep(opening,opening+blendWindow,phase);
  if (blend <= 0.) return from;
  vec3 to = texture(photos,vec3(uv,float((season+1)%4))).rgb;
  if (blend >= 1.) return to;
  vec3 b = hsb(to);
  if (a.y < .00001) a.x = b.x;
  if (b.y < .00001) b.x = a.x;
  float hue = a.x + (fract(b.x-a.x+.5)-.5)*blend;
  return rgb(vec3(hue,mix(a.yz,b.yz,blend)));
}`;

const geometry = `
uniform vec4 framing;
vec2 sourceUV(vec2 screen) { return framing.xy + screen*framing.zw; }
bool outside(vec2 uv) { return any(lessThan(uv,vec2(0))) || any(greaterThanEqual(uv,vec2(1))); }
`;

const surfaceVertex = `#version 300 es
out vec2 screen;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p*2.-1.,0.,1.);
  screen = vec2(p.x,1.-p.y);
}`;

const surfaceFragment = `#version 300 es
precision highp float;
in vec2 screen;
out vec4 result;
uniform float underlay;
${geometry}
${color}
void main() {
  vec2 uv = sourceUV(screen);
  vec3 ground = vec3(.028);
  result = vec4(outside(uv) ? ground : mix(ground,seasonal(uv),underlay),1.);
}`;

const pointVertex = `#version 300 es
precision highp float;
out vec3 vColor;
flat out float vAlpha;
uniform sampler2D regions;
uniform sampler2D material;
uniform ivec2 grid;
uniform vec2 viewAngle;
uniform float zoom;
uniform float time;
uniform float strength;
uniform vec3 previewStyle;
uniform int view;
uniform float sheenPower;
uniform float volumeDepth;
uniform float audioLevel;
uniform float audioClock;
${geometry}
${color}

float hash(float id) {
  uint bits = uint(id) + 0x9e3779b9u;
  bits = (bits ^ (bits >> 16u)) * 0x21f0aaadu;
  bits = (bits ^ (bits >> 15u)) * 0x735a2d97u;
  return float((bits ^ (bits >> 15u)) >> 8u) / 16777216.;
}
vec3 spread(float id) {
  float a = hash(id+1.)*6.2831853, z = hash(id+2.)*2.-1.;
  float r = .18+hash(id+3.)*.52, q = sqrt(1.-z*z);
  return vec3(cos(a)*q*r,sin(a)*q*r,z*r*.85);
}
vec3 rotate(vec3 p) {
  float cy=cos(viewAngle.x), sy=sin(viewAngle.x), cx=cos(viewAngle.y), sx=sin(viewAngle.y);
  p = vec3(p.x*cy+p.z*sy,p.y,p.z*cy-p.x*sy);
  return vec3(p.x,p.y*cx-p.z*sx,p.y*sx+p.z*cx);
}
vec3 linearToSrgb(vec3 c) {
  return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
void main() {
  float id = float(gl_VertexID);
  vec2 cell = vec2(gl_VertexID%grid.x,gl_VertexID/grid.x);
  vec2 uv = (cell+vec2(hash(id*7.+9.),hash(id*7.+19.)))/vec2(grid);
  gl_PointSize = 1.;
  vAlpha = 0.;
  gl_Position = vec4(2,2,0,1);
  if (outside(uv)) return;
  vec4 zone = texture(regions,uv);
  float region = zone.r*255.;
  // Independent density and brightness for the existing sky, cloud and terrain masks.
  float density = region < 1.5 ? .84 : region < 2.5 ? .79 : .99;
  if (hash(id+61.) > density * previewStyle.y) return;
  if (previewStyle.x > 0.) gl_PointSize = previewStyle.x * (1. + step(.5, hash(id+39.)));
  vColor = seasonal(uv);
  float v = hsb(vColor).z;
  float seed = hash(id+4.)*6.2831853;
  float aspect = 4./3.;
  float depth = hash(id*7.+101.);
  float relief = region > 2.5 ? zone.g*.54+v*.22 : zone.g*.26+v*.05;
  // Both views occupy the full depth range. Relief redistributes the extrusion
  // toward its local surface while keeping front, middle and rear particles.
  if (view == 2) depth += (relief-.29)*.46*4.*depth*(1.-depth);
  float z = (depth-.5)*volumeDepth;
  // At zero rotation, cancel the perspective scale so colours register with
  // the photograph. Rotation then reveals the independently distributed depth.
  vec3 pos = vec3((uv-.5)*vec2(aspect,-1.)*(1.-z*.42),z);
  if (view != 2) pos.xy += spread(id).xy*.08;
  float flow = sin(time*.23+seed)*.008;
  vec3 drift = vec3(-pos.y,pos.x,pos.z*.18)*flow;
  drift += vec3(sin(time*.7+seed),cos(time*.51+seed*1.3),sin(time*.43+seed*1.7))*.0045;
  pos += drift*strength*(region < 1.5 ? 1.7 : region < 2.5 ? .65 : 1.);
  // Keep atmospheric movement within its source mask.
  if (region < 2.5 && texture(regions,uv+drift.xy*strength*vec2(.75,-1.)).r*255. > 2.5) pos.xy -= drift.xy*strength*(region < 1.5 ? 1.7 : .65);
  float ripple = sin(audioClock*17.-length(pos)*8.);
  vec3 jitter = vec3(sin(audioClock*31.+seed),cos(audioClock*24.+seed*1.7),sin(audioClock*27.+seed*2.4));
  pos += (pos*ripple*.027+jitter*.014)*audioLevel;
  vec3 p = rotate(pos);
  vec2 framed = (p.xy/vec2(aspect,-1.) * (zoom/(1.-p.z*.42)) + .5-framing.xy)/framing.zw;
  gl_Position = vec4(framed.x*2.-1.,1.-framed.y*2.,clamp(.5-p.z,-.99,.99),1.);
  vAlpha = 1.;
  if (view == 3) {
    int entry = min(255,int(hash(id+817.)*256.));
    vec3 base = texelFetch(material,ivec2(entry,0),0).rgb;
    vec3 neighbor = texelFetch(material,ivec2(entry,1),0).rgb;
    float glint = sin(time*.45+seed+viewAngle.x*8.+viewAngle.y*5.)*.5+.5;
    vec3 reflected = linearToSrgb(mix(base,neighbor,glint)*(.8+pow(glint,8.)*sheenPower));
    vColor = mix(vColor,reflected*(.30+.70*v),.65);
  }
}`;

const pointFragment = `#version 300 es
precision highp float;
in vec3 vColor;
flat in float vAlpha;
out vec4 result;
void main() { result = vec4(vColor,vAlpha); }`;

const regionFiles = ['cloud_shapes.svg','sky_area.svg',
  ...Array.from({ length: 8 }, (_, index) => 'region-' + String(index + 3).padStart(2, '0') + '.png')];

export function loadImage(path) {
  const image = new Image();
  image.src = path;
  return image.decode().then(() => image);
}

async function regionMap() {
  const images = await Promise.all(regionFiles.map(file => loadImage('assets/' + file)));
  const canvas = Object.assign(document.createElement('canvas'), { width: 1000, height: 750 });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const pixels = new Uint8Array(1000 * 750 * 2);
  for (const [level, image] of images.entries()) {
    ctx.clearRect(0, 0, 1000, 750);
    ctx.drawImage(image, 0, 0, 1000, level < 2 ? 374 : 750);
    const rgba = ctx.getImageData(0, 0, 1000, 750).data;
    for (let i = 0; i < 750000; i++) {
      if (rgba[i * 4 + 3] < 128 || (level === 1 && pixels[i * 2] === 1)) continue;
      pixels[i * 2] = level + 1;
      pixels[i * 2 + 1] = level < 2 ? (level === 0 ? 72 : 16) : Math.min(255, 105 + (level - 2) * 20);
    }
  }
  // Unassigned samples below the inherited atmosphere mask form the base terrain.
  for (let i = 0; i < 750000; i++) {
    if (pixels[i * 2]) continue;
    pixels[i * 2] = 3;
    pixels[i * 2 + 1] = 120 + Math.floor(i / 1000 / 750 * 80);
  }
  return pixels;
}

function program(gl, vertex, fragment) {
  const linked = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(linked, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(linked);
  if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(linked));
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(linked, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(linked, i).name;
    uniforms[name] = gl.getUniformLocation(linked, name);
  }
  return { linked, uniforms };
}

function texture(gl, unit, target, filter) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  const image = gl.createTexture();
  gl.bindTexture(target, image);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter);
  return image;
}

function iisaPixels(palette, response) {
  const data = new Float32Array(256 * 2 * 3);
  const total = palette.reduce((sum, color) => sum + color.weight, 0);
  for (let i = 0; i < 256; i++) {
    let remaining = (i + 0.5) / 256 * total;
    let index = 0;
    while (index < palette.length - 1 && remaining >= palette[index].weight) {
      remaining -= palette[index++].weight;
    }
    const neighbor = response.neighborIndices[index]?.[1] ?? index;
    for (const [row, entry] of [palette[index], palette[neighbor]].entries()) {
      const bytes = entry.hex.slice(1).match(/../g);
      data.set(bytes.map(hex => {
        const channel = parseInt(hex, 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      }), (row * 256 + i) * 3);
    }
  }
  return data;
}

export async function createRenderer(canvas, spring) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw Error('WebGL 2 is unavailable');
  const surface = program(gl, surfaceVertex, surfaceFragment);
  const points = program(gl, pointVertex, pointFragment);
  const { palette, response } = phasianus.canonicalParameters;
  const regions = await regionMap();

  const seasonalTexture = texture(gl, 0, gl.TEXTURE_2D_ARRAY, gl.NEAREST);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 2000, 1500, 4);
  function uploadSeason(image, season) {
    if (image.naturalWidth !== 2000 || image.naturalHeight !== 1500) throw Error('Seasonal images must share the 2000 × 1500 source frame');
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, season, 2000, 1500, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }
  uploadSeason(spring, 0);
  texture(gl, 1, gl.TEXTURE_2D, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 1000, 750, 0, gl.RG, gl.UNSIGNED_BYTE, regions);
  texture(gl, 2, gl.TEXTURE_2D, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB32F, 256, 2, 0, gl.RGB, gl.FLOAT, iisaPixels(palette, response));
  if (gl.getError() !== gl.NO_ERROR) throw Error('Seasonal textures could not be prepared');

  function bind({ linked, uniforms }, view, phase) {
    gl.useProgram(linked);
    gl.uniform1i(uniforms.photos, 0);
    gl.uniform1i(uniforms.season, seasonAt(phase));
    gl.uniform1f(uniforms.phase, phase % 1);
    gl.uniform1f(uniforms.blendWindow, settings.blendWindow);
    gl.uniform4f(uniforms.framing, view.left / 2000, view.top / 1500, view.width / 2000, view.height / 1500);
    return uniforms;
  }

  return {
    setSeasons(remaining) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, seasonalTexture);
      remaining.forEach((image, index) => uploadSeason(image, index + 1));
      if (gl.getError() !== gl.NO_ERROR) throw Error('Seasonal textures could not be prepared');
    },
    draw({ mode, phase, time, strength, yaw, pitch, zoom, audioLevel = 0, audioClock = 0, fullWidth = false }) {
      const { width, height } = canvas;
      const framing = window.LandscapeFraming;
      const view = fullWidth ? framing.fullWidth(width, height) : framing.camera(width, height);
      if (!fullWidth) view.top = (1500 - view.height) * settings.verticalCropAnchor;
      if (!fullWidth && mode !== 'fill') {
        const scale = Math.min(width / 2000, height / 1500);
        view.width = width / scale;
        view.height = height / scale;
        view.left = (2000 - view.width) / 2;
        view.top = (1500 - view.height) / 2;
      }
      const framed = mode === 'fit' || mode === 'fill';
      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const surfaceUniforms = bind(surface, view, phase);
      const alignment = Math.max(0, Math.cos(yaw) * Math.cos(pitch));
      // Preserve the photograph's colour at the front of the cloud. Fade the
      // image as the view turns so the side reads as a particle volume.
      const underlay = mode === 'depth' ? .08 * alignment ** 14 : .99 * alignment ** 7;
      gl.uniform1f(surfaceUniforms.underlay, framed ? 1 : underlay * (1 - 0.55 * audioLevel));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (framed) return;

      const pointUniforms = bind(points, view, phase);
      const sourceArea = (width * height) / (view.width * view.height) * 2000 * 1500;
      const count = Math.max(1, Math.min(settings.maxParticles, sourceArea / 1.12 ** 2));
      const columns = Math.max(1, Math.floor(Math.sqrt(count * 4 / 3)));
      const rows = Math.max(1, Math.floor(count / columns));
      gl.uniform2i(pointUniforms.grid, columns, rows);
      gl.uniform1i(pointUniforms.regions, 1);
      gl.uniform1i(pointUniforms.material, 2);
      gl.uniform1f(pointUniforms.time, time);
      const look = window.StudioParticlePreviewStyle;
      gl.uniform3f(pointUniforms.previewStyle, look?.size ?? 0, look?.density ?? 1, look?.ambient ?? 1);
      gl.uniform1f(pointUniforms.strength, strength * (look?.ambient ?? 1));
      gl.uniform1f(pointUniforms.zoom, zoom);
      gl.uniform1f(pointUniforms.sheenPower, response.sheenStrength);
      gl.uniform1f(pointUniforms.volumeDepth, settings.volumeDepth);
      gl.uniform1f(pointUniforms.audioLevel, audioLevel);
      gl.uniform1f(pointUniforms.audioClock, audioClock);
      gl.uniform2f(pointUniforms.viewAngle, yaw, pitch);
      gl.uniform1i(pointUniforms.view, mode === 'depth' ? 2 : mode === 'iisa' ? 3 : 1);
      gl.enable(gl.DEPTH_TEST);
      gl.drawArrays(gl.POINTS, 0, columns * rows);
    }
  };
}
