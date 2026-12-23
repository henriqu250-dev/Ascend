// A cabana do mercador: cenário próprio da Lojinha, desenhado em código (não há arte oficial de interior de loja). O
// mercador é o personagem da prancha oficial de 21/12, sem alteração; o resto só o cerca: parede, prateleiras, toldo, luz e
// balcão. 640 × 392, com o que importa nos 320 do meio: em tela larga aparece mais parede dos lados.

const INK = "#24120e";
const W = 640;

/** Uma fileira de lombadas. */
function Books({ x, y, set }: { x: number; y: number; set: readonly (readonly [number, number, string])[] }) {
  let at = x;
  return (
    <g>
      {set.map(([w, h, c], i) => {
        const left = at;
        at += w;
        return (
          <g key={i}>
            <rect x={left} y={y - h} width={w} height={h} rx="1.5" fill={c} stroke={INK} strokeWidth="1.5" />
            <path d={`M${left + 2.5} ${y - h + 6}h${w - 5}M${left + 2.5} ${y - 7}h${w - 5}`} stroke="#f3d08a" strokeWidth="1.3" opacity=".75" />
            <path d={`M${left + 2.4} ${y - h + 2.5}v${h - 5}`} stroke="#fff" strokeWidth="1.2" opacity=".18" />
          </g>
        );
      })}
    </g>
  );
}

function Jar({ x, y, fill, lid = "#a8743f", s = 1 }: { x: number; y: number; fill: string; lid?: string; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth="1.7" strokeLinejoin="round">
      <path d="M-11 -24Q-14 -21 -14 -15V-5Q-14 0 -9 0H9Q14 0 14 -5V-15Q14 -21 11 -24Z" fill="#cfe0d8" fillOpacity=".5" />
      <path d="M-12.6 -14Q-6 -17 0 -14T12.6 -14V-5Q12.6 -1.4 9 -1.4H-9Q-12.6 -1.4 -12.6 -5Z" fill={fill} stroke="none" />
      <rect x="-12" y="-30" width="24" height="7" rx="2" fill={lid} />
      <path d="M-9.5 -19v11" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".6" />
    </g>
  );
}

function Bottle({ x, y, fill, s = 1 }: { x: number; y: number; fill: string; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth="1.7" strokeLinejoin="round">
      <path d="M-4 -33V-23Q-10 -20 -10 -12V-3Q-10 0 -7 0H7Q10 0 10 -3V-12Q10 -20 4 -23V-33Z" fill={fill} />
      <rect x="-5" y="-38" width="10" height="7" rx="2" fill="#c79657" />
      <rect x="-9.4" y="-14" width="18.8" height="8" fill="#f1dfb4" strokeWidth="1.2" />
      <path d="M-6.6 -17q.6 -2.4 2.6 -3.4" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".7" />
    </g>
  );
}

function Sack({ x, y, s = 1, c = "#b98d58" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
      <path d="M-8 -34Q-26 -22 -25 -7Q-24 0 -14 0H14Q24 0 25 -7Q26 -22 8 -34Z" fill={c} />
      <path d="M10 -31Q24 -20 23 -6Q22 -1 14 -1H4Q16 -10 10 -31Z" fill="#000" opacity=".16" stroke="none" />
      <path d="M-13 -44Q-6 -40 0 -44T13 -43L8 -34H-8Z" fill={c} />
      <path d="M-9 -34H9" stroke="#e7c27c" strokeWidth="3.4" />
      <path d="M-9 -35.6H9M-9 -32.4H9" strokeWidth="1.1" />
      <path d="M-17 -17q3 -7 8 -10" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".28" />
    </g>
  );
}

function Scrolls({ x, y }: { x: number; y: number }) {
  return (
    <g stroke={INK} strokeWidth="1.6">
      {[
        [0, 0],
        [15, 0],
        [7.5, -12],
      ].map(([dx, dy], i) => (
        <g key={i} transform={`translate(${x + dx!} ${y - 7 + dy!})`}>
          <circle r="7" fill="#ecd5a0" />
          <path d="M0 0m-3.6 0a3.6 3.6 0 1 1 3.6 3.6" fill="none" strokeWidth="1.2" />
        </g>
      ))}
    </g>
  );
}

function Plant({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
      {[-46, -20, 8, 34, 58].map((r, i) => (
        <path key={r} transform={`translate(0 -17) rotate(${r})`} d="M0 0Q-8 -12 0 -26Q8 -12 0 0Z" fill={i % 2 ? "#5f8f46" : "#79ab54"} />
      ))}
      <path d="M-12 -18H12L9 0H-9Z" fill="#b65f3a" />
      <rect x="-14" y="-21" width="28" height="6" rx="2" fill="#cf7747" />
    </g>
  );
}

function Shelf({ x, y, w }: { x: number; y: number; w: number }) {
  return (
    <g>
      <rect x={x + 3} y={y + 9} width={w - 6} height="9" fill="#000" opacity=".28" />
      {[x + 18, x + w - 26].map((bx) => (
        <path key={bx} d={`M${bx} ${y + 8}v17q0 -13 11 -17z`} fill="#6b3f22" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      ))}
      <rect x={x} y={y} width={w} height="9" rx="2" fill="#9a6034" stroke={INK} strokeWidth="1.8" />
      <path d={`M${x + 3} ${y + 2.6}h${w - 6}`} stroke="#e0a565" strokeWidth="2" strokeLinecap="round" opacity=".8" />
    </g>
  );
}

function CoinPile({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g stroke={INK} strokeWidth="1.4">
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${x + (i % 2 ? 0.8 : -0.6)} ${y - i * 4})`}>
          <path d="M-9 -3V0A9 3.4 0 0 0 9 0V-3" fill="#d9942a" />
          <ellipse cy="-3" rx="9" ry="3.4" fill="#ffd45c" />
        </g>
      ))}
    </g>
  );
}

const PLANKS = ["#5a3723", "#643e27", "#553320", "#5f3a25", "#69422a", "#573521"];

export function Cabana({ merchant }: { merchant: string }) {
  return (
    <svg className="cabana__art" viewBox={`0 0 ${W} 392`} width={W} height="392" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="cab-lamp">
          <stop offset="0" stopColor="#ffdf94" stopOpacity=".85" />
          <stop offset=".35" stopColor="#ffb655" stopOpacity=".38" />
          <stop offset="1" stopColor="#ff9a3c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cab-top" x2="0" y2="1">
          <stop offset="0" stopColor="#120808" stopOpacity=".78" />
          <stop offset="1" stopColor="#120808" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cab-front" x2="0" y2="1">
          <stop offset="0" stopColor="#5d3720" />
          <stop offset="1" stopColor="#2b1911" />
        </linearGradient>
        <linearGradient id="cab-counter" x2="0" y2="1">
          <stop offset="0" stopColor="#c98a4c" />
          <stop offset="1" stopColor="#a4672f" />
        </linearGradient>
        <radialGradient id="cab-dark" cx=".5" cy=".55" r=".62">
          <stop offset=".45" stopColor="#140a0c" stopOpacity="0" />
          <stop offset="1" stopColor="#140a0c" stopOpacity=".62" />
        </radialGradient>
      </defs>

      {/* parede */}
      {Array.from({ length: 16 }, (_, i) => (
        <g key={i}>
          <rect x={i * 40} width="40" height="300" fill={PLANKS[(i * 5) % 6]} />
          <path d={`M${i * 40} 0v300`} stroke="#2e1a11" strokeWidth="2.4" />
          <path d={`M${i * 40 + 2.2} 0v300`} stroke="#8f5f3c" strokeWidth="1" opacity=".5" />
          <path d={`M${i * 40 + 12} ${70 + ((i * 47) % 90)}q5 34 0 62M${i * 40 + 27} ${110 + ((i * 31) % 70)}q-5 26 1 58`} stroke="#3c2316" strokeWidth="1.2" fill="none" opacity=".6" />
          {i % 3 === 1 ? <ellipse cx={i * 40 + 20} cy={176 + ((i * 29) % 60)} rx="4" ry="6" fill="#42281a" stroke="#2e1a11" strokeWidth="1" /> : null}
        </g>
      ))}
      <rect width={W} height="190" fill="url(#cab-top)" />

      {/* prateleira de cima */}
      <Shelf x={26} y={151} w={588} />
      <Books x={38} y={151} set={[[10, 36, "#71466b"], [12, 40, "#3f6a72"], [9, 33, "#a9543b"], [12, 38, "#60723c"]]} />
      <Plant x={106} y={151} />
      <Books x={136} y={151} set={[[11, 38, "#8d3f35"], [9, 34, "#3e5f7d"], [13, 41, "#6d7a3a"], [9, 32, "#7a4d78"]]} />
      <g transform="rotate(14 190 151)">
        <Books x={182} y={150} set={[[10, 36, "#b0793a"]]} />
      </g>
      <Jar x={222} y={151} fill="#d2913a" />
      <Jar x={254} y={151} fill="#a9493f" lid="#7f8a4b" s={0.86} />
      <Bottle x={372} y={151} fill="#5b8a63" />
      <Bottle x={394} y={151} fill="#83507a" s={0.84} />
      <Scrolls x={408} y={151} />
      <Jar x={490} y={151} fill="#7a9a4a" lid="#a8743f" />
      <Bottle x={516} y={151} fill="#47748f" s={0.95} />
      <Sack x={560} y={151} s={0.72} />
      <Jar x={596} y={151} fill="#cf9b43" s={0.9} />

      {/* prateleiras do meio */}
      <Shelf x={26} y={228} w={158} />
      <Sack x={60} y={228} s={0.8} c="#a87c4b" />
      <Jar x={98} y={228} fill="#b35a3c" />
      <Bottle x={134} y={228} fill="#8a5a86" />
      <Jar x={162} y={228} fill="#d8b25a" s={0.9} lid="#7f8a4b" />
      <Shelf x={306} y={236} w={308} />
      <Sack x={336} y={236} s={0.74} />
      <Jar x={378} y={236} fill="#7a9a4a" />
      <Books x={398} y={236} set={[[11, 37, "#3f6a72"], [10, 33, "#a9543b"], [12, 40, "#71466b"], [9, 34, "#b0793a"]]} />
      <Bottle x={462} y={236} fill="#5b8a63" />
      <Jar x={492} y={236} fill="#a9493f" />
      <Scrolls x={522} y={236} />
      <Plant x={570} y={236} />

      {/* luz do lampião na parede, atrás do mercador */}
      <circle className="cabana__glow" cx="452" cy="104" r="190" fill="url(#cab-lamp)" />
      <circle className="cabana__glow cabana__glow--b" cx="160" cy="262" r="96" fill="url(#cab-lamp)" opacity=".75" />
      <rect width={W} height="300" fill="url(#cab-dark)" />

      {/* mercador: o desenho oficial, só posto atrás do balcão */}
      <ellipse cx="238" cy="296" rx="74" ry="16" fill="#000" opacity=".35" />
      <g className="cabana__merchant">
        <image href={merchant} x="180" y="118" width="116" height="211.1" preserveAspectRatio="none" />
      </g>

      {/* lampião */}
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M452 40V74" strokeWidth="2.6" />
        <path d="M444 80Q444 72 452 72T460 80" fill="none" />
        <path d="M437 88L444 79H460L467 88Z" fill="#59423a" />
        <rect x="440" y="88" width="24" height="29" fill="#ffd77a" />
        <path className="cabana__flame" d="M452 113Q444 108 452 95Q460 108 452 113Z" fill="#fff4cf" stroke="#ff9d3a" strokeWidth="2" />
        <path d="M448 88v29M456 88v29" strokeWidth="1.3" opacity=".7" />
        <rect x="437" y="117" width="30" height="6" rx="2" fill="#59423a" />
      </g>

      {/* balcão */}
      <rect y="322" width={W} height="70" fill="url(#cab-front)" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${i * 80} 326v66`} stroke="#1f110b" strokeWidth="2" opacity=".65" />
      ))}
      <path d="M0 296H640V314H0Z" fill="url(#cab-counter)" />
      <path d="M0 302H240M286 306H640M60 310H420" stroke="#8a5327" strokeWidth="1.2" opacity=".55" />
      <path d="M0 297.4H640" stroke="#f3c07c" strokeWidth="2.2" opacity=".9" />
      <rect y="313" width={W} height="11" fill="#7c4a24" />
      <path d="M0 296H640M0 313H640M0 324H640" stroke={INK} strokeWidth="2" />
      <rect y="325" width={W} height="12" fill="#000" opacity=".3" />

      {/* em cima do balcão: vela, livro de contas, balança e moedas */}
      <g stroke={INK} strokeWidth="1.7" strokeLinejoin="round">
        <ellipse cx="160" cy="304" rx="15" ry="4.6" fill="#b98236" />
        <path d="M153 303V280Q160 276 167 280V303Q160 306 153 303Z" fill="#f6e8c6" />
        <path d="M153 285q3 6 5 1q3 5 5 -1q2 3 4 0" fill="#fff7e2" strokeWidth="1.1" />
        <path className="cabana__flame" d="M160 277Q152 271 160 256Q168 271 160 277Z" fill="#ffd257" stroke="#ff8f2e" strokeWidth="1.6" />
      </g>
      <g stroke={INK} strokeWidth="1.7" strokeLinejoin="round">
        <path d="M330 307L336 293Q351 289 362 295Q373 289 388 293L394 307Q376 303 362 309Q348 303 330 307Z" fill="#f5e6bf" />
        <path d="M362 295V309" strokeWidth="1.3" />
        <path d="M341 297.5q9 -2 15 .8M339 301.5q10 -2 17 .8M368 298.3q7 -2.6 15 -.8M368 302.3q8 -2.6 17 -.8" stroke="#8d7048" strokeWidth="1.1" fill="none" />
      </g>
      <CoinPile x={424} y={307} n={3} />
      <CoinPile x={444} y={309} n={5} />
      <CoinPile x={466} y={307} n={2} />
      <Sack x={500} y={309} s={0.78} c="#a5793f" />
      <CoinPile x={478} y={311} n={1} />
      <circle className="cabana__glow cabana__glow--b" cx="160" cy="268" r="46" fill="url(#cab-lamp)" />
      <circle className="cabana__glow" cx="452" cy="104" r="70" fill="url(#cab-lamp)" opacity=".7" />

      {/* toldo */}
      <g stroke={INK} strokeWidth="1.8">
        {Array.from({ length: 21 }, (_, i) => (
          <path key={i} d={`M${i * 32 - 16} 0H${i * 32 + 16}V38A16 13 0 0 1 ${i * 32 - 16} 38Z`} fill={i % 2 ? "#e9d9b2" : "#4c6a3c"} />
        ))}
      </g>
      <rect width={W} height="52" fill="url(#cab-top)" />
    </svg>
  );
}
