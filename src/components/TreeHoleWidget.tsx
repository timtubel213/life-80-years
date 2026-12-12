import React, { useState, useEffect } from 'react';
import { getMatchingSlices, loadUserNotes, saveUserNotes, type UserTreeHoleNote } from '../data/treeHoleData';

interface Props {
  year: number;
  age: number;
  city: string;
}

export const TreeHoleWidget: React.FC<Props> = ({ year, age, city }) => {
  const [sliceIdx, setSliceIdx] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notes, setNotes] = useState<UserTreeHoleNote[]>([]);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    setNotes(loadUserNotes());
  }, []);

  useEffect(() => {
    setSliceIdx(0);
  }, [year, age]);

  const slices = getMatchingSlices(year, age);
  const currentSlice = slices[sliceIdx % slices.length];

  const handleSave = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    let next: UserTreeHoleNote[];
    if (editingId) {
      next = notes.map((n) => (n.id === editingId ? { ...n, text: trimmed, updatedAt: new Date().toLocaleDateString() } : n));
      setEditingId(null);
    } else {
      const item: UserTreeHoleNote = {
        id: String(Date.now()),
        year,
        age,
        city: city || '神州大地',
        text: trimmed,
        updatedAt: new Date().toLocaleDateString(),
      };
      next = [item, ...notes];
    }
    setNotes(next);
    saveUserNotes(next);
    setDraft('');
  };

  const handleEdit = (note: UserTreeHoleNote) => {
    setEditingId(note.id);
    setDraft(note.text);
  };

  const handleDelete = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    saveUserNotes(next);
    if (editingId === id) {
      setEditingId(null);
      setDraft('');
    }
  };

  return (
    <div style={{ marginTop: '18px', borderTop: '1px dashed rgba(120, 100, 75, 0.35)', paddingTop: '14px' }}>
      <div style={{ background: 'rgba(139, 115, 85, 0.08)', borderLeft: '3px solid #8b4513', borderRadius: '4px', padding: '10px 14px', fontSize: '13px', color: '#4a3d2f' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', fontSize: '12px', color: '#8a755c' }}>
          <span>
            👁️ 平行众生相 · {currentSlice.year}年 · {currentSlice.city} · {currentSlice.age}岁
          </span>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {slices.length > 1 && (
              <button
                type="button"
                onClick={() => setSliceIdx((i) => i + 1)}
                style={{ background: 'none', border: 'none', color: '#8b4513', cursor: 'pointer', fontSize: '12px', padding: 0, textDecoration: 'underline' }}
              >
                换一条窥视
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              style={{ background: '#7c2d12', color: '#fdf8f0', border: 'none', borderRadius: '4px', padding: '3px 9px', cursor: 'pointer', fontSize: '12px' }}
            >
              {drawerOpen ? '收起树洞匣' : `✍️ 写进树洞 (${notes.length})`}
            </button>
          </div>
        </div>
        <div style={{ fontStyle: 'italic', lineHeight: 1.65 }}>“{currentSlice.text}”</div>
      </div>

      {drawerOpen && (
        <div style={{ marginTop: '10px', background: '#faf5eb', border: '1px solid rgba(139, 115, 85, 0.35)', borderRadius: '6px', padding: '12px' }}>
          <div style={{ fontSize: '12px', color: '#7c5e3c', marginBottom: '6px' }}>
            {editingId ? '正在修改心事档案：' : `盖上邮戳【${year}年 · ${city || '神州'} · ${age}岁】，留下一句只有自己知道的真话：`}
          </div>
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="写下此刻的秘密、遗憾，或借这个年代说出心里话……"
            style={{ width: '100%', boxSizing: 'border-box', padding: '8px', borderRadius: '4px', border: '1px solid #cbbba0', background: '#fffdf9', fontSize: '13px', resize: 'vertical' }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
            {editingId && (
              <button
                type="button"
                onClick={() => { setEditingId(null); setDraft(''); }}
                style={{ background: 'transparent', border: '1px solid #a89880', color: '#5c4d3c', borderRadius: '4px', padding: '4px 10px', fontSize: '12px', cursor: 'pointer' }}
              >
                取消编辑
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              style={{ background: '#7c2d12', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 12px', fontSize: '12px', cursor: 'pointer' }}
            >
              {editingId ? '保存修改' : '封存进树洞'}
            </button>
          </div>

          {notes.length > 0 && (
            <div style={{ marginTop: '12px', maxHeight: '190px', overflowY: 'auto', borderTop: '1px solid #e5dac8', paddingTop: '8px' }}>
              <div style={{ fontSize: '12px', color: '#8a755c', marginBottom: '6px' }}>我的私密树洞档案匣（共 {notes.length} 条 · 可随时增删改）：</div>
              {notes.map((n) => (
                <div key={n.id} style={{ padding: '7px 9px', marginBottom: '6px', background: '#fffdf9', border: '1px solid #e6dccb', borderRadius: '4px', fontSize: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#8a755c', marginBottom: '3px' }}>
                    <span>📮 {n.year}年 · {n.city} · {n.age}岁</span>
                    <span style={{ display: 'flex', gap: '10px' }}>
                      <button type="button" onClick={() => handleEdit(n)} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', padding: 0, fontSize: '12px' }}>
                        修改
                      </button>
                      <button type="button" onClick={() => handleDelete(n.id)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 0, fontSize: '12px' }}>
                        删除
                      </button>
                    </span>
                  </div>
                  <div style={{ color: '#3b3024', lineHeight: 1.55 }}>{n.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
