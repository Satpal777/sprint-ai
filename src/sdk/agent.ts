import 'dotenv/config';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { generateText } from 'ai';
import { HARNESS_PROMPT } from './config.js';
import { AgentConfig, AgentLifecycleHooks, AgentStep, DEFAULT_CONFIG, IMessage, Interceptor, ITool, MessageRole, OutputStep, ToolStep } from './sdk.model.js';
import { describeZodSchema, safeParseJSON, toModelRole } from './utils.js';

export class AgentBuilder {
    private config: AgentConfig = { ...DEFAULT_CONFIG, instructions: '' };
    private toolList: ITool[] = [];
    private interceptors: Interceptor[] = [];
    private hooks: AgentLifecycleHooks = {};

    public addInstructions(instructions: string): this {
        this.config.instructions = instructions;
        return this;
    }

    public addTool(tool: ITool): this {
        this.toolList.push(tool);
        return this;
    }

    public setModel(modelName: string): this {
        this.config.modelName = modelName;
        return this;
    }

    public setTemperature(temperature: number): this {
        this.config.temperature = temperature;
        return this;
    }

    public setMaxLoops(maxLoops: number): this {
        this.config.maxLoops = maxLoops;
        return this;
    }

    public setMaxHistoryLength(maxHistoryLength: number): this {
        this.config.maxHistoryLength = maxHistoryLength;
        return this;
    }

    public setApiKey(apiKey: string): this {
        this.config.apiKey = apiKey;
        return this;
    }

    public attachInterceptor(interceptor: Interceptor): this {
        this.interceptors.push(interceptor);
        return this;
    }

    public setHooks(hooks: AgentLifecycleHooks): this {
        this.hooks = { ...this.hooks, ...hooks };
        return this;
    }

    public setAiProvider(aiProvider: any): this {
        this.config.aiProvider = aiProvider;
        return this;
    }

    public build(): Agent {
        return new Agent(this.config, this.toolList, this.interceptors, this.hooks);
    }
}

export class Agent {
    private config: AgentConfig;
    private toolMap: Map<string, ITool> = new Map();
    private instructions: string;
    private messageHistory: IMessage[] = [];
    private interceptors: Interceptor[];
    private hooks: AgentLifecycleHooks;
    private googleProvider: ReturnType<typeof createGoogleGenerativeAI>;

    constructor(
        config: AgentConfig,
        toolList: ITool[],
        interceptors: Interceptor[] = [],
        hooks: AgentLifecycleHooks = {}
    ) {
        this.config = config;
        this.interceptors = interceptors;
        this.hooks = hooks;

        const apiKey = config.apiKey || process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
        this.googleProvider = config.aiProvider ?? createGoogleGenerativeAI({ apiKey });

        for (const tool of toolList) {
            this.toolMap.set(tool.name, tool);
        }

        const toolDescriptions = toolList
            .map((t) =>
                JSON.stringify({
                    functionName: t.name,
                    functionDescription: t.description,
                    inputSchema: describeZodSchema(t.schema),
                })
            )
            .join('\n');

        this.instructions = `Here are the harness prompts. Always follow the below instructions:
${HARNESS_PROMPT}

System Prompts:
${config.instructions ?? ''}

Available Tools:
${toolDescriptions}`;
    }

    public static builder(): AgentBuilder {
        return new AgentBuilder();
    }

    public attachInterceptor(interceptor: Interceptor): void {
        this.interceptors.push(interceptor);
    }

    public setHooks(hooks: AgentLifecycleHooks): void {
        this.hooks = { ...this.hooks, ...hooks };
    }

    public reset(): void {
        this.messageHistory = [];
    }

    public clearHistory(): void {
        this.reset();
    }

    public getHistory(): IMessage[] {
        return [...this.messageHistory];
    }

    public loadHistory(history: IMessage[]): void {
        this.messageHistory = [...history];
        this.truncateHistoryIfNeeded();
    }

    public getRegisteredTools(): ITool[] {
        return Array.from(this.toolMap.values());
    }

    public async chat(query: string): Promise<string> {
        let finalOutput = '';
        for await (const step of this.chatStream(query)) {
            if (step.step === 'output') {
                finalOutput = step.content;
            }
        }
        return finalOutput;
    }

    public async run(query: string): Promise<IMessage[]> {
        await this.chat(query);
        return this.getHistory();
    }

    public async *chatStream(query: string): AsyncGenerator<AgentStep, string, unknown> {
        this.addMessage('user', query);
        await this.hooks.onStart?.(query);

        for (let loop = 0; loop < this.config.maxLoops; loop++) {
            this.truncateHistoryIfNeeded();

            let rawLLMResponse: string;
            try {
                const response = await generateText({
                    model: this.googleProvider(this.config.modelName),
                    system: this.instructions,
                    messages: this.messageHistory.map((m) => ({
                        role: toModelRole(m.role),
                        content: m.content,
                    })),
                    temperature: this.config.temperature,
                });
                rawLLMResponse = response.text;
            } catch (err: unknown) {
                const error = err instanceof Error ? err : new Error(String(err));
                await this.hooks.onError?.(error);
                throw error;
            }

            await this.addMessage('assistant', rawLLMResponse);

            const parseResult = safeParseJSON(rawLLMResponse);
            if (!parseResult.success) {
                await this.addMessage('developer', `Zod Schema Validation Error: ${parseResult.error}. Please fix your response format.`);
                continue;
            }

            const stepData = parseResult.data;
            await this.hooks.onStep?.(stepData);
            yield stepData;

            if (stepData.step === 'output') {
                const outputStep = stepData as OutputStep;
                await this.hooks.onFinish?.(outputStep.content, this.getHistory());
                return outputStep.content;
            }

            if (stepData.step === 'tool') {
                await this.executeToolStep(stepData as ToolStep);
            }
        }

        const error = new Error(`Agent reached maximum loop limit (${this.config.maxLoops}) without completing task.`);
        await this.hooks.onError?.(error);
        throw error;
    }

    private async executeToolStep(toolStep: ToolStep): Promise<void> {
        const { functionName, input } = toolStep;
        const tool = this.toolMap.get(functionName);

        if (!tool) {
            await this.addMessage('developer', JSON.stringify({
                error: `Tool "${functionName}" does not exist.`,
                availableTools: Array.from(this.toolMap.keys()),
            }));
            return;
        }

        let validatedInput = input;
        if (tool.schema) {
            const validationResult = tool.schema.safeParse(input);
            if (!validationResult.success) {
                await this.addMessage('developer', JSON.stringify({
                    error: `Zod input validation failed for tool "${functionName}"`,
                    issues: validationResult.error.issues,
                }));
                return;
            }
            validatedInput = validationResult.data;
        }

        await this.hooks.onToolStart?.(functionName, validatedInput);
        const startTime = Date.now();

        let toolResult: unknown;
        try {
            toolResult = await tool.executor(validatedInput);
        } catch (err: unknown) {
            const errorMessage = err instanceof Error ? err.message : String(err);
            toolResult = { error: `Tool execution error: ${errorMessage}` };
        }

        const durationMs = Date.now() - startTime;
        await this.hooks.onToolEnd?.(functionName, toolResult, durationMs);

        await this.addMessage('developer', JSON.stringify({
            functionName,
            input: validatedInput,
            output: toolResult,
        }));
    }

    private async addMessage(role: MessageRole, content: string): Promise<void> {
        const msg: IMessage = { role, content, timestamp: Date.now() };
        this.messageHistory.push(msg);

        for (const interceptor of this.interceptors) {
            await interceptor(msg);
        }
    }

    private truncateHistoryIfNeeded(): void {
        const max = this.config.maxHistoryLength;
        if (this.messageHistory.length > max) {
            this.messageHistory = this.messageHistory.slice(-max);
        }
    }
}
