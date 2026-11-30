'use client';

import { useEffect } from 'react';
import MDEditor from '@uiw/react-md-editor';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  height?: number;
}

export function MarkdownEditor({ value, onChange, height = 400 }: MarkdownEditorProps) {
  return (
    <div data-color-mode="light" className="markdown-editor">
      <MDEditor
        value={value}
        onChange={(v) => onChange(v || '')}
        height={height}
        preview="edit"
        enableScroll={true}
        visibleDragbar={false}
        hideToolbar={false}
        style={{
          borderRadius: 'var(--radius)',
          border: '1px solid var(--border)',
        }}
      />
    </div>
  );
}
