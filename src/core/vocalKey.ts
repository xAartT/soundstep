/** Tecla vocal derivada do texto da palavra; null se não houver letra. */
export function vocalKeyOf(text: string): string | null {
  const plain = text.normalize('NFD').replace(/\p{M}/gu, '')
  const match = plain.match(/[a-zA-Z]/)
  return match ? match[0].toLowerCase() : null
}
