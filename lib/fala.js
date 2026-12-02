/* Deixa um texto natural para ser falado pela Alexa: sem siglas, símbolos, parênteses ou formatos técnicos. */
const num = n => String(+n);
const ORD = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono', 'décimo'];
export function paraFala(t) {
  return String(t || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\bAv\.\s*/g, 'Avenida ')
    .replace(/\b(\d{1,2})º/g, (m, n) => ORD[+n] || n)
    .replace(/https?:\/\/\S+/g, '')
    .replace(/R\$\s*(\d+)(?:,(\d{2}))?/g, (_, r, c) => `${num(r)} reais${c && +c ? ' e ' + num(c) + ' centavos' : ''}`)
    .replace(/(\d+)\s*%/g, '$1 por cento')
    .replace(/(\d+)\s*°C?/g, '$1 graus')
    .replace(/\b(\d{1,2})h(\d{2})\b/g, (_, h, m) => `${num(h)} horas e ${num(m)} minutos`)
    .replace(/\b(\d{1,2})h\b/g, (_, h) => `${num(h)} horas`)
    .replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => (+m === 0 ? `${num(h)} horas` : +m === 30 ? `${num(h)} e meia` : `${num(h)} e ${num(m)}`))
    .replace(/(\d+)\s*km\/h/g, '$1 quilômetros por hora')
    .replace(/(\d+)\s*kcal/g, '$1 calorias')
    .replace(/(\d+)\s*ml\b/gi, '$1 mililitros')
    .replace(/(\d+)\s*g\b/g, '$1 gramas')
    .replace(/\s*\(([^)]*)\)/g, ', $1')
    .replace(/\s*\+\s*/g, ' e ')
    .replace(/[·•|_*#"“”]/g, ' ')
    .replace(/\s*\/\s*/g, ' de ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
