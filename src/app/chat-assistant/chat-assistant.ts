import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatMessage, ChatService } from '../chat.service';

@Component({
  selector: 'app-chat-assistant',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './chat-assistant.html',
  styleUrl: './chat-assistant.css',
})
export class ChatAssistant {
  protected open = signal(false);
  protected typing = signal(false);
  protected draft = '';
  protected messages = signal<ChatMessage[]>([{
    role: 'assistant',
    content: '¡Qué onda! Soy una IA de Dizay Mind. Puedo orientarte con la talla, pero la recomendación no garantiza el ajuste.',
  }]);
  protected suggestions = ['¿Qué talla soy?', 'Promos activas', 'Recomiéndame algo'];

  constructor(private chat: ChatService) {}

  send(text = this.draft): void {
    const message = text.trim();
    if (!message || this.typing()) return;
    const history = this.messages();
    this.messages.update((items) => [...items, { role: 'user', content: message }]);
    this.draft = '';
    this.typing.set(true);
    this.chat.send(message, history.slice(-6)).subscribe({
      next: ({ reply }) => this.messages.update((items) => [...items, { role: 'assistant', content: reply }]),
      error: () => {
        this.typing.set(false);
        this.messages.update((items) => [...items, {
          role: 'assistant', content: 'Uy, ahora no puedo responder. Inténtalo de nuevo en un momento.',
        }]);
      },
      complete: () => this.typing.set(false),
    });
  }
}
