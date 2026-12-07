import { Container, Graphics } from "pixi.js";

interface LiveParticle {
  graphic: Graphics;
  vx: number;
  vy: number;
  life: number;
  max: number;
  gravity: number;
}

export class ParticleField {
  density = 1;
  private pool: Graphics[] = [];
  private live: LiveParticle[] = [];

  constructor(private readonly layer: Container) {}

  burst(options: {
    x: number;
    y: number;
    count: number;
    colors: number[];
    speed: number;
    life: number;
    size: number;
    gravity?: number;
    upward?: number;
  }) {
    const count = Math.max(0, Math.round(options.count * this.density));
    for (let index = 0; index < count; index += 1) {
      const graphic = this.pool.pop() ?? new Graphics();
      const color = options.colors[index % options.colors.length] ?? 0xf5d98a;
      graphic.clear();
      graphic.circle(0, 0, options.size * (0.6 + Math.random() * 0.8)).fill({ color, alpha: 0.95 });
      graphic.position.set(options.x, options.y);
      graphic.alpha = 1;
      this.layer.addChild(graphic);
      const angle = Math.random() * Math.PI * 2;
      const speed = options.speed * (0.35 + Math.random());
      this.live.push({
        graphic,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (options.upward ?? 0),
        life: options.life * (0.7 + Math.random() * 0.5),
        max: options.life,
        gravity: options.gravity ?? 0.12,
      });
    }
  }

  ring(x: number, y: number, color: number, radius: number) {
    if (this.density <= 0) return;
    const graphic = new Graphics();
    graphic.circle(0, 0, 8).stroke({ width: 3, color, alpha: 0.8 });
    graphic.position.set(x, y);
    this.layer.addChild(graphic);
    const started = performance.now();
    const duration = 420;
    const step = () => {
      const t = (performance.now() - started) / duration;
      if (t >= 1) {
        graphic.destroy();
        return;
      }
      const scale = 1 + (radius / 8) * t;
      graphic.scale.set(scale);
      graphic.alpha = 1 - t;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  update(deltaMs: number) {
    const step = deltaMs / 16.67;
    for (let index = this.live.length - 1; index >= 0; index -= 1) {
      const particle = this.live[index];
      particle.life -= deltaMs;
      particle.vy += particle.gravity * step;
      particle.graphic.x += particle.vx * step;
      particle.graphic.y += particle.vy * step;
      particle.graphic.alpha = Math.max(0, particle.life / particle.max);
      if (particle.life <= 0) {
        particle.graphic.removeFromParent();
        this.pool.push(particle.graphic);
        this.live.splice(index, 1);
      }
    }
  }

  destroy() {
    for (const particle of this.live) particle.graphic.destroy();
    for (const graphic of this.pool) graphic.destroy();
    this.live = [];
    this.pool = [];
  }
}
