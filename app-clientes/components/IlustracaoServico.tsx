// Ilustrações dos serviços para a montra do Hoje, no estilo dos
// pictogramas desportivos: figuras brancas de traço grosso, cabeça solta
// do corpo, e o material (halteres, aro, kettlebell) numa cor de destaque.
// Desenhadas à mão em SVG: pesam pouco e ficam nítidas em qualquer ecrã.
// Os movimentos (classes ilu-*) estão em globals.css e só correm quando
// o cartão está à vista (QuandoVisivel) e o telemóvel não pede menos
// movimento. Cores só da paleta da marca (ouro, nogueira, terracota,
// salva, petróleo), em tons claros sobre o fundo do cartão.

const BRANCO = '#ffffff'
const AMARELO = '#F4E2AE'

function Traco({ p, w, c = BRANCO, o }: { p: string; w: number; c?: string; o?: number }) {
  return <polyline points={p} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={o} />
}

function Brilho({ x, y, s = 1, atraso = 0 }: { x: number; y: number; s?: number; atraso?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        className="ilu-brilho"
        style={{ animationDelay: `${atraso}s` }}
        d="M0 -6C1 -1 1 -1 6 0C1 1 1 1 0 6C-1 1 -1 1 -6 0C-1 -1 -1 -1 0 -6Z"
        fill={BRANCO}
        opacity={0.9}
      />
    </g>
  )
}

function Sombra({ x, y, rx }: { x: number; y: number; rx: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={3.5} fill="#000" opacity={0.16} />
}

function Halo() {
  return (
    <>
      <circle cx="100" cy="80" r="62" fill={BRANCO} opacity={0.13} />
      <circle cx="100" cy="80" r="46" fill={BRANCO} opacity={0.12} />
    </>
  )
}

// Pilates: o "teaser" em cima do tapete, com o aro nas mãos.
function Pilates() {
  return (
    <>
      <Halo />
      <Brilho x={40} y={40} />
      <Brilho x={162} y={36} s={0.7} atraso={0.8} />
      <Brilho x={166} y={104} s={0.55} atraso={1.6} />
      <rect x="30" y="121" width="140" height="8" rx="4" fill={AMARELO} />
      <g className="ilu-balanco">
        <Traco p="98,112 148,74" w={12} />
        <Traco p="98,112 80,84" w={15} />
        <circle cx="69" cy="67" r="10" fill={BRANCO} />
        <circle cx="61" cy="60" r="5" fill={BRANCO} />
        <Traco p="82,88 115,63" w={7} />
        <circle cx="122" cy="58" r="9" fill="none" stroke={AMARELO} strokeWidth={3.5} />
      </g>
    </>
  )
}

// Treino Personalizado: o treinador (boné e prancheta) a puxar pelo
// cliente, que faz um agachamento com kettlebell.
function Personalizado() {
  const escuro = '#2A1C12'
  return (
    <>
      <Halo />
      <Brilho x={100} y={26} s={0.8} />
      <Brilho x={170} y={48} s={0.6} atraso={0.9} />
      <Brilho x={26} y={60} s={0.6} atraso={1.7} />
      <Sombra x={52} y={126} rx={20} />
      <Sombra x={140} y={126} rx={22} />
      <Traco p="52,96 45,124" w={9} />
      <Traco p="52,96 60,124" w={9} />
      <Traco p="52,96 54,66" w={15} c={escuro} />
      <circle cx="55" cy="47" r="10" fill={BRANCO} />
      <path d="M45 46a10 10 0 0 1 20 0h7v3h-27z" fill={escuro} />
      <Traco p="57,70 72,78 86,72" w={7} />
      <Traco p="51,70 46,84 57,86" w={7} />
      <rect x="56" y="74" width="12" height="16" rx="2" fill={BRANCO} />
      <rect x="58.5" y="78" width="7" height="1.6" fill={escuro} />
      <rect x="58.5" y="82" width="7" height="1.6" fill={escuro} />
      <g className="ilu-piscar">
        <Traco p="92,62 98,58" w={3} o={0.6} />
        <Traco p="94,70 101,69" w={3} o={0.6} />
      </g>
      <g className="ilu-agachar">
        <Traco p="138,123 122,104 148,100" w={11} />
        <Traco p="148,100 134,72" w={15} c={AMARELO} />
        <circle cx="125" cy="54" r="10" fill={BRANCO} />
        <Traco p="135,77 128,91 120,84" w={7} />
        <path d="M113 81a6 6 0 0 1 12 0" fill="none" stroke={escuro} strokeWidth={3.2} />
        <circle cx="119" cy="89" r="8.5" fill={escuro} />
      </g>
    </>
  )
}

function Haltere({ x }: { x: number }) {
  return (
    <>
      <rect x={x - 9} y="-74" width="18" height="4" rx="2" fill={AMARELO} />
      <rect x={x - 10} y="-78" width="5" height="12" rx="2" fill={AMARELO} />
      <rect x={x + 5} y="-78" width="5" height="12" rx="2" fill={AMARELO} />
    </>
  )
}

function PessoaComHalteres({ x, y, s, camisola, atraso }: { x: number; y: number; s: number; camisola: string; atraso: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Sombra x={0} y={2} rx={16} />
      <Traco p="0,-24 -9,0" w={9} />
      <Traco p="0,-24 9,0" w={9} />
      <g className="ilu-levantar" style={{ animationDelay: `${atraso}s` }}>
        <Traco p="-4,-42 -18,-48 -18,-70" w={7} />
        <Traco p="4,-42 18,-48 18,-70" w={7} />
        <Haltere x={-18} />
        <Haltere x={18} />
      </g>
      <Traco p="0,-24 0,-44" w={15} c={camisola} />
      <circle cx="0" cy="-64" r="9.5" fill={BRANCO} />
    </g>
  )
}

// Treino Acompanhado: um pequeno grupo a treinar ao mesmo tempo.
function Acompanhado() {
  return (
    <>
      <Halo />
      <Brilho x={100} y={22} s={0.8} />
      <Brilho x={30} y={70} s={0.6} atraso={0.9} />
      <Brilho x={172} y={74} s={0.6} atraso={1.7} />
      <PessoaComHalteres x={52} y={122} s={0.82} camisola="#F4E2AE" atraso={0.25} />
      <PessoaComHalteres x={148} y={122} s={0.82} camisola="#EBB89A" atraso={0.5} />
      <PessoaComHalteres x={100} y={128} s={1.02} camisola={AMARELO} atraso={0} />
    </>
  )
}

// Nutrição: uma taça colorida (abacate, ovo, tomate, grão, verdes).
function Nutricao() {
  return (
    <>
      <Halo />
      <Brilho x={42} y={40} s={0.8} />
      <Brilho x={160} y={30} s={0.6} atraso={1.1} />
      <Sombra x={100} y={130} rx={48} />
      <g className="ilu-pauzinhos">
        <line x1="126" y1="34" x2="150" y2="92" stroke="#6B4423" strokeWidth={4} strokeLinecap="round" />
        <line x1="140" y1="30" x2="156" y2="90" stroke="#8E5124" strokeWidth={4} strokeLinecap="round" />
      </g>
      <ellipse cx="100" cy="88" rx="56" ry="11" fill="#F1E6D4" />
      <ellipse cx="72" cy="76" rx="16" ry="8" fill="#6FA176" transform="rotate(-25 72 76)" />
      <ellipse cx="132" cy="78" rx="14" ry="7" fill="#4F8A5B" transform="rotate(25 132 78)" />
      <ellipse cx="118" cy="70" rx="12" ry="6" fill="#8DBB8F" transform="rotate(10 118 70)" />
      <g transform="rotate(-18 80 78)">
        <ellipse cx="80" cy="78" rx="17" ry="12.5" fill="#3B5F2E" />
        <ellipse cx="80" cy="78" rx="14" ry="10" fill="#D8E4A8" />
        <circle cx="83" cy="79" r="5.5" fill="#6B4423" />
      </g>
      <ellipse cx="102" cy="70" rx="11" ry="8.5" fill={BRANCO} stroke="#F1E6D4" />
      <circle cx="102" cy="71" r="4.8" fill="#E6CB86" />
      <circle cx="122" cy="80" r="8" fill="#D9663A" />
      <circle cx="122" cy="80" r="4.5" fill="#EBA27F" />
      <circle cx="110" cy="85" r="7" fill="#E07A4F" />
      <path d="M104 85h12" stroke="#F2C4A8" strokeWidth={1.4} />
      <circle cx="94" cy="86" r="3.2" fill="#f3d19c" />
      <circle cx="99" cy="84" r="3.2" fill="#e9c085" />
      <circle cx="91" cy="82" r="3.2" fill="#f3d19c" />
      <path d="M42 88Q44 128 100 128Q156 128 158 88Z" fill={BRANCO} />
      <path d="M50 104Q100 116 150 104" fill="none" stroke="#A8D5B4" strokeWidth={4} strokeLinecap="round" opacity={0.9} />
    </>
  )
}

// Aulas Virtuais: uma aula a passar no portátil.
function Virtuais() {
  const ciano = '#A9D3D9'
  return (
    <>
      <Halo />
      <Brilho x={36} y={34} s={0.7} />
      <Brilho x={22} y={96} s={0.55} atraso={1.2} />
      <path className="ilu-piscar" d="M158 36a10 10 0 0 1 10 10M158 28a18 18 0 0 1 18 18" fill="none" stroke={BRANCO} strokeWidth={3} strokeLinecap="round" opacity={0.7} />
      <Sombra x={100} y={124} rx={62} />
      <rect x="46" y="28" width="108" height="72" rx="8" fill="#0F2C31" stroke={BRANCO} strokeWidth={4} />
      <path d="M30 104h140l-9 10h-122z" fill={BRANCO} />
      <rect x="88" y="104" width="24" height="3" rx="1.5" fill="#E8DCC8" />
      <circle cx="61" cy="42" r="6" fill="#C4552B" />
      <path d="M59.3 39v6l5-3z" fill={BRANCO} />
      <g className="ilu-saltar">
        <Traco p="100,74 91,90" w={6} />
        <Traco p="100,74 109,90" w={6} />
        <Traco p="100,60 87,46" w={5} />
        <Traco p="100,60 113,46" w={5} />
        <Traco p="100,58 100,74" w={9} c={ciano} />
        <circle cx="100" cy="45" r="6.5" fill={BRANCO} />
      </g>
      <Traco p="58,93 142,93" w={3} o={0.25} />
      <Traco p="58,93 96,93" w={3} c={ciano} />
      <circle cx="96" cy="93" r="3" fill={BRANCO} />
    </>
  )
}

// Avaliação física extra: em cima da balança, ao lado da régua da altura,
// com as barras da evolução a subir.
function Avaliacao() {
  const escuro = '#4A3214'
  return (
    <>
      <Halo />
      <Brilho x={32} y={30} s={0.7} />
      <Brilho x={172} y={34} s={0.6} atraso={0.9} />
      <Brilho x={30} y={112} s={0.5} atraso={1.7} />
      <rect x="40" y="30" width="14" height="94" rx="4" fill={AMARELO} />
      {[40, 52, 64, 76, 88, 100, 112].map((y) => (
        <line key={y} x1="40" y1={y} x2={y % 24 === 16 ? 49 : 46} y2={y} stroke={escuro} strokeWidth={2} strokeLinecap="round" />
      ))}
      <Sombra x={100} y={128} rx={34} />
      <rect x="72" y="112" width="56" height="13" rx="5" fill={AMARELO} />
      <rect className="ilu-piscar" x="92" y="115" width="16" height="5" rx="1.5" fill={escuro} />
      <Traco p="100,84 93,110" w={9} />
      <Traco p="100,84 107,110" w={9} />
      <Traco p="100,62 100,84" w={14} />
      <Traco p="100,65 86,76 92,86" w={6} />
      <Traco p="100,65 114,76 108,86" w={6} />
      <circle cx="100" cy="47" r="10" fill={BRANCO} />
      <g className="ilu-subir">
        <rect x="140" y="96" width="9" height="16" rx="2.5" fill={BRANCO} opacity={0.75} />
        <rect x="152" y="86" width="9" height="26" rx="2.5" fill={BRANCO} opacity={0.85} />
        <rect x="164" y="72" width="9" height="40" rx="2.5" fill={BRANCO} />
        <Traco p="140,80 154,70 168,56" w={3} c={AMARELO} />
        <Traco p="162,55 168,56 167,62" w={3} c={AMARELO} />
      </g>
    </>
  )
}

// Voucher de oferta: uma caixa de presente com laço e o cartão do voucher.
function Voucher() {
  const fita = '#8E5124'
  return (
    <>
      <Halo />
      <Brilho x={40} y={34} s={0.8} />
      <Brilho x={164} y={30} s={0.6} atraso={0.8} />
      <Brilho x={172} y={96} s={0.5} atraso={1.6} />
      <Sombra x={96} y={128} rx={46} />
      <g className="ilu-balanco">
        <rect x="58" y="70" width="76" height="56" rx="6" fill={BRANCO} />
        <rect x="52" y="56" width="88" height="18" rx="5" fill={BRANCO} />
        <rect x="89" y="56" width="14" height="70" fill={AMARELO} />
        <path d="M96 56C84 38 64 40 70 52C74 58 88 57 96 56Z" fill="none" stroke={AMARELO} strokeWidth={6} strokeLinejoin="round" />
        <path d="M96 56C108 38 128 40 122 52C118 58 104 57 96 56Z" fill="none" stroke={AMARELO} strokeWidth={6} strokeLinejoin="round" />
        <circle cx="96" cy="56" r="5" fill={fita} />
      </g>
      <g transform="rotate(12 150 96)">
        <rect x="126" y="80" width="48" height="30" rx="5" fill={AMARELO} />
        <rect x="132" y="88" width="20" height="4" rx="2" fill={fita} />
        <rect x="132" y="96" width="30" height="4" rx="2" fill={fita} opacity={0.6} />
      </g>
    </>
  )
}

const DESENHOS: Record<string, () => React.JSX.Element> = {
  Pilates,
  'Treino Personalizado': Personalizado,
  'Treino Acompanhado': Acompanhado,
  'Nutrição': Nutricao,
  'Aulas Virtuais': Virtuais,
  'Avaliação física extra': Avaliacao,
  'Voucher de oferta': Voucher,
}

export function temIlustracao(servico: string) {
  return servico in DESENHOS
}

export default function IlustracaoServico({ servico, className }: { servico: string; className?: string }) {
  const Desenho = DESENHOS[servico]
  if (!Desenho) return null
  return (
    <svg viewBox="0 0 200 150" aria-hidden className={className}>
      <Desenho />
    </svg>
  )
}
