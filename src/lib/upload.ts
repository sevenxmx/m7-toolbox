// 图片上传：带 60 秒超时 + 失败自动重传 1 次
// 背景：浏览器到服务器的连接偶尔会被掐断，fetch 不设超时会一直卡住、
// 按钮一直灰着，也不报错；这次把超时、重传、报错都补上。

export interface UploadResult {
  url: string;
}

const UPLOAD_TIMEOUT_MS = 60000;

export async function uploadImage(file: File): Promise<UploadResult> {
  let lastError = new Error('上传失败');
  let retried = false;
  for (let attempt = 0; attempt <= 1; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timer);
      const result = await response.json();
      if (result.success && result.data?.url) {
        return { url: result.data.url };
      }
      // 服务器明确拒绝（如格式不对），不再重试
      throw Object.assign(new Error(result.error || '服务器拒绝了这次上传'), { noRetry: true });
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && (err as { noRetry?: boolean }).noRetry) {
        throw err;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        lastError = new Error('上传超时（60 秒没回音）');
      } else if (err instanceof TypeError || err instanceof SyntaxError) {
        // 连接被掐断、回包丢了，都属于这一类
        lastError = new Error('网络断开了');
      } else if (err instanceof Error) {
        lastError = err;
      } else {
        lastError = new Error('上传失败');
      }
      if (attempt === 0) {
        retried = true;
        continue;
      }
    }
  }
  throw new Error(retried ? `${lastError.message}，已重传 1 次` : lastError.message);
}
