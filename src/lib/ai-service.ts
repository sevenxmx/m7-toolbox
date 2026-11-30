/**
 * AI 服务统一接口
 * 所有 AI Provider 必须实现此接口
 */
export interface AIProvider {
  name: string;
  generateText(prompt: string): Promise<any>;
  checkQuota(): Promise<boolean>;
}
