import { IMessage, ITool } from '../sdk/sdk.model.js';

export type EvalCategory =
    | 'tool-calling'
    | 'math'
    | 'context-memory'
    | 'schema-compliance'
    | 'no-tool'
    | 'edge-cases'
    | 'multi-step';

export interface ToolCallInfo {
    name: string;
    input: unknown;
    output: unknown;
    durationMs: number;
}

export interface EvalCase {
    id: string;
    name: string;
    description?: string;
    category: EvalCategory;
    query: string;
    multiTurnQueries?: string[];
    expectedTools?: string[];
    expectedToolInputs?: Record<string, (input: any) => boolean>;
    expectedOutputContains?: string | string[];
    assertOutput?: (output: string, history: IMessage[]) => boolean | string;
    maxLoopsAllowed?: number;
    customTools?: ITool[];
    customInstructions?: string;
}

export interface EvalResult {
    caseId: string;
    caseName: string;
    category: EvalCategory;
    passed: boolean;
    score: number;
    durationMs: number;
    totalLoops: number;
    toolsCalled: ToolCallInfo[];
    schemaErrorsCount: number;
    finalOutput: string;
    failureReasons: string[];
    passedAssertions: string[];
}

export interface CategoryMetric {
    total: number;
    passed: number;
    passRatePercent: number;
    avgLatencyMs: number;
}

export interface EvalMetrics {
    totalCases: number;
    passedCases: number;
    failedCases: number;
    passRatePercent: number;
    avgLatencyMs: number;
    avgLoopsPerTask: number;
    avgToolCallsPerTask: number;
    toolSelectionAccuracyPercent: number;
    schemaCompliancePercent: number;
    categoryMetrics: Record<string, CategoryMetric>;
}

export interface EvalReport {
    timestamp: string;
    modelName: string;
    metrics: EvalMetrics;
    results: EvalResult[];
}
