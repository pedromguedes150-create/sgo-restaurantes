'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Assinatura desenhada com o dedo ou o mouse. Devolve um PNG pequeno em
 * `data:image/png;base64,…` (fundo branco, traço preto — é imagem de documento,
 * não segue o tema) ou `null` quando está em branco.
 */
const LARGURA = 600;
const ALTURA = 200;

export function Assinatura({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const [temTraco, setTemTraco] = useState(false);

  function limpar() {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setTemTraco(false);
    onChange(null);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { limpar(); }, []);

  function ponto(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }
  function comecar(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    e.preventDefault();
    ref.current!.setPointerCapture(e.pointerId);
    desenhando.current = true;
    const p = ponto(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }
  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhando.current) return;
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    e.preventDefault();
    const p = ponto(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (!temTraco) setTemTraco(true);
  }
  function terminar() {
    if (!desenhando.current) return;
    desenhando.current = false;
    onChange(ref.current ? ref.current.toDataURL('image/png') : null);
  }

  return (
    <div data-testid="assinatura">
      <canvas
        ref={ref} width={LARGURA} height={ALTURA}
        className="block w-full touch-none rounded-card border border-line-strong"
        onPointerDown={comecar} onPointerMove={mover} onPointerUp={terminar} onPointerCancel={terminar} onPointerLeave={terminar}
        aria-label="Área para desenhar a assinatura"
      />
      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-500">
        <span>{temTraco ? 'Assinatura desenhada.' : 'Assine com o dedo (ou o mouse) dentro do quadro.'}</span>
        <button type="button" className="sgo-btn sgo-btn--sm" onClick={limpar} data-testid="limpar-assinatura">Limpar</button>
      </div>
    </div>
  );
}
