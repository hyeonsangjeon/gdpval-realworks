/**
 * The only file that knows three.js. It is asked for when the picture comes
 * into view, and draws one block for each task that went wrong in one run.
 *
 * The floor and the height both carry data, and the camera has no perspective,
 * so a stack of eight is as tall at the back as at the front. Nothing is drawn
 * between two changes: there is no loop.
 */
import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4,
  MeshLambertMaterial, OrthographicCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three'

export interface Block { run: number; task: number; sector: number; error: boolean }
/** Where each block stands in one view: across, deep and how high in its stack. */
export type Stand = readonly (readonly [across: number, deep: number, level: number])[]
export interface BlockColours { low: string; error: string; dim: string; floor: string }

const STEP = 0.42 // the height of one level
const ROW = 1.75 // the rows stand further apart than the columns, so that a row does not hide the next and its name has room
const SIDE = 0.78 // of a cell; the rest is air, so that every block can be counted
const TURN = { least: -46, most: -14 }
const LIFT = 33 // degrees above the floor
/** Room for the names, in pixels. On a phone the rows are too close for names: there a line over the picture says which way they run, and a tap what a block is. */
const NAMED_FROM = 600
const margins = (width: number) => ({ left: 12, right: width < NAMED_FROM ? 12 : 128, top: 10, bottom: 26 })
const rad = (degrees: number) => (degrees * Math.PI) / 180
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

export function createBlockScene({ blocks, colours, still, onFrame }: {
  blocks: readonly Block[]
  colours: BlockColours
  /** The reader asked for less motion: every change is a cut. */
  still: boolean
  /** Called after each drawing, to put the names of the rows where they now are. */
  onFrame: (toScreen: (across: number, deep: number, level?: number) => { x: number; y: number }) => void
}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 400)
  // The top of a block shows its colour as it is in the legend; the sides are darker.
  const sun = new DirectionalLight('#ffffff', 0)
  scene.add(new AmbientLight('#ffffff', Math.PI * 0.34), sun)
  const box = new BoxGeometry(SIDE, STEP * 0.8, SIDE)
  const paint = new MeshLambertMaterial()
  const mesh = new InstancedMesh(box, paint, blocks.length)
  const line = new LineBasicMaterial({ color: colours.floor })
  let floor: LineSegments | null = null
  let floorShape: BufferGeometry | null = null
  scene.add(mesh)

  let from: Stand = blocks.map(() => [0, 0, 0])
  let to: Stand = from
  let size: readonly [number, number] = [21, 9]
  let turn = -32
  let tallest = 1
  let picked: number | null = null
  let started = 0
  let frame = 0
  let [width, height] = [1, 1]
  const matrix = new Matrix4()
  const point = new Vector3()
  const shade = new Color()

  const place = (t: number) => blocks.forEach((_, index) => {
    const own = Math.max(0, Math.min(1, t * 1.3 - (index % 60) / 200))
    const share = ease(own)
    const [a, b] = [from[index], to[index]]
    const level = a[2] + (b[2] - a[2]) * share + (from === to ? 0 : Math.sin(Math.PI * own) * 3)
    mesh.setMatrixAt(index, matrix.makeTranslation(a[0] + (b[0] - a[0]) * share + 0.5, (level + 0.5) * STEP, (a[1] + (b[1] - a[1]) * share + 0.5) * ROW))
  })
  const colour = () => blocks.forEach((block, index) => {
    const lit = picked === null || blocks[picked].task === block.task
    mesh.setColorAt(index, shade.set(lit ? (block.error ? colours.error : colours.low) : colours.dim))
  })
  const toScreen = (across: number, deep: number, level = 0) => {
    point.set(across, level * STEP, deep * ROW).project(camera)
    return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height }
  }
  /** Turns the camera and fits the floor and the tallest stack of this view into the canvas, names included. */
  const aim = () => {
    const [wide, deep] = [size[0], size[1] * ROW]
    const [cx, cz] = [wide / 2, deep / 2]
    const [s, c, sl, cl] = [Math.sin(rad(turn)), Math.cos(rad(turn)), Math.sin(rad(LIFT)), Math.cos(rad(LIFT))]
    camera.position.set(cx - s * cl * 100, sl * 100, cz + c * cl * 100)
    camera.lookAt(cx, 0, cz)
    sun.position.set(-s * cl * 60 + 34, 62, c * cl * 60)
    const { x, y, z } = sun.position
    // Together with the light from all sides, this shows the top of a block in exactly the colour of the legend.
    sun.intensity = (Math.PI * 0.66) / (y / Math.hypot(x, y, z))
    const room = margins(width)
    const corners = [0, wide].flatMap((ax) => [0, deep].flatMap((az) => [0, tallest * STEP].map((ay) => [c * (ax - cx) + s * (az - cz), sl * s * (ax - cx) + cl * ay - sl * c * (az - cz)])))
    const [xs, ys] = [corners.map(([px]) => px), corners.map(([, py]) => py)]
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const unit = Math.max((x1 - x0) / (width - room.left - room.right), (y1 - y0) / (height - room.top - room.bottom))
    const [mx, my] = [(x0 + x1) / 2 + ((room.right - room.left) / 2) * unit, (y0 + y1) / 2 - ((room.bottom - room.top) / 2) * unit]
    ;[camera.left, camera.right, camera.top, camera.bottom] = [mx - (width * unit) / 2, mx + (width * unit) / 2, my + (height * unit) / 2, my - (height * unit) / 2]
    camera.updateProjectionMatrix()
  }
  const draw = () => {
    frame = 0
    const t = started ? Math.min(1, (performance.now() - started) / 1000) : 1
    place(t)
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    aim()
    renderer.render(scene, camera)
    onFrame(toScreen)
    if (t < 1) ask()
    else { started = 0; from = to; mesh.computeBoundingSphere() }
  }
  const ask = () => { frame ||= requestAnimationFrame(draw) }
  const drawFloor = () => {
    const [wide, deep] = size
    const ends: number[] = []
    for (let across = 0; across <= wide; across += 1) ends.push(across, 0, 0, across, 0, deep * ROW)
    for (let row = 0; row <= deep; row += 1) ends.push(0, 0, row * ROW, wide, 0, row * ROW)
    floorShape?.dispose()
    floorShape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(ends), 3))
    if (floor) floor.visible = false
    floor = new LineSegments(floorShape, line)
    scene.add(floor)
  }
  const ray = new Raycaster()

  colour()
  return {
    canvas: renderer.domElement,
    resize(nextWidth: number, nextHeight: number) {
      ;[width, height] = [nextWidth, nextHeight]
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
      renderer.setSize(width, height, false)
      ask()
    },
    show(stand: Stand, floorSize: readonly [number, number]) {
      const first = to.every(([across, deep, level]) => !across && !deep && !level)
      from = first || still ? stand : to
      to = stand
      size = floorSize
      tallest = Math.max(...stand.map(([, , level]) => level + 1))
      started = first || still ? 0 : performance.now()
      drawFloor()
      ask()
    },
    turnBy(degrees: number) { turn = Math.max(TURN.least, Math.min(TURN.most, turn + degrees)); ask() },
    recolour(next: BlockColours) { Object.assign(colours, next); line.color.set(next.floor); colour(); ask() },
    /** The block under a point of the canvas, or nothing. */
    at(x: number, y: number): number | null {
      ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera)
      return ray.intersectObject(mesh)[0]?.instanceId ?? null
    },
    pick(index: number | null) { if (index !== picked) { picked = index; colour(); ask() } },
    dispose() {
      cancelAnimationFrame(frame)
      box.dispose(); paint.dispose(); line.dispose(); floorShape?.dispose(); mesh.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
export type BlockScene = ReturnType<typeof createBlockScene>
