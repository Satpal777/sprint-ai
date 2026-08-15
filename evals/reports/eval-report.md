# 📊 Agent Evaluation Benchmark Report

**Timestamp**: `2026-08-15T18:27:07.793Z`  
**Model Evaluated**: `mock-gemini-model`  

## 📈 Key Executive Metrics

| Metric | Value |
| :--- | :--- |
| **Total Test Cases** | `10` |
| **Passed Cases** | `10` ✅ |
| **Failed Cases** | `0` ❌ |
| **Overall Pass Rate** | **`100%`** |
| **Avg Execution Time** | `7 ms` |
| **Avg Loops per Task** | `2.1` |
| **Tool Selection Accuracy** | `100%` |
| **Schema Format Compliance** | `100%` |

---

## 🏷️ Category Performance Breakdown

| Category | Passed / Total | Pass Rate | Avg Latency (ms) |
| :--- | :--- | :--- | :--- |
| **tool-calling** | `4/4` | `100%` | `12ms` |
| **multi-step** | `1/1` | `100%` | `4ms` |
| **math** | `1/1` | `100%` | `4ms` |
| **no-tool** | `1/1` | `100%` | `2ms` |
| **context-memory** | `1/1` | `100%` | `10ms` |
| **schema-compliance** | `1/1` | `100%` | `3ms` |
| **edge-cases** | `1/1` | `100%` | `1ms` |

---

## 📋 Detailed Test Case Results

| ID | Case Name | Category | Result | Score | Latency | Loops | Tools Called |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `EVAL-001` | **Basic Math Tool Invocation** | `tool-calling` | ✅ PASS | `1.00` | `38ms` | `2` | `calculator` |
| `EVAL-002` | **Weather City Query** | `tool-calling` | ✅ PASS | `1.00` | `2ms` | `2` | `get_weather` |
| `EVAL-003` | **Multi-Tool Sequential Execution** | `multi-step` | ✅ PASS | `1.00` | `4ms` | `3` | `calculator, get_weather` |
| `EVAL-004` | **Complex Math Formula** | `math` | ✅ PASS | `1.00` | `4ms` | `2` | `calculator` |
| `EVAL-005` | **Direct General Knowledge (No Tools)** | `no-tool` | ✅ PASS | `1.00` | `2ms` | `1` | `None` |
| `EVAL-006` | **Multi-turn Context Memory** | `context-memory` | ✅ PASS | `1.00` | `10ms` | `4` | `calculator, calculator` |
| `EVAL-007` | **Custom Graph DB Node Lookup** | `tool-calling` | ✅ PASS | `1.00` | `5ms` | `2` | `graph_find_node` |
| `EVAL-008` | **Strict Zod Input Schema Validation** | `schema-compliance` | ✅ PASS | `1.00` | `3ms` | `2` | `graph_create_node` |
| `EVAL-009` | **Graceful Missing Tool Fallback** | `edge-cases` | ✅ PASS | `1.00` | `1ms` | `1` | `None` |
| `EVAL-010` | **Unit Conversion Tool** | `tool-calling` | ✅ PASS | `1.00` | `4ms` | `2` | `temperature_converter` |

### Failure Diagnostics & Logs

_No test failures recorded. All evaluation cases passed!_
