/* Генерация ключей (демо-имитация подписи). Позже — Ed25519. */
(function (global) {
  function b64url(str) {
    return btoa(unescape(encodeURIComponent(str)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function b64urlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    return decodeURIComponent(escape(atob(str)));
  }

  function generateKey(appId, userId, expiresAt) {
    const payload = JSON.stringify({
      v: 1,
      appId: appId,
      userId: userId,
      exp: expiresAt,
      iat: new Date().toISOString()
    });
    const payloadB64 = b64url(payload);
    const sig = b64url('SIG:' + appId + ':' + userId + ':' + expiresAt + ':demo');
    return `MILK-${payloadB64}.${sig}`;
  }

  function parseKey(key) {
    try {
      const body = key.replace(/^MILK-/, '');
      const [payloadB64, sig] = body.split('.');
      const payload = JSON.parse(b64urlDecode(payloadB64));
      return { payload, sig };
    } catch (e) {
      return null;
    }
  }

  global.MilkKeys = { generateKey, parseKey };
})(window);
