import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Plus,
  Repeat,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatShortDate, formatTime, isSameDay, toLocalDateTimeInputValue } from '../lib/format';
import type { TaskPriority, TaskType } from '../types/models';
import { Btn, Chip, EmptyState, Field, Modal, Money, PageBanner, inputCls } from './ui';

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
      <PageBanner
        tone="blue"
        pose="write"
        title="Kalender Sobek & Tugas"
        desc="Tempel semua agenda, jatuh tempo tagihan, dan jadwal rutin nabung supaya Cika bisa membangunkanmu tepat waktu."
        actions={
          <>
            <Btn
              variant="yellow"
              onClick={() => setShowAddModal(true)}
              icon={<Plus className="h-4 w-4" />}
            >
              Tambah agenda / tagihan
            </Btn>
            <Btn
              variant="paper"
              onClick={() => triggerTestAlarm()}
              icon={<BellRing className="h-4 w-4 text-merah" />}
            >
              Tes bunyi alarm
            </Btn>
          </>
        }
      />

      {/* Layout Kalender Dinding + Daftar Tugas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Panel Kalender Bulanan Cetak */}
        <div className="kk-card self-start bg-white pt-2 lg:col-span-5">
          <div className="kk-rings">
            <span />
            <span />
            <span />
            <span />
          </div>

          <div className="mt-2 flex items-center justify-between border-y-2 border-ink bg-merah px-4 py-2.5 text-white">
            <button
              onClick={() =>
                setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))
              }
              className="rounded-lg border-2 border-ink bg-white p-1 text-ink hover:bg-kuning"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-center">
              <h2 className="font-display text-2xl font-900 uppercase tracking-wide">{monthLabel}</h2>
            </div>
            <button
              onClick={() =>
                setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))
              }
              className="rounded-lg border-2 border-ink bg-white p-1 text-ink hover:bg-kuning"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="p-4">
            <div className="grid grid-cols-7 gap-1 border-b-2 border-ink pb-2 text-center text-xs font-extrabold">
              {DAYS_HEADER.map((d, i) => (
                <div key={d} className={i === 0 ? 'text-merah' : 'text-ink'}>
                  {d}
                </div>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-7 gap-1">
              {calendarDays.map((day, idx) => {
                if (!day) return <div key={`empty-${idx}`} className="h-11" />;
                const dayTasks = tasks.filter(
                  (t) => t.start_at && isSameDay(new Date(t.start_at), day) && t.status === 'todo'
                );
                const isToday = isSameDay(day, today);
                const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
                const isSun = day.getDay() === 0;

                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(isSelected ? null : day)}
                    className={`flex h-11 flex-col items-center justify-center rounded-xl font-display text-xl font-900 transition ${
                      isSelected
                        ? 'border-2 border-ink bg-kuning text-ink shadow-[2px_2px_0_#16161D]'
                        : isToday
                          ? 'border-2 border-ink bg-biru text-white'
                          : isSun
                            ? 'text-merah hover:bg-merah/10'
                            : 'text-ink hover:bg-wall'
                    }`}
                  >
                    <span className="leading-none">{day.getDate()}</span>
                    {dayTasks.length > 0 && (
                      <span className="mt-0.5 flex gap-0.5">
                        {dayTasks.slice(0, 3).map((dt) => (
                          <span
                            key={dt.id}
                            className={`h-1.5 w-1.5 rounded-full border border-ink ${
                              dt.task_type === 'bill'
                                ? 'bg-merah'
                                : dt.task_type === 'invest_plan'
                                  ? 'bg-hijau'
                                  : 'bg-kuning'
                            }`}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-ink/20 pt-3 text-xs font-bold">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full border border-ink bg-kuning" /> Agenda
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full border border-ink bg-merah" /> Tagihan
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full border border-ink bg-hijau" /> Investasi
                </span>
              </div>
              <button
                onClick={() => {
                  const now = new Date();
                  setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(null);
                }}
                className="font-extrabold text-biru underline"
              >
                Ke hari ini
              </button>
            </div>
          </div>
        </div>

        {/* Panel Daftar Tugas */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tab Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['todo', 'Belum Selesai'],
                  ['bill', 'Tagihan'],
                  ['invest_plan', 'Jadwal Nabung'],
                  ['done', 'Selesai'],
                  ['all', 'Semua'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                    filter === key
                      ? 'border-ink bg-kuning text-ink shadow-[2px_2px_0_#16161D]'
                      : 'border-ink bg-white text-ink/75 hover:bg-wall'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {selectedDate && (
              <button
                onClick={() => setSelectedDate(null)}
                className="kk-chip bg-biru text-white"
              >
                Tanggal: {formatShortDate(selectedDate.toISOString())}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {filteredTasks.length === 0 ? (
            <EmptyState
              pose="chill"
              title="Santai, kosong di saringan ini"
              desc="Belum ada jadwal atau tugas yang cocok dengan saringan yang kamu pilih."
              action={
                <Btn variant="blue" onClick={() => setShowAddModal(true)}>
                  Buat agenda baru
                </Btn>
              }
            />
          ) : (
            <div className="space-y-3.5">
              {filteredTasks.map((task) => {
                const isDone = task.status === 'done';
                const spine =
                  task.task_type === 'bill' || task.priority === 'critical'
                    ? 'bg-merah'
                    : task.task_type === 'invest_plan'
                      ? 'bg-hijau'
                      : 'bg-biru';

                return (
                  <div
                    key={task.id}
                    className={`kk-flat relative overflow-hidden bg-white ${
                      isDone ? 'opacity-80' : ''
                    }`}
                  >
                    <div className={`h-2 w-full border-b-2 border-ink ${spine}`} />

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <button
                            onClick={() => toggleTaskStatus(task.id)}
                            className="mt-0.5 text-ink hover:text-hijau"
                          >
                            {isDone ? (
                              <CheckSquare className="h-5 w-5 text-hijau" />
                            ) : (
                              <Square className="h-5 w-5" />
                            )}
                          </button>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p
                                className={`text-base font-extrabold ${
                                  isDone ? 'text-abu line-through' : 'text-ink'
                                }`}
                              >
                                {task.title}
                              </p>
                              {isDone && (
                                <span className="kk-stamp text-hijau">
                                  {task.task_type === 'bill' ? 'LUNAS' : 'BERES'}
                                </span>
                              )}
                            </div>

                            {task.notes && (
                              <p className="mt-1 text-xs font-medium text-abu">{task.notes}</p>
                            )}

                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              {task.start_at && (
                                <Chip tone="paper">
                                  {formatShortDate(task.start_at)} • {formatTime(task.start_at)}
                                </Chip>
                              )}
                              {task.recurrence_rule && (
                                <Chip tone="blue">
                                  <Repeat className="h-3 w-3" />
                                  {task.recurrence_rule === 'daily'
                                    ? 'Harian'
                                    : task.recurrence_rule === 'weekly'
                                      ? 'Mingguan'
                                      : 'Bulanan'}
                                </Chip>
                              )}
                              {task.linked_amount ? (
                                <Chip tone="yellow">
                                  <Money value={task.linked_amount} masked={privacyMode} />
                                </Chip>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {!isDone && task.task_type === 'bill' && task.linked_amount ? (
                            <Btn size="sm" variant="green" onClick={() => payLinkedTask(task)}>
                              Bayar
                            </Btn>
                          ) : null}
                          {!isDone && (
                            <button
                              onClick={() => triggerTestAlarm(task)}
                              className="rounded-lg border-2 border-ink bg-kuning p-1.5 text-ink hover:bg-merah hover:text-white"
                              title="Tes pop-up pengingat"
                            >
                              <BellRing className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => deleteTask(task.id)}
                            className="rounded-lg border-2 border-ink bg-white p-1.5 text-ink hover:bg-merah hover:text-white"
                            title="Hapus agenda"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Checklist sub-tugas bergaris buku */}
                      {(task.checklist.length > 0 || !isDone) && (
                        <div className="mt-3 rounded-xl border-2 border-dashed border-ink/20 bg-wall/70 px-3.5 py-2.5">
                          {task.checklist.map((item) => (
                            <label
                              key={item.id}
                              className="flex cursor-pointer items-center gap-2 py-1 text-xs font-bold text-ink"
                            >
                              <input
                                type="checkbox"
                                checked={item.done}
                                onChange={() => toggleChecklistItem(task.id, item.id)}
                                className="h-4 w-4 rounded"
                              />
                              <span className={item.done ? 'text-abu line-through' : ''}>
                                {item.text}
                              </span>
                            </label>
                          ))}
                          {!isDone && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const val = newSubtaskDraft[task.id] || '';
                                if (!val.trim()) return;
                                addChecklistItem(task.id, val);
                                setNewSubtaskDraft((prev) => ({ ...prev, [task.id]: '' }));
                              }}
                              className="mt-1"
                            >
                              <input
                                type="text"
                                value={newSubtaskDraft[task.id] || ''}
                                onChange={(e) =>
                                  setNewSubtaskDraft((prev) => ({
                                    ...prev,
                                    [task.id]: e.target.value,
                                  }))
                                }
                                placeholder="+ Ketik rincian langkah lalu tekan Enter..."
                                className="!border-0 !bg-transparent px-0 py-1 text-xs !shadow-none"
                              />
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal Tambah Agenda / Tugas */}
      {showAddModal && (
        <Modal
          title="Tempel Jadwal Baru"
          subtitle="Agenda, tugas, tagihan rutin, atau rencana nabung"
          pose="alarm"
          width="lg"
          onClose={() => setShowAddModal(false)}
        >
          <form onSubmit={handleCreateTask} className="space-y-4">
            <Field label="Judul agenda / tugas">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Bayar listrik rumah / Rapat proyek"
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Jenis">
                <select
                  value={taskType}
                  onChange={(e) => setTaskType(e.target.value as TaskType)}
                  className={inputCls}
                >
                  <option value="agenda">Agenda Kalender</option>
                  <option value="todo">Tugas (To-Do)</option>
                  <option value="bill">Tagihan Rutin</option>
                  <option value="invest_plan">Jadwal Investasi</option>
                </select>
              </Field>

              <Field label="Prioritas">
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className={inputCls}
                >
                  <option value="low">Santai</option>
                  <option value="medium">Normal</option>
                  <option value="high">Penting</option>
                  <option value="critical">Kritis (Alarm Keras)</option>
                </select>
              </Field>

              <Field label="Label kategori">
                <input
                  type="text"
                  value={categoryTag}
                  onChange={(e) => setCategoryTag(e.target.value)}
                  placeholder="Kerja / Pribadi"
                  className={inputCls}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Tanggal & Jam">
                <input
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Pengulangan">
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as typeof recurrence)}
                  className={inputCls}
                >
                  <option value="none">Sekali saja</option>
                  <option value="daily">Setiap hari</option>
                  <option value="weekly">Setiap minggu</option>
                  <option value="monthly">Setiap bulan</option>
                </select>
              </Field>
            </div>

            {/* Kotak Mode Anti-Lupa */}
            <div className="rounded-2xl border-2 border-ink bg-kuning/35 p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-extrabold text-ink">Mode Pop-up Anti-Lupa</p>
                  <p className="text-xs font-semibold text-ink/75">
                    Cika akan membunyikan ulang alarm sampai kamu klik Selesai atau Tunda.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isPersistent}
                  onChange={(e) => setIsPersistent(e.target.checked)}
                  className="h-5 w-5"
                />
              </label>
              {isPersistent && (
                <div className="mt-3 flex items-center gap-2 text-xs font-extrabold">
                  <span>Bunyi ulang tiap</span>
                  <select
                    value={snoozeIntervalMin}
                    onChange={(e) => setSnoozeIntervalMin(Number(e.target.value))}
                    className="px-2.5 py-1 text-xs"
                  >
                    <option value={5}>5 menit</option>
                    <option value={10}>10 menit</option>
                    <option value={15}>15 menit</option>
                    <option value={30}>30 menit</option>
                  </select>
                </div>
              )}
            </div>

            {(taskType === 'bill' || taskType === 'invest_plan') && (
              <div className="grid grid-cols-1 gap-3 rounded-2xl border-2 border-ink bg-cicak/25 p-3.5 sm:grid-cols-2">
                <Field label="Nominal terhubung (Rp)">
                  <input
                    type="number"
                    min="0"
                    value={linkedAmount}
                    onChange={(e) => setLinkedAmount(e.target.value)}
                    placeholder="375000"
                    className={inputCls}
                  />
                </Field>
                <Field label="Potong dari dompet">
                  <select
                    value={linkedWalletId}
                    onChange={(e) => setLinkedWalletId(e.target.value)}
                    className={inputCls}
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}

            <Field label="Catatan tambahan">
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Link meeting, nomor pelanggan, atau rincian singkat..."
                className={inputCls}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="paper" onClick={() => setShowAddModal(false)}>
                Batal
              </Btn>
              <Btn type="submit" variant="blue">
                Simpan jadwal
              </Btn>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
