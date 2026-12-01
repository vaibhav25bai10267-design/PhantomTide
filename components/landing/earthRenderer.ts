const TEX_W = 1024;
const TEX_H = 512;
const BUFFER_SIZE = 512;
const CENTER_LNG = 78.5;

type Position = [longitude: number, latitude: number];
type PolygonCoordinates = Position[][];
type MultiPolygonCoordinates = Position[][][];
type Geometry = { type: "Polygon"; coordinates: PolygonCoordinates } | { type: "MultiPolygon"; coordinates: MultiPolygonCoordinates };
type FeatureCollection = { features: { geometry: Geometry }[] };
export type SphereRenderer = { render: (rotation: { x: number; y: number }, time: number) => HTMLCanvasElement };

function project([longitude, latitude]: Position) {
  return { x: ((longitude + 180) / 360) * TEX_W, y: ((90 - latitude) / 180) * TEX_H };
}

function traceRing(ctx: CanvasRenderingContext2D, ring: Position[]) {
  let drawing = false;
  let previousLongitude: number | undefined;
  for (const coordinate of ring) {
    const point = project(coordinate);
    if (previousLongitude !== undefined && Math.abs(coordinate[0] - previousLongitude) > 180) drawing = false;
    if (!drawing) { ctx.moveTo(point.x, point.y); drawing = true; }
    else ctx.lineTo(point.x, point.y);
    previousLongitude = coordinate[0];
  }
  ctx.closePath();
}

function pathsFor(geometry: Geometry) {
  return geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
}

function createTexture(image: HTMLImageElement, eez: FeatureCollection) {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering is unavailable.");
  ctx.drawImage(image, 0, 0, TEX_W, TEX_H);

  ctx.save();
  ctx.beginPath();
  for (const feature of eez.features) for (const polygon of pathsFor(feature.geometry)) for (const ring of polygon) traceRing(ctx, ring);
  ctx.fillStyle = "rgba(43, 218, 218, 0.2)";
  ctx.fill("evenodd");
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = "rgba(111, 248, 237, 0.98)";
  ctx.shadowColor = "rgba(69, 240, 231, 0.9)";
  ctx.shadowBlur = 5;
  ctx.stroke();
  ctx.restore();

  return ctx.getImageData(0, 0, TEX_W, TEX_H).data;
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("NASA Earth texture could not be loaded."));
    image.src = source;
  });
}

export async function createEarthRenderer(): Promise<SphereRenderer> {
  const [image, eezResponse] = await Promise.all([
    loadImage("/earth-blue-marble.jpg"),
    fetch("/data/india-eez.geojson"),
  ]);
  if (!eezResponse.ok) throw new Error("India EEZ boundary could not be loaded.");
  const eez = await eezResponse.json() as FeatureCollection;
  const texture = createTexture(image, eez);
  const sphere = document.createElement("canvas");
  sphere.width = BUFFER_SIZE;
  sphere.height = BUFFER_SIZE;
  const ctx = sphere.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering is unavailable.");
  const imageData = ctx.createImageData(BUFFER_SIZE, BUFFER_SIZE);
  const normals = new Float32Array(BUFFER_SIZE * BUFFER_SIZE * 3);
  const valid = new Uint8Array(BUFFER_SIZE * BUFFER_SIZE);

  for (let y = 0; y < BUFFER_SIZE; y++) for (let x = 0; x < BUFFER_SIZE; x++) {
    const nx = (x + 0.5 - BUFFER_SIZE / 2) / (BUFFER_SIZE / 2);
    const ny = (BUFFER_SIZE / 2 - y - 0.5) / (BUFFER_SIZE / 2);
    const r2 = nx * nx + ny * ny;
    const index = y * BUFFER_SIZE + x;
    if (r2 > 1) continue;
    const nz = Math.sqrt(1 - r2);
    const n = index * 3;
    normals[n] = nx; normals[n + 1] = ny; normals[n + 2] = nz;
    valid[index] = 1;
  }

  const sunLatitude = 20 * Math.PI / 180;
  const sunLongitude = (198.5 - CENTER_LNG) * Math.PI / 180;
  const sunX = Math.cos(sunLatitude) * Math.sin(sunLongitude);
  const sunY = Math.sin(sunLatitude);
  const sunZ = Math.cos(sunLatitude) * Math.cos(sunLongitude);

  return { render(rotation) {
    const cosX = Math.cos(rotation.x), sinX = Math.sin(rotation.x);
    const cosY = Math.cos(rotation.y), sinY = Math.sin(rotation.y);
    for (let i = 0; i < valid.length; i++) {
      const out = i * 4;
      if (!valid[i]) { imageData.data[out + 3] = 0; continue; }
      const n = i * 3;
      const nx = normals[n], ny = normals[n + 1], nz = normals[n + 2];
      const rx = nx * cosY + nz * sinY;
      const rz = -nx * sinY + nz * cosY;
      const ry = ny * cosX - rz * sinX;
      const depth = ny * sinX + rz * cosX;
      const latitude = Math.asin(Math.max(-1, Math.min(1, ry)));
      const longitude = Math.atan2(rx, depth);
      const u = Math.min(TEX_W - 1, Math.max(0, Math.floor((((longitude + CENTER_LNG * Math.PI / 180 + Math.PI) / (2 * Math.PI)) % 1) * TEX_W)));
      const v = Math.min(TEX_H - 1, Math.max(0, Math.floor((0.5 - latitude / Math.PI) * TEX_H)));
      const tex = (v * TEX_W + u) * 4;
      const dot = Math.cos(latitude) * Math.sin(longitude) * sunX + Math.sin(latitude) * sunY + Math.cos(latitude) * Math.cos(longitude) * sunZ;
      const daylight = Math.max(0, Math.min(1, (dot + 0.12) * 1.9));
      const limb = Math.pow(Math.max(0, 1 - nz), 2.4);
      const brightness = 0.25 + daylight * 0.82;
      imageData.data[out] = Math.min(255, texture[tex] * brightness + limb * 18);
      imageData.data[out + 1] = Math.min(255, texture[tex + 1] * brightness + limb * 72);
      imageData.data[out + 2] = Math.min(255, texture[tex + 2] * brightness + limb * 130);
      imageData.data[out + 3] = 255;
    }
    ctx.putImageData(imageData, 0, 0);
    return sphere;
  } };
}
