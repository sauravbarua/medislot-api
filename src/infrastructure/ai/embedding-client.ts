export abstract class EmbeddingClient {
  abstract embedDocument(title: string, text: string): Promise<number[]>;
  abstract embedQuery(text: string): Promise<number[]>;
}
