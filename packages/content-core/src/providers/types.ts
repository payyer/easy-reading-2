import type { z } from 'zod';
import type { usageSchema } from '../schemas';
export interface LLMRequest {
  id: string;
  prompt: string;
  schema: Record<string, unknown>;
}
export type Usage = z.infer<typeof usageSchema>;
export interface LLMResult {
  id: string;
  type: 'succeeded' | 'errored' | 'canceled' | 'expired';
  text?: string;
  stopReason?: string | null;
  usage?: Usage;
}
export interface LLMProvider {
  readonly name: string;
  submitBatch(requests: LLMRequest[]): Promise<string>;
  getBatchStatus(id: string): Promise<{ ended: boolean; progress: unknown }>;
  getBatchResults(id: string): AsyncIterable<LLMResult>;
  generate(request: LLMRequest): Promise<LLMResult>;
}
