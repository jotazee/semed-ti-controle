const CODE39_PATTERNS: Record<string, string> = {
  "*": "nwnnwnwnn",
  "-": "nwnnnwnnw",
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  P: "nnwnwnwnn",
  S: "nnwnnwwnn",
  T: "nnnnwnwwn",
  U: "wwnnnwnnn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
};

function createBars(code: string) {
  const bars: { x: number; width: number }[] = [];
  let x = 10;

  for (const [characterIndex, character] of [...`*${code}*`].entries()) {
    const pattern = CODE39_PATTERNS[character];
    if (!pattern) return null;

    for (const [elementIndex, element] of [...pattern].entries()) {
      const width = element === "w" ? 3 : 1;
      if (elementIndex % 2 === 0) bars.push({ x, width });
      x += width;
    }

    if (characterIndex < code.length + 1) x += 1;
  }

  return { bars, width: x + 10 };
}

export default function BarcodeLabel({ code }: { code: string }) {
  const barcode = createBars(code);
  if (!barcode) {
    return <p role="alert">Não foi possível gerar uma etiqueta Code 39 para este código.</p>;
  }

  return (
    <div className="barcode-label" role="img" aria-label={`Código de barras ${code}`}>
      <svg
        viewBox={`0 0 ${barcode.width} 40`}
        aria-hidden="true"
        focusable="false"
      >
        {barcode.bars.map((bar, index) => (
          <rect key={index} x={bar.x} y="0" width={bar.width} height="38" fill="#111" />
        ))}
      </svg>
      <strong>{code}</strong>
    </div>
  );
}
