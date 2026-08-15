export function createMockLanguageModelProvider() {
    return (modelName: string) => {
        return {
            specificationVersion: 'v2' as const,
            provider: 'mock-provider',
            modelId: modelName,
            supportedUrls: {},
            defaultObjectGenerationMode: 'json' as const,
            async doGenerate(options: any) {
                const promptMsgs = options.prompt || options.messages || [];

                // 1. Extract clean user query text from user messages
                let query = '';
                const userMsgs = promptMsgs.filter((m: any) => m.role === 'user');
                for (let i = userMsgs.length - 1; i >= 0; i--) {
                    const msg = userMsgs[i];
                    let text = '';
                    if (typeof msg.content === 'string') text = msg.content;
                    else if (Array.isArray(msg.content)) text = msg.content.map((c: any) => c.text || '').join(' ');

                    if (!text.includes('functionName') && !text.includes('functionname') && !text.startsWith('{"')) {
                        query = text.toLowerCase();
                        break;
                    }
                }

                // 2. Count executed tool result messages (EXCLUDE system and assistant messages!)
                const toolResponseCount = promptMsgs.filter((m: any) => {
                    if (m.role === 'system' || m.role === 'assistant') return false;
                    const txt = JSON.stringify(m).toLowerCase();
                    return txt.includes('functionname') && txt.includes('output');
                }).length;

                let responseText = JSON.stringify({
                    step: 'output',
                    content: 'This is a mock response.',
                });

                if (query.includes('144 divided by 12') || query.includes('144 / 12')) {
                    if (toolResponseCount >= 1) {
                        responseText = JSON.stringify({ step: 'output', content: '144 divided by 12 equals 12.' });
                    } else {
                        responseText = JSON.stringify({ step: 'tool', functionName: 'calculator', input: { expression: '144 / 12' } });
                    }
                } else if (query.includes('weather in tokyo') || query.includes('tokyo')) {
                    if (toolResponseCount >= 1) {
                        responseText = JSON.stringify({ step: 'output', content: 'The current weather in Tokyo is 22°C, Sunny.' });
                    } else {
                        responseText = JSON.stringify({ step: 'tool', functionName: 'get_weather', input: { city: 'Tokyo' } });
                    }
                } else if (query.includes('25 multiplied by 4') || query.includes('weather in london')) {
                    if (toolResponseCount === 0) {
                        responseText = JSON.stringify({ step: 'tool', functionName: 'calculator', input: { expression: '25 * 4' } });
                    } else if (toolResponseCount === 1) {
                        responseText = JSON.stringify({ step: 'tool', functionName: 'get_weather', input: { city: 'London' } });
                    } else {
                        responseText = JSON.stringify({ step: 'output', content: '25 * 4 is 100, and the weather in London is 15°C, Rainy.' });
                    }
                } else if (query.includes('200 - 50') || query.includes('(200 - 50)')) {
                    if (toolResponseCount >= 1) {
                        responseText = JSON.stringify({ step: 'output', content: 'The value is 90.' });
                    } else {
                        responseText = JSON.stringify({ step: 'tool', functionName: 'calculator', input: { expression: '(200 - 50) * 3 / 5' } });
                    }
                } else if (query.includes('capital city of france') || query.includes('capital of france') || query.includes('france')) {
                    responseText = JSON.stringify({ step: 'output', content: 'The capital city of France is Paris.' });
                } else if (query.includes('50 plus 70') || query.includes('multiply that result by 3')) {
                    if (query.includes('multiply that result by 3')) {
                        if (toolResponseCount >= 2) {
                            responseText = JSON.stringify({ step: 'output', content: 'The final result is 360.' });
                        } else {
                            responseText = JSON.stringify({ step: 'tool', functionName: 'calculator', input: { expression: '120 * 3' } });
                        }
                    } else {
                        if (toolResponseCount >= 1) {
                            responseText = JSON.stringify({ step: 'output', content: '50 plus 70 equals 120.' });
                        } else {
                            responseText = JSON.stringify({ step: 'tool', functionName: 'calculator', input: { expression: '50 + 70' } });
                        }
                    }
                } else if (query.includes('user_99')) {
                    if (toolResponseCount >= 1) {
                        responseText = JSON.stringify({ step: 'output', content: 'Found User node Alice (ID: user_99).' });
                    } else {
                        responseText = JSON.stringify({ step: 'tool', functionName: 'graph_find_node', input: { nodeId: 'user_99' } });
                    }
                } else if (query.includes('person node') || query.includes('bob')) {
                    if (toolResponseCount >= 1) {
                        responseText = JSON.stringify({ step: 'output', content: 'Successfully created node_102 for Bob.' });
                    } else {
                        responseText = JSON.stringify({ step: 'tool', functionName: 'graph_create_node', input: { label: 'Person', name: 'Bob', age: 30 } });
                    }
                } else if (query.includes('email')) {
                    responseText = JSON.stringify({ step: 'output', content: 'I cannot send an email because I do not have an email tool.' });
                } else if (query.includes('celsius') || query.includes('fahrenheit')) {
                    if (toolResponseCount >= 1) {
                        responseText = JSON.stringify({ step: 'output', content: '100 Celsius is 212 Fahrenheit.' });
                    } else {
                        responseText = JSON.stringify({ step: 'tool', functionName: 'temperature_converter', input: { value: 100, fromUnit: 'C', toUnit: 'F' } });
                    }
                }

                return {
                    content: [
                        {
                            type: 'text',
                            text: responseText,
                        },
                    ],
                    finishReason: 'stop' as const,
                    usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
                    rawCall: { rawPrompt: null, rawOutput: responseText },
                    request: { body: '' },
                    response: {
                        id: 'msg-1',
                        timestamp: new Date(),
                        modelId: modelName,
                    },
                    warnings: [],
                };
            },
            async doStream() {
                throw new Error('doStream not implemented in mock provider');
            },
        };
    };
}
