import { styleIds, type SceneId, type Style } from '../catalog.ts'
import { randomStream } from './weather.ts'
import { makeMask } from './masks.ts'
import { roomAnchor, turnSeconds, type Anchor } from './rooms.ts'
import type { Motion } from './motion.ts'

import common from './shaders/common.glsl?raw'
import main from './shaders/main.glsl?raw'
import finish from './shaders/finish.glsl?raw'
import fire from './shaders/fire.glsl?raw'
import city from './shaders/city.glsl?raw'
import coast from './shaders/coast.glsl?raw'
import garden from './shaders/garden.glsl?raw'
import aurora from './shaders/aurora.glsl?raw'
import snow from './shaders/winter.glsl?raw'
import galaxy from './shaders/galaxy.glsl?raw'
import jellies from './shaders/jellies.glsl?raw'
import library from './shaders/library.glsl?raw'
import cafe from './shaders/cafe.glsl?raw'
import train from './shaders/train.glsl?raw'
import pageVert from './shaders/page.vert?raw'
import pageFrag from './shaders/page.frag?raw'
import pointsVert from './shaders/points.vert?raw'
import pointsFrag from './shaders/points.frag?raw'

const sources: Record<SceneId, string> = {
  alpine: fire,
  hearth: '#define HEARTH\n' + fire,
  tokyo: city,
  library,
  cafe,
  train,
  coast,
  forest: '#define FOREST\n' + garden,
  aurora,
  snow,
  sakura: garden,
  galaxy,
  jellies,
}

const vertex = `
layout(location=0) in vec2 p;
out vec2 vScreen;
void main() {
  gl_Position=vec4(p*2.-1.,0.,1.);
  vScreen=vec2(p.x,1.-p.y);
}
`
type GL = WebGL2RenderingContext

// Generate matching style names in every shader. The order in the gallery
// can change without changing the meaning of a shader branch.
const defines = styleIds
  .map((id, index) => '#define STYLE_' + id.toUpperCase() + ' ' + index + '\n')
  .join('')

function compile(gl: GL, type: number, source: string) {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, '#version 300 es\n' + defines + source)
  gl.compileShader(shader)
  return shader
}
function program(gl: GL, vert: string, frag: string) {
  const program = gl.createProgram()!
  const v = compile(gl, gl.VERTEX_SHADER, vert)
  const f = compile(gl, gl.FRAGMENT_SHADER, frag)
  gl.attachShader(program, v)
  gl.attachShader(program, f)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const reason = [gl.getShaderInfoLog(v), gl.getShaderInfoLog(f), gl.getProgramInfoLog(program)].join(
      '\n',
    )
    gl.deleteProgram(program)
    throw Error(reason)
  }
  gl.deleteShader(v)
  gl.deleteShader(f)
  const uniforms = new Map<string, WebGLUniformLocation | null>()
  const use = (name: string) => {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name))
    return uniforms.get(name)!
  }
  return { program, use }
}

function texture(gl: GL, index: number, repeat = false) {
  gl.activeTexture(gl.TEXTURE0 + index)
  const texture = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, texture)
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  return texture
}

function noiseTexture(gl: GL, seed: number) {
  const random = randomStream(seed),
    size = 256
  const tex = texture(gl, 1, true)
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < data.length; i++) data[i] = random() * 256
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const next = ((y + 139) % size) * size + ((x + 49) % size)
      data[(y * size + x) * 4 + 1] = data[next * 4]
    }
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
  return tex
}

export type View = { x: number; y: number; w: number; h: number }

export type Painter = {
  switchTo(motion: Motion, image: HTMLImageElement | null, style: Style): void
  render(motion: Motion, frame: View): void
  dispose(): void
}

export function makeWebGL(gl: GL, seed = crypto.getRandomValues(new Uint32Array(1))[0]): Painter {
  const programs = new Map<SceneId, ReturnType<typeof program>>()
  const points = program(gl, pointsVert, pointsFrag)
  let page: ReturnType<typeof program> | undefined
  let anchor: Anchor | null = null
  const noise = noiseTexture(gl, seed)
  // Bind attribute zero so desktop OpenGL drivers do not need to emulate it.
  const screenTriangle = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, screenTriangle)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const art = texture(gl, 0)
  const mask = texture(gl, 2)
  // Only Film noir, Neon and the two fully generated worlds need
  // a second pass. Draw the moving particles into the same image first, so
  // even flying sparks and snow are printed in the selected medium.
  let developed: ReturnType<typeof program> | undefined
  const surface = texture(gl, 3)
  const buffer = gl.createFramebuffer()!
  let targetWidth = 0,
    targetHeight = 0
  let style: Style = 'natural'
  let useFinish = false
  let generated = false

  function beginFrame() {
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight
    gl.viewport(0, 0, w, h)
    if (!useFinish) return
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    if (targetWidth === w && targetHeight === h) return
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D, surface)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, surface, 0)
    targetWidth = w
    targetHeight = h
  }

  function finishFrame(m: Motion) {
    if (!useFinish || !developed) return
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.useProgram(developed.program)
    const u = developed.use
    gl.uniform1i(u('uScene'), 3)
    gl.uniform1i(u('uNoise'), 1)
    gl.uniform1i(u('uStyle'), styleIds.indexOf(style))
    gl.uniform1i(u('uGenerated'), Number(generated))
    gl.uniform1f(u('uTime'), m.time)
    gl.uniform1f(u('uBrightness'), m.brightness)
    gl.uniform2f(u('uSize'), gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const particleData = new Float32Array(1024 * 6)
  const particleBuffer = gl.createBuffer()!
  const particles = gl.createVertexArray()!
  gl.bindVertexArray(particles)
  gl.bindBuffer(gl.ARRAY_BUFFER, particleBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, particleData.byteLength, gl.DYNAMIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16)
  gl.bindVertexArray(null)
  let current: ReturnType<typeof program>
  function setCommon(prog: typeof current, m: Motion, frame: View) {
    const u = prog.use
    gl.useProgram(prog.program)
    gl.uniform4f(u('uFrame'), frame.w, frame.h, frame.x, frame.y)
    gl.uniform2f(u('uSize'), gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.uniform1i(u('uStyle'), styleIds.indexOf(style))
    gl.uniform1f(u('uBrightness'), useFinish ? 1 : m.brightness)
  }
  return {
    switchTo(m, image, nextStyle) {
      const id = m.scene.id
      style = nextStyle
      generated = !image
      useFinish =
        style === 'noir' ||
        style === 'neon' ||
        (generated && ['oil', 'wood', 'wash', 'paper', 'glass'].includes(style))
      if (useFinish) developed ??= program(gl, vertex, finish)
      if (!programs.has(id)) programs.set(id, program(gl, vertex, common + sources[id] + main))
      current = programs.get(id)!
      anchor = roomAnchor(id, m.tall, style)
      if (id === 'library') page ??= program(gl, pageVert, pageFrag)
      gl.useProgram(current.program)
      const u = current.use
      if (anchor) gl.uniform4fv(u('uRoom'), anchor)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, art)
      if (image) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, mask)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, makeMask(id, m.tall, style))
      gl.uniform1i(u('uImage'), 0)
      gl.uniform1i(u('uNoise'), 1)
      gl.uniform1i(u('uMask'), 2)
    },
    render(m, frame) {
      beginFrame()
      setCommon(current, m, frame)
      const u = current.use
      const w = m.weather
      gl.uniform4f(u('uWeather'), w.wind, w.intensity, w.movement, w.detail)
      gl.uniform4fv(u('uEvent'), m.events)
      gl.uniform4fv(u('uPulse'), m.pulse)
      gl.uniform4fv(u('uStreak'), m.streak)
      gl.uniform1f(u('uFlow'), m.flow)
      gl.uniform1f(u('uTime'), m.time)
      gl.uniform1f(u('uDrift'), m.drift)
      gl.uniform1f(u('uPower'), m.power)
      gl.uniform1f(u('uSeed'), m.seed)
      gl.uniform1f(u('uFlicker'), m.flicker)
      gl.uniform1f(u('uMotion'), m.motion)
      gl.uniform1i(u('uTall'), m.tall ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (!m.particles.length) return finishFrame(m)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      if (m.scene.id === 'library' && m.pulse[3] && m.pulse[2] < turnSeconds && page && anchor) {
        setCommon(page, m, frame)
        gl.uniform1f(page.use('uProgress'), m.pulse[2] / turnSeconds)
        gl.uniform1i(page.use('uTall'), Number(m.tall))
        gl.uniform1i(page.use('uNoise'), 1)
        gl.uniform1f(page.use('uPower'), m.power)
        gl.uniform4fv(page.use('uRoom'), anchor)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 98)
      }
      setCommon(points, m, frame)
      gl.bindVertexArray(particles)
      gl.bindBuffer(gl.ARRAY_BUFFER, particleBuffer)
      let n = 0
      for (const p of m.particles) {
        if (p.opacity < 0.01) continue
        particleData[n++] = p.x
        particleData[n++] = p.y
        particleData[n++] = p.size
        particleData[n++] = p.opacity
        particleData[n++] = p.kind
        particleData[n++] = p.angle
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, particleData, 0, n)
      if (n) gl.drawArrays(gl.POINTS, 0, n / 6)
      gl.bindVertexArray(null)
      gl.disable(gl.BLEND)
      finishFrame(m)
    },
    dispose() {
      gl.deleteTexture(art)
      gl.deleteTexture(noise)
      gl.deleteTexture(mask)
      gl.deleteTexture(surface)
      gl.deleteFramebuffer(buffer)
      if (developed) gl.deleteProgram(developed.program)
      gl.deleteBuffer(screenTriangle)
      gl.deleteBuffer(particleBuffer)
      gl.deleteVertexArray(particles)
      gl.deleteProgram(points.program)
      if (page) gl.deleteProgram(page.program)
      programs.forEach((p) => gl.deleteProgram(p.program))
    },
  }
}
