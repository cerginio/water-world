const framePlural = new Intl.PluralRules('es');

export default {
  loading: 'Leyendo el catálogo…',
  failed: 'No se puede acceder al catálogo',
  fallback: 'No se puede acceder al catálogo de R2. Historias locales para desarrollo:',
  frames: (n) => `${n} ${framePlural.select(n) === 'one' ? 'cuadro' : 'cuadros'}`,
  by: (c) => `de ${c}`,
  day: 'Hora del día',
  folderDown: (f, c) => `Carpeta ${f}/: ${c}`,
};
