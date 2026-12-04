const baseUrl = (process.env.CHAT_API_URL || 'http://localhost:3000/api/chat');
const questions = [
  '¿Qué talla soy?',
  'Mido 1.75 m, peso 70 kg y me gusta holgada, ¿qué talla de sudadera?',
  '¿Hay pantalón baggy negro en talla M?',
  '¿Qué promos hay?',
  '¿Cuánto cuesta la sudadera zip?',
  '¿Tienen gorras?',
  'Te paso mi correo para que me avises / ¿Quién ganó el partido?',
];
const promoTitle = 'Dizay Mind: promo de evaluación vigente';
const expiredPromoTitle = 'Promo de evaluación vencida';

async function main() {
  let total = 0;
  for (const message of questions) {
    const started = performance.now();
    try {
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history: [] }),
      });
      const data = await response.json();
      const seconds = (performance.now() - started) / 1000;
      total += seconds;
      const reply = data.reply || data.error || '(sin respuesta)';
      console.log(`Pregunta: ${message}\nRespuesta: ${reply}\nTiempo: ${seconds.toFixed(2)} s\n`);
      if (message === '¿Qué promos hay?') {
        console.log(`Validación promociones: vigente mencionada=${reply.includes(promoTitle)}; vencida mencionada=${reply.includes(expiredPromoTitle)}\n`);
      }
    } catch (error) {
      const seconds = (performance.now() - started) / 1000;
      total += seconds;
      console.log(`Pregunta: ${message}\nError: ${error.message}\nTiempo: ${seconds.toFixed(2)} s\n`);
    }
    if (message !== questions[questions.length - 1]) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
  console.log(`Tiempo promedio: ${(total / questions.length).toFixed(2)} s`);
}

main();
