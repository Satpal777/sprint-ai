import { z } from 'zod';
import { Agent } from '../sdk/agent.js';
import { IMessage, ITool } from '../sdk/sdk.model.js';
import {
    CategoryMetric,
    EvalCase,
    EvalMetrics,
    EvalReport,
    EvalResult,
    ToolCallInfo,
} from './types.js';

export const DEFAULT_EVAL_TOOLS: ITool[] = [
    {
        name: 'calculator',
        description: 'Evaluates mathematical expressions. Input format: { "expression": "2 + 2" }',
        schema: z.object({
            expression: z.string().describe('The math expression to evaluate, e.g. "12 * 4"'),
        }),
        executor: async ({ expression }: { expression: string }) => {
            const sanitized = expression.replace(/[^0-9+\-*/(). ]/g, '');
            const result = Function(`"use strict"; return (${sanitized})`)();
            return { expression, result };
        },
    },
    {
        name: 'get_weather',
        description: 'Gets current weather for a city. Input format: { "city": "London" }',
        schema: z.object({
            city: z.string().describe('Name of the city'),
        }),
        executor: async ({ city }: { city: string }) => {
            const mockWeatherData: Record<string, string> = {
                London: '15°C, Rainy',
                Tokyo: '22°C, Sunny',
                'New York': '18°C, Cloudy',
                Paris: '20°C, Clear',
            };
            const report = mockWeatherData[city] || '20°C, Clear';
            return { city, report };
        },
    },
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

import { createMockLanguageModelProvider } from './mock-provider.js';

export class EvalRunner {
    private defaultTools: ITool[];
    private modelName: string;
    private interCaseDelayMs: number;
    private useMockProvider: boolean;

    constructor(options?: { defaultTools?: ITool[]; modelName?: string; interCaseDelayMs?: number; useMockProvider?: boolean }) {
        this.defaultTools = options?.defaultTools ?? DEFAULT_EVAL_TOOLS;
        this.modelName = options?.modelName ?? 'gemini-2.5-flash';
        this.useMockProvider = options?.useMockProvider ?? false;
        this.interCaseDelayMs = this.useMockProvider ? 0 : (options?.interCaseDelayMs ?? 12000);
    }

    public async runCase(evalCase: EvalCase): Promise<EvalResult> {
        const toolsToUse = evalCase.customTools
            ? [...this.defaultTools, ...evalCase.customTools]
            : this.defaultTools;

        const maxRetries = this.useMockProvider ? 1 : 3;
        let lastResult: EvalResult | undefined;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            const toolsCalled: ToolCallInfo[] = [];
            let schemaErrorsCount = 0;
            let totalLoops = 0;
            let finalOutput = '';
            let isRateLimited = false;

            const builder = Agent.builder()
                .setModel(this.modelName)
                .setTemperature(0.1)
                .setMaxLoops(evalCase.maxLoopsAllowed ?? 10)
                .addInstructions(evalCase.customInstructions || 'You are a helpful assistant evaluated by an automated benchmark test suite.');

            if (this.useMockProvider) {
                builder.setAiProvider(createMockLanguageModelProvider());
            }

            for (const tool of toolsToUse) {
                builder.addTool(tool);
            }

            builder.setHooks({
                onStep: () => {
                    totalLoops++;
                },
            });

            builder.attachInterceptor((msg: IMessage) => {
                if (msg.role === 'developer' && (msg.content.includes('Zod Schema Validation Error') || msg.content.includes('Zod input validation failed'))) {
                    schemaErrorsCount++;
                }
            });

            const agent = builder.build();

            agent.attachInterceptor((msg: IMessage) => {
                if (msg.role === 'developer') {
                    try {
                        const parsed = JSON.parse(msg.content);
                        if (parsed.functionName) {
                            toolsCalled.push({
                                name: parsed.functionName,
                                input: parsed.input,
                                output: parsed.output,
                                durationMs: 0,
                            });
                        }
                    } catch {
                        // Not JSON
                    }
                }
            });

            const startTime = Date.now();

            try {
                finalOutput = await agent.chat(evalCase.query);

                if (evalCase.multiTurnQueries && evalCase.multiTurnQueries.length > 0) {
                    for (const query of evalCase.multiTurnQueries) {
                        finalOutput = await agent.chat(query);
                    }
                }
            } catch (err: any) {
                const errStr = err?.message || String(err);
                if (errStr.includes('Quota exceeded') || errStr.includes('rate-limits') || errStr.includes('429')) {
                    isRateLimited = true;
                }
                finalOutput = `Error: ${errStr}`;
            }

            const durationMs = Date.now() - startTime;
            const history = agent.getHistory();

            if (isRateLimited && attempt < maxRetries) {
                console.log(`  ⏳ [Rate Limit] Rate limited on case ${evalCase.id}. Retrying in 15 seconds (Attempt ${attempt}/${maxRetries})...`);
                await sleep(15000);
                continue;
            }

            // Evaluate Assertions
            const failureReasons: string[] = [];
            const passedAssertions: string[] = [];
            let totalAssertions = 0;
            let passedAssertionsCount = 0;

            // 1. Tool selection check
            if (evalCase.expectedTools !== undefined) {
                totalAssertions++;
                const actualToolNames = toolsCalled.map((t) => t.name);
                const missingTools = evalCase.expectedTools.filter((t) => !actualToolNames.includes(t));

                if (evalCase.expectedTools.length === 0 && actualToolNames.length > 0) {
                    failureReasons.push(`Expected 0 tools to be called, but agent called: ${actualToolNames.join(', ')}`);
                } else if (missingTools.length > 0) {
                    failureReasons.push(`Missing expected tool calls: [${missingTools.join(', ')}]. Actual called: [${actualToolNames.join(', ')}]`);
                } else {
                    passedAssertions.push(`Correctly invoked expected tools: [${evalCase.expectedTools.join(', ')}]`);
                    passedAssertionsCount++;
                }
            }

            // 2. Expected tool inputs check
            if (evalCase.expectedToolInputs) {
                for (const [toolName, predicate] of Object.entries(evalCase.expectedToolInputs)) {
                    totalAssertions++;
                    const matchingCalls = toolsCalled.filter((t) => t.name === toolName);
                    if (matchingCalls.length === 0) {
                        failureReasons.push(`Cannot check tool input for "${toolName}" - tool was never called.`);
                    } else {
                        const inputValid = matchingCalls.some((call) => predicate(call.input));
                        if (inputValid) {
                            passedAssertions.push(`Tool "${toolName}" received expected valid inputs.`);
                            passedAssertionsCount++;
                        } else {
                            failureReasons.push(`Tool "${toolName}" received invalid inputs: ${JSON.stringify(matchingCalls.map((c) => c.input))}`);
                        }
                    }
                }
            }

            // 3. Expected output substring / regex check
            if (evalCase.expectedOutputContains) {
                const expectedList = Array.isArray(evalCase.expectedOutputContains)
                    ? evalCase.expectedOutputContains
                    : [evalCase.expectedOutputContains];

                for (const expectedText of expectedList) {
                    totalAssertions++;
                    if (finalOutput.toLowerCase().includes(expectedText.toLowerCase())) {
                        passedAssertions.push(`Output contains expected substring: "${expectedText}"`);
                        passedAssertionsCount++;
                    } else {
                        failureReasons.push(`Final output did not contain expected text: "${expectedText}". Received output: "${finalOutput}"`);
                    }
                }
            }

            // 4. Custom assertion predicate
            if (evalCase.assertOutput) {
                totalAssertions++;
                const assertResult = evalCase.assertOutput(finalOutput, history);
                if (assertResult === true) {
                    passedAssertions.push(`Custom assertion function passed.`);
                    passedAssertionsCount++;
                } else {
                    const reason = typeof assertResult === 'string' ? assertResult : 'Custom output assertion failed.';
                    failureReasons.push(reason);
                }
            }

            // 5. Max loops check
            const maxLoops = evalCase.maxLoopsAllowed ?? 8;
            totalAssertions++;
            if (totalLoops <= maxLoops) {
                passedAssertions.push(`Completed within max loop limit (${totalLoops} <= ${maxLoops}).`);
                passedAssertionsCount++;
            } else {
                failureReasons.push(`Exceeded maximum loop count: ${totalLoops} steps taken (limit: ${maxLoops}).`);
            }

            // 6. Schema compliance check
            totalAssertions++;
            if (schemaErrorsCount === 0) {
                passedAssertions.push(`Zero schema validation errors.`);
                passedAssertionsCount++;
            } else {
                failureReasons.push(`Encountered ${schemaErrorsCount} schema validation errors during execution.`);
            }

            const score = totalAssertions > 0 ? passedAssertionsCount / totalAssertions : 1;
            const passed = failureReasons.length === 0;

            lastResult = {
                caseId: evalCase.id,
                caseName: evalCase.name,
                category: evalCase.category,
                passed,
                score: Math.round(score * 100) / 100,
                durationMs,
                totalLoops,
                toolsCalled,
                schemaErrorsCount,
                finalOutput,
                failureReasons,
                passedAssertions,
            };

            break;
        }

        return lastResult!;
    }

    public async runSuite(cases: EvalCase[]): Promise<EvalReport> {
        const results: EvalResult[] = [];

        for (let i = 0; i < cases.length; i++) {
            const evalCase = cases[i];
            console.log(`▶ Running Case [${i + 1}/${cases.length}]: ${evalCase.id} - ${evalCase.name}...`);
            const result = await this.runCase(evalCase);
            results.push(result);
            console.log(`  ${result.passed ? '✅ PASS' : '❌ FAIL'} (Duration: ${result.durationMs}ms, Loops: ${result.totalLoops})\n`);

            if (i < cases.length - 1 && this.interCaseDelayMs > 0) {
                await sleep(this.interCaseDelayMs);
            }
        }

        const totalCases = results.length;
        const passedCases = results.filter((r) => r.passed).length;
        const failedCases = totalCases - passedCases;
        const passRatePercent = Math.round((passedCases / (totalCases || 1)) * 1000) / 10;

        const avgLatencyMs = Math.round(results.reduce((acc, r) => acc + r.durationMs, 0) / (totalCases || 1));
        const avgLoopsPerTask = Math.round((results.reduce((acc, r) => acc + r.totalLoops, 0) / (totalCases || 1)) * 10) / 10;
        const avgToolCallsPerTask = Math.round((results.reduce((acc, r) => acc + r.toolsCalled.length, 0) / (totalCases || 1)) * 10) / 10;

        // Tool Selection Accuracy
        const casesWithExpectedTools = cases.filter((c) => c.expectedTools !== undefined);
        let correctToolSelections = 0;
        for (const c of casesWithExpectedTools) {
            const res = results.find((r) => r.caseId === c.id);
            if (res) {
                const actualTools = res.toolsCalled.map((t) => t.name);
                const expected = c.expectedTools || [];
                const matched = expected.length === 0
                    ? actualTools.length === 0
                    : expected.every((t) => actualTools.includes(t));
                if (matched) correctToolSelections++;
            }
        }
        const toolSelectionAccuracyPercent = casesWithExpectedTools.length > 0
            ? Math.round((correctToolSelections / casesWithExpectedTools.length) * 1000) / 10
            : 100;

        // Schema Compliance Rate
        const casesWithZeroSchemaErrors = results.filter((r) => r.schemaErrorsCount === 0).length;
        const schemaCompliancePercent = Math.round((casesWithZeroSchemaErrors / (totalCases || 1)) * 1000) / 10;

        // Category breakdown
        const categoryMetrics: Record<string, CategoryMetric> = {};
        const categories = Array.from(new Set(results.map((r) => r.category)));

        for (const cat of categories) {
            const catResults = results.filter((r) => r.category === cat);
            const catPassed = catResults.filter((r) => r.passed).length;
            const catTotal = catResults.length;
            const catPassRate = Math.round((catPassed / catTotal) * 1000) / 10;
            const catAvgLatency = Math.round(catResults.reduce((acc, r) => acc + r.durationMs, 0) / catTotal);

            categoryMetrics[cat] = {
                total: catTotal,
                passed: catPassed,
                passRatePercent: catPassRate,
                avgLatencyMs: catAvgLatency,
            };
        }

        const metrics: EvalMetrics = {
            totalCases,
            passedCases,
            failedCases,
            passRatePercent,
            avgLatencyMs,
            avgLoopsPerTask,
            avgToolCallsPerTask,
            toolSelectionAccuracyPercent,
            schemaCompliancePercent,
            categoryMetrics,
        };

        return {
            timestamp: new Date().toISOString(),
            modelName: this.modelName,
            metrics,
            results,
        };
    }
}
