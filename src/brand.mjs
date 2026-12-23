// "The Seat": the brand's drawings, shared by the pages and the link-preview images.
// The rule behind both: ordinary seats are neutral blocks, and the one gold block marks where Forge sits.

const LEFT = ['CEO', 'CFO', 'COO', 'CHRO'];
const RIGHT = ['CIO', 'vCAIO', 'CISO', 'CMO'];

/** The mark: an F drawn as a table, completed by one separate seat. Colours come from CSS (.mark). */
export function seatMark(className = '') {
  return `<svg class="mark${className ? ' ' + className : ''}" viewBox="0 0 100 100" aria-hidden="true">`
    + '<path class="mark__table" d="M16 10H86V32H40V90H16Z"/><rect class="mark__seat" x="50" y="43" width="26" height="22"/></svg>';
}

function seat(label, index, side) {
  const y = 24 + index * 62;
  const x = side === 'left' ? 76 : 232;
  const text = side === 'left' ? `x="64" text-anchor="end"` : 'x="296"';
  const block = `<rect class="plan__seat" x="${x}" y="${y}" width="52" height="46"/><text class="plan__label" ${text} y="${y + 28}">${label}</text>`;
  if (label !== 'vCAIO') return block;
  // The empty seat stays drawn underneath, so the gold block is seen taking a place that was open.
  return `<rect class="plan__open" x="${x + 3}" y="${y + 3}" width="46" height="40"/><g class="plan__forge">${block}</g>`;
}

/** A leadership table seen from above, with the vCAIO in the seat that was empty. `alt` must already be escaped. */
export function tablePlan(alt) {
  const seats = [...LEFT.map((l, i) => seat(l, i, 'left')), ...RIGHT.map((l, i) => seat(l, i, 'right'))].join('');
  return `<svg class="plan" viewBox="0 0 360 280" role="img" aria-label="${alt}"><rect class="plan__table" x="140" y="14" width="80" height="252"/>${seats}</svg>`;
}
