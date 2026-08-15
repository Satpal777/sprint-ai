import fs from 'fs';
import path from 'path';
import { EvalReport, EvalResult } from './types.js';

export class EvalReporter {
    public static printConsoleReport(report: EvalReport): void {
        const m = report.metrics;

        console.log('\n========================================================================');
        console.log('                 📊 AGENT EVALUATION BENCHMARK REPORT                   ');
        console.log('========================================================================');
        console.log(`Timestamp       : ${report.timestamp}`);
        console.log(`Model Evaluated : ${report.modelName}`);
        console.log('------------------------------------------------------------------------');
        console.log(`Total Cases     : ${m.totalCases}`);
        console.log(`Passed Cases    : ${m.passedCases} ✅`);
        console.log(`Failed Cases    : ${m.failedCases} ❌`);
        console.log(`Pass Rate       : ${m.passRatePercent}%`);
        console.log(`Avg Latency     : ${m.avgLatencyMs} ms`);
        console.log(`Avg Loops / Task: ${m.avgLoopsPerTask}`);
        console.log(`Tool Accuracy   : ${m.toolSelectionAccuracyPercent}%`);
        console.log(`Schema Compliance: ${m.schemaCompliancePercent}%`);
        console.log('------------------------------------------------------------------------\n');

        console.log('📋 INDIVIDUAL TEST CASE RESULTS:');
        console.log('-----------------------------------------------------------------------------------------------------------------------------');
        console.log('| ID       | Name                                  | Category          | Status  | Score | Time (ms) | Loops | Tools Called   |');
        console.log('-----------------------------------------------------------------------------------------------------------------------------');

        for (const r of report.results) {
            const statusStr = r.passed ? '✅ PASS' : '❌ FAIL';
            const idPad = r.caseId.padEnd(8);
            const namePad = r.caseName.slice(0, 37).padEnd(37);
            const catPad = r.category.padEnd(17);
            const statusPad = statusStr.padEnd(7);
            const scorePad = String(r.score.toFixed(2)).padEnd(5);
            const timePad = String(r.durationMs).padEnd(9);
            const loopsPad = String(r.totalLoops).padEnd(5);
            const toolsStr = r.toolsCalled.length > 0
                ? r.toolsCalled.map((t) => t.name).join(', ')
                : 'None';
            const toolsPad = toolsStr.slice(0, 14).padEnd(14);

            console.log(`| ${idPad} | ${namePad} | ${catPad} | ${statusPad} | ${scorePad} | ${timePad} | ${loopsPad} | ${toolsPad} |`);

            if (!r.passed && r.failureReasons.length > 0) {
                for (const reason of r.failureReasons) {
                    console.log(`|          └── ⚠️ FAILURE REASON: ${reason}`);
                }
            }
        }
        console.log('-----------------------------------------------------------------------------------------------------------------------------\n');

        console.log('🏷️ CATEGORY BREAKDOWN:');
        for (const [catName, catMetric] of Object.entries(m.categoryMetrics)) {
            console.log(`   - [${catName.toUpperCase()}]: ${catMetric.passed}/${catMetric.total} Passed (${catMetric.passRatePercent}%) | Avg Latency: ${catMetric.avgLatencyMs}ms`);
        }
        console.log('\n========================================================================\n');
    }

    public static saveReportFiles(report: EvalReport, outputDir: string = './evals/reports'): { jsonPath: string; mdPath: string } {
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const jsonPath = path.join(outputDir, 'eval-report.json');
        fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf-8');

        const mdPath = path.join(outputDir, 'eval-report.md');
        const m = report.metrics;

        const markdownContent = `# 📊 Agent Evaluation Benchmark Report

**Timestamp**: \`${report.timestamp}\`  
**Model Evaluated**: \`${report.modelName}\`  

## 📈 Key Executive Metrics

| Metric | Value |
| :--- | :--- |
| **Total Test Cases** | \`${m.totalCases}\` |
| **Passed Cases** | \`${m.passedCases}\` ✅ |
| **Failed Cases** | \`${m.failedCases}\` ❌ |
| **Overall Pass Rate** | **\`${m.passRatePercent}%\`** |
| **Avg Execution Time** | \`${m.avgLatencyMs} ms\` |
| **Avg Loops per Task** | \`${m.avgLoopsPerTask}\` |
| **Tool Selection Accuracy** | \`${m.toolSelectionAccuracyPercent}%\` |
| **Schema Format Compliance** | \`${m.schemaCompliancePercent}%\` |

---

## 🏷️ Category Performance Breakdown

| Category | Passed / Total | Pass Rate | Avg Latency (ms) |
| :--- | :--- | :--- | :--- |
${Object.entries(m.categoryMetrics)
    .map(([cat, metric]) => `| **${cat}** | \`${metric.passed}/${metric.total}\` | \`${metric.passRatePercent}%\` | \`${metric.avgLatencyMs}ms\` |`)
    .join('\n')}

---

## 📋 Detailed Test Case Results

| ID | Case Name | Category | Result | Score | Latency | Loops | Tools Called |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
${report.results
    .map(
        (r) =>
            `| \`${r.caseId}\` | **${r.caseName}** | \`${r.category}\` | ${r.passed ? '✅ PASS' : '❌ FAIL'} | \`${r.score.toFixed(2)}\` | \`${r.durationMs}ms\` | \`${r.totalLoops}\` | \`${r.toolsCalled.map((t) => t.name).join(', ') || 'None'}\` |`
    )
    .join('\n')}

### Failure Diagnostics & Logs

${report.results
    .filter((r) => !r.passed)
    .map(
        (r) => `#### ❌ Case \`${r.caseId}\`: ${r.caseName}
- **Category**: \`${r.category}\`
- **Output Received**: "${r.finalOutput}"
- **Failure Reasons**:
${r.failureReasons.map((f) => `  - ⚠️ ${f}`).join('\n')}
`
    )
    .join('\n\n') || '_No test failures recorded. All evaluation cases passed!_'}
`;

        fs.writeFileSync(mdPath, markdownContent, 'utf-8');

        return { jsonPath, mdPath };
    }
}
