const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler

// Cede el hilo principal entre trabajos largos para que el navegador pinte y atienda los toques
export const yieldToMain = (): Promise<void> =>
  scheduler?.yield ? scheduler.yield() : new Promise((resolve) => setTimeout(resolve, 0))

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
