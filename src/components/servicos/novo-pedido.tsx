'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Leaf, Monitor, Send, Wrench, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/ds/select';
import { Banner } from '@/components/ui/ds/banner';
import { shortUnitName } from '@/lib/unit-name';
import { DESCRICAO_MAX, DESCRICAO_MIN, FOTOS_MAX, pedeFoto, PRIORIDADES, SETORES, TIPOS, type Prioridade, type TipoDePedido } from '@/lib/servicos/regras';

const AREA = 'w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand focus:outline-none';
const ICONE = { MANUTENCAO: Wrench, TI: Monitor, MEIO_AMBIENTE: Leaf } as const;

export interface DestinoDaTela { tipo: TipoDePedido; ativo: boolean; fotoObrigatoria: boolean; tiposDeServico: string[] }

/** Reduz a foto no aparelho (lado maior 1600 px, JPEG 80%): ~300 KB em vez de 4 MB. Se o navegador não conseguir, vai a original. */
async function reduzir(file: File): Promise<File> {
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * k);
    canvas.height = Math.round(img.height * k);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.8));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

/**
 * NOVO PEDIDO DE SERVIÇO. Primeiro o tipo, em três botões grandes; depois os
 * campos. O pedido é gravado no SGO na hora e a fila leva ao sistema da área.
 */
export function NovoPedido({ destinos, unidades, telefoneInicial, nome }: { destinos: DestinoDaTela[]; unidades: { id: string; name: string }[]; telefoneInicial: string; nome: string }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoDePedido | null>(null);
  const [unitId, setUnitId] = useState(unidades.length === 1 ? unidades[0].id : '');
  const [setor, setSetor] = useState('');
  const [tipoServico, setTipoServico] = useState('');
  const [onde, setOnde] = useState('');
  const [descricao, setDescricao] = useState('');
  const [prioridade, setPrioridade] = useState<Prioridade>('normal');
  const [telefone, setTelefone] = useState(telefoneInicial);
  const [fotos, setFotos] = useState<{ file: File; url: string }[]>([]);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const destino = useMemo(() => destinos.find((d) => d.tipo === tipo) ?? null, [destinos, tipo]);
  const ambiental = tipo === 'MEIO_AMBIENTE';

  async function adicionarFotos(lista: FileList | null) {
    if (!lista) return;
    const novas: { file: File; url: string }[] = [];
    for (const f of Array.from(lista).slice(0, FOTOS_MAX - fotos.length)) {
      const r = await reduzir(f);
      novas.push({ file: r, url: URL.createObjectURL(r) });
    }
    setFotos((xs) => [...xs, ...novas].slice(0, FOTOS_MAX));
  }

  async function enviar() {
    if (!tipo || enviando) return;
    setEnviando(true); setErro(''); setErros({});
    try {
      const form = new FormData();
      form.set('dados', JSON.stringify({ tipo, unitId, setor, tipoServico, onde, descricao, prioridade, telefone }));
      for (const f of fotos) form.append('foto', f.file);
      const res = await fetch('/api/servicos', { method: 'POST', body: form });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setErro(d.error ?? 'Não foi possível abrir o pedido.'); setErros(d.erros ?? {}); return; }
      router.push(`/modulos/servicos/${d.id}?novo=1`);
      router.refresh();
    } catch {
      setErro('Sem conexão. Confira a internet e tente de novo — nada foi enviado.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-4" data-testid="novo-pedido">
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Tipo do pedido">
        {TIPOS.map((t) => {
          const d = destinos.find((x) => x.tipo === t.tipo);
          const Icone = ICONE[t.tipo];
          const ligado = Boolean(d?.ativo);
          const escolhido = tipo === t.tipo;
          return (
            <button
              key={t.tipo} type="button" disabled={!ligado} onClick={() => setTipo(t.tipo)} aria-pressed={escolhido} data-testid={`tipo-${t.tipo}`}
              className={`sgo-panel sgo-panel--solid flex min-h-24 flex-col items-start gap-1 p-4 text-left ${escolhido ? 'border-brand bg-brand-tint' : ''} ${ligado ? '' : 'cursor-not-allowed opacity-60'}`}
            >
              <span className="flex items-center gap-2 sgo-type-17 font-semibold text-ink-900"><Icone className="h-5 w-5 text-brand" aria-hidden /> {t.rotulo}</span>
              <span className="text-xs text-ink-500">{ligado ? t.exemplo : 'Em breve: por enquanto, fale com a área diretamente.'}</span>
            </button>
          );
        })}
      </section>

      {tipo && destino && (
        <section className="sgo-panel sgo-panel--solid space-y-4 p-4">
          {erro && <Banner tone="danger" title={erro} />}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {unidades.length > 1
              ? <Select label="Unidade" required searchable value={unitId} onValueChange={setUnitId} error={erros.unitId} options={unidades.map((u) => ({ value: u.id, label: shortUnitName(u.name) }))} />
              : <div><Label>Unidade</Label><p className="pt-2 text-sm font-semibold text-ink-900">{shortUnitName(unidades[0]?.name ?? '')}</p></div>}
            {ambiental
              ? <Select label="Tipo de serviço" required value={tipoServico} onValueChange={setTipoServico} error={erros.tipoServico} options={destino.tiposDeServico.map((x) => ({ value: x, label: x }))} />
              : <Select label="Setor" required value={setor} onValueChange={setSetor} error={erros.setor} options={SETORES.map((x) => ({ value: x, label: x }))} />}
          </div>

          <div>
            <Label>Onde exatamente (opcional)</Label>
            <Input value={onde} maxLength={200} onChange={(e) => setOnde(e.target.value)} placeholder={ambiental ? 'ex.: caixa de gordura da cozinha, fundo do pátio' : 'ex.: freezer 2 da cozinha, caixa 1'} />
          </div>

          <div>
            <Label>O que está acontecendo *</Label>
            <textarea className={AREA} rows={4} maxLength={DESCRICAO_MAX} value={descricao} onChange={(e) => setDescricao(e.target.value)} data-testid="descricao" />
            <p className={`mt-1 text-xs ${erros.descricao ? 'text-danger' : 'text-ink-500'}`}>{erros.descricao ?? `Pelo menos ${DESCRICAO_MIN} caracteres. Quanto mais detalhe, mais rápido o atendimento.`}</p>
          </div>

          <fieldset>
            <legend className="mb-1 text-sm font-medium text-ink-900">Prioridade</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PRIORIDADES.map((p) => (
                <label key={p.valor} className={`flex min-h-12 cursor-pointer items-start gap-2 rounded-control border p-3 ${prioridade === p.valor ? 'border-brand bg-brand-tint' : 'border-line'}`}>
                  <input type="radio" name="prioridade" className="mt-1" checked={prioridade === p.valor} onChange={() => setPrioridade(p.valor)} />
                  <span className="text-sm"><b className="text-ink-900">{p.rotulo}</b> <span className="text-ink-500">— {ambiental ? p.ambiental : p.quando}</span></span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <Label>Fotos {destino.fotoObrigatoria ? '* (pelo menos uma)' : '(opcional)'}</Label>
            {ambiental && tipoServico && pedeFoto(tipoServico) && <p className="mb-2 text-xs text-warning">Neste tipo de serviço a foto ajuda o setor a dimensionar o atendimento sem ir até a unidade.</p>}
            <div className="flex flex-wrap items-center gap-2">
              {fotos.map((f, i) => (
                <span key={f.url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt={`Foto ${i + 1}`} className="h-20 w-20 rounded-control border border-line object-cover" />
                  <button type="button" aria-label={`Remover a foto ${i + 1}`} onClick={() => setFotos((xs) => xs.filter((_, k) => k !== i))} className="absolute right-0 top-0 rounded-pill bg-surface p-1 text-danger shadow-sgo-card"><X className="h-4 w-4" /></button>
                </span>
              ))}
              {fotos.length < FOTOS_MAX && (
                <label className="sgo-btn inline-flex cursor-pointer">
                  <Camera className="h-4 w-4" /> Tirar foto
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { void adicionarFotos(e.target.files); e.target.value = ''; }} data-testid="foto" />
                </label>
              )}
            </div>
            <p className={`mt-1 text-xs ${erros.fotos ? 'text-danger' : 'text-ink-500'}`}>{erros.fotos ?? `Até ${FOTOS_MAX} fotos. Elas são reduzidas no aparelho antes de enviar.`}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div><Label>Quem pede</Label><p className="pt-2 text-sm font-semibold text-ink-900">{nome}</p></div>
            <div>
              <Label>Telefone para contato</Label>
              <Input inputMode="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(31) 99999-0000" />
              <p className={`mt-1 text-xs ${erros.telefone ? 'text-danger' : 'text-ink-500'}`}>{erros.telefone ?? 'Só a área que atende vê. Fica lembrado para o próximo pedido.'}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="sgo-btn sgo-btn--primary" disabled={enviando} onClick={enviar} data-testid="enviar-pedido"><Send className="h-4 w-4" /> {enviando ? 'Enviando…' : 'Enviar pedido'}</button>
            <button type="button" className="sgo-btn" disabled={enviando} onClick={() => router.push('/modulos/servicos')}>Voltar</button>
          </div>
        </section>
      )}
    </div>
  );
}
