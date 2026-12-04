import { z } from 'zod';
import { ClaudeProvider } from './claude';
import type { LLMProvider } from './types';
export const environmentSchema = z.object({
  LLM_PROVIDER: z.string().default('claude'),
  LLM_MODEL: z.string().default('claude-haiku-5-5'),
});
const factories: Record<string, (model: string) => LLMProvider> = {
  claude: (model) => new ClaudeProvider(model),
};
export function registerProvider(
  name: string,
  factory: (model: string) => LLMProvider,
): void {
  factories[name] = factory;
}
export function createProvider(env = process.env) {
  const config = environmentSchema.parse(env);
  const factory = factories[config.LLM_PROVIDER];
  if (!factory)
    throw new Error(`Unsupported LLM_PROVIDER: ${config.LLM_PROVIDER}`);
  return { provider: factory(config.LLM_MODEL), model: config.LLM_MODEL };
}
