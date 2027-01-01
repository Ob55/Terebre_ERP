/** Height as feet and inches, e.g. 170 cm is 5'7". Rounds to whole inches first, so it never says 5'12". */
export function feet(cm: number | string | null | undefined): string | null {
  const inches = Math.round(Number(cm ?? 0) / 2.54)
  return inches > 0 ? `${Math.floor(inches / 12)}'${inches % 12}"` : null
}
