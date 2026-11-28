function loadSamples(surface) {
  return [1, 2, 3, 4].map((take) => {
    const sample = new Audio();
    sample.preload = 'auto';
    sample.src = new URL(`../assets/audio/${surface}-${take}.wav`, import.meta.url).href;
    return sample;
  });
}

export function createFootsteps() {
  const charcoal = loadSamples('charcoal');
  const moonWhite = loadSamples('moon-white');
  let previous;

  return {
    play(face) {
      const bank = face > 0 ? charcoal : moonWhite;
      const takes = bank.filter((sample) => sample !== previous);
      const sample = takes[Math.floor(Math.random() * takes.length)];
      previous = sample;
      sample.currentTime = 0;
      sample.play().catch(() => {});
    },
    stop() {
      for (const sample of [...charcoal, ...moonWhite]) sample.pause();
    },
  };
}
