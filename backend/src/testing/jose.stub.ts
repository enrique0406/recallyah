// Stub de `jose` para los tests unitarios.
//
// jose v6 es ESM puro y Jest (CommonJS) no lo puede cargar sin montar todo un
// pipeline de transformación de node_modules. No hace falta: los tests de billing
// mockean los verificadores de tienda, así que la criptografía real nunca corre acá.
//
// ⚠️ El día que se testee AppleVerifier de verdad (verificar un JWS firmado), esto
// no alcanza: hay que sacar el mapeo de jest.config.js y transformar el paquete.
export const SignJWT = class {
  setProtectedHeader() {
    return this;
  }
  setIssuer() {
    return this;
  }
  setAudience() {
    return this;
  }
  setIssuedAt() {
    return this;
  }
  setExpirationTime() {
    return this;
  }
  sign() {
    return Promise.resolve('jwt-de-mentira');
  }
};

export const importPKCS8 = () => Promise.resolve({});
export const importX509 = () => Promise.resolve({});
export const jwtVerify = () => Promise.resolve({ payload: {} });
export const decodeJwt = () => ({});
export const decodeProtectedHeader = () => ({});
