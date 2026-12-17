/**
 * BORRADORES. Resumenes provisionales para poder probar el flujo; el texto definitivo de los
 * terminos y de la politica de tratamiento de datos (Ley 1581 de 2012) requiere revision legal.
 * Cuando exista, cada documento tendra su texto completo y su version en el backend.
 */
export const LEGAL_TEXTS = {
  termsOfService: {
    title: 'Términos y condiciones',
    points: [
      'MOBI te ayuda a planear viajes en transporte público; la información de rutas y buses depende de las fuentes disponibles y puede tener retrasos.',
      'Eres responsable de tu cuenta y de que los datos que reportes sean verídicos.',
      'Los reportes ciudadanos se revisan antes de publicarse como incidentes.',
    ],
  },
  personalDataPolicy: {
    title: 'Política de tratamiento de datos personales',
    points: [
      'Tratamos tu correo y tu actividad en la app para prestarte el servicio.',
      'Puedes conocer, actualizar, rectificar y suprimir tus datos, y revocar esta autorización.',
      'No vendemos tus datos. Los datos para estadísticas se usan sin identificarte.',
    ],
  },
} as const;
