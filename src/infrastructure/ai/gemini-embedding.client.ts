import { GoogleGenAI } from '@google/genai';
import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../config/app.config.js';
import { EmbeddingClient } from './embedding-client.js';

const TIMEOUT_MS = 5000;

@Injectable()
export class GeminiEmbeddingClient extends EmbeddingClient {
  constructor(private readonly config: AppConfig) {
    super();
  }

  // gemini-embedding-2 takes the task as a text prefix, not as a task type.
  embedDocument(title: string, text: string): Promise<number[]> {
    return this.embed(`title: ${title} | text: ${text}`);
  }

  embedQuery(text: string): Promise<number[]> {
    return this.embed(`task: search result | query: ${text}`);
  }

  private async embed(contents: string): Promise<number[]> {
    const { apiKey, embeddingModel, dimensions } = this.config.gemini;
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set');

    const response = await new GoogleGenAI({ apiKey }).models.embedContent({
      model: embeddingModel,
      contents,
      config: {
        outputDimensionality: dimensions,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });
    const values = response.embeddings?.at(0)?.values;
    if (values?.length !== dimensions) {
      throw new Error('Unexpected embedding response');
    }
    return values;
  }
}
