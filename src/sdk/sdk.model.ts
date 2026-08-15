import { z, ZodType } from 'zod';

export type MessageRole = 'user' | 'assistant' | 'developer' | 'system' | 'tool';

export const ToolStepSchema = z.object({
    step: z.literal('tool'),
    functionName: z.string(),
    input: z.unknown(),
});

export const OutputStepSchema = z.object({
    step: z.literal('output'),
    content: z.string(),
});

export const AgentStepSchema = z.discriminatedUnion('step', [
    ToolStepSchema,
    OutputStepSchema,
]);

export type ToolStep = z.infer<typeof ToolStepSchema>;
export type OutputStep = z.infer<typeof OutputStepSchema>;
export type AgentStep = z.infer<typeof AgentStepSchema>;

export interface IMessage {
    role: MessageRole;
    content: string;
    timestamp?: number;
    metadata?: Record<string, unknown>;
}

export interface ITool<T = any> {
    name: string;
    description: string;
    schema?: ZodType<T>;
    executor: (input: T) => Promise<unknown> | unknown;
}

export type Interceptor = (message: IMessage) => Promise<void> | void;

export interface AgentLifecycleHooks {
    onStart?: (query: string) => void | Promise<void>;
    onStep?: (step: AgentStep) => void | Promise<void>;
    onToolStart?: (toolName: string, input: unknown) => void | Promise<void>;
    onToolEnd?: (toolName: string, output: unknown, durationMs: number) => void | Promise<void>;
    onFinish?: (finalOutput: string, history: IMessage[]) => void | Promise<void>;
    onError?: (error: Error) => void | Promise<void>;
}

export interface AgentConfig {
    modelName: string;
    temperature: number;
    maxLoops: number;
    maxHistoryLength: number;
    apiKey?: string;
    instructions?: string;
    aiProvider?: any;
}

export const DEFAULT_CONFIG: AgentConfig = {
    modelName: 'gemini-2.5-flash',
    temperature: 0.2,
    maxLoops: 30,
    maxHistoryLength: 50,
};