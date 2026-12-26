// What there is to see in VR while the forest is being made, when Sworm is started from its icon: the name, what is
// going on, and a worm that grows until it is done. All around it is black, so nobody notices that the picture stands
// still whenever the headset is busy.
import * as THREE from 'three';
import { Recentre } from './input.js';

const W = 1024, H = 640, LEFT = 150, RIGHT = 874;
export class Waiting {
  constructor(renderer) {
    this.renderer = renderer; this.centre = new Recentre(); this.text = 'Waking the worms'; this.part = 0; this.shown = 0; this.t = 0; this.last = 0; const c = document.createElement('canvas'); c.width = W; c.height = H; this.g = c.getContext('2d'); this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#050203'); this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 20); this.sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5 * H / W), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, toneMapped: false })); this.sign.visible = false; this.scene.add(this.sign);
  }
  /** What is happening now, and how much is done, 0 to 1. */
  say(text, part) { this.text = text; this.part = part; }
  #draw() {
    const g = this.g, font = (size) => { g.font = `${size}px "Lilita One", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; }, wave = (x) => 392 + Math.sin(x * 0.019 - this.t * 3.2) * 15 + Math.sin(x * 0.043 - this.t * 2.1) * 5; g.clearRect(0, 0, W, H);
    font(205); g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#3a0705'; g.strokeText('SWORM', W / 2, 178); const red = g.createLinearGradient(0, 90, 0, 262); red.addColorStop(0, '#ff7d4a'); red.addColorStop(1, '#b81f14'); g.fillStyle = red; g.fillText('SWORM', W / 2, 178);
    g.lineCap = 'round'; g.lineWidth = 62; g.strokeStyle = '#1c0d0a'; g.beginPath(); for (let x = LEFT; x <= RIGHT; x += 12) g.lineTo(x, wave(x)); g.stroke();      // the tunnel it still has to fill
    const end = LEFT + (RIGHT - LEFT) * Math.max(0.04, this.shown), long = end - LEFT; for (let x = LEFT; x <= end; x += 3) { const s = (x - LEFT) / long, r = 23 * Math.min(1, Math.sqrt(Math.min(s * long / 60, (1 - s) * long / 42) + 0.12)), ring = 0.86 + 0.14 * Math.sin(x * 0.62), belt = Math.max(0, 1 - Math.abs(s - 0.7) / 0.07), y = wave(x); // skin in rings, and the paler belt that every earthworm has
      g.fillStyle = `rgb(${Math.round((176 + belt * 40) * ring)},${Math.round((78 + belt * 52) * ring)},${Math.round((66 + belt * 40) * ring)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = `rgba(255,205,180,${0.20 * ring})`; g.beginPath(); g.arc(x, y - r * 0.42, r * 0.34, 0, 7); g.fill(); }
    font(46); g.fillStyle = '#ffe1c4'; g.fillText(this.text, W / 2, 545); this.map.needsUpdate = true;
  }
  frame = (now, xf) => {
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0); this.last = now; this.t += dt; this.shown += (this.part - this.shown) * Math.min(1, dt * 5);
    const space = this.renderer.xr.getReferenceSpace(), at = xf?.getViewerPose(space)?.transform; if (this.centre.seen(at, space)) this.sign.visible = false; if (at && !this.sign.visible) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(at.orientation).setY(0).normalize(); this.sign.position.copy(at.position).addScaledVector(f, 1.7); this.sign.rotation.y = Math.atan2(-f.x, -f.z); this.sign.visible = true; }
    this.#draw(); this.renderer.render(this.scene, this.camera);
  };
  done() { this.map.dispose(); this.sign.geometry.dispose(); this.sign.material.dispose(); }
}
