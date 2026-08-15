import os from 'node:os';
import { z } from 'zod';
import { ITool } from '../sdk/sdk.model.js';
import { createWeatherTool } from '../tools/weather.js';

export const calculatorTool: ITool = {
    name: 'calculator',
    description: 'Evaluates mathematical expressions safely. Input format: { "expression": "25 * 4" }',
    schema: z.object({
        expression: z.string().describe('The math expression to evaluate, e.g. "12 * 4 + 10"'),
    }),
    executor: async ({ expression }: { expression: string }) => {
        const sanitized = expression.replace(/[^0-9+\-*/(). ]/g, '');
        const result = Function(`"use strict"; return (${sanitized})`)();
        return { expression, result };
    },
};

export const timeTool: ITool = {
    name: 'time_tool',
    description: 'Gets current date, time, and system timezone information.',
    schema: z.object({}),
    executor: async () => {
        const now = new Date();
        return {
            date: now.toISOString().split('T')[0],
            time: now.toTimeString(),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            timestamp: now.getTime(),
        };
    },
};

export const systemInfoTool: ITool = {
    name: 'system_info',
    description: 'Gets current system platform, architecture, memory, and Node.js version.',
    schema: z.object({}),
    executor: async () => {
        return {
            platform: os.platform(),
            arch: os.arch(),
            cpus: os.cpus().length,
            totalMemoryMB: Math.round(os.totalmem() / (1024 * 1024)),
            freeMemoryMB: Math.round(os.freemem() / (1024 * 1024)),
            nodeVersion: process.version,
        };
    },
};

export const weatherTool = createWeatherTool();

export const AVAILABLE_BUILTIN_TOOLS: Record<string, ITool> = {
    calculator: calculatorTool,
    get_weather: weatherTool,
    time_tool: timeTool,
    system_info: systemInfoTool,
};
