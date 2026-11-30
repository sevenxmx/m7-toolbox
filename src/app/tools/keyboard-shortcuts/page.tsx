'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ToolHeader } from '@/components/tool-header';
import { Search, Keyboard } from 'lucide-react';

// 快捷键分类
interface ShortcutCategory {
  id: string;
  name: string;
  icon: string;
}

// 快捷键项
interface ShortcutItem {
  keys: string[];
  description: string;
}

// 软件快捷键数据
interface SoftwareData {
  id: string;
  name: string;
  category: string;
  shortcuts: ShortcutItem[];
}

// 分类列表
const categories: ShortcutCategory[] = [
  { id: 'all', name: '全部', icon: '📋' },
  { id: 'windows', name: 'Windows', icon: '🪟' },
  { id: 'mac', name: 'Mac', icon: '🍎' },
  { id: 'browser', name: '浏览器', icon: '🌐' },
  { id: 'editor', name: '编辑器', icon: '💻' },
  { id: 'office', name: 'Office', icon: '📊' },
  { id: 'design', name: '设计', icon: '🎨' },
];

// 快捷键数据
const shortcutsData: SoftwareData[] = [
  // Windows 系统快捷键
  {
    id: 'windows-general',
    name: 'Windows 系统',
    category: 'windows',
    shortcuts: [
      { keys: ['Win'], description: '打开或关闭"开始"菜单' },
      { keys: ['Win', 'D'], description: '显示桌面' },
      { keys: ['Win', 'E'], description: '打开文件资源管理器' },
      { keys: ['Win', 'L'], description: '锁定电脑' },
      { keys: ['Win', 'R'], description: '打开"运行"对话框' },
      { keys: ['Win', 'I'], description: '打开"设置"' },
      { keys: ['Win', 'A'], description: '打开操作中心' },
      { keys: ['Win', 'S'], description: '打开搜索' },
      { keys: ['Win', 'Tab'], description: '打开任务视图' },
      { keys: ['Win', 'PrtSc'], description: '截取全屏并保存到图片文件夹' },
      { keys: ['Win', 'Shift', 'S'], description: '截取屏幕部分区域（截图工具）' },
      { keys: ['Win', 'V'], description: '打开剪贴板历史记录' },
      { keys: ['Win', '.'], description: '打开表情符号面板' },
      { keys: ['Win', '←/→'], description: '将窗口贴靠到屏幕左侧/右侧' },
      { keys: ['Win', '↑/↓'], description: '最大化/最小化窗口' },
      { keys: ['Win', 'Home'], description: '最小化除活动窗口外的所有窗口' },
      { keys: ['Alt', 'Tab'], description: '在打开的应用之间切换' },
      { keys: ['Alt', 'F4'], description: '关闭活动项目或退出活动应用' },
      { keys: ['Ctrl', 'Shift', 'Esc'], description: '打开任务管理器' },
      { keys: ['Ctrl', 'Alt', 'Tab'], description: '使用箭头键在打开的应用之间切换' },
    ],
  },
  // Mac 系统快捷键
  {
    id: 'mac-general',
    name: 'Mac 系统',
    category: 'mac',
    shortcuts: [
      { keys: ['⌘', 'Space'], description: '打开 Spotlight 搜索' },
      { keys: ['⌘', 'Tab'], description: '在打开的应用之间切换' },
      { keys: ['⌘', 'Q'], description: '退出当前应用' },
      { keys: ['⌘', 'W'], description: '关闭当前窗口' },
      { keys: ['⌘', 'N'], description: '新建窗口' },
      { keys: ['⌘', 'O'], description: '打开文件' },
      { keys: ['⌘', 'S'], description: '保存文件' },
      { keys: ['⌘', 'P'], description: '打印' },
      { keys: ['⌘', 'C'], description: '复制' },
      { keys: ['⌘', 'V'], description: '粘贴' },
      { keys: ['⌘', 'X'], description: '剪切' },
      { keys: ['⌘', 'Z'], description: '撤销' },
      { keys: ['⌘', 'Shift', 'Z'], description: '重做' },
      { keys: ['⌘', 'A'], description: '全选' },
      { keys: ['⌘', 'F'], description: '查找' },
      { keys: ['⌘', 'G'], description: '查找下一个' },
      { keys: ['⌘', 'Shift', 'G'], description: '查找上一个' },
      { keys: ['⌘', 'H'], description: '隐藏当前应用' },
      { keys: ['⌘', 'Option', 'H'], description: '隐藏其他应用' },
      { keys: ['⌘', 'M'], description: '最小化窗口' },
      { keys: ['⌘', 'Option', 'M'], description: '最小化所有窗口' },
      { keys: ['⌘', 'Shift', '3'], description: '截取全屏' },
      { keys: ['⌘', 'Shift', '4'], description: '截取选定区域' },
      { keys: ['⌘', 'Shift', '5'], description: '打开截图工具栏' },
      { keys: ['⌘', 'Control', 'Space'], description: '打开表情符号选择器' },
    ],
  },
  // 浏览器快捷键
  {
    id: 'browser-chrome',
    name: 'Chrome / Edge 浏览器',
    category: 'browser',
    shortcuts: [
      { keys: ['Ctrl', 'T'], description: '打开新标签页' },
      { keys: ['Ctrl', 'Shift', 'T'], description: '重新打开关闭的标签页' },
      { keys: ['Ctrl', 'W'], description: '关闭当前标签页' },
      { keys: ['Ctrl', 'Tab'], description: '切换到下一个标签页' },
      { keys: ['Ctrl', 'Shift', 'Tab'], description: '切换到上一个标签页' },
      { keys: ['Ctrl', '1-9'], description: '切换到第 n 个标签页' },
      { keys: ['Ctrl', 'L'], description: '选中地址栏' },
      { keys: ['Ctrl', 'D'], description: '将当前页面添加到书签' },
      { keys: ['Ctrl', 'H'], description: '打开历史记录' },
      { keys: ['Ctrl', 'J'], description: '打开下载内容' },
      { keys: ['Ctrl', 'F'], description: '在页面中查找' },
      { keys: ['Ctrl', 'P'], description: '打印当前页面' },
      { keys: ['Ctrl', 'S'], description: '保存当前页面' },
      { keys: ['Ctrl', 'R'], description: '刷新页面' },
      { keys: ['Ctrl', 'Shift', 'R'], description: '强制刷新（清除缓存）' },
      { keys: ['Ctrl', 'N'], description: '打开新窗口' },
      { keys: ['Ctrl', 'Shift', 'N'], description: '打开无痕/隐私窗口' },
      { keys: ['F11'], description: '全屏模式' },
      { keys: ['F12'], description: '打开开发者工具' },
      { keys: ['Ctrl', 'Shift', 'I'], description: '打开开发者工具' },
      { keys: ['Ctrl', 'Shift', 'J'], description: '打开开发者工具（控制台）' },
      { keys: ['Ctrl', 'Shift', 'C'], description: '打开元素选择器' },
      { keys: ['Esc'], description: '停止加载页面' },
      { keys: ['Space'], description: '向下滚动一屏' },
      { keys: ['Shift', 'Space'], description: '向上滚动一屏' },
    ],
  },
  // VS Code 快捷键
  {
    id: 'vscode',
    name: 'VS Code',
    category: 'editor',
    shortcuts: [
      { keys: ['Ctrl', 'P'], description: '快速打开文件' },
      { keys: ['Ctrl', 'Shift', 'P'], description: '打开命令面板' },
      { keys: ['Ctrl', 'S'], description: '保存文件' },
      { keys: ['Ctrl', 'Shift', 'S'], description: '另存为' },
      { keys: ['Ctrl', 'Z'], description: '撤销' },
      { keys: ['Ctrl', 'Y'], description: '重做' },
      { keys: ['Ctrl', 'F'], description: '查找' },
      { keys: ['Ctrl', 'H'], description: '查找并替换' },
      { keys: ['Ctrl', 'G'], description: '跳转到指定行' },
      { keys: ['Ctrl', 'D'], description: '选中下一个相同的词' },
      { keys: ['Ctrl', 'Shift', 'K'], description: '删除整行' },
      { keys: ['Ctrl', '/'], description: '注释/取消注释' },
      { keys: ['Ctrl', 'B'], description: '切换侧边栏显示' },
      { keys: ['Ctrl', '`'], description: '打开/关闭终端' },
      { keys: ['Ctrl', 'Shift', '`'], description: '新建终端' },
      { keys: ['Ctrl', '\\'], description: '拆分编辑器' },
      { keys: ['Ctrl', 'Tab'], description: '切换文件' },
      { keys: ['Ctrl', 'Shift', 'N'], description: '打开新窗口' },
      { keys: ['Ctrl', 'Shift', 'W'], description: '关闭窗口' },
      { keys: ['Ctrl', 'Enter'], description: '在下方插入行' },
      { keys: ['Ctrl', 'Shift', 'Enter'], description: '在上方插入行' },
      { keys: ['Alt', '↑/↓'], description: '向上/下移动行' },
      { keys: ['Shift', 'Alt', '↑/↓'], description: '向上/下复制行' },
      { keys: ['Ctrl', 'Shift', '['], description: '折叠代码块' },
      { keys: ['Ctrl', 'Shift', ']'], description: '展开代码块' },
      { keys: ['Ctrl', 'K', 'Ctrl', 'S'], description: '打开键盘快捷方式设置' },
      { keys: ['F5'], description: '启动调试' },
      { keys: ['F9'], description: '切换断点' },
      { keys: ['F12'], description: '转到定义' },
      { keys: ['Shift', 'F12'], description: '查看所有引用' },
      { keys: ['F2'], description: '重命名符号' },
    ],
  },
  // Word 快捷键
  {
    id: 'word',
    name: 'Microsoft Word',
    category: 'office',
    shortcuts: [
      { keys: ['Ctrl', 'N'], description: '新建文档' },
      { keys: ['Ctrl', 'O'], description: '打开文档' },
      { keys: ['Ctrl', 'S'], description: '保存文档' },
      { keys: ['Ctrl', 'W'], description: '关闭文档' },
      { keys: ['Ctrl', 'P'], description: '打印' },
      { keys: ['Ctrl', 'Z'], description: '撤销' },
      { keys: ['Ctrl', 'Y'], description: '重做' },
      { keys: ['Ctrl', 'C'], description: '复制' },
      { keys: ['Ctrl', 'X'], description: '剪切' },
      { keys: ['Ctrl', 'V'], description: '粘贴' },
      { keys: ['Ctrl', 'A'], description: '全选' },
      { keys: ['Ctrl', 'F'], description: '查找' },
      { keys: ['Ctrl', 'H'], description: '替换' },
      { keys: ['Ctrl', 'B'], description: '加粗' },
      { keys: ['Ctrl', 'I'], description: '斜体' },
      { keys: ['Ctrl', 'U'], description: '下划线' },
      { keys: ['Ctrl', 'E'], description: '居中对齐' },
      { keys: ['Ctrl', 'L'], description: '左对齐' },
      { keys: ['Ctrl', 'R'], description: '右对齐' },
      { keys: ['Ctrl', 'J'], description: '两端对齐' },
      { keys: ['Ctrl', 'K'], description: '插入超链接' },
      { keys: ['Ctrl', 'Enter'], description: '插入分页符' },
      { keys: ['Ctrl', 'Shift', 'Enter'], description: '插入分栏符' },
      { keys: ['Ctrl', 'Home'], description: '移到文档开头' },
      { keys: ['Ctrl', 'End'], description: '移到文档结尾' },
      { keys: ['Ctrl', 'Shift', 'Home'], description: '选中到文档开头' },
      { keys: ['Ctrl', 'Shift', 'End'], description: '选中到文档结尾' },
      { keys: ['Ctrl', '1'], description: '单倍行距' },
      { keys: ['Ctrl', '2'], description: '双倍行距' },
      { keys: ['Ctrl', '5'], description: '1.5倍行距' },
      { keys: ['Ctrl', 'Shift', 'N'], description: '应用"正文"样式' },
      { keys: ['Ctrl', 'Alt', '1'], description: '应用"标题1"样式' },
      { keys: ['Ctrl', 'Alt', '2'], description: '应用"标题2"样式' },
      { keys: ['F7'], description: '拼写和语法检查' },
    ],
  },
  // Excel 快捷键
  {
    id: 'excel',
    name: 'Microsoft Excel',
    category: 'office',
    shortcuts: [
      { keys: ['Ctrl', 'N'], description: '新建工作簿' },
      { keys: ['Ctrl', 'O'], description: '打开工作簿' },
      { keys: ['Ctrl', 'S'], description: '保存工作簿' },
      { keys: ['Ctrl', 'W'], description: '关闭工作簿' },
      { keys: ['Ctrl', 'C'], description: '复制' },
      { keys: ['Ctrl', 'X'], description: '剪切' },
      { keys: ['Ctrl', 'V'], description: '粘贴' },
      { keys: ['Ctrl', 'Z'], description: '撤销' },
      { keys: ['Ctrl', 'Y'], description: '重做' },
      { keys: ['Ctrl', 'F'], description: '查找' },
      { keys: ['Ctrl', 'H'], description: '替换' },
      { keys: ['Ctrl', 'A'], description: '全选' },
      { keys: ['Ctrl', 'Space'], description: '选中整列' },
      { keys: ['Shift', 'Space'], description: '选中整行' },
      { keys: ['Ctrl', 'Shift', '+'], description: '插入单元格/行/列' },
      { keys: ['Ctrl', '-'], description: '删除单元格/行/列' },
      { keys: ['Ctrl', '1'], description: '打开"设置单元格格式"对话框' },
      { keys: ['Ctrl', 'B'], description: '加粗' },
      { keys: ['Ctrl', 'I'], description: '斜体' },
      { keys: ['Ctrl', 'U'], description: '下划线' },
      { keys: ['Ctrl', '5'], description: '删除线' },
      { keys: ['Ctrl', '9'], description: '隐藏行' },
      { keys: ['Ctrl', 'Shift', '9'], description: '取消隐藏行' },
      { keys: ['Ctrl', '0'], description: '隐藏列' },
      { keys: ['Ctrl', 'Shift', '0'], description: '取消隐藏列' },
      { keys: ['Ctrl', ';'], description: '输入当前日期' },
      { keys: ['Ctrl', 'Shift', ';'], description: '输入当前时间' },
      { keys: ['Ctrl', '`'], description: '显示/隐藏公式' },
      { keys: ['Ctrl', 'Shift', '$'], description: '应用货币格式' },
      { keys: ['Ctrl', 'Shift', '%'], description: '应用百分比格式' },
      { keys: ['Ctrl', 'Shift', '#'], description: '应用日期格式' },
      { keys: ['Ctrl', 'Shift', '!'], description: '应用数字格式（带千位分隔符）' },
      { keys: ['Ctrl', 'Arrow Keys'], description: '移动到数据区域的边缘' },
      { keys: ['Ctrl', 'Shift', 'Arrow Keys'], description: '选中到数据区域的边缘' },
      { keys: ['Ctrl', 'End'], description: '移动到工作表的最后一个单元格' },
      { keys: ['Ctrl', 'Home'], description: '移动到工作表开头' },
      { keys: ['Alt', '='], description: '插入自动求和公式' },
      { keys: ['F2'], description: '编辑活动单元格' },
      { keys: ['F4'], description: '重复上一个操作/切换单元格引用' },
    ],
  },
  // Photoshop 快捷键
  {
    id: 'photoshop',
    name: 'Adobe Photoshop',
    category: 'design',
    shortcuts: [
      { keys: ['Ctrl', 'N'], description: '新建文档' },
      { keys: ['Ctrl', 'O'], description: '打开文件' },
      { keys: ['Ctrl', 'S'], description: '保存' },
      { keys: ['Ctrl', 'Shift', 'S'], description: '另存为' },
      { keys: ['Ctrl', 'Alt', 'S'], description: '存储为 Web 所用格式' },
      { keys: ['Ctrl', 'Z'], description: '撤销' },
      { keys: ['Ctrl', 'Shift', 'Z'], description: '重做' },
      { keys: ['Ctrl', 'Alt', 'Z'], description: '后退一步' },
      { keys: ['Ctrl', 'Shift', 'Z'], description: '前进一步' },
      { keys: ['Ctrl', 'C'], description: '复制' },
      { keys: ['Ctrl', 'X'], description: '剪切' },
      { keys: ['Ctrl', 'V'], description: '粘贴' },
      { keys: ['Ctrl', 'Shift', 'V'], description: '原位粘贴' },
      { keys: ['Ctrl', 'A'], description: '全选' },
      { keys: ['Ctrl', 'D'], description: '取消选择' },
      { keys: ['Ctrl', 'Shift', 'D'], description: '重新选择' },
      { keys: ['Ctrl', 'I'], description: '反选' },
      { keys: ['Ctrl', 'T'], description: '自由变换' },
      { keys: ['Ctrl', 'J'], description: '通过拷贝新建图层' },
      { keys: ['Ctrl', 'Shift', 'J'], description: '通过剪切新建图层' },
      { keys: ['Ctrl', 'Shift', 'N'], description: '新建图层' },
      { keys: ['Ctrl', 'E'], description: '合并图层' },
      { keys: ['Ctrl', 'Shift', 'E'], description: '合并可见图层' },
      { keys: ['Ctrl', 'Alt', 'Shift', 'E'], description: '盖印可见图层' },
      { keys: ['Ctrl', 'G'], description: '创建剪贴蒙版' },
      { keys: ['Ctrl', 'Shift', 'G'], description: '释放剪贴蒙版' },
      { keys: ['['], description: '减小画笔大小' },
      { keys: [']'], description: '增大画笔大小' },
      { keys: ['{'], description: '减小画笔硬度' },
      { keys: ['}'], description: '增大画笔硬度' },
      { keys: ['B'], description: '画笔工具' },
      { keys: ['E'], description: '橡皮擦工具' },
      { keys: ['G'], description: '渐变工具' },
      { keys: ['T'], description: '文字工具' },
      { keys: ['P'], description: '钢笔工具' },
      { keys: ['V'], description: '移动工具' },
      { keys: ['M'], description: '选框工具' },
      { keys: ['L'], description: '套索工具' },
      { keys: ['W'], description: '魔棒工具' },
      { keys: ['C'], description: '裁剪工具' },
      { keys: ['S'], description: '仿制图章工具' },
      { keys: ['H'], description: '抓手工具' },
      { keys: ['Z'], description: '缩放工具' },
      { keys: ['I'], description: '吸管工具' },
      { keys: ['X'], description: '切换前景色/背景色' },
      { keys: ['D'], description: '恢复默认前景色/背景色' },
      { keys: ['Space'], description: '临时切换为抓手工具' },
      { keys: ['Ctrl', 'Space'], description: '临时切换为放大工具' },
      { keys: ['Alt', 'Space'], description: '临时切换为缩小工具' },
      { keys: ['F'], description: '切换屏幕模式' },
      { keys: ['Tab'], description: '显示/隐藏所有面板' },
      { keys: ['Shift', 'Tab'], description: '显示/隐藏右侧面板' },
    ],
  },
  // Figma 快捷键
  {
    id: 'figma',
    name: 'Figma',
    category: 'design',
    shortcuts: [
      { keys: ['V'], description: '选择工具' },
      { keys: ['O'], description: '椭圆工具' },
      { keys: ['R'], description: '矩形工具' },
      { keys: ['L'], description: '直线工具' },
      { keys: ['T'], description: '文字工具' },
      { keys: ['P'], description: '钢笔工具' },
      { keys: ['Shift', 'P'], description: '铅笔工具' },
      { keys: ['H'], description: '框架工具' },
      { keys: ['S'], description: '切片工具' },
      { keys: ['C'], description: '评论工具' },
      { keys: ['Ctrl', 'C'], description: '复制' },
      { keys: ['Ctrl', 'V'], description: '粘贴' },
      { keys: ['Ctrl', 'X'], description: '剪切' },
      { keys: ['Ctrl', 'D'], description: '重复' },
      { keys: ['Ctrl', 'A'], description: '全选' },
      { keys: ['Ctrl', 'G'], description: '编组' },
      { keys: ['Ctrl', 'Shift', 'G'], description: '取消编组' },
      { keys: ['Ctrl', 'Alt', 'G'], description: '框架选择' },
      { keys: ['Ctrl', ']'], description: '上移一层' },
      { keys: ['Ctrl', '['], description: '下移一层' },
      { keys: ['Ctrl', 'Shift', ']'], description: '移到最前' },
      { keys: ['Ctrl', 'Shift', '['], description: '移到最后' },
      { keys: ['Ctrl', 'L'], description: '锁定/解锁' },
      { keys: ['Ctrl', ';'], description: '显示/隐藏' },
      { keys: ['Ctrl', 'Shift', 'K'], description: '放置图片' },
      { keys: ['Ctrl', 'Alt', 'Shift', 'K'], description: '导出' },
      { keys: ['Ctrl', '/'], description: '搜索菜单' },
      { keys: ['Ctrl', 'K'], description: '快速操作' },
      { keys: ['Ctrl', 'B'], description: '加粗' },
      { keys: ['Ctrl', 'I'], description: '斜体' },
      { keys: ['Ctrl', 'U'], description: '下划线' },
      { keys: ['Alt', '拖拽'], description: '复制对象' },
      { keys: ['Alt', '悬停'], description: '显示距离' },
      { keys: ['Ctrl', '拖拽'], description: '约束比例调整' },
      { keys: ['Shift', '拖拽'], description: '等比缩放' },
      { keys: ['Shift', '方向键'], description: '大步移动' },
      { keys: ['Ctrl', '滚轮'], description: '缩放画布' },
      { keys: ['Space', '拖拽'], description: '平移画布' },
      { keys: ['+'], description: '放大' },
      { keys: ['-'], description: '缩小' },
      { keys: ['Shift', '1'], description: '缩放到100%' },
      { keys: ['Shift', '0'], description: '缩放到适应' },
      { keys: ['Shift', '2'], description: '缩放到选中' },
    ],
  },
  // Sublime Text 快捷键
  {
    id: 'sublime',
    name: 'Sublime Text',
    category: 'editor',
    shortcuts: [
      { keys: ['Ctrl', 'P'], description: '快速打开文件（Goto Anything）' },
      { keys: ['Ctrl', 'Shift', 'P'], description: '命令面板' },
      { keys: ['Ctrl', 'R'], description: '跳转到符号' },
      { keys: ['Ctrl', 'G'], description: '跳转到指定行' },
      { keys: ['Ctrl', 'D'], description: '选中下一个相同的词' },
      { keys: ['Ctrl', 'K', 'Ctrl', 'D'], description: '跳过当前选中的词' },
      { keys: ['Ctrl', 'Shift', 'D'], description: '复制当前行' },
      { keys: ['Ctrl', 'Shift', 'K'], description: '删除当前行' },
      { keys: ['Ctrl', '/'], description: '注释/取消注释' },
      { keys: ['Ctrl', 'Shift', '/'], description: '块注释' },
      { keys: ['Ctrl', 'J'], description: '合并选中的行' },
      { keys: ['Ctrl', 'Shift', '↑'], description: '与上一行交换' },
      { keys: ['Ctrl', 'Shift', '↓'], description: '与下一行交换' },
      { keys: ['Ctrl', 'L'], description: '选中当前行' },
      { keys: ['Ctrl', 'M'], description: '跳转到匹配的括号' },
      { keys: ['Ctrl', 'Shift', 'M'], description: '选中括号内的内容' },
      { keys: ['Ctrl', 'Shift', 'J'], description: '选中缩进级别相同的内容' },
      { keys: ['Ctrl', 'Shift', 'Space'], description: '扩展选中范围' },
      { keys: ['Ctrl', 'Shift', 'A'], description: '选中标签内容' },
      { keys: ['Ctrl', 'K', 'Ctrl', 'B'], description: '显示/隐藏侧边栏' },
      { keys: ['Ctrl', 'Shift', 'F'], description: '在文件中查找' },
      { keys: ['F3'], description: '查找下一个' },
      { keys: ['Shift', 'F3'], description: '查找上一个' },
      { keys: ['Alt', '.'], description: '闭合标签' },
      { keys: ['F6'], description: '切换拼写检查' },
      { keys: ['Ctrl', 'F6'], description: '下一个拼写错误' },
      { keys: ['Ctrl', 'Shift', 'F6'], description: '上一个拼写错误' },
      { keys: ['F11'], description: '全屏模式' },
      { keys: ['Shift', 'F11'], description: '免打扰模式' },
    ],
  },
];

export default function KeyboardShortcutsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  // 过滤后的数据
  const filteredData = useMemo(() => {
    let data = shortcutsData;
    
    // 按分类过滤
    if (activeCategory !== 'all') {
      data = data.filter(item => item.category === activeCategory);
    }
    
    // 按搜索词过滤
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      data = data.map(item => ({
        ...item,
        shortcuts: item.shortcuts.filter(
          shortcut => 
            shortcut.description.toLowerCase().includes(query) ||
            shortcut.keys.some(key => key.toLowerCase().includes(query))
        ),
      })).filter(item => item.shortcuts.length > 0);
    }
    
    return data;
  }, [activeCategory, searchQuery]);

  // 统计总数
  const totalCount = useMemo(() => {
    return filteredData.reduce((sum, item) => sum + item.shortcuts.length, 0);
  }, [filteredData]);

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Keyboard} title="快捷键查询" />

      <main className="container px-4 py-6 max-w-5xl">
        {/* 搜索栏 */}
        <div className="mb-6">
          <div className="relative max-w-md mx-auto">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="搜索快捷键或功能..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* 分类标签 */}
        <div className="flex flex-wrap justify-center gap-2 mb-6">
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => setActiveCategory(category.id)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                activeCategory === category.id
                  ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-md'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted'
              }`}
            >
              <span className="mr-1">{category.icon}</span>
              {category.name}
            </button>
          ))}
        </div>

        {/* 统计信息 */}
        <div className="text-center mb-6">
          <span className="text-sm text-muted-foreground">
            共 {totalCount} 条快捷键
          </span>
        </div>

        {/* 快捷键列表 */}
        <div className="space-y-6">
          {filteredData.map((software) => (
            <Card key={software.id} className="border-border/50 overflow-hidden">
              {/* 软件名称标题 */}
              <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 px-4 py-3 border-b border-border/50">
                <h3 className="font-semibold text-foreground">{software.name}</h3>
              </div>
              
              {/* 快捷键列表 */}
              <CardContent className="p-0">
                <div className="divide-y divide-border/50">
                  {software.shortcuts.map((shortcut, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors"
                    >
                      <span className="text-sm text-muted-foreground flex-1 mr-4">
                        {shortcut.description}
                      </span>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {shortcut.keys.map((key, keyIndex) => (
                          <span key={keyIndex}>
                            <kbd className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 text-xs font-medium bg-gradient-to-b from-muted to-muted/50 border border-border rounded shadow-sm">
                              {key}
                            </kbd>
                            {keyIndex < shortcut.keys.length - 1 && (
                              <span className="mx-1 text-muted-foreground text-xs">+</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 无结果提示 */}
        {filteredData.length === 0 && (
          <div className="text-center py-12">
            <Keyboard className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
            <p className="text-muted-foreground">未找到匹配的快捷键</p>
          </div>
        )}

        {/* 提示说明 */}
        <div className="mt-8 text-center">
          <p className="text-xs text-muted-foreground">
            💡 提示：Ctrl 在 Mac 上对应 ⌘ (Command)，Alt 在 Mac 上对应 ⌥ (Option)
          </p>
        </div>
      </main>
    </div>
  );
}
