'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ToolHeader } from '@/components/tool-header';
import {
  Type,
  Copy,
  Check,
  DollarSign,
  Hash,
  RefreshCcw,
} from 'lucide-react';
import { toast } from 'sonner';

// 中文数字字符
const CN_NUM = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
const CN_NUM_SIMPLE = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

// 中文单位
const CN_UNIT = ['', '拾', '佰', '仟'];
const CN_GROUP = ['', '万', '亿', '兆', '京'];

// 金额单位
const CN_MONEY_UNIT = ['元', '角', '分', '厘'];

/**
 * 数字转中文大写金额
 * @param num 金额数字
 * @returns 中文大写金额字符串
 */
function numberToChineseMoney(num: number): string {
  if (num === 0) return '零元整';
  
  // 处理负数
  const isNegative = num < 0;
  num = Math.abs(num);
  
  // 分离整数和小数部分
  const integerPart = Math.floor(num);
  const decimalPart = Math.round((num - integerPart) * 1000); // 精确到厘
  
  let result = '';
  
  // 处理整数部分
  if (integerPart > 0) {
    result += convertIntegerToChinese(integerPart, CN_NUM, CN_UNIT, CN_GROUP) + '元';
  }
  
  // 处理小数部分
  if (decimalPart > 0) {
    const jiao = Math.floor(decimalPart / 100);
    const fen = Math.floor((decimalPart % 100) / 10);
    const li = decimalPart % 10;
    
    if (jiao > 0) result += CN_NUM[jiao] + '角';
    if (fen > 0) result += CN_NUM[fen] + '分';
    if (li > 0) result += CN_NUM[li] + '厘';
  } else if (integerPart > 0) {
    result += '整';
  }
  
  return (isNegative ? '负' : '') + result;
}

/**
 * 数字转普通中文
 * @param num 数字
 * @returns 中文数字字符串
 */
function numberToChinese(num: number): string {
  if (num === 0) return '零';
  
  // 处理负数
  const isNegative = num < 0;
  num = Math.abs(num);
  
  // 检查是否有小数部分
  if (num % 1 !== 0) {
    const integerPart = Math.floor(num);
    const decimalStr = num.toString().split('.')[1] || '';
    
    let result = '';
    if (integerPart > 0) {
      result += convertIntegerToChinese(integerPart, CN_NUM_SIMPLE, CN_UNIT, CN_GROUP);
    } else {
      result = '零';
    }
    
    result += '点';
    for (const char of decimalStr) {
      result += CN_NUM_SIMPLE[parseInt(char)];
    }
    
    return (isNegative ? '负' : '') + result;
  }
  
  return (isNegative ? '负' : '') + convertIntegerToChinese(num, CN_NUM_SIMPLE, CN_UNIT, CN_GROUP);
}

/**
 * 将整数转换为中文（核心算法）
 */
function convertIntegerToChinese(
  num: number,
  numChars: string[],
  unitChars: string[],
  groupChars: string[]
): string {
  if (num === 0) return numChars[0];
  
  let result = '';
  let groupIndex = 0;
  let zeroFlag = false; // 标记前一位是否为零
  
  while (num > 0) {
    const group = num % 10000;
    let groupStr = '';
    let unitIndex = 0;
    let groupZeroFlag = false;
    
    // 处理当前组（万位内的数字）
    let tempGroup = group;
    while (tempGroup > 0) {
      const digit = tempGroup % 10;
      
      if (digit === 0) {
        groupZeroFlag = true;
      } else {
        if (groupZeroFlag || zeroFlag) {
          groupStr = numChars[0] + groupStr;
        }
        groupStr = numChars[digit] + unitChars[unitIndex] + groupStr;
        groupZeroFlag = false;
        zeroFlag = false;
      }
      
      tempGroup = Math.floor(tempGroup / 10);
      unitIndex++;
    }
    
    // 添加组单位（万、亿等）
    if (group > 0) {
      if (groupStr === '' && zeroFlag) {
        // 连续的零
      } else {
        result = groupStr + groupChars[groupIndex] + result;
      }
    }
    
    // 如果当前组全为零，标记零标志
    if (group === 0) {
      zeroFlag = true;
    }
    
    num = Math.floor(num / 10000);
    groupIndex++;
  }
  
  // 处理末尾的零
  result = result.replace(/零+$/, '');
  
  return result || numChars[0];
}

/**
 * 格式化数字显示（添加千分位）
 */
function formatNumber(num: string): string {
  const parts = num.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

export default function NumberToChinesePage() {
  const [mode, setMode] = useState<'money' | 'number'>('money');
  const [inputValue, setInputValue] = useState('');
  const [result, setResult] = useState('');
  const [copied, setCopied] = useState(false);

  // 实时转换
  useEffect(() => {
    if (!inputValue.trim()) {
      setResult('');
      return;
    }

    // 清理输入，只保留数字、小数点和负号
    const cleaned = inputValue.replace(/[^\d.-]/g, '');
    
    // 验证数字格式
    if (!/^-?\d*\.?\d*$/.test(cleaned)) {
      setResult('输入格式错误');
      return;
    }

    const num = parseFloat(cleaned);
    
    if (isNaN(num)) {
      setResult('');
      return;
    }

    // 检查数字范围
    if (Math.abs(num) > Number.MAX_SAFE_INTEGER) {
      setResult('数字超出处理范围');
      return;
    }

    // 根据模式转换
    if (mode === 'money') {
      // 金额模式限制到厘（3位小数）
      const roundedNum = Math.round(num * 1000) / 1000;
      setResult(numberToChineseMoney(roundedNum));
    } else {
      // 普通数字模式
      setResult(numberToChinese(num));
    }
  }, [inputValue, mode]);

  // 复制结果
  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      toast.success('已复制到剪贴板');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('复制失败');
    }
  };

  // 清空
  const handleClear = () => {
    setInputValue('');
    setResult('');
  };

  // 快捷示例
  const examples = [
    { label: '100', value: '100' },
    { label: '1,234.56', value: '1234.56' },
    { label: '1亿', value: '100000000' },
    { label: '负数', value: '-12345.67' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Type} title="数字转中文大写" />

      <main className="container px-4 py-6">
        <div className="mx-auto max-w-2xl space-y-6">
          {/* 模式选择 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">转换模式</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs value={mode} onValueChange={(v) => setMode(v as 'money' | 'number')}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="money" className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    金额大写
                  </TabsTrigger>
                  <TabsTrigger value="number" className="flex items-center gap-2">
                    <Hash className="h-4 w-4" />
                    普通数字
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="money" className="mt-3">
                  <p className="text-sm text-muted-foreground">
                    适用于财务票据、合同金额等场景，支持到厘（3位小数）
                  </p>
                </TabsContent>
                <TabsContent value="number" className="mt-3">
                  <p className="text-sm text-muted-foreground">
                    适用于日常数字读写，使用简体中文数字（一二三）
                  </p>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* 输入区域 */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="number">输入数字</Label>
                  <div className="flex gap-2">
                    {examples.map((ex) => (
                      <Button
                        key={ex.label}
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => setInputValue(ex.value)}
                      >
                        {ex.label}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="relative">
                  <Input
                    id="number"
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={mode === 'money' ? '请输入金额，如：1234.56' : '请输入数字，如：12345'}
                    className="text-lg h-12 pr-20"
                  />
                  {inputValue && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleClear}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8"
                    >
                      <RefreshCcw className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {inputValue && !isNaN(parseFloat(inputValue)) && (
                  <p className="text-sm text-muted-foreground">
                    数字格式：{formatNumber(inputValue)}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 结果区域 */}
          {result && (
            <Card className={result === '输入格式错误' || result === '数字超出处理范围' ? 'border-red-500' : 'border-green-500'}>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={result.includes('错误') || result.includes('超出') ? 'destructive' : 'default'}>
                        转换结果
                      </Badge>
                    </div>
                    <p className="text-2xl font-medium break-all leading-relaxed">
                      {result}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopy}
                    disabled={result.includes('错误') || result.includes('超出')}
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 说明 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">使用说明</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-3">
              {mode === 'money' ? (
                <>
                  <p><strong>金额大写规则：</strong></p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li>数字字符：壹、贰、叁、肆、伍、陆、柒、捌、玖、拾</li>
                    <li>单位：元、角、分、厘</li>
                    <li>整数金额后加"整"字</li>
                    <li>支持负数金额（显示"负"字）</li>
                    <li>精确到厘（小数点后3位）</li>
                  </ul>
                  <p className="mt-3"><strong>示例：</strong></p>
                  <div className="bg-muted p-3 rounded-lg space-y-1">
                    <p>123.45 → 壹佰贰拾叁元肆角伍分</p>
                    <p>1000 → 壹仟元整</p>
                    <p>-123.45 → 负壹佰贰拾叁元肆角伍分</p>
                  </div>
                </>
              ) : (
                <>
                  <p><strong>普通数字规则：</strong></p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li>数字字符：零、一、二、三、四、五、六、七、八、九</li>
                    <li>单位：十、百、千、万、亿、兆、京</li>
                    <li>支持小数（用"点"表示小数点）</li>
                    <li>支持负数（显示"负"字）</li>
                  </ul>
                  <p className="mt-3"><strong>示例：</strong></p>
                  <div className="bg-muted p-3 rounded-lg space-y-1">
                    <p>123 → 一百二十三</p>
                    <p>10000 → 一万</p>
                    <p>123.45 → 一百二十三点四五</p>
                    <p>-123 → 负一百二十三</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
