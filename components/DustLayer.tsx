
import React, { useEffect, useRef } from 'react';

interface DustLayerProps {
  opacity?: number;
}

type ParticleType = 'speck' | 'bokeh' | 'fiber';

interface Particle {
  x: number;
  y: number;
  type: ParticleType;
  size: number;
  alpha: number;
  speedX: number;
  speedY: number;
  rotation?: number;
  rotationSpeed?: number;
  length?: number; // For fibers
  curve?: number; // For fibers
}

export const DustLayer: React.FC<DustLayerProps> = ({ opacity = 1 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let particles: Particle[] = [];

    const resizeCanvas = () => {
      // Handle high-DPI displays for crisp lines
      const dpr = window.devicePixelRatio || 1;
      const { innerWidth, innerHeight } = window;
      
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      
      canvas.style.width = `${innerWidth}px`;
      canvas.style.height = `${innerHeight}px`;
      
      ctx.scale(dpr, dpr);
      
      initParticles(innerWidth, innerHeight);
    };

    const initParticles = (width: number, height: number) => {
      particles = [];
      const area = width * height;
      
      // 1. Specks (Tiny sharp dust) - Significantly increased
      const speckCount = Math.floor(area * 0.0002); 
      for (let i = 0; i < speckCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          type: 'speck',
          size: Math.random() * 1.5 + 0.5,
          alpha: Math.random() * 0.4 + 0.1,
          speedX: (Math.random() - 0.5) * 0.1,
          speedY: (Math.random() - 0.5) * 0.1,
        });
      }

      // 2. Bokeh (Large, soft, out-of-focus blobs) - Heavy increase for "scattered light spots"
      const bokehCount = Math.floor(area * 0.00006); 
      for (let i = 0; i < bokehCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          type: 'bokeh',
          size: Math.random() * 100 + 50,
          alpha: Math.random() * 0.06 + 0.01,
          speedX: (Math.random() - 0.5) * 0.05,
          speedY: (Math.random() - 0.5) * 0.05,
        });
      }

      // 3. Fibers (Hair/Lint lines) - Subtle increase
      const fiberCount = Math.floor(area * 0.00003); 
      for (let i = 0; i < fiberCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          type: 'fiber',
          size: Math.random() * 1 + 0.5, // Thickness
          length: Math.random() * 20 + 10,
          alpha: Math.random() * 0.25 + 0.1, // Slightly higher alpha
          speedX: (Math.random() - 0.5) * 0.08,
          speedY: (Math.random() - 0.5) * 0.08,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.002,
          curve: (Math.random() - 0.5) * 10,
        });
      }
    };

    const draw = () => {
      if (!ctx || !canvas) return;
      const width = canvas.width / (window.devicePixelRatio || 1);
      const height = canvas.height / (window.devicePixelRatio || 1);

      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.x += p.speedX;
        p.y += p.speedY;

        if (p.rotation !== undefined && p.rotationSpeed !== undefined) {
          p.rotation += p.rotationSpeed;
        }

        // Wrap around
        if (p.x < -100) p.x = width + 100;
        if (p.x > width + 100) p.x = -100;
        if (p.y < -100) p.y = height + 100;
        if (p.y > height + 100) p.y = -100;

        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
        
        if (p.type === 'speck') {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        } 
        else if (p.type === 'bokeh') {
            // Soft gradient for bokeh
            const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
            gradient.addColorStop(0, `rgba(255, 255, 255, ${p.alpha * 1.5})`);
            gradient.addColorStop(0.5, `rgba(255, 255, 255, ${p.alpha * 0.5})`);
            gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        } 
        else if (p.type === 'fiber' && p.length && p.rotation !== undefined) {
            ctx.strokeStyle = `rgba(230, 230, 230, ${p.alpha})`;
            ctx.lineWidth = p.size;
            ctx.lineCap = 'round';
            
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            
            ctx.beginPath();
            // Draw a slight curve for the fiber
            ctx.moveTo(-p.length / 2, 0);
            ctx.quadraticCurveTo(0, p.curve || 0, p.length / 2, 0);
            ctx.stroke();
            
            ctx.restore();
        }
      });

      animationFrameId = requestAnimationFrame(draw);
    };

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    draw();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas 
      ref={canvasRef} 
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      style={{ opacity }}
    />
  );
};
