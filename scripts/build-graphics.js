// Builds the monochrome activity and language graphics for the profile README.
// Usage: node scripts/build-graphics.js <path-to-graphql-json>
// The JSON is the output of the GraphQL query in scripts/query.graphql (run with `gh api graphql`).
const fs = require('fs'), path = require('path');
const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).data.viewer;
const out = path.join(__dirname, '..', 'assets');
const MONO = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";
const themes = {
  dark:  { bg: '#0c0c0c', fg: '#f2f1ee', muted: '#8a8985', rule: '#2a2a29', scale: ['#1a1a19', '#3d3d3b', '#6b6a67', '#a9a8a4', '#f2f1ee'] },
  light: { bg: '#f5f4f1', fg: '#121212', muted: '#77766f', rule: '#dddcd6', scale: ['#e6e5e0', '#bdbcb6', '#8d8c86', '#55544f', '#121212'] },
};
const frame = (t, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 ${h}" width="1200" height="${h}" role="img">
  <rect width="1200" height="${h}" rx="14" fill="${t.bg}"/>
  <rect x="0.5" y="0.5" width="1199" height="${h - 1}" rx="14" fill="none" stroke="${t.rule}"/>
  <g font-family="${MONO}">${body}
  </g>
</svg>
`;

// Activity
const cal = d.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap(w => w.contributionDays);
const active = days.filter(x => x.contributionCount > 0).length;
const level = n => n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 10 ? 3 : 4;
const CELL = 16, STEP = 20.4, X0 = 56, Y0 = 112;
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function activity(t) {
  // Contribution calendar: one square per day, shaded by activity.
  let b = `
    <text x="56" y="56" fill="${t.fg}" font-size="23">${cal.totalContributions} contributions in the last year</text>
    <text x="1144" y="56" fill="${t.muted}" font-size="19" text-anchor="end">${active} active days</text>`;
  let last = -1;
  cal.weeks.forEach((w, i) => {
    const first = new Date(w.contributionDays[0].date + 'T00:00:00Z');
    const m = first.getUTCMonth();
    if (m !== last && w.contributionDays.length === 7 && i < cal.weeks.length - 2) {
      if (last !== -1 || first.getUTCDate() <= 7) b += `
    <text x="${(X0 + i * STEP).toFixed(1)}" y="98" fill="${t.muted}" font-size="17">${months[m]}</text>`;
      last = m;
    }
    w.contributionDays.forEach(day => {
      const wd = new Date(day.date + 'T00:00:00Z').getUTCDay();
      b += `
    <rect x="${(X0 + i * STEP).toFixed(1)}" y="${(Y0 + wd * STEP).toFixed(1)}" width="${CELL}" height="${CELL}" rx="3" fill="${t.scale[level(day.contributionCount)]}"/>`;
    });
  });
  const ly = Y0 + 7 * STEP + 22;
  b += `
    <text x="56" y="${ly + 13}" fill="${t.muted}" font-size="17">Includes private repositories</text>
    <text x="${1144 - 5 * 20 - 64}" y="${ly + 12}" fill="${t.muted}" font-size="17" text-anchor="end">Less</text>`;
  t.scale.forEach((c, i) => b += `
    <rect x="${1144 - 5 * 20 - 54 + i * 20}" y="${ly}" width="14" height="14" rx="3" fill="${c}"/>`);
  b += `
    <text x="1144" y="${ly + 12}" fill="${t.muted}" font-size="17" text-anchor="end">More</text>`;
  return frame(t, Math.round(ly + 14 + 44), b);
}

// Languages
const rename = { PLpgSQL: 'SQL' };
const keep = ['TypeScript', 'JavaScript', 'CSS', 'HTML', 'SQL'];
const totals = {};
d.repositories.nodes.forEach(r => r.languages.edges.forEach(e => {
  let n = rename[e.node.name] || e.node.name;
  if (!keep.includes(n)) n = 'Other';
  totals[n] = (totals[n] || 0) + e.size;
}));
const sum = Object.values(totals).reduce((a, b) => a + b, 0);
const langs = Object.entries(totals).sort((a, b) => (a[0] === 'Other') - (b[0] === 'Other') || b[1] - a[1])
  .map(([name, size]) => ({ name, pct: size / sum * 100 }));
function languages(t) {
  const W = 1088, shades = [t.scale[4], t.scale[3], t.scale[2], t.scale[1], t.scale[1], t.scale[0]];
  let b = `
    <text x="56" y="56" fill="${t.fg}" font-size="23">Languages across ${d.repositories.nodes.length} repositories</text>
    <text x="1144" y="56" fill="${t.muted}" font-size="19" text-anchor="end">by bytes of code</text>
    <clipPath id="bar"><rect x="56" y="84" width="${W}" height="14" rx="7"/></clipPath><g clip-path="url(#bar)">`;
  let x = 56;
  langs.forEach((l, i) => { const w = l.pct / 100 * W; b += `
      <rect x="${x.toFixed(1)}" y="84" width="${Math.max(w - 3, 1).toFixed(1)}" height="14" fill="${shades[i]}"/>`; x += w; });
  b += `
    </g>`;
  const col = W / langs.length;
  langs.forEach((l, i) => b += `
    <rect x="${(56 + i * col).toFixed(1)}" y="128" width="10" height="10" rx="2" fill="${shades[i]}" stroke="${t.rule}"/>
    <text x="${(56 + i * col + 18).toFixed(1)}" y="139" fill="${t.fg}" font-size="19">${l.name}</text>
    <text x="${(56 + i * col + 18).toFixed(1)}" y="164" fill="${t.muted}" font-size="17">${l.pct < 1 ? l.pct.toFixed(1) : Math.round(l.pct)}%</text>`);
  return frame(t, 204, b);
}
// Stack: logo rows (icon paths from Simple Icons, CC0, stored in scripts/icons.json)
const icons = require('./icons.json');
const rows = [
  ['Languages', ['typescript', 'javascript', 'html5', 'css', 'postgresql']],
  ['Frameworks', ['nextdotjs', 'react', 'tailwindcss']],
  ['Tools', ['figma', 'blender', 'framer', 'adobephotoshop', 'git', 'vercel']],
];
function stack(t) {
  const ROW = 124, TOP = 44, X = 300, GAP = 144, SIZE = 40;
  let b = '';
  rows.forEach(([label, keys], r) => {
    const y = TOP + r * ROW;
    if (r) b += `
    <line x1="56" y1="${y - 20}" x2="1144" y2="${y - 20}" stroke="${t.rule}"/>`;
    b += `
    <text x="56" y="${y + 34}" fill="${t.muted}" font-size="17" letter-spacing="1.5">${label.toUpperCase()}</text>`;
    keys.forEach((k, i) => {
      const cx = X + i * GAP;
      if (!icons[k].d) { // no logo available: text-only tile
        b += `
    <text x="${cx + SIZE / 2}" y="${y + SIZE / 2 + 7}" fill="${t.fg}" font-size="20" text-anchor="middle">${icons[k].name}</text>`;
        return;
      }
      b += `
    <path transform="translate(${cx} ${y}) scale(${SIZE / 24})" fill="${icons[k].color || t.fg}" d="${icons[k].d}"/>
    <text x="${cx + SIZE / 2}" y="${y + SIZE + 28}" fill="${t.muted}" font-size="16" text-anchor="middle">${icons[k].name}</text>`;
    });
  });
  return frame(t, TOP + rows.length * ROW - 14, b);
}
for (const [name, t] of Object.entries(themes)) {
  fs.writeFileSync(path.join(out, `stack-${name}.svg`), stack(t));
  fs.writeFileSync(path.join(out, `activity-${name}.svg`), activity(t));
  fs.writeFileSync(path.join(out, `languages-${name}.svg`), languages(t));
}
console.log(cal.totalContributions, 'contributions,', active, 'active days;', langs.map(l => `${l.name} ${l.pct.toFixed(1)}%`).join(', '));
