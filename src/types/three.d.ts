/**
 * The few parts of three.js that `RunBlocks` uses. The package has no types of
 * its own, and `@types/three` brings a physics engine and four more packages
 * (about 20 MB) into every install, the paid grading job's included.
 */
declare module 'three' {
  export class Color { constructor(value?: string | number); set(value: string | number): this; r: number; g: number; b: number }
  export class Vector2 { constructor(x?: number, y?: number); x: number; y: number }
  export class Vector3 { constructor(x?: number, y?: number, z?: number); x: number; y: number; z: number; set(x: number, y: number, z: number): this; project(camera: Camera): this }
  export class Matrix4 { makeTranslation(x: number, y: number, z: number): this; scale(by: Vector3): this }
  export class Object3D { position: Vector3; add(...children: Object3D[]): this; visible: boolean }
  export class Scene extends Object3D { background: Color | null }
  export class Camera extends Object3D { lookAt(x: number, y: number, z: number): void }
  export class OrthographicCamera extends Camera {
    constructor(left: number, right: number, top: number, bottom: number, near: number, far: number)
    left: number; right: number; top: number; bottom: number; updateProjectionMatrix(): void
  }
  export class BufferAttribute { constructor(array: Float32Array, size: number); needsUpdate: boolean }
  export class BufferGeometry { setAttribute(name: string, value: BufferAttribute): this; dispose(): void }
  export class BoxGeometry extends BufferGeometry { constructor(width: number, height: number, depth: number) }
  export class Material { dispose(): void }
  export class MeshLambertMaterial extends Material { constructor(options?: { color?: string | number }) }
  export class LineBasicMaterial extends Material { constructor(options?: { color?: string | number }); color: Color }
  export class LineSegments extends Object3D { constructor(geometry: BufferGeometry, material: Material) }
  export class InstancedMesh extends Object3D {
    constructor(geometry: BufferGeometry, material: Material, count: number)
    count: number
    instanceMatrix: BufferAttribute
    instanceColor: BufferAttribute | null
    setMatrixAt(index: number, matrix: Matrix4): void
    setColorAt(index: number, color: Color): void
    computeBoundingSphere(): void
    dispose(): void
  }
  export class AmbientLight extends Object3D { constructor(color: string | number, intensity: number) }
  export class DirectionalLight extends Object3D { constructor(color: string | number, intensity: number); intensity: number }
  export class Raycaster { setFromCamera(point: Vector2, camera: Camera): void; intersectObject(object: Object3D): { instanceId?: number }[] }
  export class WebGLRenderer {
    constructor(options?: { antialias?: boolean; alpha?: boolean; powerPreference?: string })
    domElement: HTMLCanvasElement
    setPixelRatio(ratio: number): void
    setSize(width: number, height: number, style?: boolean): void
    render(scene: Scene, camera: Camera): void
    dispose(): void
    forceContextLoss(): void
  }
}
