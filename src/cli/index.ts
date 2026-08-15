import { cancel, intro, isCancel, outro, select, spinner, text } from '@clack/prompts';
import { AgentRegistry, RegisteredAgentInfo } from './registry.js';
import { handleCreateAgent, handleListAgents } from './wizard.js';

export async function runCLI(): Promise<void> {
    const registry = new AgentRegistry();

    intro('🤖 AGENT BUILDER CLI - ADVANCED INTERACTIVE TERMINAL');

    while (true) {
        const activeAgent = registry.getActiveAgent();
        const activeLabel = activeAgent ? `🟢 Active Agent: ${activeAgent.name}` : '⚪ No Agent Active';

        const action = await select({
            message: `Main Menu (${activeLabel})`,
            options: [
                ...(activeAgent ? [{ value: 'chat', label: `💬 Chat with "${activeAgent.name}"` }] : []),
                { value: 'create', label: '➕ Create New Agent (/create-agent)' },
                { value: 'list', label: '📋 Select / List Agents (/agent-list)' },
                ...(activeAgent ? [{ value: 'cancel', label: '⬅️ Leave Active Agent Session (/cancel)' }] : []),
                { value: 'exit', label: '🚪 Exit CLI' },
            ],
        });

        if (isCancel(action) || action === 'exit') {
            outro('👋 Exiting Agent Builder CLI. Goodbye!');
            break;
        }

        if (action === 'create') {
            await handleCreateAgent(registry);
            continue;
        }

        if (action === 'list') {
            await handleListAgents(registry);
            continue;
        }

        if (action === 'cancel') {
            registry.setActiveAgent(null);
            outro('⬅️ Left active agent session. Returned to Main Menu.');
            continue;
        }

        if (action === 'chat' && activeAgent) {
            await runChatLoop(activeAgent, registry);
        }
    }
}

async function runChatLoop(activeAgent: RegisteredAgentInfo, registry: AgentRegistry): Promise<void> {
    outro(`💬 Connected to "${activeAgent.name}". Type your query below or type /cancel to return to menu.`);

    while (true) {
        const currentActive = registry.getActiveAgent();
        if (!currentActive || currentActive.id !== activeAgent.id) break;

        const query = await text({
            message: `Agent(${activeAgent.name})`,
            placeholder: 'Type query (or /cancel to return to menu)...',
        });

        if (isCancel(query)) break;

        const trimmed = (query as string).trim();
        if (!trimmed) continue;

        if (trimmed.toLowerCase() === '/cancel') {
            registry.setActiveAgent(null);
            outro(`⬅️ Exited session with "${activeAgent.name}".`);
            break;
        }

        if (trimmed.toLowerCase() === '/create-agent') {
            await handleCreateAgent(registry);
            break;
        }

        if (trimmed.toLowerCase() === '/agent-list') {
            await handleListAgents(registry);
            break;
        }

        const s = spinner();
        s.start(`Executing query with "${activeAgent.name}"...`);

        try {
            let finalResponse = '';
            for await (const step of activeAgent.agent.chatStream(trimmed)) {
                if (step.step === 'tool') {
                    s.message(`⚙️ Executing tool "${step.functionName}"...`);
                } else if (step.step === 'output') {
                    finalResponse = step.content;
                }
            }
            s.stop(`✅ Execution Complete!`);
            console.log(`\n💬 [${activeAgent.name} Response]:\n${finalResponse}\n`);
        } catch (err: unknown) {
            const errorMsg = err instanceof Error ? err.message : String(err);
            s.stop(`❌ Execution Error`);
            console.error(`\n❌ API Error: ${errorMsg}`);
            if (errorMsg.includes('Quota exceeded') || errorMsg.includes('rate-limit')) {
                console.log('💡 TIP: You hit Gemini API rate limits. Please wait ~60s or select a different model (e.g. gemini-1.5-flash).\n');
            } else {
                console.log('');
            }
        }
    }
}
