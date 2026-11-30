export default {
  none: 'Aún no has elegido una historia. Elige una:',
  pending: (id) => `Cargando la historia «${id}»…`,
  failed: {
    network: 'No se puede acceder al catálogo de historias. Comprueba la conexión y vuelve a cargar la página.',
    'not-found': 'Esta historia no está en el catálogo.',
    'unknown-story': 'La dirección de una historia tiene el formato ?story=<carpeta>/<historia>.',
    invalid: 'No se pudo leer la historia. El archivo está dañado o tiene otro formato.',
    http: 'El catálogo de historias devolvió un error. Inténtalo más tarde.',
    unknown: 'No se pudo cargar la historia.',
  },
  fallback: 'El catálogo no está disponible. Historias locales para desarrollo:',
  others: 'Otras historias:',
  shore: 'Ir a la orilla',
  quiet: 'Calmar',
  calm: 'Calma',
};
