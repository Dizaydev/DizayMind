import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from './api.config';

export interface ChatMessage { role: 'user' | 'assistant'; content: string; }

@Injectable({ providedIn: 'root' })
export class ChatService {
  private http = inject(HttpClient);
  private apiBase = inject(API_BASE_URL);

  send(message: string, history: ChatMessage[]) {
    return this.http.post<{ reply: string }>(`${this.apiBase}/chat`, {
      message,
      history: history.slice(-6),
    });
  }
}
