// O fundo do Equipamento: um arco de pedra com luz de vela e o estrado onde o herói fica. Desenhado em código.
const INK = "#120b14";

export function Alcova() {
  const blocks = Array.from({ length: 13 }, (_, i) => -180 + i * 15);
  return (
    <svg className="alcova__art" viewBox="0 -70 390 490" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="alc-in" cx=".5" cy=".55" r=".6">
          <stop offset="0" stopColor="#c98544" />
          <stop offset=".5" stopColor="#6d3f2c" />
          <stop offset="1" stopColor="#2c1a22" />
        </radialGradient>
        <radialGradient id="alc-glow">
          <stop offset="0" stopColor="#ffd98a" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffb655" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="alc-wall" x2="0" y2="1">
          <stop offset="0" stopColor="#191019" />
          <stop offset=".7" stopColor="#2a1b28" />
          <stop offset="1" stopColor="#1a1119" />
        </linearGradient>
        <linearGradient id="alc-floor" x2="0" y2="1">
          <stop offset="0" stopColor="#241823" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <linearGradient id="alc-step" x2="0" y2="1">
          <stop offset="0" stopColor="#8d7682" />
          <stop offset="1" stopColor="#5a4756" />
        </linearGradient>
      </defs>
      <rect x="-400" y="-70" width="1190" height="440" fill="url(#alc-wall)" />
      <g stroke="#3b2938" strokeWidth="1.6" fill="none" opacity=".7">
        <path d="M0 90H52M0 150H78M0 212H70M0 276H78M338 90H390M312 150H390M320 212H390M312 276H390" />
        <path d="M30 90V150M58 150V212M24 212V276M352 90V150M330 150V212M366 212V276M46 30V90M344 30V90M0 30H110M280 30H390M0 -30H390M30 -30V30M360 -30V30M-300 90H0M-300 150H0M-300 212H0M-300 276H0M390 90H690M390 150H690M390 212H690M390 276H690M-60 90V150M-30 150V212M-70 212V276M450 90V150M420 150V212M462 212V276" />
      </g>
      {/* o vão */}
      <path d="M109 366V112A86 86 0 0 1 281 112V366Z" fill="url(#alc-in)" stroke={INK} strokeWidth="3" />
      <g stroke="#2a1820" strokeWidth="1.4" opacity=".3" fill="none">
        <path d="M111 206H279M111 246H279M111 286H279M111 326H279M150 206V246M236 206V246M130 246V286M196 246V286M258 246V286M156 286V326M230 286V326M196 166V206M112 166H278M150 126V166M240 126V166M111 126H279M196 86V126M124 86H266M160 48V86M232 48V86" />
      </g>
      <circle className="alcova__glow" cx="195" cy="236" r="150" fill="url(#alc-glow)" />
      {/* pedras do arco */}
      <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
        {blocks.slice(0, -1).map((a, i) => (
          <path key={a} d="M86 -11.2A86.7 86.7 0 0 1 86 11.2L102 13.3A103 103 0 0 0 102 -13.3Z" transform={`translate(195 112) rotate(${a + 7.5})`} fill={i % 3 === 0 ? "#7a6573" : i % 3 === 1 ? "#6a5664" : "#5e4b59"} />
        ))}
        {[113, 164, 215, 266, 317].map((y, i) => (
          <g key={y}>
            <rect x="92" y={y} width="17" height="51" fill={i % 2 ? "#6a5664" : "#5c4957"} />
            <rect x="281" y={y} width="17" height="51" fill={i % 2 ? "#5e4b59" : "#705c6a"} />
          </g>
        ))}
      </g>
      {/* estrado */}
      <path d="M-400 366H790V421H-400Z" fill="url(#alc-floor)" />
      <path d="M-400 366H790" stroke={INK} strokeWidth="3" />
      <ellipse cx="195" cy="386" rx="136" ry="26" fill="#3f303c" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="195" cy="377" rx="120" ry="21" fill="url(#alc-step)" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="195" cy="375" rx="96" ry="15" fill="#ffd98a" opacity=".22" />
    </svg>
  );
}
