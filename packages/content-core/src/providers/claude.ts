import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import type {
  Message,
  MessageCreateParamsNonStreaming,
} from '@anthropic-ai/sdk/resources/messages';
import type { LLMProvider, LLMRequest, LLMResult } from './types';
export class ClaudeProvider implements LLMProvider {
  readonly name = 'claude';
  private client: Anthropic;
  constructor(
    private model = 'claude-haiku-5-5',
    apiKey = process.env.ANTHROPIC_API_KEY,
  ) {
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY required');
    this.client = new Anthropic({ apiKey, maxRetries: 0 });
  }
  private params(request: LLMRequest): MessageCreateParamsNonStreaming {
    return {
      model: this.model,
      max_tokens: 24000,
      messages: [{ role: 'user', content: request.prompt }],
      output_config: {
        // The SDK moves unsupported validation keywords into descriptions.
        // Local Zod validation remains authoritative for those constraints.
        format: {
          type: 'json_schema',
          schema: jsonSchemaOutputFormat({ ...request.schema, type: 'object' })
            .schema,
        },
      },
    };
  }
  async submitBatch(requests: LLMRequest[]): Promise<string> {
    return (
      await this.client.messages.batches.create({
        requests: requests.map((r) => ({
          custom_id: r.id,
          params: this.params(r),
        })),
      })
    ).id;
  }
  async getBatchStatus(id: string) {
    const batch = await this.client.messages.batches.retrieve(id);
    return {
      ended: batch.processing_status === 'ended',
      progress: batch.request_counts,
    };
  }
  private result(id: string, message: Message, batch: boolean): LLMResult {
    const u = message.usage;
    const cacheRead = u.cache_read_input_tokens ?? 0;
    const cacheWrite = u.cache_creation_input_tokens ?? 0;
    const long = u.input_tokens + cacheRead + cacheWrite > 100000;
    const inputRate = long ? 0.5 : 0.1;
    const outputRate = long ? 2.5 : 0.5;
    const oneHour = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
    const cost =
      (((u.input_tokens +
        cacheRead * 0.1 +
        (cacheWrite - oneHour) * 1.25 +
        oneHour * 2) *
        inputRate +
        u.output_tokens * outputRate) /
        1e6) *
      (batch ? 0.5 : 1);
    return {
      id,
      type: 'succeeded',
      text: message.content
        .filter((b) => b.type === 'text')
        .map((b) => b.text)
        .join('\n'),
      stopReason: message.stop_reason,
      usage: {
        input: u.input_tokens,
        output: u.output_tokens,
        cacheRead,
        cacheWrite,
        cost,
      },
    };
  }
  async *getBatchResults(id: string): AsyncIterable<LLMResult> {
    for await (const item of await this.client.messages.batches.results(id))
      yield item.result.type === 'succeeded'
        ? this.result(item.custom_id, item.result.message, true)
        : { id: item.custom_id, type: item.result.type };
  }
  async generate(request: LLMRequest): Promise<LLMResult> {
    return this.result(
      request.id,
      await this.client.messages.create(this.params(request)),
      false,
    );
  }
}
