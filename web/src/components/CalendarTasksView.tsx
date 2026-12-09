import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, formatShortDate, formatTime, isSameDay, toLocalDateTimeInputValue } from '../lib/format';
import type { TaskPriority, TaskType } from '../types/models';

const DAYS_HEADER = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const CalendarTasksView: React.FC = () => {
  const {
    tasks,
    wallets,
    privacyMode,
    addTask,
    toggleTaskStatus,
    toggleChecklistItem,
    addChecklistItem,
    deleteTask,
    payLinkedTask,
    triggerTestAlarm,
  } = useStore();

  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [filter, setFilter] = useState<'all' | 'todo' | 'bill' | 'invest_plan' | 'done'>('todo');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSubtaskDraft, setNewSubtaskDraft] = useState<Record<string, string>>({});

  // Form state Tambah Agenda/Tugas
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('agenda');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [categoryTag, setCategoryTag] = useState('Pribadi');
  const [startAt, setStartAt] = useState(() => {
    const d = new Date();
    d.setHours(d.getHours() + 1, 0, 0, 0);
    return toLocalDateTimeInputValue(d);
  });
  const [recurrence, setRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [isPersistent, setIsPersistent] = useState(true);
  const [snoozeIntervalMin, setSnoozeIntervalMin] = useState(10);
  const [linkedAmount, setLinkedAmount] = useState('');
  const [linkedWalletId, setLinkedWalletId] = useState(wallets[0]?.id || '');

  // Grid hari kalender bulanan
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<Date | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [currentMonth]);

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (selectedDate) {
          if (!t.start_at || !isSameDay(new Date(t.start_at), selectedDate)) return false;
        }
        if (filter === 'todo') return t.status === 'todo';
        if (filter === 'done') return t.status === 'done';
        if (filter === 'bill') return t.task_type === 'bill';
        if (filter === 'invest_plan') return t.task_type === 'invest_plan';
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'todo' ? -1 : 1;
        if (!a.start_at) return 1;
        if (!b.start_at) return -1;
        return new Date(a.start_at).getTime() - new Date(b.start_at).getTime();
      });
  }, [tasks, selectedDate, filter]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    await addTask({
      title: title.trim(),
      notes: notes.trim(),
      task_type: taskType,
      priority,
      category_tag: categoryTag,
      start_at: startAt ? new Date(startAt).toISOString() : null,
      recurrence_rule: recurrence === 'none' ? null : recurrence,
      linked_amount: linkedAmount ? Number(linkedAmount) : null,
      linked_wallet_id: linkedAmount ? linkedWalletId || null : null,
      enableReminder: Boolean(startAt),
      isPersistent,
      snoozeIntervalMin,
    });

    setTitle('');
    setNotes('');
    setLinkedAmount('');
    setShowAddModal(false);
  };

  const today = new Date();
  const monthLabel = currentMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Kalender & Tugas</h1>
          <p className="text-sm text-slate-500">
            Atur jadwal harian, tagihan rutin, dan pengingat Anti-Lupa dalam satu tempat.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Tambah agenda / tugas
        </button>
      </div>

      {/* Layout Kalender + Daftar Tugas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Panel Kalender Bulanan */}
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold capitalize text-slate-900">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() =>
                  setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))
                }
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(null);
                }}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Hari ini
              </button>
              <button
                onClick={() =>
                  setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))
                }
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">
            {DAYS_HEADER.map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarDays.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="h-11" />;
              const dayTasks = tasks.filter(
                (t) => t.start_at && isSameDay(new Date(t.start_at), day) && t.status === 'todo'
              );
              const isToday = isSameDay(day, today);
              const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;

              return (
                <button
                  key={day.toISOString()}
                  onClick={() => setSelectedDate(isSelected ? null : day)}
                  className={`flex h-11 flex-col items-center justify-center rounded-xl text-sm transition ${
                    isSelected
                      ? 'bg-[#2563EB] font-bold text-white'
                      : isToday
                        ? 'bg-blue-50 font-bold text-[#2563EB] ring-1 ring-blue-200'
                        : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{day.getDate()}</span>
                  {dayTasks.length > 0 && (
                    <span className="mt-0.5 flex gap-0.5">
                      {dayTasks.slice(0, 3).map((dt) => (
                        <span
                          key={dt.id}
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected
                              ? 'bg-white'
                              : dt.task_type === 'bill'
                                ? 'bg-red-500'
                                : dt.task_type === 'invest_plan'
                                  ? 'bg-[#143D32]'
                                  : 'bg-[#2563EB]'
                          }`}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> Agenda/Tugas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-500" /> Tagihan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#143D32]" /> Jadwal Investasi
            </span>
          </div>
        </div>

        {/* Panel Daftar Tugas */}
        <div className="space-y-4 lg:col-span-7">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['todo', 'Aktif'],
                  ['bill', 'Tagihan'],
                  ['invest_plan', 'Jadwal Investasi'],
                  ['done', 'Selesai'],
                  ['all', 'Semua'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    filter === key
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {selectedDate && (
              <button
                onClick={() => setSelectedDate(null)}
                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"
              >
                Tanggal: {formatShortDate(selectedDate.toISOString())}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Daftar Kartu Tugas */}
          {filteredTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">Belum ada agenda pada filter ini.</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Buat agenda baru
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTasks.map((task) => (
                <div
                  key={task.id}
                  className={`rounded-2xl border bg-white p-4 transition ${
                    task.status === 'done' ? 'border-slate-100 opacity-70' : 'border-[#E4E7EC]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleTaskStatus(task.id)}
                        className="mt-0.5 text-slate-400 hover:text-[#143D32]"
                      >
                        {task.status === 'done' ? (
                          <CheckCircle2 className="h-5 w-5 text-[#143D32]" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div>
                        <p
                          className={`text-sm font-bold ${
                            task.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.notes && <p className="mt-1 text-xs text-slate-600">{task.notes}</p>}

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {task.start_at && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                              {formatShortDate(task.start_at)} • {formatTime(task.start_at)}
                            </span>
                          )}
                          {task.recurrence_rule && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                              <Repeat className="h-3 w-3" />
                              {task.recurrence_rule === 'daily'
                                ? 'Harian'
                                : task.recurrence_rule === 'weekly'
                                  ? 'Mingguan'
                                  : 'Bulanan'}
                            </span>
                          )}
                          {task.linked_amount ? (
                            <span className="tabular-nums rounded-md bg-[#E7F3EE] px-2 py-0.5 font-semibold text-[#143D32]">
                              {formatRupiah(task.linked_amount, privacyMode)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {task.status === 'todo' && task.task_type === 'bill' && task.linked_amount ? (
                        <button
                          onClick={() => payLinkedTask(task)}
                          className="rounded-lg bg-[#143D32] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0f2f26]"
                        >
                          Bayar
                        </button>
                      ) : null}
                      {task.status === 'todo' && (
                        <button
                          onClick={() => triggerTestAlarm(task)}
                          className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50"
                          title="Tes pop-up pengingat"
                        >
                          <BellRing className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => deleteTask(task.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Hapus agenda"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Checklist sub-tugas */}
                  <div className="mt-3 border-t border-slate-100 pt-2.5 pl-8">
                    {task.checklist.map((item) => (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-2 py-1 text-xs text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() => toggleChecklistItem(task.id, item.id)}
                          className="h-3.5 w-3.5 rounded accent-[#143D32]"
                        />
                        <span className={item.done ? 'text-slate-400 line-through' : ''}>{item.text}</span>
                      </label>
                    ))}
                    {task.status === 'todo' && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const val = newSubtaskDraft[task.id] || '';
                          if (!val.trim()) return;
                          addChecklistItem(task.id, val);
                          setNewSubtaskDraft((prev) => ({ ...prev, [task.id]: '' }));
                        }}
                        className="mt-1.5 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={newSubtaskDraft[task.id] || ''}
                          onChange={(e) =>
                            setNewSubtaskDraft((prev) => ({ ...prev, [task.id]: e.target.value }))
                          }
                          placeholder="+ Tambah langkah checklist..."
                          className="w-full bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
                        />
                      </form>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal Tambah Agenda / Tugas */}
      {showAddModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Buat agenda atau tugas baru</h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Judul</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Bayar listrik rumah / Meeting klien"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis</label>
                  <select
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value as TaskType)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none"
                  >
                    <option value="agenda">Agenda Kalender</option>
                    <option value="todo">Tugas (To-Do)</option>
                    <option value="bill">Tagihan Rutin (Bill)</option>
                    <option value="invest_plan">Jadwal Investasi / Nabung</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Prioritas</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none"
                  >
                    <option value="low">Rendah</option>
                    <option value="medium">Sedang</option>
                    <option value="high">Tinggi</option>
                    <option value="critical">Kritis (Alarm Keras)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal & Jam
                  </label>
                  <input
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Pengulangan</label>
                  <select
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as typeof recurrence)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none"
                  >
                    <option value="none">Sekali saja</option>
                    <option value="daily">Setiap hari</option>
                    <option value="weekly">Setiap minggu</option>
                    <option value="monthly">Setiap bulan</option>
                  </select>
                </div>
              </div>

              {/* Pengaturan Pop-up Anti-Lupa */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
                <label className="flex cursor-pointer items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-amber-950">Mode Pop-up Anti-Lupa</p>
                    <p className="text-xs text-amber-800">
                      Ingatkan berulang sampai kamu klik Selesai atau Tunda.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={isPersistent}
                    onChange={(e) => setIsPersistent(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                </label>
                {isPersistent && (
                  <div className="mt-2.5 flex items-center gap-2 text-xs text-amber-900">
                    <span>Ulangi setiap</span>
                    <select
                      value={snoozeIntervalMin}
                      onChange={(e) => setSnoozeIntervalMin(Number(e.target.value))}
                      className="rounded-lg border border-amber-300 bg-white px-2 py-1 font-semibold"
                    >
                      <option value={5}>5 menit</option>
                      <option value={10}>10 menit</option>
                      <option value={15}>15 menit</option>
                      <option value={30}>30 menit</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Nominal & Dompet (Sinergi Keuangan) */}
              {(taskType === 'bill' || taskType === 'invest_plan') && (
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#143D32]/15 bg-[#E7F3EE]/50 p-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#143D32]">
                      Nominal (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={linkedAmount}
                      onChange={(e) => setLinkedAmount(e.target.value)}
                      placeholder="375000"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#143D32]">
                      Dompet Sumber
                    </label>
                    <select
                      value={linkedWalletId}
                      onChange={(e) => setLinkedWalletId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Catatan</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Detail tambahan, link meeting, atau nomor pelanggan..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Simpan jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
