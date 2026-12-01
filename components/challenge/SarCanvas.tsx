"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import type { ChallengeMission } from "@/components/challenge/missions";
import type { SarChip } from "@/lib/challenge/chips";

type SarCanvasProps = {
  mission: ChallengeMission;
  feedback: "hit" | "miss" | "timeout" | null;
  onSelect: (point: { x: number; y: number }) => void;
  sfxEnabled: boolean;
  chip?: SarChip;
};

const WIDTH = 1000;
const HEIGHT = 562;

export function SarCanvas({ mission, feedback, onSelect, sfxEnabled, chip }: SarCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const locked = feedback !== null;
  const [guess, setGuess] = useState<{ x: number; y: number } | null>(null);
  const [cursor, setCursor] = useState({ x: 50, y: 50 });
  const [cursorVisible, setCursorVisible] = useState(false);
  const [gain, setGain] = useState(-15);
  const [pings, setPings] = useState(2);
  const [pingActive, setPingActive] = useState(false);
  const [pingCooling, setPingCooling] = useState(false);
  const [loupe, setLoupe] = useState({ x: 50, y: 50 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let seed = mission.id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 37);
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const image = ctx.createImageData(WIDTH, HEIGHT);
    for (let py = 0; py < HEIGHT; py++) {
      for (let px = 0; px < WIDTH; px++) {
        const i = (py * WIDTH + px) * 4;
        const wave = Math.sin(px * 0.027 + py * 0.012) * 8 + Math.sin(py * 0.061) * 4;
        const grain = random() * 52;
        const base = Math.max(13, Math.min(105, 35 + wave + grain));
        image.data[i] = base * 0.83;
        image.data[i + 1] = base * 0.93;
        image.data[i + 2] = base;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    if (chip) { const source = new Image(); source.onload = () => ctx.drawImage(source, 0, 0, WIDTH, HEIGHT); source.src = chip.file; }

    const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    background.addColorStop(0, "rgba(50, 88, 94, .12)");
    background.addColorStop(1, "rgba(10, 27, 38, .2)");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = "rgba(157, 191, 181, .12)";
    ctx.lineWidth = 1;
    for (let xx = 0; xx <= WIDTH; xx += 100) {
      ctx.beginPath(); ctx.moveTo(xx, 0); ctx.lineTo(xx, HEIGHT); ctx.stroke();
    }
    for (let yy = 0; yy <= HEIGHT; yy += 80) {
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(WIDTH, yy); ctx.stroke();
    }

    for (let n = 0; n < 15; n++) {
      const cx = random() * WIDTH;
      const cy = random() * HEIGHT;
      ctx.fillStyle = "rgba(183, 209, 194, " + (0.06 + random() * 0.08) + ")";
      ctx.beginPath(); ctx.ellipse(cx, cy, 18 + random() * 42, 3 + random() * 9, random(), 0, Math.PI * 2); ctx.fill();
    }

    const targetX = mission.x / 100 * WIDTH;
    const targetY = mission.y / 100 * HEIGHT;
    if (mission.category === "DARK_VESSEL") {
      ctx.save();
      ctx.translate(targetX, targetY);
      ctx.rotate(-0.28);
      ctx.shadowColor = "rgba(234, 244, 222, .82)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "rgba(216, 227, 212, .84)";
      ctx.beginPath(); ctx.ellipse(0, 0, 31, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 7;
      ctx.strokeStyle = "rgba(242, 245, 224, .7)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-31, 0); ctx.lineTo(-84, -11); ctx.moveTo(-32, 3); ctx.lineTo(-66, 16); ctx.stroke();
      ctx.restore();
    } else if (mission.category === "OIL_SLICK" || mission.category === "NATURAL_LOOKALIKE") {
      ctx.save();
      ctx.shadowColor = "rgba(3, 12, 19, .9)";
      ctx.shadowBlur = 24;
      ctx.fillStyle = "rgba(3, 14, 22, .91)";
      ctx.beginPath(); ctx.ellipse(targetX, targetY, mission.category === "OIL_SLICK" ? 74 : 52, mission.category === "OIL_SLICK" ? 31 : 34, -0.23, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(152, 177, 168, .18)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(targetX, targetY, 77, 33, -0.23, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Clutter returns are intentionally distinct from the mission target.
    ctx.save();
    ctx.fillStyle = "rgba(205, 218, 200, .5)";
    ctx.translate(WIDTH * 0.19, HEIGHT * 0.31); ctx.rotate(0.42);
    ctx.fillRect(-15, -3, 31, 6);
    ctx.restore();
    ctx.fillStyle = "rgba(2, 11, 17, .48)";
    ctx.beginPath(); ctx.ellipse(WIDTH * 0.82, HEIGHT * 0.71, 39, 14, 0.2, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = "rgba(217, 233, 219, .54)";
    ctx.font = "11px monospace";
    ctx.fillText("C-BAND / VV POLARIZATION", 24, HEIGHT - 22);
    ctx.fillText("RANGE 24.6 KM", WIDTH - 145, HEIGHT - 22);
    ctx.strokeStyle = "rgba(204, 233, 220, .34)";
    ctx.beginPath(); ctx.moveTo(WIDTH / 2, 0); ctx.lineTo(WIDTH / 2, HEIGHT); ctx.moveTo(0, HEIGHT / 2); ctx.lineTo(WIDTH, HEIGHT / 2); ctx.stroke();

    if (feedback) {
      ctx.save();
      const color = feedback === "hit" ? "#62e1ba" : "#f27977";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(targetX, targetY, mission.radius / 100 * WIDTH, mission.radius / 100 * HEIGHT, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(targetX, targetY, 17, 0, Math.PI * 2); ctx.stroke();
      ctx.moveTo(targetX - 25, targetY); ctx.lineTo(targetX + 25, targetY);
      ctx.moveTo(targetX, targetY - 25); ctx.lineTo(targetX, targetY + 25);
      ctx.stroke();
      if (guess && feedback === "miss") {
        const gx = guess.x / 100 * WIDTH;
        const gy = guess.y / 100 * HEIGHT;
        ctx.strokeStyle = "#f27977";
        ctx.beginPath(); ctx.moveTo(gx - 9, gy - 9); ctx.lineTo(gx + 9, gy + 9); ctx.moveTo(gx + 9, gy - 9); ctx.lineTo(gx - 9, gy + 9); ctx.stroke();
      }
      ctx.restore();
    }
  }, [mission, feedback, guess, chip]);

  function detectAt(point: { x: number; y: number }) {
    if (locked) return;
    setGuess(point);
    onSelect(point);
  }

  function activatePing() {
    if (pings <= 0 || pingCooling || locked) return;
    setPings(v => v - 1); setPingActive(true); setPingCooling(true);
    if (sfxEnabled) { const context = new AudioContext(); const oscillator = context.createOscillator(); const gain = context.createGain(); oscillator.frequency.value = 720; gain.gain.setValueAtTime(.035, context.currentTime); gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .22); oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + .22); oscillator.onended = () => void context.close(); }
    window.setTimeout(() => setPingActive(false), 3000);
    window.setTimeout(() => setPingCooling(false), 6000);
  }

  function handleClick(event: MouseEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const point = { x: (event.clientX - rect.left) / rect.width * 100, y: (event.clientY - rect.top) / rect.height * 100 };
    setCursor(point);
    setCursorVisible(true);
    detectAt(point);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((point) => ({
        x: Math.max(0, Math.min(100, point.x + (event.key === "ArrowLeft" ? -2 : event.key === "ArrowRight" ? 2 : 0))),
        y: Math.max(0, Math.min(100, point.y + (event.key === "ArrowUp" ? -2 : event.key === "ArrowDown" ? 2 : 0))),
      }));
      setCursorVisible(true);
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      detectAt(cursor);
    }
  }

  return (
    <div className="sar-canvas-shell">
      <div className="sar-image-label"><span><i /> SAR TRAINING IMAGE</span><span>EXERCISE PASS {mission.id.slice(0, 3).toUpperCase()}</span></div>
      <div className="sar-canvas-view">
        <canvas ref={canvasRef} style={{ filter: `brightness(${Math.max(.62, 1 + (gain + 15) / 55)}) contrast(${Math.max(.7, 1 + (gain + 15) / 40)})` }} className={"sar-canvas " + (locked ? "locked" : "")} onClick={handleClick}
          onMouseMove={(event) => { const rect = event.currentTarget.getBoundingClientRect(); const point = { x: (event.clientX - rect.left) / rect.width * 100, y: (event.clientY - rect.top) / rect.height * 100 }; setCursor(point); setLoupe(point); setCursorVisible(true); }}
          onMouseLeave={() => setCursorVisible(false)} onKeyDown={handleKeyDown} tabIndex={0} role="button"
          aria-label="Authored SAR training scene. Use arrow keys then Enter, or click a bright vessel return or dark slick patch to identify it." />
        {cursorVisible && !locked && <span className="sar-cursor" style={{ left: cursor.x + "%", top: cursor.y + "%" }} aria-hidden="true" />}
        {mission.storm && cursorVisible && <span className="sar-loupe" style={{ left: loupe.x + "%", top: loupe.y + "%" }} aria-hidden="true"/>}
        {pingActive && <div className="ais-ping-overlay"><span>LEGAL AIS RETURNS</span><b>MMSI 419••••21</b><b>MMSI 419••••08</b></div>}
      </div>
      <div className="sar-tool-row"><button type="button" onClick={activatePing} disabled={pings === 0 || pingCooling || locked}>AIS PING · {pings} {pingCooling ? "/ 6S" : ""}</button><label>BACKSCATTER GAIN <input type="range" min="-30" max="0" value={gain} onChange={e => setGain(Number(e.target.value))}/><span>{gain} dB</span></label></div>
      <div className="sar-instruction"><span className="scan-crosshair">+</span> Click the anomalous return to mark its location <span className="sar-hint">TRAINING SCENARIO</span></div>
    </div>
  );
}
