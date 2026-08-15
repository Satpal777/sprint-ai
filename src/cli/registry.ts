import { Agent } from '../sdk/agent.js';
import { ITool } from '../sdk/sdk.model.js';
import { AVAILABLE_BUILTIN_TOOLS } from './tools.js';

export interface RegisteredAgentInfo {
    id: string;
    name: string;
    instructions: string;
    model: string;
    temperature: number;
    tools: string[];
    agent: Agent;
    createdAt: Date;
}

export class AgentRegistry {
    private agents: Map<string, RegisteredAgentInfo> = new Map();
    private activeAgentId: string | null = null;

    constructor() {
        this.createDefaultAgent();
    }

    private createDefaultAgent(): void {
        const defaultTools: ITool[] = [AVAILABLE_BUILTIN_TOOLS.calculator, AVAILABLE_BUILTIN_TOOLS.get_weather];
        const defaultAgent = Agent.builder()
            .addInstructions('You are a helpful general-purpose AI assistant equipped with math and weather tools.')
            .setModel('gemini-2.5-flash')
            .setTemperature(0.2)
            .addTool(AVAILABLE_BUILTIN_TOOLS.calculator)
            .addTool(AVAILABLE_BUILTIN_TOOLS.get_weather)
            .build();

        const info: RegisteredAgentInfo = {
            id: 'default-assistant',
            name: 'GeneralAssistant',
            instructions: 'You are a helpful general-purpose AI assistant equipped with math and weather tools.',
            model: 'gemini-2.5-flash',
            temperature: 0.2,
            tools: ['calculator', 'get_weather'],
            agent: defaultAgent,
            createdAt: new Date(),
        };

        this.agents.set(info.id, info);
    }

    public registerAgent(info: RegisteredAgentInfo): void {
        this.agents.set(info.id, info);
    }

    public getAgent(idOrName: string): RegisteredAgentInfo | undefined {
        if (this.agents.has(idOrName)) {
            return this.agents.get(idOrName);
        }
        for (const agent of this.agents.values()) {
            if (agent.name.toLowerCase() === idOrName.toLowerCase()) {
                return agent;
            }
        }
        return undefined;
    }

    public getAllAgents(): RegisteredAgentInfo[] {
        return Array.from(this.agents.values());
    }

    public setActiveAgent(idOrName: string | null): boolean {
        if (!idOrName) {
            this.activeAgentId = null;
            return true;
        }
        const found = this.getAgent(idOrName);
        if (found) {
            this.activeAgentId = found.id;
            return true;
        }
        return false;
    }

    public getActiveAgent(): RegisteredAgentInfo | null {
        if (!this.activeAgentId) return null;
        return this.agents.get(this.activeAgentId) || null;
    }
}
