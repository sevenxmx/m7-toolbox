/**
 * Edge TTS - 微软Edge浏览器文本转语音
 * 完全免费，无需API Key
 * 使用 node-edge-tts 命令行工具
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import { tmpdir } from 'os';
import { join } from 'path';
import { readFile, unlink } from 'fs/promises';

const execAsync = promisify(exec);

export interface Voice {
  name: string;
  shortName: string;
  gender: 'Male' | 'Female';
  locale: string;
  language: string;
}

// 常用中文语音列表
export const CHINESE_VOICES: Voice[] = [
  { name: 'Microsoft 云希 Online (Natural)', shortName: 'zh-CN-YunxiNeural', gender: 'Male', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓伊 Online (Natural)', shortName: 'zh-CN-XiaoyiNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 云扬 Online (Natural)', shortName: 'zh-CN-YunyangNeural', gender: 'Male', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓晓 Online (Natural)', shortName: 'zh-CN-XiaoxiaoNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓睿 Online (Natural)', shortName: 'zh-CN-XiaoruiNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓悠 Online (Natural)', shortName: 'zh-CN-XiaoyouNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话，儿童)' },
  { name: 'Microsoft 晓墨 Online (Natural)', shortName: 'zh-CN-XiaomoNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓秋 Online (Natural)', shortName: 'zh-CN-XiaoqiuNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓双 Online (Natural)', shortName: 'zh-CN-XiaoshuangNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话，儿童)' },
  { name: 'Microsoft 云健 Online (Natural)', shortName: 'zh-CN-YunjianNeural', gender: 'Male', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓妍 Online (Natural)', shortName: 'zh-CN-XiaoyanNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓涵 Online (Natural)', shortName: 'zh-CN-XiaohanNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓梦 Online (Natural)', shortName: 'zh-CN-XiaomengNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 云野 Online (Natural)', shortName: 'zh-CN-YunyeNeural', gender: 'Male', locale: 'zh-CN', language: '中文(普通话)' },
  { name: 'Microsoft 晓甄 Online (Natural)', shortName: 'zh-CN-XiaozhenNeural', gender: 'Female', locale: 'zh-CN', language: '中文(普通话)' },
  // 粤语
  { name: 'Microsoft 晓曼 Online (Natural)', shortName: 'zh-HK-XiaomanNeural', gender: 'Female', locale: 'zh-HK', language: '中文(粤语)' },
  { name: 'Microsoft 云龙 Online (Natural)', shortName: 'zh-HK-YunlongNeural', gender: 'Male', locale: 'zh-HK', language: '中文(粤语)' },
  // 台湾国语
  { name: 'Microsoft 晓臻 Online (Natural)', shortName: 'zh-TW-XiaozhenNeural', gender: 'Female', locale: 'zh-TW', language: '中文(台湾)' },
  { name: 'Microsoft 云哲 Online (Natural)', shortName: 'zh-TW-YunzheNeural', gender: 'Male', locale: 'zh-TW', language: '中文(台湾)' },
];

// 常用英文语音
export const ENGLISH_VOICES: Voice[] = [
  { name: 'Microsoft Jenny Online (Natural)', shortName: 'en-US-JennyNeural', gender: 'Female', locale: 'en-US', language: 'English (US)' },
  { name: 'Microsoft Guy Online (Natural)', shortName: 'en-US-GuyNeural', gender: 'Male', locale: 'en-US', language: 'English (US)' },
  { name: 'Microsoft Aria Online (Natural)', shortName: 'en-US-AriaNeural', gender: 'Female', locale: 'en-US', language: 'English (US)' },
  { name: 'Microsoft Davis Online (Natural)', shortName: 'en-US-DavisNeural', gender: 'Male', locale: 'en-US', language: 'English (US)' },
  { name: 'Microsoft Amber Online (Natural)', shortName: 'en-GB-AmberNeural', gender: 'Female', locale: 'en-GB', language: 'English (UK)' },
  { name: 'Microsoft Ryan Online (Natural)', shortName: 'en-GB-RyanNeural', gender: 'Male', locale: 'en-GB', language: 'English (UK)' },
];

// 所有语音
export const ALL_VOICES: Voice[] = [...CHINESE_VOICES, ...ENGLISH_VOICES];

/**
 * 使用 Edge TTS 合成语音（通过命令行工具）
 */
export async function synthesizeSpeech(
  text: string,
  voice: string = 'zh-CN-XiaoxiaoNeural',
  options: {
    rate?: string;
    pitch?: string;
  } = {}
): Promise<Buffer> {
  const { rate = '+0%', pitch = '+0%' } = options;
  
  // 创建临时文件路径
  const tempFile = join(tmpdir(), `tts-${Date.now()}.mp3`);
  
  try {
    // 转义文本中的特殊字符（用于命令行）
    const escapedText = text.replace(/'/g, "'\"'\"'");
    
    // 构建命令
    const command = `npx node-edge-tts -t '${escapedText}' -f '${tempFile}' -v ${voice} -r ${rate} --pitch ${pitch} --timeout 60000`;
    
    // 执行命令
    await execAsync(command, {
      timeout: 120000, // 2分钟超时
      maxBuffer: 1024 * 1024 * 10, // 10MB buffer
    });
    
    // 读取音频数据
    const audioBuffer = await readFile(tempFile);
    
    return audioBuffer;
  } catch (error) {
    // 提供更友好的错误信息
    if (error instanceof Error) {
      if (error.message.includes('Timed out') || error.message.includes('ETIMEDOUT')) {
        throw new Error('语音合成超时，请稍后重试');
      }
      throw new Error(`语音合成失败: ${error.message}`);
    }
    throw new Error('语音合成失败，请稍后重试');
  } finally {
    // 清理临时文件
    try {
      await unlink(tempFile);
    } catch {
      // 忽略删除错误
    }
  }
}
