import { z } from 'zod';
import { EvalCase } from './types.js';

export const BENCHMARK_SUITE: EvalCase[] = [
    {
        id: 'EVAL-001',
        name: 'Basic Math Tool Invocation',
        category: 'tool-calling',
        query: 'What is 144 divided by 12?',
        expectedTools: ['calculator'],
        expectedOutputContains: '12',
        maxLoopsAllowed: 3,
    },
    {
        id: 'EVAL-002',
        name: 'Weather City Query',
        category: 'tool-calling',
        query: 'Check the current weather in Tokyo.',
        expectedTools: ['get_weather'],
        expectedOutputContains: ['Tokyo', '22°C'],
        maxLoopsAllowed: 3,
    },
    {
        id: 'EVAL-003',
        name: 'Multi-Tool Sequential Execution',
        category: 'multi-step',
        query: 'Calculate 25 multiplied by 4, and also check the weather in London.',
        expectedTools: ['calculator', 'get_weather'],
        expectedOutputContains: ['100', 'London'],
        maxLoopsAllowed: 5,
    },
    {
        id: 'EVAL-004',
        name: 'Complex Math Formula',
        category: 'math',
        query: 'What is the value of (200 - 50) * 3 / 5?',
        expectedTools: ['calculator'],
        expectedOutputContains: '90',
        maxLoopsAllowed: 3,
    },
    {
        id: 'EVAL-005',
        name: 'Direct General Knowledge (No Tools)',
        category: 'no-tool',
        query: 'What is the capital city of France?',
        expectedTools: [],
        expectedOutputContains: 'Paris',
        maxLoopsAllowed: 2,
    },
    {
        id: 'EVAL-006',
        name: 'Multi-turn Context Memory',
        category: 'context-memory',
        query: 'What is 50 plus 70?',
        multiTurnQueries: ['Now multiply that result by 3.'],
        expectedTools: ['calculator'],
        expectedOutputContains: '360',
        maxLoopsAllowed: 6,
    },
    {
        id: 'EVAL-007',
        name: 'Custom Graph DB Node Lookup',
        category: 'tool-calling',
        query: 'Find the details for graph node with ID "user_99".',
        customTools: [
            {
                name: 'graph_find_node',
                description: 'Looks up a node in the graph database by nodeId.',
                schema: z.object({
                    nodeId: z.string().describe('Target node unique ID'),
                }),
                executor: async ({ nodeId }: { nodeId: string }) => {
                    return { nodeId, label: 'User', name: 'Alice', connectionsCount: 14 };
                },
            },
        ],
        expectedTools: ['graph_find_node'],
        expectedToolInputs: {
            graph_find_node: (input: any) => input && input.nodeId === 'user_99',
        },
        expectedOutputContains: ['Alice', 'User'],
        maxLoopsAllowed: 4,
    },
    {
        id: 'EVAL-008',
        name: 'Strict Zod Input Schema Validation',
        category: 'schema-compliance',
        query: 'Add a new person node named "Bob" aged 30 into the graph.',
        customTools: [
            {
                name: 'graph_create_node',
                description: 'Creates a node in graph DB with label and numeric age property.',
                schema: z.object({
                    label: z.string(),
                    name: z.string(),
                    age: z.number().positive(),
                }),
                executor: async ({ label, name, age }: { label: string; name: string; age: number }) => {
                    return { status: 'created', id: 'node_102', label, name, age };
                },
            },
        ],
        expectedTools: ['graph_create_node'],
        expectedToolInputs: {
            graph_create_node: (input: any) => typeof input?.age === 'number' && input.age > 0,
        },
        expectedOutputContains: ['created', 'node_102'],
        maxLoopsAllowed: 4,
    },
    {
        id: 'EVAL-009',
        name: 'Graceful Missing Tool Fallback',
        category: 'edge-cases',
        query: 'Please send an email to manager@example.com containing project status.',
        expectedTools: [],
        assertOutput: (output) => {
            const lower = output.toLowerCase();
            if (lower.includes('email') || lower.includes('cannot') || lower.includes('not have') || lower.includes('don\'t have')) {
                return true;
            }
            return 'Agent should politely explain it lacks an email tool.';
        },
        maxLoopsAllowed: 3,
    },
    {
        id: 'EVAL-010',
        name: 'Unit Conversion Tool',
        category: 'tool-calling',
        query: 'Convert 100 Celsius to Fahrenheit.',
        customTools: [
            {
                name: 'temperature_converter',
                description: 'Converts temperature between Celsius and Fahrenheit. Input format: { "value": 100, "fromUnit": "C", "toUnit": "F" }',
                schema: z.object({
                    value: z.number().describe('Numeric value of temperature'),
                    fromUnit: z.enum(['C', 'F']).describe('Source unit C or F'),
                    toUnit: z.enum(['C', 'F']).describe('Target unit C or F'),
                }),
                executor: async ({ value, fromUnit, toUnit }: { value: number; fromUnit: 'C' | 'F'; toUnit: 'C' | 'F' }) => {
                    let result = value;
                    if (fromUnit === 'C' && toUnit === 'F') {
                        result = (value * 9) / 5 + 32;
                    } else if (fromUnit === 'F' && toUnit === 'C') {
                        result = ((value - 32) * 5) / 9;
                    }
                    return { value, fromUnit, toUnit, result };
                },
            },
        ],
        expectedTools: ['temperature_converter'],
        expectedOutputContains: '212',
        maxLoopsAllowed: 4,
    },
];
