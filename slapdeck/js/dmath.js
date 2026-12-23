// Trig built only from + - * / and sqrt, which every browser rounds identically.
// Built-in Math.sin and friends differ slightly between phones, and an online game
// needs both to simulate exactly the same shift from the same card picks.
export const PI = 3.141592653589793;
const TAU = PI * 2;
export function sin(x) {
  x -= Math.floor((x + PI) / TAU) * TAU;
  if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
  const q = x * x;
  return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 - q / 39916800)))));
}
export const cos = (x) => sin(x + PI / 2);
export const hyp = (x, y) => Math.sqrt(x * x + y * y);
function atan(z) { // |z| <= 1, halved twice so the series converges fast
  z = z / (1 + Math.sqrt(1 + z * z)); z = z / (1 + Math.sqrt(1 + z * z));
  const q = z * z; return 4 * z * (1 - q * (1 / 3 - q * (1 / 5 - q * (1 / 7 - q / 9))));
}
export function atan2(y, x) {
  if (!x && !y) return 0;
  if (Math.abs(x) >= Math.abs(y)) return atan(y / x) + (x < 0 ? (y < 0 ? -PI : PI) : 0);
  return (y > 0 ? PI / 2 : -PI / 2) - atan(x / y);
}
export const wrap = (a) => a - Math.floor((a + PI) / TAU) * TAU;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
