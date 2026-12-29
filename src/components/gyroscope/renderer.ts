import fragment from './material.glsl?raw'
import { buildGeometry, rotations } from './geometry'

const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 direction;
layout(location=2) in vec2 type;
uniform mat3 pose;
uniform vec2 scale;
out vec3 position;
out vec3 normal;
out vec3 localPoint;
flat out vec2 surface;
void main() {
    normal = pose * direction;
    position = pose * point;
    localPoint = point;
    surface = type;
    float w = 1. - position.z / 6.;
    gl_Position = vec4(position.xy * scale, -position.z * .5, w);
}`

export function createRenderer(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!gl) return null

    const program = gl.createProgram()!
    for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(type)!
        gl.shaderSource(shader, src)
        gl.compileShader(shader)
        gl.attachShader(program, shader)
        gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.warn('陀螺仪着色器不可用', gl.getProgramInfoLog(program))
        return null
    }
    gl.useProgram(program)
    const pose = gl.getUniformLocation(program, 'pose')
    const scale = gl.getUniformLocation(program, 'scale')
    const { vertices, indices, parts } = buildGeometry()
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    for (let i = 0; i < 3; i++) {
        gl.vertexAttribPointer(i, i === 2 ? 2 : 3, gl.FLOAT, false, 32, i * 12)
        gl.enableVertexAttribArray(i)
    }
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)

    return {
        resize() {
            const dpr = Math.min(2, Math.max(1.65, devicePixelRatio))
            canvas.width = Math.round(canvas.clientWidth * dpr)
            canvas.height = Math.round(canvas.clientHeight * dpr)
            gl.viewport(0, 0, canvas.width, canvas.height)
            gl.uniform2f(scale, canvas.height / canvas.width / 1.43, 1 / 1.43)
        },
        draw(t: number, yaw: number, pitch: number) {
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
            const frames = rotations(t, yaw, pitch)
            parts.forEach(({ start, count }, index) => {
                gl.uniformMatrix3fv(pose, false, frames[index])
                gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, start * indices.BYTES_PER_ELEMENT)
            })
        },
    }
}
