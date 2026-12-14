// Fondo vivo en WebGL: humo volumétrico, reflectores, láseres, grano.
// Las propiedades de `bg` se animan con GSAP desde las escenas.
export const bg = {
  a: [1.0, 0.16, 0.42], // color A (magenta)
  b: [0.0, 0.82, 1.0], // color B (cian)
  c: [1.0, 0.62, 0.05], // color C (oro)
  energy: 0.35, // intensidad general de láseres/luces
  lasers: 0.4, // cantidad de láseres visibles
  focus: 0.0, // 1 = todos los reflectores apuntan al centro
  flash: 0.0, // destello blanco
  dim: 0.0, // apagón (1 = negro)
  beat: 0.0, // pulso del beat (lo pone lib/beat.ts)
  speed: 1.0,
};

export type RGB = [number, number, number];
export const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC;
uniform float uEnergy; uniform float uLasers; uniform float uFocus; uniform float uFlash; uniform float uDim; uniform float uBeat;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
// haz de luz desde 'o' con dirección 'ang'
float beam(vec2 p, vec2 o, float ang, float w){
  vec2 d = vec2(sin(ang), cos(ang));
  vec2 q = p - o; float t = dot(q, d); if (t < 0.) return 0.;
  float dist = length(q - d*t);
  return smoothstep(w*t+.004, 0., dist) * exp(-t*.55);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec2 p = (gl_FragCoord.xy - .5*uRes) / uRes.y;
  float t = uTime;
  // humo
  float smoke = fbm(p*2.2 + vec2(t*.03, -t*.05)) ; smoke = fbm(p*1.6 + smoke*1.8 + vec2(-t*.02, t*.015));
  vec3 col = vec3(.012,.008,.03);
  col += mix(uA, uB, smoothstep(.2,.8,uv.x + .2*sin(t*.07))) * pow(smoke, 2.4) * .55 * (0.45+uEnergy);
  // brillo de escenario en el piso
  col += uC * exp(-pow((uv.y)*3.2, 2.)) * .18 * (0.4+uEnergy) * (0.6+.4*sin(uv.x*6.+t*.5)) * (1. + 1.4*uBeat);
  // reflectores (vienen de arriba y barren)
  float spot = 0.;
  for (int i=0;i<4;i++){
    float fi = float(i);
    vec2 o = vec2(-.9 + fi*.6, .65);
    float sweep = sin(t*(.25+fi*.07) + fi*1.9)*.55;
    float target = atan(-o.x, -(o.y+.1)) ;
    float ang = 3.14159 + mix(sweep + (fi-1.5)*.18, -target, uFocus);
    float b = beam(p, o, ang, .14 - uFocus*.07);
    spot += b;
    col += mix(uA, mix(uB, uC, fi/3.), fi/3.) * b * (.25 + smoke*.9) * (0.4 + uEnergy*1.2) * (1. + .6*uBeat*uEnergy);
  }
  // láseres desde el piso
  for (int i=0;i<6;i++){
    float fi = float(i);
    vec2 o = vec2(-1.1 + fi*.44, -.6);
    float ang = sin(t*(.6+fi*.13)+fi*2.3)*.7;
    float b = beam(p, o, ang, .006);
    float on = step(fi/6., uLasers);
    col += (mod(fi,2.)<1. ? uB : uA) * b * on * 1.6 * uEnergy * (.55 + 1.3*uBeat);
  }
  // foco central
  col += uC * exp(-dot(p - vec2(0., .02), p - vec2(0., .02)) * 6.) * uFocus * .35;
  // viñeta, grano, apagón, flash
  col *= (1. - .55*pow(length(p*vec2(.8,1.1)), 2.2)) * (1. + .12*uBeat*uEnergy);
  col += (h(gl_FragCoord.xy + fract(t*13.)*100.) - .5) * .045;
  col = mix(col, vec3(0.), uDim);
  col += uFlash;
  col = 1. - exp(-col * 1.35); // tonemap
  gl_FragColor = vec4(col, 1.);
}`;

export function startBackground(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) { canvas.style.background = 'radial-gradient(circle at 50% 30%, #3a0a2a, #05030a 70%)'; return; }
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = { res: U('uRes'), time: U('uTime'), a: U('uA'), b: U('uB'), c: U('uC'), en: U('uEnergy'), las: U('uLasers'), foc: U('uFocus'), fl: U('uFlash'), dim: U('uDim'), beat: U('uBeat') };
  // resolución reducida: el humo no necesita más y las laptops lo agradecen
  const scale = 0.5;
  const resize = () => {
    canvas.width = Math.round(innerWidth * scale); canvas.height = Math.round(innerHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize(); addEventListener('resize', resize);
  let time = 0, last = performance.now();
  const frame = (now: number) => {
    time += ((now - last) / 1000) * bg.speed; last = now;
    gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform1f(u.time, time + 100);
    gl.uniform3fv(u.a, bg.a); gl.uniform3fv(u.b, bg.b); gl.uniform3fv(u.c, bg.c);
    gl.uniform1f(u.en, bg.energy); gl.uniform1f(u.las, bg.lasers); gl.uniform1f(u.foc, bg.focus);
    gl.uniform1f(u.fl, bg.flash); gl.uniform1f(u.dim, bg.dim); gl.uniform1f(u.beat, bg.beat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
