import { CAMPAIGN } from '@/data/campaign'

interface DayConfig {
  day: number
  gameData?: {
    prize?: string
  }
}

const PRIZES: Record<number, string> = {
  1: 'Mini Cooper Eléctrico',
  2: 'Fin de semana sobre ruedas',
  3: 'Kit de LEGO valorado en 2000€',
  4: 'Entradas para Cirque du Soleil',
  5: 'Viaje en Safari para dos',
  6: 'Cena en Celler Can Roca',
  7: 'DJI Mini 4K Fly More Combo',
  8: 'Viaje a Islas para dos',
  9: 'Viaje en Crucero para dos',
  10: 'iPhone Air 256GB',
  11: 'Sony WH-1000XM5 + LinkBuds',
  12: 'Camino Legendario para 2 personas',
  13: 'Apple iMac M4',
  14: 'Viaje y Quads en Marruecos',
  15: 'MacBook Air M2',
  16: 'Full Kit Ropa Nike',
  17: 'Gafas Inteligentes Ray-Ban Meta',
  18: 'PlayStation 5 + Pre-Reserva GTA VI',
  19: 'Viaje a Copenhague + Tour Dulces',
  20: 'Finde para dos en casa del árbol',
  21: 'Nintendo Switch 2 con Mario Kart',
  22: 'Zapatillas y Experiencia: Nike By You',
  23: 'Finde todo pagado en Europa Park',
  24: 'Final del Mundial en Nueva York',
}

export const cells: DayConfig[] = Array.from({ length: CAMPAIGN.totalDays }, (_, i) => {
  const day = i + 1
  return {
    day,
    gameData: {
      prize: PRIZES[day],
    },
  }
})
