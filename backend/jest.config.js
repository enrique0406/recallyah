/** Tests unitarios del backend. Los que existen cubren lo que cuesta PLATA si falla:
 *  · billing: verificación de recibos y estado de la suscripción;
 *  · plan:    congelamiento del downgrade (que nadie use de más gratis, y que
 *             nadie pierda lo que pagó).
 *  No hay tests de HTTP end-to-end todavía: eso necesita una DB de prueba.
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  moduleFileExtensions: ['js', 'json', 'ts'],
  clearMocks: true,
  // `jose` v6 es ESM puro y Jest corre en CommonJS. Los tests no ejercitan la
  // criptografía (mockean los verificadores de tienda), así que se reemplaza por un
  // stub en vez de montar un pipeline de transformación de node_modules.
  moduleNameMapper: {
    '^jose$': '<rootDir>/testing/jose.stub.ts',
  },
};
