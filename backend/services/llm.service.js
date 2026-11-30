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
      temperature: 0.4,
      max_tokens: 600,
      ...(includeReasoningEffort ? { reasoning_effort: 'low' } : {}),
    }),
    signal: AbortSignal.timeout(30000),
  });

  let response;
  let lastRetryableError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await request(true);
      if (![429, 503].includes(response.status)) break;
      lastRetryableError = new Error(`LLM respondió ${response.status}`);
      console.warn(`Fallo temporal del LLM (${response.status}), intento ${attempt + 1} de 3.`);
    } catch (error) {
      const timedOut = error.name === 'AbortError' || error.name === 'TimeoutError';
      if (!timedOut) throw error;
      lastRetryableError = error;
      console.warn(`Timeout del LLM, intento ${attempt + 1} de 3: ${error.message}`);
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 1000 : 3000));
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
      throw new Error(`LLM respondió ${response.status}`);
    }
  }
  if (!response.ok) throw new Error(`LLM respondió ${response.status}`);

  const data = await response.json();
  const choice = data.choices?.[0];
  const finishReason = choice?.finish_reason;
  const raw = JSON.stringify(data);
  console.log('Respuesta cruda del LLM (sin cabeceras ni API key):', raw);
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
