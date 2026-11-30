// Catalog of ORIGINAL ready-made designs (drawn in code as SVG, no third-party
// artwork). Flat illustrations with a limited palette convert beautifully to
// cross-stitch, paint by numbers and diamond painting.
// Names/themes are translated in i18n under designs.* / themes.*.

const S = 400; // viewBox size

// ----------------------------------------------------------------- helpers
const svg = (body, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${bg ? `<rect width="${S}" height="${S}" fill="${bg}"/>` : ''}${body}</svg>`;

const rnd = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const grad = (id, stops, vertical = true) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops
    .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

/** Ring of petals (ellipses) around a center. */
function petals(cx, cy, n, dist, rx, ry, fill, rot = 0) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = rot + (i * 360) / n;
    s += `<ellipse cx="${cx}" cy="${cy - dist}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${a} ${cx} ${cy})"/>`;
  }
  return s;
}

/** Marigold (cempasúchil): ruffled layers of orange/yellow petals. */
function marigold(cx, cy, r) {
  return (
    petals(cx, cy, 16, r * 0.62, r * 0.22, r * 0.42, '#E8590C') +
    petals(cx, cy, 14, r * 0.42, r * 0.2, r * 0.36, '#F76707', 12) +
    petals(cx, cy, 12, r * 0.24, r * 0.17, r * 0.28, '#FD7E14', 6) +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.2}" fill="#FAB005"/>`
  );
}

function sunflower(cx, cy, r) {
  return (
    petals(cx, cy, 18, r * 0.7, r * 0.17, r * 0.38, '#F59F00') +
    petals(cx, cy, 18, r * 0.62, r * 0.14, r * 0.32, '#FCC419', 10) +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.42}" fill="#6F3B1E"/><circle cx="${cx}" cy="${cy}" r="${r * 0.28}" fill="#4A2511"/>`
  );
}

function pine(x, base, w, h, color = '#1E4D3A', snow = false) {
  let s = `<rect x="${x - w * 0.06}" y="${base - h * 0.12}" width="${w * 0.12}" height="${h * 0.14}" fill="#5C3A21"/>`;
  for (let i = 0; i < 3; i++) {
    const top = base - h + i * h * 0.26;
    const ww = w * (0.55 + i * 0.22);
    const bottom = top + h * 0.42;
    s += `<polygon points="${x},${top} ${x + ww / 2},${bottom} ${x - ww / 2},${bottom}" fill="${color}"/>`;
    if (snow) s += `<polygon points="${x},${top} ${x + ww * 0.16},${top + h * 0.13} ${x - ww * 0.16},${top + h * 0.13}" fill="#F1F5F9"/>`;
  }
  return s;
}

function stars(seed, n, maxY, color = '#FFF') {
  const r = rnd(seed);
  let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${(r() * S).toFixed(1)}" cy="${(r() * maxY).toFixed(1)}" r="${(1 + r() * 2).toFixed(1)}" fill="${color}" opacity="${(0.6 + r() * 0.4).toFixed(2)}"/>`;
  return s;
}

function heart(cx, cy, s, fill) {
  return `<path d="M${cx} ${cy + s * 0.9} C ${cx - s * 1.4} ${cy - s * 0.1}, ${cx - s * 0.8} ${cy - s * 1.1}, ${cx} ${cy - s * 0.45} C ${cx + s * 0.8} ${cy - s * 1.1}, ${cx + s * 1.4} ${cy - s * 0.1}, ${cx} ${cy + s * 0.9} Z" fill="${fill}"/>`;
}

function leaf(cx, cy, len, w, angle, fill) {
  return `<ellipse cx="${cx}" cy="${cy - len / 2}" rx="${w}" ry="${len / 2}" fill="${fill}" transform="rotate(${angle} ${cx} ${cy})"/>`;
}

// ----------------------------------------------------------------- Christmas
const xmasTree = () => svg(
  `<defs>${grad('sky', [[0, '#14213D'], [1, '#2B4C7E']])}</defs><rect width="400" height="400" fill="url(#sky)"/>` +
  stars(3, 40, 260) +
  `<ellipse cx="200" cy="395" rx="260" ry="70" fill="#F1F5F9"/>` +
  `<rect x="186" y="318" width="28" height="34" fill="#6B3E26"/>` +
  `<polygon points="200,92 290,200 110,200" fill="#2D6A4F"/>` +
  `<polygon points="200,140 315,270 85,270" fill="#2D6A4F"/>` +
  `<polygon points="200,195 335,330 65,330" fill="#2D6A4F"/>` +
  `<polygon points="200,92 290,200 200,200" fill="#40916C"/><polygon points="200,140 315,270 200,270" fill="#40916C"/><polygon points="200,195 335,330 200,330" fill="#40916C"/>` +
  `<path d="M140 190 Q200 220 262 180" stroke="#FFD43B" stroke-width="5" fill="none"/>` +
  `<path d="M118 258 Q205 292 296 248" stroke="#FFD43B" stroke-width="5" fill="none"/>` +
  `<path d="M98 318 Q205 352 318 308" stroke="#FFD43B" stroke-width="5" fill="none"/>` +
  [[170, 175, '#E03131'], [232, 168, '#4DABF7'], [150, 240, '#FAB005'], [250, 236, '#E03131'], [200, 252, '#BE4BDB'], [130, 300, '#4DABF7'], [195, 312, '#E03131'], [272, 300, '#FAB005']]
    .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="11" fill="${c}"/><circle cx="${x - 3}" cy="${y - 4}" r="3" fill="#FFF" opacity=".7"/>`).join('') +
  `<polygon points="200,58 210,82 236,84 216,100 223,126 200,111 177,126 184,100 164,84 190,82" fill="#FFD43B"/>` +
  `<rect x="96" y="344" width="44" height="34" fill="#E03131"/><rect x="113" y="344" width="10" height="34" fill="#FFD43B"/>` +
  `<rect x="258" y="340" width="52" height="38" fill="#4DABF7"/><rect x="279" y="340" width="10" height="38" fill="#F8F9FA"/>`,
);

const snowyCabin = () => svg(
  `<defs>${grad('n', [[0, '#0B1D3A'], [1, '#3A506B']])}</defs><rect width="400" height="400" fill="url(#n)"/>` +
  stars(9, 50, 220) + `<circle cx="320" cy="70" r="30" fill="#FFF3BF"/><circle cx="332" cy="62" r="26" fill="#14284A"/>` +
  `<path d="M0 270 Q100 220 200 262 T400 250 V400 H0Z" fill="#DDE6F0"/>` +
  pine(60, 300, 70, 150, '#1B4332', true) + pine(350, 296, 70, 140, '#1B4332', true) + pine(110, 312, 50, 100, '#2D6A4F', true) +
  `<rect x="150" y="232" width="130" height="92" fill="#8B4A2B"/>` +
  [0, 1, 2, 3, 4].map((i) => `<rect x="150" y="${240 + i * 17}" width="130" height="4" fill="#6B3720"/>`).join('') +
  `<polygon points="138,238 215,176 292,238" fill="#C92A2A"/><polygon points="138,238 215,176 292,238 292,246 138,246" fill="#F8F9FA" opacity=".0"/>` +
  `<path d="M134 240 L215 172 L296 240 L286 244 L215 186 L144 244Z" fill="#F8F9FA"/>` +
  `<rect x="250" y="180" width="18" height="40" fill="#5C3A21"/><rect x="246" y="176" width="26" height="8" fill="#F8F9FA"/>` +
  `<circle cx="262" cy="160" r="9" fill="#ADB5BD" opacity=".7"/><circle cx="272" cy="140" r="12" fill="#ADB5BD" opacity=".55"/><circle cx="286" cy="118" r="15" fill="#ADB5BD" opacity=".4"/>` +
  `<rect x="168" y="258" width="30" height="28" fill="#FFD43B"/><rect x="182" y="258" width="3" height="28" fill="#8B4A2B"/><rect x="168" y="271" width="30" height="3" fill="#8B4A2B"/>` +
  `<rect x="226" y="270" width="30" height="54" fill="#5C3A21"/><circle cx="250" cy="298" r="2.5" fill="#FFD43B"/>` +
  `<path d="M0 330 Q120 310 230 336 T400 326 V400 H0Z" fill="#F1F5F9"/>`,
);

const gingerbread = () => svg(
  `<rect width="400" height="400" fill="#A5D8FF"/>` + stars(5, 40, 400, '#FFFFFF') +
  `<rect x="0" y="330" width="400" height="70" fill="#F8F9FA"/>` +
  `<rect x="110" y="190" width="180" height="150" fill="#C68642"/>` +
  `<polygon points="90,200 200,95 310,200" fill="#A0612E"/>` +
  `<path d="M90 200 Q105 216 120 200 Q135 216 150 200 Q165 216 180 200 Q195 216 210 200 Q225 216 240 200 Q255 216 270 200 Q285 216 300 200 Q312 214 310 200" stroke="#FFF" stroke-width="9" fill="none" stroke-linecap="round"/>` +
  `<path d="M200 95 L90 200" stroke="#FFF" stroke-width="9" stroke-linecap="round"/><path d="M200 95 L310 200" stroke="#FFF" stroke-width="9" stroke-linecap="round"/>` +
  [[150, 150, '#E03131'], [200, 130, '#40C057'], [250, 150, '#E03131'], [175, 175, '#FAB005'], [225, 175, '#4DABF7']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}"/>`).join('') +
  `<rect x="178" y="270" width="44" height="70" rx="22" fill="#7B3F12"/><circle cx="212" cy="306" r="4" fill="#FAB005"/>` +
  `<rect x="128" y="228" width="40" height="36" fill="#FFE066"/><rect x="232" y="228" width="40" height="36" fill="#FFE066"/>` +
  `<path d="M128 228 h40 v36 h-40z M232 228 h40 v36 h-40z" stroke="#FFF" stroke-width="5" fill="none"/>` +
  `<path d="M148 228 v36 M128 246 h40 M252 228 v36 M232 246 h40" stroke="#FFF" stroke-width="4"/>` +
  [[120, 300, '#E64980'], [280, 300, '#4DABF7']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}"/>`).join('') +
  `<rect x="56" y="250" width="6" height="90" fill="#F8F9FA"/><circle cx="59" cy="240" r="24" fill="#E03131"/><path d="M59 216 a24 24 0 0 1 0 48 a14 14 0 0 1 0 -28" fill="#F8F9FA"/>` +
  `<rect x="338" y="250" width="6" height="90" fill="#F8F9FA"/><circle cx="341" cy="240" r="24" fill="#40C057"/><path d="M341 216 a24 24 0 0 1 0 48 a14 14 0 0 1 0 -28" fill="#F8F9FA"/>`,
);

const wreath = () => {
  let leaves = '';
  const r = rnd(4);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2;
    const rr = 118 + (i % 2 ? 22 : -10);
    const x = 200 + Math.cos(a) * rr, y = 200 + Math.sin(a) * rr;
    leaves += leaf(x, y, 54, 13, (a * 180) / Math.PI + 70 + r() * 40, i % 3 ? '#2B8A3E' : '#37B24D');
  }
  let berries = '';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    berries += `<circle cx="${200 + Math.cos(a) * 128}" cy="${200 + Math.sin(a) * 128}" r="8" fill="#E03131"/><circle cx="${200 + Math.cos(a) * 140}" cy="${200 + Math.sin(a) * 140 + 8}" r="7" fill="#C92A2A"/>`;
  }
  const poin = (cx, cy) => petals(cx, cy, 6, 20, 10, 22, '#E03131') + petals(cx, cy, 6, 14, 7, 14, '#C92A2A', 30) + `<circle cx="${cx}" cy="${cy}" r="6" fill="#FAB005"/>`;
  return svg(
    leaves + berries + poin(200, 78) + poin(96, 236) + poin(304, 236) +
    `<path d="M200 318 L150 290 L150 346 Z" fill="#C92A2A"/><path d="M200 318 L250 290 L250 346 Z" fill="#C92A2A"/>` +
    `<path d="M196 322 L170 380 L184 378 L200 340Z M204 322 L230 380 L216 378 L200 340Z" fill="#E03131"/><circle cx="200" cy="318" r="12" fill="#E03131"/>`,
    '#FFF4E6',
  );
};

// ----------------------------------------------------------------- Día de Muertos
const skullPath = 'M200 70 C 110 70 80 140 88 205 C 92 238 110 252 132 262 L 136 300 C 138 318 150 326 166 326 L 234 326 C 250 326 262 318 264 300 L 268 262 C 290 252 308 238 312 205 C 320 140 290 70 200 70 Z';

const calavera = () => svg(
  `<circle cx="200" cy="200" r="190" fill="#4C2A85"/>` +
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => marigold(200 + Math.cos(i * 0.785) * 172, 200 + Math.sin(i * 0.785) * 172, 30)).join('') +
  `<path d="${skullPath}" fill="#F8F9FA"/>` +
  // eyes: flower sockets
  petals(152, 180, 8, 22, 11, 16, '#E64980') + `<circle cx="152" cy="180" r="20" fill="#212529"/><circle cx="152" cy="180" r="7" fill="#FCC419"/>` +
  petals(248, 180, 8, 22, 11, 16, '#15AABF') + `<circle cx="248" cy="180" r="20" fill="#212529"/><circle cx="248" cy="180" r="7" fill="#FCC419"/>` +
  heart(200, 232, 14, '#212529') +
  [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${152 + i * 16.5}" y="270" width="13" height="30" rx="3" fill="#FFF" stroke="#212529" stroke-width="3"/>`).join('') +
  `<path d="M150 272 Q200 262 250 272" stroke="#212529" stroke-width="4" fill="none"/>` +
  petals(200, 118, 6, 12, 7, 12, '#F76707') + `<circle cx="200" cy="118" r="6" fill="#FCC419"/>` +
  `<path d="M150 120 q-14 -10 -6 -26 M250 120 q14 -10 6 -26" stroke="#40C057" stroke-width="5" fill="none" stroke-linecap="round"/>` +
  `<path d="M120 232 q10 14 26 10 M280 232 q-10 14 -26 10" stroke="#E64980" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  '#1B1036',
);

const cempasuchil = () => svg(
  `<defs>${grad('dm', [[0, '#2E1A47'], [1, '#5F3DC4']])}</defs><rect width="400" height="400" fill="url(#dm)"/>` +
  `<path d="M200 400 L200 250 M150 400 L170 240 M250 400 L230 240 M110 400 L140 270 M290 400 L262 270" stroke="#2F9E44" stroke-width="8"/>` +
  leaf(170, 320, 70, 14, -40, '#37B24D') + leaf(230, 320, 70, 14, 40, '#37B24D') + leaf(140, 360, 60, 12, -60, '#2F9E44') + leaf(262, 360, 60, 12, 60, '#2F9E44') +
  marigold(200, 175, 78) + marigold(110, 230, 58) + marigold(292, 232, 58) + marigold(150, 105, 44) + marigold(262, 100, 46) +
  [[60, 60], [340, 330], [40, 320], [360, 70], [320, 170], [70, 150]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="11" fill="#F76707" opacity=".8"/>`).join(''),
);

const papelPicado = () => {
  const cols = ['#E64980', '#F76707', '#7950F2', '#12B886', '#228BE6', '#FAB005'];
  let flags = '<path d="M0 22 Q200 50 400 22" stroke="#495057" stroke-width="3" fill="none"/>';
  for (let i = 0; i < 6; i++) {
    const x = 4 + i * 66, y = 28 + Math.sin(((i + 0.5) / 6) * Math.PI) * 14;
    flags += `<path d="M${x} ${y} h60 v78 l-10 -8 l-10 8 l-10 -8 l-10 8 l-10 -8 l-10 8z" fill="${cols[i]}"/>`;
    flags += `<circle cx="${x + 30}" cy="${y + 34}" r="12" fill="#FFF3E0"/>` + petals(x + 30, y + 34, 6, 18, 4, 7, '#FFF3E0') + `<circle cx="${x + 30}" cy="${y + 34}" r="5" fill="${cols[i]}"/>`;
  }
  const candle = (x, h, c) => `<rect x="${x - 14}" y="${330 - h}" width="28" height="${h}" fill="${c}"/><ellipse cx="${x}" cy="${330 - h - 14}" rx="8" ry="15" fill="#FAB005"/><ellipse cx="${x}" cy="${330 - h - 10}" rx="4" ry="8" fill="#FFF3BF"/>`;
  return svg(
    flags +
    `<rect x="0" y="330" width="400" height="70" fill="#7048E8"/><path d="M0 330 h400 v14 h-400z" fill="#9775FA"/>` +
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<circle cx="${i * 56 + 20}" cy="346" r="9" fill="#FCC419"/>`).join('') +
    candle(70, 90, '#FFF') + candle(330, 90, '#FFF') + candle(120, 60, '#FFE8CC') + candle(280, 60, '#FFE8CC') +
    `<ellipse cx="200" cy="300" rx="58" ry="30" fill="#D9480F"/><ellipse cx="200" cy="292" rx="52" ry="24" fill="#E8590C"/><path d="M160 288 q40 -26 80 0 M175 300 q25 -18 50 0" stroke="#FFD8A8" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="200" cy="276" r="10" fill="#FFD8A8"/>` +
    marigold(130, 318, 22) + marigold(270, 318, 22) + marigold(200, 326, 18),
    '#2B1B4A',
  );
};

const calaveraCat = () => svg(
  `<circle cx="200" cy="215" r="150" fill="#5F3DC4"/>` +
  `<path d="M120 380 C 100 300 120 230 150 200 L 140 120 L 180 160 L 220 160 L 260 120 L 250 200 C 280 230 300 300 280 380 Z" fill="#212529"/>` +
  `<path d="M280 360 C 340 350 350 290 320 270" stroke="#212529" stroke-width="18" fill="none" stroke-linecap="round"/>` +
  `<ellipse cx="200" cy="205" rx="56" ry="48" fill="#F8F9FA"/>` +
  petals(178, 198, 7, 13, 6, 9, '#E64980') + `<circle cx="178" cy="198" r="11" fill="#212529"/><circle cx="178" cy="198" r="4" fill="#94D82D"/>` +
  petals(222, 198, 7, 13, 6, 9, '#15AABF') + `<circle cx="222" cy="198" r="11" fill="#212529"/><circle cx="222" cy="198" r="4" fill="#94D82D"/>` +
  heart(200, 222, 6, '#212529') + `<path d="M180 238 h40" stroke="#212529" stroke-width="3"/>` + [0, 1, 2, 3, 4].map((i) => `<path d="M${184 + i * 8} 233 v10" stroke="#212529" stroke-width="2.5"/>`).join('') +
  petals(200, 168, 5, 8, 5, 8, '#F76707') +
  marigold(110, 360, 34) + marigold(300, 372, 30) + marigold(70, 300, 24) + marigold(340, 296, 22),
  '#2B1B4A',
);

// ----------------------------------------------------------------- Landscapes
const mountainLake = () => svg(
  `<defs>${grad('ss', [[0, '#5F3DC4'], [0.45, '#F06595'], [0.8, '#FF922B']])}</defs><rect width="400" height="250" fill="url(#ss)"/>` +
  `<circle cx="200" cy="200" r="52" fill="#FFD43B"/>` +
  `<polygon points="0,250 70,140 130,200 200,110 280,210 330,150 400,230 400,250" fill="#7048E8"/>` +
  `<polygon points="0,250 50,200 110,240 170,180 240,250" fill="#5F3DC4"/><polygon points="200,250 290,190 360,240 400,215 400,250" fill="#5F3DC4"/>` +
  `<rect y="250" width="400" height="150" fill="#3B5BDB"/>` +
  [0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${150 + (i % 2) * 20 - i * 3}" y="${262 + i * 13}" width="${100 - i * 8 + (i % 2) * 20}" height="5" rx="2.5" fill="#FFD43B" opacity="${0.9 - i * 0.1}"/>`).join('') +
  pine(30, 330, 60, 120, '#1B2E59') + pine(80, 345, 50, 100, '#16264A') + pine(360, 335, 60, 125, '#1B2E59') + pine(318, 350, 46, 90, '#16264A') +
  `<path d="M0 360 Q200 340 400 360 V400 H0Z" fill="#1B2E59"/>`,
);

const lighthouse = () => svg(
  `<defs>${grad('sk', [[0, '#74C0FC'], [1, '#D0EBFF']])}</defs><rect width="400" height="280" fill="url(#sk)"/>` +
  `<ellipse cx="90" cy="70" rx="46" ry="16" fill="#FFF"/><ellipse cx="120" cy="60" rx="30" ry="16" fill="#FFF"/><ellipse cx="320" cy="100" rx="40" ry="13" fill="#FFF"/>` +
  `<path d="M60 120 q8 -8 16 0 q8 -8 16 0 M300 60 q6 -6 12 0 q6 -6 12 0" stroke="#343A40" stroke-width="3" fill="none"/>` +
  `<rect y="270" width="400" height="130" fill="#1971C2"/>` +
  [0, 1, 2, 3, 4].map((i) => `<path d="M${-20 + i * 25} ${300 + i * 20} q25 -12 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#A5D8FF" stroke-width="4" fill="none" opacity=".7"/>`).join('') +
  `<path d="M190 300 C 200 260 330 250 360 290 L 400 300 V 340 H 180 Z" fill="#495057"/><path d="M220 300 C 240 280 300 280 330 300" fill="#868E96"/>` +
  `<polygon points="262,286 278,110 322,110 338,286" fill="#F8F9FA"/>` +
  `<polygon points="266,240 270,200 330,200 334,240" fill="#E03131"/><polygon points="273,160 276,128 324,128 327,160" fill="#E03131"/>` +
  `<rect x="270" y="90" width="60" height="22" fill="#343A40"/><rect x="278" y="72" width="44" height="20" fill="#FFE066"/><polygon points="270,72 300,48 330,72" fill="#E03131"/>` +
  `<polygon points="322,80 400,50 400,110" fill="#FFF3BF" opacity=".7"/><polygon points="278,80 200,55 200,105" fill="#FFF3BF" opacity=".5"/>` +
  `<rect x="292" y="250" width="16" height="36" fill="#495057"/>`,
);

const lavenderField = () => {
  let rows = '';
  for (let i = 0; i < 9; i++) {
    const xb = -60 + i * 65;
    rows += `<polygon points="${200 + (i - 4) * 8},220 ${206 + (i - 4) * 8},220 ${xb + 46},400 ${xb},400" fill="${i % 2 ? '#7048E8' : '#845EF7'}"/>`;
  }
  return svg(
    `<defs>${grad('lv', [[0, '#FFD8A8'], [1, '#FFF4E6']])}</defs><rect width="400" height="230" fill="url(#lv)"/>` +
    `<circle cx="300" cy="120" r="40" fill="#FFA94D"/>` +
    `<path d="M0 220 Q100 180 200 205 T400 200 V230 H0Z" fill="#A9E34B"/>` +
    `<rect x="70" y="180" width="48" height="30" fill="#FFF4E6"/><polygon points="64,182 94,160 124,182" fill="#D9480F"/><rect x="88" y="192" width="10" height="18" fill="#868E96"/>` +
    `<circle cx="150" cy="190" r="16" fill="#5C940D"/><rect x="148" y="200" width="4" height="12" fill="#5C3A21"/><circle cx="330" cy="196" r="13" fill="#5C940D"/>` +
    `<rect y="218" width="400" height="182" fill="#5C940D"/>` + rows,
  );
};

const aurora = () => svg(
  `<defs>${grad('au', [[0, '#081028'], [1, '#1C2E4A']])}${grad('a1', [[0, '#63E6BE'], [1, '#12B886']], false)}</defs><rect width="400" height="400" fill="url(#au)"/>` +
  stars(21, 70, 300) +
  `<path d="M-20 160 C 80 60 160 200 260 110 S 380 80 420 120 L 420 170 C 360 140 300 200 240 170 S 100 120 -20 220Z" fill="#20C997" opacity=".55"/>` +
  `<path d="M-20 120 C 60 80 140 140 220 90 S 360 40 420 70 L 420 100 C 340 80 280 140 200 120 S 60 120 -20 160Z" fill="#9775FA" opacity=".45"/>` +
  `<path d="M0 300 Q200 270 400 300 V400 H0Z" fill="#E7F5FF"/>` +
  pine(40, 330, 60, 140, '#0B1D3A', true) + pine(100, 320, 50, 110, '#0B1D3A', true) + pine(300, 325, 56, 130, '#0B1D3A', true) + pine(360, 335, 64, 150, '#0B1D3A', true) + pine(210, 320, 40, 80, '#0B1D3A', true) +
  `<path d="M0 340 Q200 320 400 345 V400 H0Z" fill="#F8F9FA"/>`,
);

// ----------------------------------------------------------------- Animals
const sleepingCat = () => svg(
  `<circle cx="200" cy="215" r="160" fill="#FFE8CC"/>` +
  `<ellipse cx="200" cy="300" rx="150" ry="40" fill="#E599F7"/><ellipse cx="200" cy="292" rx="140" ry="34" fill="#EEBEFA"/>` +
  `<ellipse cx="205" cy="240" rx="115" ry="70" fill="#F08C00"/>` +
  `<path d="M95 250 C 70 300 160 320 230 300 C 280 290 310 280 300 260" stroke="#F08C00" stroke-width="30" fill="none" stroke-linecap="round"/>` +
  [0, 1, 2, 3].map((i) => `<path d="M${180 + i * 26} 176 q8 22 0 44" stroke="#D9480F" stroke-width="8" fill="none" stroke-linecap="round"/>`).join('') +
  `<circle cx="125" cy="225" r="52" fill="#F59F00"/>` +
  `<polygon points="85,195 92,148 120,180" fill="#F59F00"/><polygon points="140,178 164,146 168,195" fill="#F59F00"/><polygon points="94,188 98,162 113,180" fill="#FFC9C9"/>` +
  `<path d="M100 228 q10 8 20 0 M136 228 q10 8 20 0" stroke="#5C3A21" stroke-width="4" fill="none" stroke-linecap="round"/>` +
  `<polygon points="122,242 132,242 127,248" fill="#E64980"/>` +
  `<ellipse cx="125" cy="258" rx="22" ry="12" fill="#FFF4E6"/>` +
  `<text x="250" y="140" font-family="Georgia,serif" font-size="34" fill="#845EF7" font-weight="bold">z</text><text x="280" y="110" font-family="Georgia,serif" font-size="26" fill="#9775FA" font-weight="bold">z</text><text x="304" y="86" font-family="Georgia,serif" font-size="20" fill="#B197FC" font-weight="bold">z</text>`,
  '#FFF9DB',
);

const fox = () => svg(
  `<circle cx="200" cy="200" r="170" fill="#C3FAE8"/>` +
  `<polygon points="88,70 160,140 110,180" fill="#E8590C"/><polygon points="312,70 240,140 290,180" fill="#E8590C"/>` +
  `<polygon points="102,98 145,140 116,160" fill="#343A40"/><polygon points="298,98 255,140 284,160" fill="#343A40"/>` +
  `<polygon points="200,330 80,200 110,150 200,120 290,150 320,200" fill="#F76707"/>` +
  `<polygon points="200,120 290,150 320,200 200,330" fill="#E8590C"/>` +
  `<polygon points="200,330 80,200 150,230" fill="#F8F9FA"/><polygon points="200,330 320,200 250,230" fill="#E9ECEF"/>` +
  `<polygon points="200,330 150,230 200,250 250,230" fill="#FFF"/>` +
  `<ellipse cx="160" cy="200" rx="12" ry="16" fill="#212529"/><ellipse cx="240" cy="200" rx="12" ry="16" fill="#212529"/><circle cx="164" cy="194" r="4" fill="#FFF"/><circle cx="244" cy="194" r="4" fill="#FFF"/>` +
  `<polygon points="184,300 216,300 200,322" fill="#212529"/>`,
  '#E6FCF5',
);

const hummingbird = () => {
  const flower = (x, y, a, c) => `<g transform="rotate(${a} ${x} ${y})"><path d="M${x - 14} ${y} L${x - 26} ${y + 50} Q${x} ${y + 62} ${x + 26} ${y + 50} L${x + 14} ${y} Z" fill="${c}"/><path d="M${x - 26} ${y + 50} q8 12 16 0 q8 12 16 0 q8 12 20 0" fill="${c}"/></g>`;
  return svg(
    `<path d="M60 400 C 80 300 60 220 90 150 M330 400 C 320 330 340 280 320 220" stroke="#2F9E44" stroke-width="6" fill="none"/>` +
    leaf(80, 320, 70, 16, -30, '#40C057') + leaf(72, 240, 60, 14, 30, '#37B24D') + leaf(330, 320, 70, 16, 30, '#40C057') +
    flower(90, 150, 160, '#E64980') + flower(110, 210, 200, '#F06595') + flower(320, 220, 170, '#E64980') + flower(300, 270, 220, '#F783AC') +
    `<path d="M212 190 C 260 120 330 100 370 80 C 330 130 290 170 236 198 Z" fill="#20C997"/>` +
    `<path d="M212 190 C 250 150 300 150 340 160 C 300 180 260 200 230 205 Z" fill="#12B886"/>` +
    `<ellipse cx="200" cy="210" rx="46" ry="28" fill="#0CA678" transform="rotate(-25 200 210)"/>` +
    `<path d="M236 226 L290 268 L268 236Z" fill="#087F5B"/>` +
    `<circle cx="168" cy="196" r="24" fill="#0CA678"/><path d="M160 212 C 170 236 196 232 204 214 Z" fill="#E03131"/>` +
    `<circle cx="162" cy="190" r="5" fill="#212529"/><circle cx="160" cy="188" r="1.6" fill="#FFF"/>` +
    `<path d="M146 196 L86 214 L146 202 Z" fill="#343A40"/>`,
    '#FFF4E6',
  );
};

const owl = () => {
  let feathers = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - (r % 2); c++) feathers += `<path d="M${168 + c * 22 + (r % 2) * 11} ${250 + r * 18} q11 12 22 0" stroke="#FFE8CC" stroke-width="4" fill="none"/>`;
  return svg(
    `<circle cx="300" cy="90" r="50" fill="#FFF3BF"/>` + stars(13, 30, 220) +
    `<path d="M0 330 Q120 316 230 334 T400 320" stroke="#5C3A21" stroke-width="20" fill="none" stroke-linecap="round"/>` +
    leaf(60, 330, 46, 12, -60, '#2F9E44') + leaf(350, 324, 46, 12, 60, '#2F9E44') +
    `<ellipse cx="210" cy="250" rx="78" ry="92" fill="#A0612E"/>` +
    `<ellipse cx="210" cy="275" rx="52" ry="60" fill="#D9A066"/>` + feathers +
    `<polygon points="138,170 150,120 178,160" fill="#A0612E"/><polygon points="282,170 270,120 242,160" fill="#A0612E"/>` +
    `<circle cx="178" cy="200" r="30" fill="#FFF4E6"/><circle cx="242" cy="200" r="30" fill="#FFF4E6"/>` +
    `<circle cx="178" cy="200" r="19" fill="#FAB005"/><circle cx="242" cy="200" r="19" fill="#FAB005"/><circle cx="178" cy="200" r="10" fill="#212529"/><circle cx="242" cy="200" r="10" fill="#212529"/><circle cx="182" cy="196" r="3" fill="#FFF"/><circle cx="246" cy="196" r="3" fill="#FFF"/>` +
    `<polygon points="200,218 220,218 210,240" fill="#F76707"/>` +
    `<path d="M176 336 l-8 12 M188 336 l0 14 M232 336 l0 14 M244 336 l8 12" stroke="#F76707" stroke-width="5" stroke-linecap="round"/>`,
    '#1B2A4A',
  );
};

// ----------------------------------------------------------------- Flowers
const sunflowers = () => svg(
  `<path d="M200 300 L170 150 M200 300 L250 120 M200 300 L120 210 M200 300 L290 220" stroke="#2F9E44" stroke-width="7"/>` +
  leaf(160, 240, 70, 18, -50, '#37B24D') + leaf(240, 230, 70, 18, 50, '#40C057') +
  sunflower(170, 150, 62) + sunflower(250, 120, 54) + sunflower(118, 210, 44) + sunflower(292, 222, 46) +
  `<path d="M130 290 h140 l-16 100 h-108z" fill="#74C0FC" opacity=".85"/><rect x="122" y="280" width="156" height="18" rx="6" fill="#A5D8FF"/><rect x="140" y="330" width="120" height="8" fill="#4DABF7"/>`,
  '#E7F5FF',
);

const tulips = () => {
  const tulip = (x, top, c, c2) => `<path d="M${x} 380 C ${x - 4} 330 ${x + 4} 300 ${x} ${top + 50}" stroke="#2F9E44" stroke-width="7" fill="none"/>` +
    leaf(x - 6, 370, 90, 12, -18, '#40C057') +
    `<path d="M${x - 28} ${top + 20} C ${x - 30} ${top + 60} ${x + 30} ${top + 60} ${x + 28} ${top + 20} L ${x + 16} ${top + 34} L ${x} ${top} L ${x - 16} ${top + 34} Z" fill="${c}"/>` +
    `<path d="M${x} ${top} L ${x + 16} ${top + 34} L ${x + 28} ${top + 20} C ${x + 30} ${top + 60} ${x} ${top + 62} ${x} ${top + 62} Z" fill="${c2}"/>`;
  return svg(
    `<rect y="300" width="400" height="100" fill="#D3F9D8"/>` +
    tulip(60, 170, '#E03131', '#C92A2A') + tulip(130, 130, '#F783AC', '#E64980') + tulip(200, 110, '#FCC419', '#FAB005') + tulip(270, 140, '#9775FA', '#7950F2') + tulip(340, 175, '#FF8787', '#FA5252') +
    `<circle cx="80" cy="70" r="26" fill="#FFF"/><circle cx="104" cy="62" r="20" fill="#FFF"/><circle cx="300" cy="60" r="18" fill="#FFF"/><circle cx="320" cy="66" r="22" fill="#FFF"/>`,
    '#FFF0F6',
  );
};

const roseHeart = () => {
  let s = heart(200, 200, 150, '#FFC9C9');
  const rose = (x, y, r, c, c2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><path d="M${x - r * 0.6} ${y} a${r * 0.6} ${r * 0.6} 0 1 1 ${r * 1.2} 0 a${r * 0.35} ${r * 0.35} 0 1 1 -${r * 0.7} 0" stroke="${c2}" stroke-width="${r * 0.14}" fill="none"/>`;
  const pts = [[200, 300, 30], [150, 250, 28], [250, 250, 28], [110, 190, 26], [290, 190, 26], [130, 130, 24], [270, 130, 24], [190, 140, 22], [215, 200, 30], [170, 200, 22], [200, 250, 22]];
  for (const [x, y] of pts) s += leaf(x + 18, y + 14, 30, 9, 60, '#2F9E44');
  pts.forEach(([x, y, r], i) => { s += rose(x, y, r, ['#E03131', '#F06595', '#C92A2A'][i % 3], ['#A61E4D', '#C2255C', '#862E9C'][i % 3]); });
  return svg(s, '#FFF5F5');
};

// ----------------------------------------------------------------- catalog
export const THEMES = ['christmas', 'winter', 'muertos', 'landscapes', 'animals', 'flowers', 'love'];

const AIC = 'Art Institute of Chicago';
const CMA = 'Cleveland Museum of Art';
/** Public-domain (CC0) museum artworks: realistic landscapes, animals, flowers. */
const ART = [
  ['monet-sandvika', 'winter', 'Claude Monet', 'Sandvika, Norway', '1895', AIC],
  ['niagara-winter', 'winter', 'Jasper Francis Cropsey', 'Niagara Falls in Winter', '', AIC],
  ['winter-sun', 'winter', 'George Gardner Symons', 'The Winter Sun', '', AIC],
  ['monet-pourville', 'landscapes', 'Claude Monet', 'Low Tide at Pourville, near Dieppe', '1882', CMA],
  ['monet-antibes', 'landscapes', 'Claude Monet', "Gardener's House at Antibes", '1888', CMA],
  ['autumn-adirondacks', 'landscapes', 'William Hart', 'Autumn Scene in the Adirondacks', '', CMA],
  ['schroon-mountain', 'landscapes', 'Thomas Cole', 'View of Schroon Mountain, Essex County, New York, After a Storm', '1838', CMA],
  ['capri', 'landscapes', 'Jean Achille Benouville', 'Capri', '', CMA],
  ['setter-dog', 'animals', 'Thomas Doughty', 'Landscape with Dog', '', AIC],
  ['lion', 'animals', 'Jean-Léon Gérôme', 'Lion on the Watch', '', CMA],
  ['resting-stag', 'animals', 'Rosa Bonheur', 'Stag Lying Down', '', CMA],
  ['boars-snow', 'animals', 'Rosa Bonheur', 'Wild Boars in the Snow', '', CMA],
  ['bird-plum', 'animals', '', 'Bird on a Flowering Branch', '', CMA],
  ['monet-flowers', 'flowers', 'Claude Monet', 'Spring Flowers', '1864', CMA],
  ['bosschaert-flowers', 'flowers', 'Ambrosius Bosschaert', 'Flowers in a Glass', '1606', CMA],
  ['verelst-rose', 'flowers', 'Simon Verelst', 'Flowers in a Vase', '', CMA],
  ['redon-vase', 'flowers', 'Odilon Redon', 'Vase of Flowers', '', CMA],
].map(([id, theme, artist, title, date, museum]) => ({
  id, theme, kind: 'art', added: '2026-11-30',
  src: `/designs/${id}.jpg`, thumb: `/designs/${id}-thumb.jpg`,
  credit: { artist, title, date, museum },
}));

export const DESIGNS = [
  { id: 'xmas-tree', theme: 'christmas', draw: xmasTree, added: '2026-11-30' },
  { id: 'snowy-cabin', theme: 'christmas', draw: snowyCabin, added: '2026-11-30' },
  { id: 'gingerbread', theme: 'christmas', draw: gingerbread, added: '2026-11-30' },
  { id: 'wreath', theme: 'christmas', draw: wreath, added: '2026-11-30' },
  { id: 'calavera', theme: 'muertos', draw: calavera, added: '2026-11-30' },
  { id: 'cempasuchil', theme: 'muertos', draw: cempasuchil, added: '2026-11-30' },
  { id: 'altar', theme: 'muertos', draw: papelPicado, added: '2026-11-30' },
  { id: 'calavera-cat', theme: 'muertos', draw: calaveraCat, added: '2026-11-30' },
  { id: 'mountain-lake', theme: 'landscapes', draw: mountainLake, added: '2026-11-30' },
  { id: 'lighthouse', theme: 'landscapes', draw: lighthouse, added: '2026-11-30' },
  { id: 'lavender', theme: 'landscapes', draw: lavenderField, added: '2026-11-30' },
  { id: 'aurora', theme: 'landscapes', draw: aurora, added: '2026-11-30' },
  { id: 'sleeping-cat', theme: 'animals', draw: sleepingCat, added: '2026-11-30' },
  { id: 'fox', theme: 'animals', draw: fox, added: '2026-11-30' },
  { id: 'hummingbird', theme: 'animals', draw: hummingbird, added: '2026-11-30' },
  { id: 'owl', theme: 'animals', draw: owl, added: '2026-11-30' },
  { id: 'sunflowers', theme: 'flowers', draw: sunflowers, added: '2026-11-30' },
  { id: 'tulips', theme: 'flowers', draw: tulips, added: '2026-11-30' },
  { id: 'rose-heart', theme: 'love', draw: roseHeart, added: '2026-11-30' },
].map((d) => ({ ...d, kind: 'illustration' })).concat(ART);

/**
 * Themes in seasonal order: what people stitch next comes first
 * (crafters start 8–12 weeks ahead).
 */
export function seasonalThemes(date = new Date()) {
  const m = date.getMonth(); // 0 = Jan
  const order = {
    0: ['love', 'flowers', 'landscapes', 'animals', 'christmas', 'winter', 'muertos'],
    1: ['love', 'flowers', 'animals', 'landscapes', 'christmas', 'winter', 'muertos'],
    2: ['flowers', 'animals', 'landscapes', 'love', 'christmas', 'winter', 'muertos'],
    3: ['flowers', 'landscapes', 'animals', 'love', 'christmas', 'winter', 'muertos'],
    4: ['landscapes', 'flowers', 'animals', 'love', 'muertos', 'christmas', 'winter'],
    5: ['landscapes', 'animals', 'flowers', 'muertos', 'christmas', 'winter', 'love'],
    6: ['muertos', 'christmas', 'winter', 'landscapes', 'animals', 'flowers', 'love'],
    7: ['muertos', 'christmas', 'winter', 'animals', 'landscapes', 'flowers', 'love'],
    8: ['christmas', 'winter', 'muertos', 'animals', 'landscapes', 'flowers', 'love'],
    9: ['christmas', 'winter', 'muertos', 'animals', 'landscapes', 'flowers', 'love'],
    10: ['christmas', 'winter', 'love', 'animals', 'landscapes', 'flowers', 'muertos'],
    11: ['christmas', 'winter', 'love', 'flowers', 'animals', 'landscapes', 'muertos'],
  }[m];
  return order;
}

export const designSvg = (d) => d.draw();

/** Image Blob for a design: museum art is fetched, illustrations rendered. */
export async function designToBlob(d, size = 1200) {
  if (d.kind === 'art') {
    const res = await fetch(d.src);
    if (!res.ok) throw new Error('fetch');
    return res.blob();
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([designSvg(d)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('render'))), 'image/png');
    };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

export function designThumb(d) {
  if (d.kind === 'art') return d.thumb;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(designSvg(d));
}
