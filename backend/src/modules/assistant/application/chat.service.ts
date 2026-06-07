import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ChatRequest {
  messages: unknown[];
  tools?: unknown[];
  tool_choice?: unknown;
  temperature?: number;
}

// Proxy a OpenAI. Mantiene la OPENAI_API_KEY del lado del servidor.
// La orquestación de tools (crear/editar rutinas) la sigue haciendo el cliente.
@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(private readonly config: ConfigService) {}

  get model(): string {
    return this.config.get<string>('OPENAI_MODEL') ?? 'gpt-4o-mini';
  }

  get keyLoaded(): boolean {
    return !!this.config.get<string>('OPENAI_API_KEY');
  }

  async chat(body: ChatRequest): Promise<unknown> {
    const key = this.config.get<string>('OPENAI_API_KEY');
    if (!key) {
      throw new InternalServerErrorException('Falta OPENAI_API_KEY en el backend');
    }
    const { messages, tools, tool_choice, temperature } = body;
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: this.model,
        messages,
        tools,
        tool_choice: tool_choice ?? (tools ? 'auto' : undefined),
        temperature: temperature ?? 0.4,
      }),
    });
    const data = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      this.logger.error(`[OpenAI] ${JSON.stringify(data?.error ?? data)}`);
      throw new InternalServerErrorException(data?.error?.message ?? 'Error de OpenAI');
    }
    return data;
  }
}
