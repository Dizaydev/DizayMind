async function callLLM(messages) {
  if (!process.env.LLM_API_KEY) throw new Error('Falta LLM_API_KEY');
  const baseUrl = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const endpoint = `${baseUrl}/chat/completions`;
  const request = async (includeReasoningEffort) => fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || 'gpt-4o-mini',
      messages,
      temperature: 0.3,
      max_tokens: 150,
      ...(includeReasoningEffort ? { reasoning_effort: 'low' } : {}),
    }),
    signal: AbortSignal.timeout(10000),
  });

  let response;
  let data;
  let lastRetryableError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await request(true);
      if (response.ok) break;
      const body = await response.text();
      if (response.status === 429 || response.status === 503) {
        let detail = body;
        try {
          const value = JSON.parse(body);
          const parsed = Array.isArray(value) ? value[0] : value;
          detail = parsed.error?.message || parsed.message || body;
        } catch {}
        const status = response.status;
        console.error(`[LLM] proveedor respondió status=${status}; mensaje=${detail}`);
        lastRetryableError = new Error(`LLM ${status}: ${detail}`);
        if (attempt < 1) {
          const retryAfter = Number(response.headers.get('retry-after'));
          const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 2000)
            : 1200;
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          continue;
        }
        break;
      }
      if (response.status === 400 && /reasoning_effort|unsupported parameter|unknown parameter/i.test(body)) {
        console.warn('[LLM] reasoning_effort no compatible; reintentando sin ese parámetro.');
        response = await request(false);
        break;
      }
      console.error(`[LLM] proveedor respondió status=${response.status}; mensaje=${body}`);
      throw new Error(`LLM respondió ${response.status}: ${body}`);
    } catch (error) {
      if (error.message.startsWith('LLM respondió')) throw error;
      const timedOut = error.name === 'AbortError' || error.name === 'TimeoutError';
      if (!timedOut) throw error;
      lastRetryableError = error;
      console.error(`[LLM] timeout del proveedor: ${error.message}`);
      if (attempt < 1) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  if (lastRetryableError && (!response || [429, 503].includes(response.status))) {
    if (lastRetryableError.name === 'AbortError' || lastRetryableError.name === 'TimeoutError') {
      return 'Se está tardando un poco más de lo esperado. Inténtalo de nuevo en unos segundos.';
    }
    return 'Estoy con mucha demanda, inténtalo en unos segundos.';
  }

  if (!response.ok) {
    const errorBody = await response.text();
    // Algunos endpoints compatibles no aceptan reasoning_effort: repetir sin ese parámetro.
    if (response.status === 400 && /reasoning_effort|unsupported parameter|unknown parameter/i.test(errorBody)) {
      console.warn('El endpoint LLM no acepta reasoning_effort; reintentando sin ese parámetro.');
      response = await request(false);
    } else {
      console.error(`[LLM] proveedor respondió status=${response.status}; mensaje=${errorBody}`);
      throw new Error(`LLM respondió ${response.status}`);
    }
  }
  if (!response.ok) throw new Error(`LLM respondió ${response.status}`);

  data = await response.json();
  const choice = data.choices?.[0];
  const finishReason = choice?.finish_reason;
  console.log('LLM finish_reason:', finishReason ?? 'no disponible', '| uso de tokens:', JSON.stringify(data.usage ?? 'no disponible'));

  if (['content_filter', 'blocked', 'safety'].includes(String(finishReason).toLowerCase())) {
    console.warn(`El LLM bloqueó la respuesta (finish_reason: ${finishReason}).`);
  } else if (['length', 'max_tokens'].includes(String(finishReason).toLowerCase())) {
    console.warn(`El LLM cortó la respuesta por longitud (finish_reason: ${finishReason}).`);
  }

  const content = choice?.message?.content;
  const reply = typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.map((part) => typeof part === 'string' ? part : part?.text ?? '').join('')
      : '';
  if (!reply.trim()) throw new Error('Respuesta LLM vacía');
  return reply.trim();
}

module.exports = { callLLM };
