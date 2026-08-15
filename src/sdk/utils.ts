import { AgentStep, AgentStepSchema, MessageRole } from './sdk.model.js';

export type ParseResult =
    | { success: true; data: AgentStep }
    | { success: false; error: string };

export function safeParseJSON(rawText: string): ParseResult {
    if (!rawText) return { success: false, error: 'Output is empty.' };

    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    const jsonString = cleaned.match(/\{[\s\S]*\}/)?.[0] ?? cleaned;

    try {
        const jsonObj = JSON.parse(jsonString);
        const validation = AgentStepSchema.safeParse(jsonObj);
        if (validation.success) {
            return { success: true, data: validation.data };
        }
        const issues = validation.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`).join('; ');
        return { success: false, error: `JSON schema mismatch: ${issues}` };
    } catch {
        return { success: false, error: 'Output is not valid JSON.' };
    }
}

export function describeZodSchema(schema: unknown): string | undefined {
    if (schema && typeof schema === 'object' && 'shape' in schema) {
        const shape = (schema as { shape: Record<string, unknown> }).shape;
        const fields = Object.entries(shape).map(([key, val]) => {
            const field = val as Record<string, unknown>;
            const def = (field?._def as Record<string, unknown>) ?? {};
            const typeName = (def.typeName as string)?.replace('Zod', '').toLowerCase() || 'unknown';
            const desc = (field.description || def.description) as string | undefined;
            return `"${key}": ${typeName}${desc ? ` (${desc})` : ''}`;
        });
        return `{ ${fields.join(', ')} }`;
    }
    return undefined;
}

export function toModelRole(role: MessageRole): 'user' | 'assistant' {
    return role === 'developer' || role === 'system' ? 'user' : (role as 'user' | 'assistant');
}
