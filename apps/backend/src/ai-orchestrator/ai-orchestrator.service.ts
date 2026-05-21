import { Injectable } from '@nestjs/common';
import { LatencyLoggerService } from '../latency/latency-logger.service';
import { LatencyTracker } from '../latency/latency-tracker';
import { ToolExecutorService, ToolCall, ToolResult } from './tool-executor.service';

interface LlmResponse {
  tool_calls: ToolCall[];
  reasoning: string;
  response: string;
}

@Injectable()
export class AiOrchestratorService {
  constructor(
    private readonly toolExecutor: ToolExecutorService,
    private readonly latencyLogger: LatencyLoggerService,
  ) {}

  async orchestrate(userMessage: string, context: any): Promise<any> {
    const tracker = new LatencyTracker({
      sessionId: context?.sessionId,
      seq: context?.seq,
      requestId: context?.requestId,
    });
    // 1. Call OpenAI (or other LLM) with function/tool calling enabled
    // 2. Parse LLM response for tool_calls (structured JSON)
    // 3. Execute tools in order, collect results
    // 4. Call LLM again with tool results for final conversational response
    // 5. Return structured response

    // --- Step 1: LLM intent detection & tool selection ---
    tracker.start('llm_reasoning');
    const llmResponse: LlmResponse = await this.callLlmForToolSelection(userMessage, context);
    this.latencyLogger.log(tracker.end('llm_reasoning', { phase: 'tool_selection' }));
    const toolResults: ToolResult[] = [];

    // --- Step 2: Tool execution pipeline ---
    for (const call of llmResponse.tool_calls) {
      tracker.start('database');
      const result = await this.toolExecutor.execute(call);
      this.latencyLogger.log(
        tracker.end('database', {
          tool: call.tool,
        }),
      );
      toolResults.push(result);
    }

    // --- Step 3: LLM for final conversational response ---
    tracker.start('llm_reasoning');
    const finalResponse = await this.callLlmForFinalResponse(userMessage, context, toolResults, llmResponse.reasoning);
    this.latencyLogger.log(tracker.end('llm_reasoning', { phase: 'final_response' }));
    this.latencyLogger.log(tracker.total());

    return {
      reasoning: llmResponse.reasoning,
      tool_calls: llmResponse.tool_calls,
      tool_results: toolResults,
      response: finalResponse,
      latency: tracker.summary(),
    };
  }

  // --- Simulated LLM function/tool calling (replace with OpenAI SDK integration) ---
  private async callLlmForToolSelection(userMessage: string, context: any): Promise<LlmResponse> {
    // TODO: Replace with OpenAI function calling API
    // Should return: { tool_calls: ToolCall[], reasoning: string, response: string }
    throw new Error('LLM integration required');
  }

  private async callLlmForFinalResponse(
    userMessage: string,
    context: any,
    toolResults: ToolResult[],
    reasoning: string,
  ): Promise<string> {
    // TODO: Replace with OpenAI completion using tool results
    throw new Error('LLM integration required');
  }

  // Legacy route for backward compatibility
  async routeToService(task: any) {
    return this.orchestrate(task.userMessage, task.context || {});
  }
}
