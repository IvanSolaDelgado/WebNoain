const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

/** Jornada 26, 25, …, 2, 1, regardless of zero padding or opponent names. */
export function latestMatchdayFirst(a: { name: string }, b: { name: string }) {
  const number = (name: string) => {
    const match = name.match(/\bjornada[\s._-]*(\d+)/iu);
    return match ? Number(match[1]) : null;
  };
  const left = number(a.name), right = number(b.name);
  if (left !== null && right !== null && left !== right) return right - left;
  if (left !== null && right === null) return -1;
  if (left === null && right !== null) return 1;
  return collator.compare(b.name, a.name);
}
