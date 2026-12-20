import type * as Three from 'three';

type ThreeModule = typeof Three;

/** One theory as the World shows it: a lectern and a practice table. */
export interface WorldTheory {
	slug: string;
	/** The theory number, written on the table. */
	n: number;
	title: string;
}

/** A room: one topic group with its theories. Texts are already in the active language. */
export interface WorldRoom {
	id: string;
	title: string;
	theories: WorldTheory[];
}

/** The overview board in the entrance hall. */
export interface WorldBoard {
	title: string;
	rows: { label: string; done: number; total: number }[];
	hint: string[];
}

export type WalkMode = 'paused' | 'locked' | 'drag';

/** Something the visitor can use: a lectern opens the theory, a table opens a practice problem. */
export interface Station {
	kind: 'lectern' | 'table';
	slug: string;
}

export interface WorldOptions {
	rooms: WorldRoom[];
	board: WorldBoard;
	/** Keeps the scene still: no spinning solids, and a frame is drawn only when something changes. */
	reduceMotion: boolean;
	onMode(mode: WalkMode): void;
	/** The visitor moved into a room, or back into the hall (null). */
	onRoom(id: string | null): void;
	/** The visitor stands next to a lectern or a table, or stepped away (null). */
	onNear(station: Station | null): void;
	/** The visitor used the station next to them (E, or the page's button). */
	onUse(station: Station): void;
}

export interface WorldScene {
	/** Starts walking: locks the mouse, or switches to drag-to-look on touch screens. */
	enter(): void;
	/** Stops walking and releases the mouse. */
	pause(): void;
	/** Uses the station the visitor stands next to. */
	use(): void;
	/** Moves with the on-screen pad: each of forward and right is -1, 0 or 1. */
	setPad(forward: number, right: number): void;
	/** Writes new texts on the signs (after a language change). */
	setRooms(rooms: WorldRoom[]): void;
	setBoard(board: WorldBoard): void;
	/** Colours the lecterns of studied theories and the tables that have been solved. */
	setState(studied: Record<string, boolean>, solved: Record<string, number>): void;
	dispose(): void;
}

const BLUE = 0x2f5fd0;
const BLUE_DARK = 0x1d3a85;
const BLUE_LIGHT = 0xa9c0f2;
const MARBLE = 0xf1eee8;
const STONE = 0xe6ddcc;
const STONE_DARK = 0xb8aa92;
/** The rug colour of each room: blues and teals that sit with the logo blue. */
const RUGS = [0x2f5fd0, 0x2c7aa8, 0x4a52b8, 0x2a8f8a, 0x3f6fb5, 0x5a4fb0, 0x2d6e9e, 0x3a8ab8, 0x4b66c9];

/** The hall is 2 * HALL wide; the rooms reach DEPTH out from it; BAY is a room's width along the hall. */
const HALL = 3.75;
const DEPTH = 9;
const BAY = 8;
const HEIGHT = 5.6;
const DOOR = 2.4;
const DOOR_HEIGHT = 2.9;
/** The entrance hall: from the spawn point back to the board on the wall. */
const FRONT = 7;
const EYE = 1.68;
const RADIUS = 0.25;
const SPEED = 5;
const TURN = 1.8;
/** How close the visitor has to stand to use a lectern or a table. */
const USE_DISTANCE = 1.6;
/** Distance from the door wall, into the room, of the tables and of the lecterns. */
const TABLE_DEPTH = 3.4;
const LECTERN_DEPTH = 7.4;
const MOVEMENT = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';

interface Rect {
	x0: number;
	x1: number;
	z0: number;
	z1: number;
}

interface Obstacle {
	x: number;
	z: number;
	r: number;
}

export async function createWorld(host: HTMLElement, options: WorldOptions): Promise<WorldScene> {
	const THREE = await import('three');
	const renderer = new THREE.WebGLRenderer({ antialias: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
	const canvas = renderer.domElement;
	canvas.style.display = 'block';
	canvas.style.touchAction = 'none';
	canvas.tabIndex = -1;
	canvas.style.outline = 'none';
	host.append(canvas);

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0xdde6f6);
	scene.fog = new THREE.FogExp2(0xdde6f6, 0.03);
	const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 80);
	camera.position.set(0, EYE, 2.4);
	camera.rotation.order = 'YXZ';
	// the visitor starts facing the overview board on the entrance wall
	camera.rotation.y = Math.PI;

	const world = buildWorld(THREE, scene, options);
	const held = new Set<string>();
	const events = new AbortController();
	const listener = { signal: events.signal };
	const pad = { forward: 0, right: 0 };
	let mode: WalkMode = 'paused';
	let dragging = false;
	let lastPointer = { x: 0, y: 0 };
	let room: string | null = null;
	let near: Station | null = null;
	let dirty = true;

	const setMode = (next: WalkMode) => {
		if (mode === next) return;
		held.clear();
		pad.forward = pad.right = 0;
		dragging = false;
		mode = next;
		options.onMode(mode);
	};
	const enter = () => {
		canvas.focus({ preventScroll: true });
		const touch = window.matchMedia('(pointer: coarse)').matches;
		if (touch || !canvas.requestPointerLock) {
			setMode('drag');
			return;
		}
		try {
			Promise.resolve(canvas.requestPointerLock()).catch(() => {
				if (!events.signal.aborted) setMode('drag');
			});
		} catch {
			setMode('drag');
		}
	};
	const pause = () => {
		if (document.pointerLockElement === canvas) document.exitPointerLock();
		setMode('paused');
	};
	const use = () => {
		if (!near || mode === 'paused') return;
		const station = near;
		pause();
		options.onUse(station);
	};

	document.addEventListener(
		'pointerlockchange',
		() => {
			if (document.pointerLockElement === canvas) setMode('locked');
			else if (mode === 'locked') setMode('paused');
		},
		listener,
	);
	document.addEventListener('pointerlockerror', () => setMode('drag'), listener);
	window.addEventListener(
		'keydown',
		(event) => {
			const target = event.target as HTMLElement | null;
			if (mode === 'paused' || event.altKey || event.ctrlKey || event.metaKey) return;
			if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
			if (MOVEMENT.includes(event.code)) {
				held.add(event.code);
				event.preventDefault();
			}
			if (event.code === 'Escape' && mode === 'drag') pause();
			if (event.code === 'KeyE' && !event.repeat) {
				event.preventDefault();
				use();
			}
		},
		listener,
	);
	window.addEventListener('keyup', (event) => held.delete(event.code), listener);
	window.addEventListener('blur', () => held.clear(), listener);
	canvas.addEventListener(
		'pointerdown',
		(event) => {
			if (mode !== 'drag' || event.button !== 0) return;
			dragging = true;
			lastPointer = { x: event.clientX, y: event.clientY };
			canvas.setPointerCapture(event.pointerId);
		},
		listener,
	);
	canvas.addEventListener(
		'pointermove',
		(event) => {
			if (!dragging) return;
			look(event.clientX - lastPointer.x, event.clientY - lastPointer.y, 0.005);
			lastPointer = { x: event.clientX, y: event.clientY };
		},
		listener,
	);
	canvas.addEventListener('pointerup', () => (dragging = false), listener);
	canvas.addEventListener('lostpointercapture', () => (dragging = false), listener);
	document.addEventListener(
		'mousemove',
		(event) => {
			if (mode === 'locked') look(event.movementX, event.movementY, 0.0024);
		},
		listener,
	);
	function look(dx: number, dy: number, speed: number) {
		dirty = true;
		camera.rotation.y -= dx * speed;
		camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - dy * speed, -1.3, 1.3);
	}

	const resize = () => {
		const { clientWidth: width, clientHeight: height } = host;
		if (!width || !height) return;
		renderer.setSize(width, height);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		dirty = true;
	};
	const observer = new ResizeObserver(resize);
	observer.observe(host);
	resize();

	let previous = 0;
	renderer.setAnimationLoop((time) => {
		const dt = Math.min((time - previous) / 1000, 0.05);
		previous = time;
		const walking = mode !== 'paused';
		const key = (...codes: string[]) => Number(codes.some((code) => held.has(code)));
		const forward = walking ? THREE.MathUtils.clamp(key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + pad.forward, -1, 1) : 0;
		const right = walking ? THREE.MathUtils.clamp(key('KeyD') - key('KeyA') + pad.right, -1, 1) : 0;
		const turn = walking ? key('ArrowLeft') - key('ArrowRight') : 0;
		if (turn) {
			camera.rotation.y += turn * TURN * dt;
			dirty = true;
		}
		if (forward || right) {
			dirty = true;
			const { x, z } = camera.position;
			const yaw = camera.rotation.y;
			const travel = (SPEED * dt) / Math.hypot(forward, right);
			const dx = (right * Math.cos(yaw) - forward * Math.sin(yaw)) * travel;
			const dz = (-forward * Math.cos(yaw) - right * Math.sin(yaw)) * travel;
			// each axis on its own, so walking at an angle slides along a wall
			if (!world.blocked(x + dx, z)) camera.position.x += dx;
			if (!world.blocked(camera.position.x, z + dz)) camera.position.z += dz;
		}
		const nextRoom = world.roomAt(camera.position.x, camera.position.z);
		if (room !== nextRoom) {
			room = nextRoom;
			options.onRoom(room);
		}
		const nextNear = walking ? world.stationNear(camera.position.x, camera.position.z) : null;
		if (near?.slug !== nextNear?.slug || near?.kind !== nextNear?.kind) {
			near = nextNear;
			options.onNear(near);
		}
		if (!options.reduceMotion) world.animate(time / 1000);
		if (dirty || !options.reduceMotion) {
			renderer.render(scene, camera);
			dirty = false;
		}
	});

	return {
		enter,
		pause,
		use,
		setPad(forward, right) {
			pad.forward = forward;
			pad.right = right;
		},
		setRooms(rooms) {
			world.setRooms(rooms);
			dirty = true;
		},
		setBoard(board) {
			world.setBoard(board);
			dirty = true;
		},
		setState(studied, solved) {
			world.setState(studied, solved);
			dirty = true;
		},
		dispose() {
			events.abort();
			if (document.pointerLockElement === canvas) document.exitPointerLock();
			observer.disconnect();
			renderer.setAnimationLoop(null);
			scene.traverse((object) => {
				const mesh = object as Three.Mesh;
				mesh.geometry?.dispose();
				const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
				for (const material of materials) {
					(material as Three.MeshBasicMaterial).map?.dispose();
					material.dispose();
				}
			});
			renderer.dispose();
			canvas.remove();
		},
	};
}

type Painter = (context: CanvasRenderingContext2D, width: number, height: number) => void;

/** Wraps text into lines no wider than `width`, at the context's current font. */
function wrapText(context: CanvasRenderingContext2D, text: string, width: number): string[] {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(/\s+/)) {
		const attempt = line ? `${line} ${word}` : word;
		if (line && context.measureText(attempt).width > width) {
			lines.push(line);
			line = word;
		} else line = attempt;
	}
	if (line) lines.push(line);
	return lines;
}

/** Writes text centred in a box, at the biggest size (down to `min`) where it fits in `maxLines` lines. */
function fitText(context: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, height: number, weight: string, start: number, min: number, maxLines: number) {
	let size = start;
	let lines: string[] = [];
	for (; size >= min; size -= 2) {
		context.font = `${weight} ${size}px ${FONT}`;
		lines = wrapText(context, text, width);
		if (lines.length <= maxLines && lines.length * size * 1.2 <= height) break;
	}
	context.textAlign = 'center';
	context.textBaseline = 'middle';
	const top = y - ((lines.length - 1) * size * 1.2) / 2;
	lines.forEach((line, index) => context.fillText(line, x, top + index * size * 1.2, width));
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
	context.beginPath();
	context.roundRect(x, y, width, height, radius);
}

function buildWorld(THREE: ThreeModule, scene: Three.Scene, options: WorldOptions) {
	const root = new THREE.Group();
	scene.add(root);
	const lambert = (color: number, extra: Three.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
	const stone = lambert(STONE);
	const marble = lambert(MARBLE);
	const frieze = lambert(BLUE);
	const ceilingMaterial = lambert(0xe9eef8);
	const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xfff7e0 });
	const boxGeometry = new THREE.BoxGeometry(1, 1, 1);

	/** A box from its size and centre. */
	const box = (w: number, h: number, d: number, material: Three.Material, x: number, y: number, z: number, parent: Three.Object3D = root) => {
		const mesh = new THREE.Mesh(boxGeometry, material);
		mesh.scale.set(w, h, d);
		mesh.position.set(x, y, z);
		parent.add(mesh);
		return mesh;
	};

	/** A plane with a canvas drawn on it; `repaint` draws it again, for new texts. */
	const label = (width: number, height: number, pixelsWide: number, paint: Painter) => {
		const canvas = document.createElement('canvas');
		canvas.width = pixelsWide;
		canvas.height = Math.round((pixelsWide * height) / width);
		const context = canvas.getContext('2d')!;
		const texture = new THREE.CanvasTexture(canvas);
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.anisotropy = 4;
		paint(context, canvas.width, canvas.height);
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
		return {
			mesh,
			repaint(next: Painter) {
				context.clearRect(0, 0, canvas.width, canvas.height);
				next(context, canvas.width, canvas.height);
				texture.needsUpdate = true;
			},
		};
	};

	/** Marble floor tiles, drawn once; `repeatX` and `repeatY` are the tiles across and along. */
	const floorMaterial = (repeatX: number, repeatY: number, tint: string) => {
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = 128;
		const context = canvas.getContext('2d')!;
		context.fillStyle = tint;
		context.fillRect(0, 0, 128, 128);
		context.strokeStyle = 'rgba(120,130,150,0.35)';
		context.lineWidth = 2;
		context.strokeRect(1, 1, 126, 126);
		context.strokeStyle = 'rgba(140,150,170,0.18)';
		context.lineWidth = 1;
		for (let i = 0; i < 5; i++) {
			context.beginPath();
			context.moveTo(Math.random() * 128, 0);
			context.bezierCurveTo(Math.random() * 128, 40, Math.random() * 128, 80, Math.random() * 128, 128);
			context.stroke();
		}
		const texture = new THREE.CanvasTexture(canvas);
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
		texture.repeat.set(repeatX, repeatY);
		return new THREE.MeshLambertMaterial({ map: texture });
	};

	const floorPlane = (material: Three.Material, w: number, d: number, x: number, z: number, y = 0) => {
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
		mesh.rotation.x = -Math.PI / 2;
		mesh.position.set(x, y, z);
		root.add(mesh);
	};
	const ceilingPlane = (w: number, d: number, x: number, z: number) => {
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilingMaterial);
		mesh.rotation.x = Math.PI / 2;
		mesh.position.set(x, HEIGHT, z);
		root.add(mesh);
	};

	const rows = Math.ceil(options.rooms.length / 2);
	const hallEnd = -rows * BAY;
	const hallLength = FRONT - hallEnd;
	const walkable: Rect[] = [{ x0: -HALL, x1: HALL, z0: hallEnd, z1: FRONT }];
	const obstacles: Obstacle[] = [];

	// ---------- lights
	scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d3ea, 1.25), new THREE.AmbientLight(0xffffff, 0.35));
	const sun = new THREE.DirectionalLight(0xfff3dd, 1.1);
	sun.position.set(3, 8, 5);
	const fill = new THREE.DirectionalLight(0xdbe6ff, 0.7);
	fill.position.set(-3, 6, -5);
	scene.add(sun, fill);

	// ---------- the hall: floor, ceiling, a blue runner and the frieze
	floorPlane(floorMaterial(HALL, hallLength / 2, '#f1eee8'), HALL * 2, hallLength, 0, (FRONT + hallEnd) / 2);
	floorPlane(lambert(BLUE), 1.1, hallLength, 0, (FRONT + hallEnd) / 2, 0.01);
	ceilingPlane(HALL * 2, hallLength, 0, (FRONT + hallEnd) / 2);
	box(HALL * 2, 0.4, 0.06, frieze, 0, HEIGHT - 0.5, FRONT - 0.03);
	box(HALL * 2, 0.4, 0.06, frieze, 0, HEIGHT - 0.5, hallEnd + 0.03);
	box(HALL * 2 + 0.6, HEIGHT, 0.3, stone, 0, HEIGHT / 2, FRONT + 0.15);
	box(HALL * 2 + 0.6, HEIGHT, 0.3, stone, 0, HEIGHT / 2, hallEnd - 0.15);

	/** A wall along z at a fixed x, between two z values. */
	const wallZ = (x: number, za: number, zb: number, y0 = 0, y1 = HEIGHT) => box(0.3, y1 - y0, Math.abs(zb - za), stone, x, (y0 + y1) / 2, (za + zb) / 2);
	/** A wall along x at a fixed z, between two x values. */
	const wallX = (z: number, xa: number, xb: number) => box(Math.abs(xb - xa), HEIGHT, 0.3, stone, (xa + xb) / 2, HEIGHT / 2, z);

	// columns along the hall at the room boundaries
	const columnGeometry = new THREE.CylinderGeometry(0.28, 0.32, HEIGHT, 20);
	for (let row = 0; row <= rows; row++) {
		for (const side of [-1, 1]) {
			const column = new THREE.Mesh(columnGeometry, marble);
			column.position.set(side * (HALL - 0.45), HEIGHT / 2, -row * BAY);
			root.add(column);
			obstacles.push({ x: column.position.x, z: column.position.z, r: 0.3 });
		}
	}

	// ---------- the board on the entrance wall and the sign on the far wall
	const boardLabel = label(6.4, 3.2, 1536, paintBoard(options.board));
	boardLabel.mesh.position.set(0, 2.9, FRONT - 0.02);
	boardLabel.mesh.rotation.y = Math.PI;
	root.add(boardLabel.mesh);
	const endSign = label(3, 3, 512, (context, w, h) => {
		context.fillStyle = '#1d3a85';
		context.beginPath();
		context.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
		context.fill();
		context.lineWidth = 8;
		context.strokeStyle = '#a9c0f2';
		context.stroke();
		context.fillStyle = '#ffffff';
		context.font = `bold 300px Georgia, serif`;
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		context.fillText('π', w / 2, h / 2 + 20);
	});
	endSign.mesh.position.set(0, 2.9, hallEnd + 0.02);
	root.add(endSign.mesh);

	// ---------- rooms
	interface Spot {
		station: { slug: string; room: string };
		lectern: Obstacle;
		table: Obstacle;
		tableMaterial: Three.MeshLambertMaterial;
		solidMaterial: Three.MeshLambertMaterial;
		bookMaterial: Three.MeshLambertMaterial;
		solid: Three.Mesh;
		plaque: ReturnType<typeof label>;
		title: string;
		n: number;
	}
	const spots: Spot[] = [];
	const roomRects: { id: string; rect: Rect }[] = [];
	const signs: { id: string; labels: ReturnType<typeof label>[] }[] = [];
	const solids: Three.BufferGeometry[] = [
		new THREE.TetrahedronGeometry(0.26),
		new THREE.OctahedronGeometry(0.26),
		new THREE.IcosahedronGeometry(0.25),
		new THREE.DodecahedronGeometry(0.25),
		new THREE.TorusKnotGeometry(0.17, 0.06, 64, 8),
		new THREE.BoxGeometry(0.3, 0.3, 0.3),
		new THREE.ConeGeometry(0.22, 0.4, 24),
		new THREE.TorusGeometry(0.19, 0.07, 12, 32),
		new THREE.SphereGeometry(0.22, 16, 12),
	];
	const legGeometry = new THREE.CylinderGeometry(0.04, 0.04, 0.78, 8);

	options.rooms.forEach((entry, index) => {
		const side = index % 2 === 0 ? -1 : 1;
		const bay = Math.floor(index / 2);
		const zTop = -bay * BAY;
		const zBottom = zTop - BAY;
		const centre = (zTop + zBottom) / 2;
		const xDoor = side * HALL;
		const xBack = side * (HALL + DEPTH);
		const xMid = side * (HALL + DEPTH / 2);

		// walls: the door wall with a gap and a lintel, the back wall and the walls between rooms
		wallZ(xDoor, zTop, centre + DOOR / 2);
		wallZ(xDoor, centre - DOOR / 2, zBottom);
		wallZ(xDoor, centre + DOOR / 2, centre - DOOR / 2, DOOR_HEIGHT, HEIGHT);
		wallZ(xBack, zTop, zBottom);
		wallX(zTop, Math.min(xDoor, xBack), Math.max(xDoor, xBack));
		wallX(zBottom, Math.min(xDoor, xBack), Math.max(xDoor, xBack));
		box(0.08, 0.4, DOOR, frieze, xDoor - side * 0.02, DOOR_HEIGHT - 0.2, centre);

		// floor, a rug in the room's colour and the ceiling
		floorPlane(floorMaterial(DEPTH / 2, BAY / 2, '#ece8e0'), DEPTH, BAY, xMid, centre);
		floorPlane(lambert(RUGS[index % RUGS.length]), DEPTH - 2.2, BAY - 1.6, xMid + side * 0.2, centre, 0.012);
		floorPlane(lambert(0xdce6fa), DEPTH - 2.6, BAY - 2, xMid + side * 0.2, centre, 0.016);
		ceilingPlane(DEPTH, BAY, xMid, centre);

		walkable.push({ x0: Math.min(xDoor, xBack) + 0.15, x1: Math.max(xDoor, xBack) - 0.15, z0: zBottom + 0.15, z1: zTop - 0.15 });
		// the doorway reaches into both the hall and the room, so a walker's whole body fits in one piece of it
		walkable.push({ x0: Math.min(xDoor - side * 0.8, xDoor + side * 0.8), x1: Math.max(xDoor - side * 0.8, xDoor + side * 0.8), z0: centre - DOOR / 2, z1: centre + DOOR / 2 });
		roomRects.push({ id: entry.id, rect: { x0: Math.min(xDoor, xBack), x1: Math.max(xDoor, xBack), z0: zBottom, z1: zTop } });

		// the room's name over its door, in the hall, and on its back wall
		const outside = label(3.4, 0.9, 768, paintSign(entry.title));
		outside.mesh.position.set(xDoor - side * 0.2, DOOR_HEIGHT + 0.65, centre);
		outside.mesh.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
		root.add(outside.mesh);
		const inside = label(4.4, 1.1, 896, paintSign(entry.title));
		inside.mesh.position.set(xBack - side * 0.17, 3.9, centre);
		inside.mesh.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
		root.add(inside.mesh);
		signs.push({ id: entry.id, labels: [outside, inside] });

		// a lectern and a table for each theory, in slots along the room
		const count = entry.theories.length;
		entry.theories.forEach((theory, slot) => {
			const z = zTop - ((slot + 0.5) * BAY) / count;
			const facing = -side * Math.PI / 2;

			// lamp over the slot
			const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), lampMaterial);
			lamp.rotation.x = Math.PI / 2;
			lamp.position.set(side * (HALL + (TABLE_DEPTH + LECTERN_DEPTH) / 2), HEIGHT - 0.01, z);
			root.add(lamp);

			// lectern: a column, a sloped top and the theory's book
			const lecternX = side * (HALL + LECTERN_DEPTH);
			const lectern = new THREE.Group();
			lectern.position.set(lecternX, 0, z);
			lectern.rotation.y = facing;
			root.add(lectern);
			box(0.6, 0.1, 0.5, stone, 0, 0.05, 0, lectern);
			box(0.44, 0.9, 0.34, marble, 0, 0.55, 0, lectern);
			const slope = box(0.62, 0.06, 0.5, marble, 0, 1.05, 0, lectern);
			slope.rotation.x = 0.45;
			const bookMaterial = lambert(0xf6f2ea);
			const book = box(0.46, 0.05, 0.34, bookMaterial, 0, 1.1, 0.02, lectern);
			book.rotation.x = 0.45;
			const plaque = label(1.7, 0.95, 576, paintPlaque(theory.n, theory.title));
			plaque.mesh.position.set(lecternX - side * 0.05, 1.75, z);
			plaque.mesh.rotation.y = facing;
			root.add(plaque.mesh);

			// table: a top, four legs and a slowly turning solid above it
			const tableX = side * (HALL + TABLE_DEPTH);
			const tableMaterial = lambert(STONE_DARK);
			box(0.75, 0.07, 1.15, tableMaterial, tableX, 0.8, z);
			for (const dx of [-0.3, 0.3]) for (const dz of [-0.5, 0.5]) {
				const leg = new THREE.Mesh(legGeometry, marble);
				leg.position.set(tableX + dx, 0.39, z + dz);
				root.add(leg);
			}
			const sheet = label(0.5, 0.7, 128, paintSheet(theory.n));
			sheet.mesh.rotation.x = -Math.PI / 2;
			sheet.mesh.rotation.z = facing;
			sheet.mesh.position.set(tableX, 0.841, z);
			root.add(sheet.mesh);
			const solidMaterial = lambert(BLUE_LIGHT, { emissive: 0x000000 });
			const solid = new THREE.Mesh(solids[index % solids.length], solidMaterial);
			solid.position.set(tableX, 1.45, z);
			root.add(solid);

			obstacles.push({ x: lecternX, z, r: 0.42 }, { x: tableX, z, r: 0.62 });
			spots.push({
				station: { slug: theory.slug, room: entry.id },
				lectern: { x: lecternX, z, r: 0 },
				table: { x: tableX, z, r: 0 },
				tableMaterial,
				solidMaterial,
				bookMaterial,
				solid,
				plaque,
				title: theory.title,
				n: theory.n,
			});
		});
	});

	// a bay without a room on one side has a plain hall wall
	for (let bay = 0; bay < rows; bay++) {
		for (const side of [-1, 1]) {
			if (bay * 2 + (side > 0 ? 1 : 0) >= options.rooms.length) wallZ(side * HALL, -bay * BAY, -bay * BAY - BAY);
		}
	}

	const fits = (rect: Rect, x: number, z: number, margin: number) => x - margin >= rect.x0 && x + margin <= rect.x1 && z - margin >= rect.z0 && z + margin <= rect.z1;

	return {
		blocked(x: number, z: number): boolean {
			if (!walkable.some((rect) => fits(rect, x, z, RADIUS))) return true;
			return obstacles.some((item) => Math.hypot(x - item.x, z - item.z) < item.r + RADIUS);
		},
		roomAt(x: number, z: number): string | null {
			return roomRects.find(({ rect }) => x > rect.x0 && x < rect.x1 && z > rect.z0 && z < rect.z1)?.id ?? null;
		},
		stationNear(x: number, z: number): Station | null {
			let best: Station | null = null;
			let bestDistance = USE_DISTANCE;
			for (const spot of spots) {
				for (const kind of ['lectern', 'table'] as const) {
					const distance = Math.hypot(x - spot[kind].x, z - spot[kind].z);
					if (distance < bestDistance) {
						bestDistance = distance;
						best = { kind, slug: spot.station.slug };
					}
				}
			}
			return best;
		},
		animate(seconds: number) {
			spots.forEach((spot, index) => {
				spot.solid.rotation.y = seconds * 0.7 + index;
				spot.solid.rotation.x = seconds * 0.35;
				spot.solid.position.y = 1.45 + Math.sin(seconds * 1.4 + index) * 0.05;
			});
		},
		setRooms(rooms: WorldRoom[]) {
			for (const entry of rooms) {
				signs.find((sign) => sign.id === entry.id)?.labels.forEach((item) => item.repaint(paintSign(entry.title)));
				for (const theory of entry.theories) {
					const spot = spots.find((item) => item.station.slug === theory.slug);
					spot?.plaque.repaint(paintPlaque(theory.n, theory.title));
				}
			}
		},
		setBoard(board: WorldBoard) {
			boardLabel.repaint(paintBoard(board));
		},
		setState(studied: Record<string, boolean>, solved: Record<string, number>) {
			for (const spot of spots) {
				const done = (solved[spot.station.slug] ?? 0) > 0;
				spot.tableMaterial.color.setHex(done ? BLUE : STONE_DARK);
				spot.solidMaterial.color.setHex(done ? BLUE : BLUE_LIGHT);
				spot.solidMaterial.emissive.setHex(done ? 0x1a3a8a : 0x000000);
				spot.bookMaterial.color.setHex(studied[spot.station.slug] ? BLUE_LIGHT : 0xf6f2ea);
			}
		},
	};
}

/** The sign of a room: its name in white on blue. */
function paintSign(title: string): Painter {
	return (context, w, h) => {
		context.fillStyle = '#1d3a85';
		roundRect(context, 4, 4, w - 8, h - 8, h * 0.18);
		context.fill();
		context.lineWidth = 6;
		context.strokeStyle = '#a9c0f2';
		context.stroke();
		context.fillStyle = '#ffffff';
		fitText(context, title, w / 2, h / 2, w - 70, h - 40, 'bold', Math.round(h * 0.5), 20, 2);
	};
}

/** The plaque over a lectern: the theory's number and title. */
function paintPlaque(n: number, title: string): Painter {
	return (context, w, h) => {
		context.fillStyle = 'rgba(255,255,255,0.94)';
		roundRect(context, 4, 4, w - 8, h - 8, 24);
		context.fill();
		context.lineWidth = 5;
		context.strokeStyle = '#2f5fd0';
		context.stroke();
		context.fillStyle = '#2f5fd0';
		context.font = `bold 64px ${FONT}`;
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		context.fillText(`№ ${n}`, w / 2, 64);
		context.fillStyle = '#1f2a44';
		fitText(context, title, w / 2, h / 2 + 50, w - 50, h - 130, '600', 54, 22, 4);
	};
}

/** The sheet on a table: the theory number in a circle. */
function paintSheet(n: number): Painter {
	return (context, w, h) => {
		context.fillStyle = '#fbfaf6';
		context.fillRect(0, 0, w, h);
		context.strokeStyle = '#2f5fd0';
		context.lineWidth = 4;
		context.strokeRect(3, 3, w - 6, h - 6);
		context.beginPath();
		context.arc(w / 2, h / 2, w * 0.3, 0, Math.PI * 2);
		context.stroke();
		context.fillStyle = '#2f5fd0';
		context.font = `bold ${Math.round(w * 0.3)}px ${FONT}`;
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		context.fillText(String(n), w / 2, h / 2 + 3);
	};
}

/** The overview board in the entrance hall: a title, a progress bar for each row and a few hints. */
function paintBoard(board: WorldBoard): Painter {
	return (context, w, h) => {
		const gradient = context.createLinearGradient(0, 0, w, h);
		gradient.addColorStop(0, '#1d3a85');
		gradient.addColorStop(1, '#2f5fd0');
		context.fillStyle = gradient;
		roundRect(context, 6, 6, w - 12, h - 12, 36);
		context.fill();
		context.lineWidth = 8;
		context.strokeStyle = '#a9c0f2';
		context.stroke();
		context.fillStyle = '#ffffff';
		context.textAlign = 'left';
		context.textBaseline = 'alphabetic';
		context.font = `bold 84px ${FONT}`;
		context.fillText(board.title, 90, 150, w - 180);
		let y = 270;
		for (const row of board.rows) {
			context.font = `600 48px ${FONT}`;
			context.fillStyle = '#ffffff';
			context.textAlign = 'left';
			context.fillText(row.label, 90, y, w * 0.55);
			context.textAlign = 'right';
			context.fillText(`${row.done} / ${row.total}`, w - 90, y);
			context.fillStyle = 'rgba(255,255,255,0.25)';
			roundRect(context, 90, y + 22, w - 180, 28, 14);
			context.fill();
			if (row.total && row.done) {
				context.fillStyle = '#ffffff';
				roundRect(context, 90, y + 22, Math.max(28, ((w - 180) * row.done) / row.total), 28, 14);
				context.fill();
			}
			y += 150;
		}
		context.fillStyle = '#d6e2fb';
		context.textAlign = 'left';
		context.font = `36px ${FONT}`;
		board.hint.forEach((line, index) => context.fillText(line, 90, y + 20 + index * 50, w - 180));
	};
}
