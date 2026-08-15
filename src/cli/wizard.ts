import { cancel, isCancel, multiselect, outro, select, text } from '@clack/prompts';
import { Agent } from '../sdk/agent.js';
import { ITool } from '../sdk/sdk.model.js';
import { AgentRegistry, RegisteredAgentInfo } from './registry.js';
import { AVAILABLE_BUILTIN_TOOLS } from './tools.js';

export async function handleCreateAgent(registry: AgentRegistry): Promise<void> {
    const rawName = await text({
        message: '👉 Enter Agent Name',
        placeholder: 'MathWizard',
        validate(value) {
            if (!value || value.trim().length === 0) return 'Agent name cannot be empty';
        },
    });

    if (isCancel(rawName)) {
        cancel('Agent creation cancelled.');
        return;
    }

    const instructions = await text({
        message: '👉 Enter System Instructions / Prompt',
        placeholder: 'You are an expert math and weather assistant.',
        initialValue: 'You are a helpful AI assistant.',
    });

    if (isCancel(instructions)) {
        cancel('Agent creation cancelled.');
        return;
    }

    const modelName = await select({
        message: '👉 Select LLM Model',
        options: [
            { value: 'gemini-3.6', label: 'gemini-3.6 (Gemini 3.6 - Next Gen)' },
            { value: 'gemini-3.6-flash', label: 'gemini-3.6-flash (Gemini 3.6 Flash - Next Gen)' },
            { value: 'gemini-3.5', label: 'gemini-3.5 (Gemini 3.5 - Next Gen)' },
            { value: 'gemini-3.5-flash', label: 'gemini-3.5-flash (Gemini 3.5 Flash - Next Gen)' },
            { value: 'gemini-2.5', label: 'gemini-2.5-flash (Gemini 2.5 Flash - Recommended)' },
            { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Gemini 2.5 Flash - Recommended)' },
            { value: 'gemini-2.5-pro', label: 'gemini-2.5-pro (Gemini 2.5 Pro - High Performance)' },
            { value: 'gemini-2.0-flash', label: 'gemini-2.0-flash (Gemini 2.0 Flash)' },
            { value: 'gemini-2.0-flash-lite', label: 'gemini-2.0-flash-lite (Gemini 2.0 Flash Lite - Ultra Fast)' },
            { value: 'gemini-1.5-flash', label: 'gemini-1.5-flash (Gemini 1.5 Flash)' },
            { value: 'gemini-1.5-pro', label: 'gemini-1.5-pro (Gemini 1.5 Pro - Complex Tasks)' },
        ],
    });

    if (isCancel(modelName)) {
        cancel('Agent creation cancelled.');
        return;
    }

    const temperature = await select({
        message: '👉 Select Temperature / Creativity Level',
        options: [
            { value: 0.1, label: '0.1 - Precise & Deterministic' },
            { value: 0.2, label: '0.2 - Balanced (Recommended)' },
            { value: 0.7, label: '0.7 - Creative & Expressive' },
            { value: 1.0, label: '1.0 - Highly Random' },
        ],
    });

    if (isCancel(temperature)) {
        cancel('Agent creation cancelled.');
        return;
    }

    const toolKeys = Object.keys(AVAILABLE_BUILTIN_TOOLS);
    const selectedToolKeys = await multiselect({
        message: '👉 Select Tools to attach (Use Arrow keys to move & Spacebar to select/deselect)',
        options: toolKeys.map((key) => ({
            value: key,
            label: `${AVAILABLE_BUILTIN_TOOLS[key].name} - ${AVAILABLE_BUILTIN_TOOLS[key].description}`,
        })),
        required: false,
    });

    if (isCancel(selectedToolKeys)) {
        cancel('Agent creation cancelled.');
        return;
    }

    const selectedTools: ITool[] = (selectedToolKeys as string[]).map((key) => AVAILABLE_BUILTIN_TOOLS[key]);

    const builder = Agent.builder()
        .addInstructions(instructions as string)
        .setModel(modelName as string)
        .setTemperature(temperature as number);

    selectedTools.forEach((t) => builder.addTool(t));

    const agentInstance = builder.build();
    const nameStr = (rawName as string).trim();
    const agentId = nameStr.toLowerCase().replace(/[^a-z0-9_-]/g, '_');

    const agentInfo: RegisteredAgentInfo = {
        id: agentId,
        name: nameStr,
        instructions: instructions as string,
        model: modelName as string,
        temperature: temperature as number,
        tools: selectedToolKeys as string[],
        agent: agentInstance,
        createdAt: new Date(),
    };

    registry.registerAgent(agentInfo);
    registry.setActiveAgent(agentId);

    outro(`✅ Agent "${nameStr}" created successfully with model "${modelName}" and set as ACTIVE!`);
}

export async function handleListAgents(registry: AgentRegistry): Promise<void> {
    const agents = registry.getAllAgents();
    const active = registry.getActiveAgent();

    if (agents.length === 0) {
        outro('No agents created yet. Use Create New Agent option to build one!');
        return;
    }

    const options = agents.map((info) => {
        const isActive = active?.id === info.id;
        return {
            value: info.id,
            label: `${info.name} ${isActive ? '🟢 [ACTIVE]' : ''} (${info.model}, Tools: ${info.tools.join(', ') || 'None'})`,
        };
    });

    const selectedId = await select({
        message: '📋 Select an Agent to set as Active Session:',
        options: [
            ...options,
            { value: '__cancel__', label: '↩️ Back to Main Menu' },
        ],
    });

    if (isCancel(selectedId) || selectedId === '__cancel__') {
        return;
    }

    registry.setActiveAgent(selectedId as string);
    const selectedAgent = registry.getActiveAgent();
    if (selectedAgent) {
        outro(`🟢 Active Agent switched to "${selectedAgent.name}"!`);
    }
}
