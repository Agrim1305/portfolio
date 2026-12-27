/* What hangs behind the windows in Work: the word itself, over and over, in
   rows that pull past each other as the windows turn. Quiet, so the eye goes
   to the windows. Drawn only when something has moved. */
export function wallBack(canvas: HTMLCanvasElement) {
  const paint = canvas.getContext("2d")!;
  let wide = 0;
  let high = 0;
  let was = NaN;
  return (shown: number) => {
    const { clientWidth, clientHeight } = canvas;
    const same = clientWidth === wide && clientHeight === high;
    if (!clientWidth || (same && Math.abs(shown - was) < 0.0005)) return;
    was = shown;
    if (!same) {
      wide = clientWidth;
      high = clientHeight;
      const density = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = wide * density;
      canvas.height = high * density;
      paint.scale(density, density);
    }
    paint.clearRect(0, 0, wide, high);
    const rows = wide > 920 ? 4 : 6;
    const tall = high / rows;
    const size = tall * 1.16;
    const deep = size * 0.028;
    paint.font = `800 ${size}px ${getComputedStyle(canvas).fontFamily}`;
    const word = paint.measureText("WORK").width + size * 0.2;
    for (let row = 0; row < rows; row++) {
      const along = (row % 2 ? 1 : -1) * shown * word * 0.42 + row * word * 0.37;
      const base = (row + 0.5) * tall + size * 0.345;
      for (let x = (((along % word) + word) % word) - word; x < wide; x += word) {
        paint.fillStyle = "#16181c";
        paint.fillText("WORK", x - deep, base + deep);
        paint.fillStyle = "#26282f";
        paint.fillText("WORK", x, base);
      }
    }
  };
}
