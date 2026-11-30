'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToolHeader } from '@/components/tool-header';
import {
  Calculator,
  Copy,
  Check,
  ArrowRightLeft,
  Ruler,
  Scale,
  Square,
  Droplets,
  Thermometer,
  Clock,
  Gauge,
  HardDrive,
  GaugeCircle,
  Flame,
  Zap as ZapIcon,
} from 'lucide-react';
import { toast } from 'sonner';

// 单位分类配置
const CATEGORIES = [
  { id: 'length', name: '长度', icon: Ruler },
  { id: 'weight', name: '重量', icon: Scale },
  { id: 'area', name: '面积', icon: Square },
  { id: 'volume', name: '体积', icon: Droplets },
  { id: 'temperature', name: '温度', icon: Thermometer },
  { id: 'time', name: '时间', icon: Clock },
  { id: 'speed', name: '速度', icon: Gauge },
  { id: 'data', name: '数据存储', icon: HardDrive },
  { id: 'pressure', name: '压力', icon: GaugeCircle },
  { id: 'energy', name: '热量', icon: Flame },
  { id: 'power', name: '功率', icon: ZapIcon },
];

// 各分类的单位定义
const UNITS: Record<string, { name: string; symbol: string; toBase: (v: number) => number; fromBase: (v: number) => number }[]> = {
  length: [
    { name: '米', symbol: 'm', toBase: (v) => v, fromBase: (v) => v },
    { name: '千米', symbol: 'km', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { name: '厘米', symbol: 'cm', toBase: (v) => v / 100, fromBase: (v) => v * 100 },
    { name: '毫米', symbol: 'mm', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { name: '微米', symbol: 'μm', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
    { name: '纳米', symbol: 'nm', toBase: (v) => v / 1e9, fromBase: (v) => v * 1e9 },
    { name: '英寸', symbol: 'in', toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
    { name: '英尺', symbol: 'ft', toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
    { name: '码', symbol: 'yd', toBase: (v) => v * 0.9144, fromBase: (v) => v / 0.9144 },
    { name: '英里', symbol: 'mi', toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
    { name: '海里', symbol: 'nmi', toBase: (v) => v * 1852, fromBase: (v) => v / 1852 },
    { name: '里', symbol: '里', toBase: (v) => v * 500, fromBase: (v) => v / 500 },
    { name: '丈', symbol: '丈', toBase: (v) => v * 3.3333, fromBase: (v) => v / 3.3333 },
    { name: '尺', symbol: '尺', toBase: (v) => v * 0.3333, fromBase: (v) => v / 0.3333 },
  ],
  weight: [
    { name: '克', symbol: 'g', toBase: (v) => v, fromBase: (v) => v },
    { name: '千克', symbol: 'kg', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { name: '吨', symbol: 't', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
    { name: '毫克', symbol: 'mg', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { name: '微克', symbol: 'μg', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
    { name: '盎司', symbol: 'oz', toBase: (v) => v * 28.3495, fromBase: (v) => v / 28.3495 },
    { name: '磅', symbol: 'lb', toBase: (v) => v * 453.592, fromBase: (v) => v / 453.592 },
    { name: '斤', symbol: '斤', toBase: (v) => v * 500, fromBase: (v) => v / 500 },
    { name: '两', symbol: '两', toBase: (v) => v * 50, fromBase: (v) => v / 50 },
    { name: '钱', symbol: '钱', toBase: (v) => v * 5, fromBase: (v) => v / 5 },
  ],
  area: [
    { name: '平方米', symbol: 'm²', toBase: (v) => v, fromBase: (v) => v },
    { name: '平方千米', symbol: 'km²', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
    { name: '公顷', symbol: 'ha', toBase: (v) => v * 10000, fromBase: (v) => v / 10000 },
    { name: '公亩', symbol: 'a', toBase: (v) => v * 100, fromBase: (v) => v / 100 },
    { name: '平方厘米', symbol: 'cm²', toBase: (v) => v / 1e4, fromBase: (v) => v * 1e4 },
    { name: '平方毫米', symbol: 'mm²', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
    { name: '亩', symbol: '亩', toBase: (v) => v * 666.667, fromBase: (v) => v / 666.667 },
    { name: '平方英尺', symbol: 'ft²', toBase: (v) => v * 0.092903, fromBase: (v) => v / 0.092903 },
    { name: '平方英寸', symbol: 'in²', toBase: (v) => v * 0.00064516, fromBase: (v) => v / 0.00064516 },
    { name: '英亩', symbol: 'ac', toBase: (v) => v * 4046.86, fromBase: (v) => v / 4046.86 },
  ],
  volume: [
    { name: '升', symbol: 'L', toBase: (v) => v, fromBase: (v) => v },
    { name: '毫升', symbol: 'mL', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { name: '立方米', symbol: 'm³', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { name: '立方厘米', symbol: 'cm³', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { name: '立方毫米', symbol: 'mm³', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
    { name: '加仑(美)', symbol: 'gal', toBase: (v) => v * 3.78541, fromBase: (v) => v / 3.78541 },
    { name: '夸脱(美)', symbol: 'qt', toBase: (v) => v * 0.946353, fromBase: (v) => v / 0.946353 },
    { name: '品脱(美)', symbol: 'pt', toBase: (v) => v * 0.473176, fromBase: (v) => v / 0.473176 },
    { name: '液盎司(美)', symbol: 'fl oz', toBase: (v) => v * 0.0295735, fromBase: (v) => v / 0.0295735 },
    { name: '桶(石油)', symbol: 'bbl', toBase: (v) => v * 158.987, fromBase: (v) => v / 158.987 },
  ],
  temperature: [
    { name: '摄氏度', symbol: '°C', toBase: (v) => v, fromBase: (v) => v },
    { name: '华氏度', symbol: '°F', toBase: (v) => (v - 32) * 5/9, fromBase: (v) => v * 9/5 + 32 },
    { name: '开尔文', symbol: 'K', toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    { name: '兰氏度', symbol: '°R', toBase: (v) => (v - 491.67) * 5/9, fromBase: (v) => v * 9/5 + 491.67 },
  ],
  time: [
    { name: '秒', symbol: 's', toBase: (v) => v, fromBase: (v) => v },
    { name: '毫秒', symbol: 'ms', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { name: '微秒', symbol: 'μs', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
    { name: '分钟', symbol: 'min', toBase: (v) => v * 60, fromBase: (v) => v / 60 },
    { name: '小时', symbol: 'h', toBase: (v) => v * 3600, fromBase: (v) => v / 3600 },
    { name: '天', symbol: 'd', toBase: (v) => v * 86400, fromBase: (v) => v / 86400 },
    { name: '周', symbol: 'wk', toBase: (v) => v * 604800, fromBase: (v) => v / 604800 },
    { name: '月(30天)', symbol: 'mo', toBase: (v) => v * 2592000, fromBase: (v) => v / 2592000 },
    { name: '年(365天)', symbol: 'yr', toBase: (v) => v * 31536000, fromBase: (v) => v / 31536000 },
  ],
  speed: [
    { name: '米/秒', symbol: 'm/s', toBase: (v) => v, fromBase: (v) => v },
    { name: '千米/时', symbol: 'km/h', toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
    { name: '英里/时', symbol: 'mph', toBase: (v) => v * 0.44704, fromBase: (v) => v / 0.44704 },
    { name: '节', symbol: 'kn', toBase: (v) => v * 0.514444, fromBase: (v) => v / 0.514444 },
    { name: '马赫', symbol: 'Ma', toBase: (v) => v * 340.29, fromBase: (v) => v / 340.29 },
    { name: '光速', symbol: 'c', toBase: (v) => v * 299792458, fromBase: (v) => v / 299792458 },
  ],
  data: [
    { name: '字节', symbol: 'B', toBase: (v) => v, fromBase: (v) => v },
    { name: '千字节', symbol: 'KB', toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
    { name: '兆字节', symbol: 'MB', toBase: (v) => v * 1024 * 1024, fromBase: (v) => v / (1024 * 1024) },
    { name: '吉字节', symbol: 'GB', toBase: (v) => v * 1024 * 1024 * 1024, fromBase: (v) => v / (1024 * 1024 * 1024) },
    { name: '太字节', symbol: 'TB', toBase: (v) => v * 1024 * 1024 * 1024 * 1024, fromBase: (v) => v / (1024 * 1024 * 1024 * 1024) },
    { name: '拍字节', symbol: 'PB', toBase: (v) => v * Math.pow(1024, 5), fromBase: (v) => v / Math.pow(1024, 5) },
    { name: '比特', symbol: 'bit', toBase: (v) => v / 8, fromBase: (v) => v * 8 },
    { name: '千比特', symbol: 'Kb', toBase: (v) => v * 128, fromBase: (v) => v / 128 },
    { name: '兆比特', symbol: 'Mb', toBase: (v) => v * 128 * 1024, fromBase: (v) => v / (128 * 1024) },
    { name: '吉比特', symbol: 'Gb', toBase: (v) => v * 128 * 1024 * 1024, fromBase: (v) => v / (128 * 1024 * 1024) },
  ],
  pressure: [
    // 基准单位：帕斯卡(Pa)
    { name: '帕斯卡', symbol: 'Pa', toBase: (v) => v, fromBase: (v) => v },
    { name: '千帕', symbol: 'kPa', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { name: '兆帕', symbol: 'MPa', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
    { name: '吉帕', symbol: 'GPa', toBase: (v) => v * 1e9, fromBase: (v) => v / 1e9 },
    { name: '巴', symbol: 'bar', toBase: (v) => v * 100000, fromBase: (v) => v / 100000 },
    { name: '毫巴', symbol: 'mbar', toBase: (v) => v * 100, fromBase: (v) => v / 100 },
    { name: '标准大气压', symbol: 'atm', toBase: (v) => v * 101325, fromBase: (v) => v / 101325 },
    { name: '工程大气压', symbol: 'at', toBase: (v) => v * 98066.5, fromBase: (v) => v / 98066.5 },
    { name: '毫米汞柱', symbol: 'mmHg', toBase: (v) => v * 133.322, fromBase: (v) => v / 133.322 },
    { name: '厘米汞柱', symbol: 'cmHg', toBase: (v) => v * 1333.22, fromBase: (v) => v / 1333.22 },
    { name: '毫米水柱', symbol: 'mmH2O', toBase: (v) => v * 9.80665, fromBase: (v) => v / 9.80665 },
    { name: '厘米水柱', symbol: 'cmH2O', toBase: (v) => v * 98.0665, fromBase: (v) => v / 98.0665 },
    { name: '英寸汞柱', symbol: 'inHg', toBase: (v) => v * 3386.39, fromBase: (v) => v / 3386.39 },
    { name: '磅/平方英寸', symbol: 'psi', toBase: (v) => v * 6894.76, fromBase: (v) => v / 6894.76 },
    { name: '千磅/平方英寸', symbol: 'ksi', toBase: (v) => v * 6894760, fromBase: (v) => v / 6894760 },
    { name: '托', symbol: 'Torr', toBase: (v) => v * 133.322, fromBase: (v) => v / 133.322 },
  ],
  energy: [
    // 基准单位：焦耳(J)
    { name: '焦耳', symbol: 'J', toBase: (v) => v, fromBase: (v) => v },
    { name: '千焦', symbol: 'kJ', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { name: '兆焦', symbol: 'MJ', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
    { name: '吉焦', symbol: 'GJ', toBase: (v) => v * 1e9, fromBase: (v) => v / 1e9 },
    { name: '卡路里', symbol: 'cal', toBase: (v) => v * 4.184, fromBase: (v) => v / 4.184 },
    { name: '千卡(大卡)', symbol: 'kcal', toBase: (v) => v * 4184, fromBase: (v) => v / 4184 },
    { name: '英热单位', symbol: 'BTU', toBase: (v) => v * 1055.06, fromBase: (v) => v / 1055.06 },
    { name: '千英热单位', symbol: 'kBTU', toBase: (v) => v * 1055060, fromBase: (v) => v / 1055060 },
    { name: '英热单位(国际)', symbol: 'BTU(IT)', toBase: (v) => v * 1055.06, fromBase: (v) => v / 1055.06 },
    { name: '英热单位(热化学)', symbol: 'BTU(th)', toBase: (v) => v * 1054.35, fromBase: (v) => v / 1054.35 },
    { name: '电子伏特', symbol: 'eV', toBase: (v) => v * 1.602e-19, fromBase: (v) => v / 1.602e-19 },
    { name: '千电子伏特', symbol: 'keV', toBase: (v) => v * 1.602e-16, fromBase: (v) => v / 1.602e-16 },
    { name: '兆电子伏特', symbol: 'MeV', toBase: (v) => v * 1.602e-13, fromBase: (v) => v / 1.602e-13 },
    { name: '瓦时', symbol: 'Wh', toBase: (v) => v * 3600, fromBase: (v) => v / 3600 },
    { name: '千瓦时(度)', symbol: 'kWh', toBase: (v) => v * 3.6e6, fromBase: (v) => v / 3.6e6 },
    { name: '兆瓦时', symbol: 'MWh', toBase: (v) => v * 3.6e9, fromBase: (v) => v / 3.6e9 },
    { name: '英尺磅力', symbol: 'ft·lbf', toBase: (v) => v * 1.35582, fromBase: (v) => v / 1.35582 },
    { name: '尔格', symbol: 'erg', toBase: (v) => v * 1e-7, fromBase: (v) => v / 1e-7 },
  ],
  power: [
    // 基准单位：瓦特(W)
    { name: '瓦特', symbol: 'W', toBase: (v) => v, fromBase: (v) => v },
    { name: '千瓦', symbol: 'kW', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { name: '兆瓦', symbol: 'MW', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
    { name: '吉瓦', symbol: 'GW', toBase: (v) => v * 1e9, fromBase: (v) => v / 1e9 },
    { name: '毫瓦', symbol: 'mW', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { name: '微瓦', symbol: 'μW', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
    { name: '马力(公制)', symbol: 'PS', toBase: (v) => v * 735.499, fromBase: (v) => v / 735.499 },
    { name: '马力(英制)', symbol: 'hp', toBase: (v) => v * 745.7, fromBase: (v) => v / 745.7 },
    { name: '马力(锅炉)', symbol: 'hp(S)', toBase: (v) => v * 9811.7, fromBase: (v) => v / 9811.7 },
    { name: '马力(电)', symbol: 'hp(E)', toBase: (v) => v * 746, fromBase: (v) => v / 746 },
    { name: '英热单位/时', symbol: 'BTU/h', toBase: (v) => v * 0.293071, fromBase: (v) => v / 0.293071 },
    { name: '英热单位/秒', symbol: 'BTU/s', toBase: (v) => v * 1055.06, fromBase: (v) => v / 1055.06 },
    { name: '卡/秒', symbol: 'cal/s', toBase: (v) => v * 4.184, fromBase: (v) => v / 4.184 },
    { name: '千卡/时', symbol: 'kcal/h', toBase: (v) => v * 1.163, fromBase: (v) => v / 1.163 },
    { name: '英尺磅力/秒', symbol: 'ft·lbf/s', toBase: (v) => v * 1.35582, fromBase: (v) => v / 1.35582 },
    { name: '尔格/秒', symbol: 'erg/s', toBase: (v) => v * 1e-7, fromBase: (v) => v / 1e-7 },
    { name: '吨制冷', symbol: 'RT', toBase: (v) => v * 3516.85, fromBase: (v) => v / 3516.85 },
  ],
};

// 格式化数字显示
function formatNumber(num: number): string {
  if (num === 0) return '0';
  if (Math.abs(num) < 0.000001 || Math.abs(num) > 1e12) {
    return num.toExponential(6);
  }
  // 移除末尾多余的零
  return parseFloat(num.toPrecision(10)).toString();
}

export default function UnitConverterPage() {
  const [category, setCategory] = useState('length');
  const [fromUnitIndex, setFromUnitIndex] = useState(0);
  const [toUnitIndex, setToUnitIndex] = useState(1);
  const [fromValue, setFromValue] = useState('1');
  const [toValue, setToValue] = useState('');
  const [copied, setCopied] = useState(false);

  const units = UNITS[category] || [];

  // 实时转换
  useEffect(() => {
    const num = parseFloat(fromValue);
    if (isNaN(num)) {
      setToValue('');
      return;
    }

    const fromUnit = units[fromUnitIndex];
    const toUnit = units[toUnitIndex];

    if (fromUnit && toUnit) {
      const baseValue = fromUnit.toBase(num);
      const result = toUnit.fromBase(baseValue);
      setToValue(formatNumber(result));
    }
  }, [fromValue, fromUnitIndex, toUnitIndex, category, units]);

  // 切换单位时重置
  useEffect(() => {
    setFromUnitIndex(0);
    setToUnitIndex(1);
    setFromValue('1');
  }, [category]);

  // 交换单位
  const handleSwap = () => {
    setFromUnitIndex(toUnitIndex);
    setToUnitIndex(fromUnitIndex);
    setFromValue(toValue);
  };

  // 复制结果
  const handleCopy = async () => {
    if (!toValue) return;
    try {
      await navigator.clipboard.writeText(toValue);
      setCopied(true);
      toast.success('已复制到剪贴板');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('复制失败');
    }
  };

  // 复制完整结果（带单位）
  const handleCopyWithUnit = async () => {
    if (!toValue) return;
    const text = `${toValue} ${units[toUnitIndex]?.symbol || ''}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('已复制到剪贴板');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('复制失败');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Calculator} title="单位转换器" />

      <main className="container px-4 py-6">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* 分类选择 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">选择单位类型</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs value={category} onValueChange={setCategory}>
                <TabsList className="grid grid-cols-4 lg:grid-cols-11 h-auto gap-1">
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    return (
                      <TabsTrigger
                        key={cat.id}
                        value={cat.id}
                        className="flex flex-col items-center gap-1 py-2 px-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                      >
                        <Icon className="h-4 w-4" />
                        <span className="text-xs">{cat.name}</span>
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </Tabs>
            </CardContent>
          </Card>

          {/* 转换区域 */}
          <Card>
            <CardContent className="pt-6">
              <div className="grid md:grid-cols-2 gap-6">
                {/* 输入区域 */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>输入值</Label>
                    <Badge variant="outline">{units[fromUnitIndex]?.symbol}</Badge>
                  </div>
                  <Input
                    type="number"
                    value={fromValue}
                    onChange={(e) => setFromValue(e.target.value)}
                    placeholder="输入数值"
                    className="text-lg h-12"
                  />
                  <Select
                    value={fromUnitIndex.toString()}
                    onValueChange={(v) => setFromUnitIndex(parseInt(v))}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="选择单位" />
                    </SelectTrigger>
                    <SelectContent>
                      {units.map((unit, index) => (
                        <SelectItem key={index} value={index.toString()}>
                          {unit.name} ({unit.symbol})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* 交换按钮（移动端显示在中间） */}
                <div className="flex md:hidden justify-center">
                  <Button variant="outline" size="icon" onClick={handleSwap}>
                    <ArrowRightLeft className="h-4 w-4" />
                  </Button>
                </div>

                {/* 输出区域 */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>转换结果</Label>
                    <Badge variant="outline">{units[toUnitIndex]?.symbol}</Badge>
                  </div>
                  <div className="relative">
                    <Input
                      type="text"
                      value={toValue}
                      readOnly
                      placeholder="转换结果"
                      className="text-lg h-12 pr-20"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCopy}
                        className="h-8 px-2"
                      >
                        {copied ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                  <Select
                    value={toUnitIndex.toString()}
                    onValueChange={(v) => setToUnitIndex(parseInt(v))}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="选择单位" />
                    </SelectTrigger>
                    <SelectContent>
                      {units.map((unit, index) => (
                        <SelectItem key={index} value={index.toString()}>
                          {unit.name} ({unit.symbol})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* 交换按钮（桌面端显示在中间） */}
              <div className="hidden md:flex justify-center mt-6">
                <Button variant="outline" size="sm" onClick={handleSwap}>
                  <ArrowRightLeft className="mr-2 h-4 w-4" />
                  交换单位
                </Button>
              </div>

              {/* 快捷复制 */}
              {toValue && (
                <div className="mt-6 p-4 bg-muted rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">完整结果</p>
                      <p className="text-lg font-medium">
                        {fromValue} {units[fromUnitIndex]?.symbol} = {toValue} {units[toUnitIndex]?.symbol}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleCopyWithUnit}>
                      <Copy className="mr-2 h-4 w-4" />
                      复制
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 全部转换结果 */}
          {fromValue && toValue && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">全部转换结果</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                  {units.map((unit, index) => {
                    const num = parseFloat(fromValue);
                    if (isNaN(num)) return null;
                    const baseValue = units[fromUnitIndex].toBase(num);
                    const result = unit.fromBase(baseValue);
                    return (
                      <div
                        key={index}
                        className="p-3 rounded-lg bg-muted/50 hover:bg-muted cursor-pointer transition-colors"
                        onClick={async () => {
                          await navigator.clipboard.writeText(formatNumber(result));
                          toast.success(`已复制 ${unit.name} 值`);
                        }}
                      >
                        <div className="text-xs text-muted-foreground">{unit.name}</div>
                        <div className="font-medium truncate">{formatNumber(result)}</div>
                        <div className="text-xs text-muted-foreground">{unit.symbol}</div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground mt-3 text-center">
                  点击任意结果可复制
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
