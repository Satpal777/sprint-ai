import 'dotenv/config';
import { BENCHMARK_SUITE } from './benchmark.js';
import { EvalReporter } from './reporters.js';
import { EvalRunner } from './runner.js';

async function main() {
    const isMock = process.argv.includes('--mock') || process.argv.includes('-m');
    const modeName = isMock ? 'OFFLINE MOCK' : 'LIVE GEMINI API';

    console.log(`🚀 Starting Agent Evaluation Benchmark Suite [Mode: ${modeName}]...\n`);
    console.log(`Running ${BENCHMARK_SUITE.length} test cases across categories: tool-calling, math, multi-step, context-memory, schema-compliance, edge-cases...\n`);

    const runner = new EvalRunner({
        modelName: isMock ? 'mock-gemini-model' : 'gemini-2.5-flash',
        useMockProvider: isMock,
    });

    const report = await runner.runSuite(BENCHMARK_SUITE);

    EvalReporter.printConsoleReport(report);

    const savedFiles = EvalReporter.saveReportFiles(report, './evals/reports');
    console.log(`📁 Report files saved:`);
    console.log(`   - JSON Report: ${savedFiles.jsonPath}`);
    console.log(`   - Markdown Report: ${savedFiles.mdPath}\n`);

    if (report.metrics.failedCases > 0) {
        process.exitCode = 1;
    }
}

main().catch((err) => {
    console.error('❌ Error executing evaluation benchmark suite:', err);
    process.exit(1);
});
