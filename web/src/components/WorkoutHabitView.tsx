import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Dumbbell,
  Flame,
  Footprints,
  MapPin,
  Plus,
  Timer,
  Trash2,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatShortDate, formatTime, isSameDay, toDateKey } from '../lib/format';
import { playAlarmSound, showBrowserPopupNotification } from '../lib/notifications';
import type { WorkoutActivityType } from '../types/models';
import { Btn, Chip, EmptyState, Field, Modal, PageBanner, SectionTitle, inputCls } from './ui';

const ACTIVITY_META: Record<
  WorkoutActivityType,
  { label: string; color: string; hasDistance: boolean }
> = {
  jalan: { label: 'Jalan Kaki', color: '#2346D8', hasDistance: true },
  lari: { label: 'Lari / Jogging', color: '#E0301E', hasDistance: true },
  gym: { label: 'Gym / Angkat Beban', color: '#16161D', hasDistance: false },
  sepeda: { label: 'Sepeda', color: '#1E9E5A', hasDistance: true },
  renang: { label: 'Renang', color: '#2346D8', hasDistance: true },
  stretching: { label: 'Stretching / Peregangan', color: '#FFC21A', hasDistance: false },
  olahraga_ringan: { label: 'Olahraga Ringan Rumah', color: '#7CC242', hasDistance: false },
  lainnya: { label: 'Olahraga Lainnya', color: '#5B6170', hasDistance: true },
};

const QUICK_PRESETS: Array<{
  label: string;
  type: WorkoutActivityType;
  title: string;
  mins: number;
  km: number | null;
  kcal: number;
}> = [
  { label: 'Jalan Kaki 20 mnt • 1.5 km', type: 'jalan', title: 'Jalan kaki santai', mins: 20, km: 1.5, kcal: 95 },
  { label: 'Jogging 30 mnt • 3 km', type: 'lari', title: 'Jogging keliling', mins: 30, km: 3.0, kcal: 240 },
  { label: 'Gym / Beban 45 mnt', type: 'gym', title: 'Latihan beban di gym', mins: 45, km: null, kcal: 280 },
  { label: 'Stretching Ringan 10 mnt', type: 'stretching', title: 'Peregangan badan ringan', mins: 10, km: null, kcal: 40 },
];

const HABIT_COLORS = ['#1E9E5A', '#2346D8', '#E0301E', '#FFC21A', '#7CC242'];

export const WorkoutHabitView: React.FC = () => {
  const {
    workoutLogs,
    dailyHabits,
    addWorkoutLog,
    deleteWorkoutLog,
    addDailyHabit,
    toggleHabitDate,
    updateHabitReminder,
    deleteDailyHabit,
  } = useStore();

  const [showWorkoutModal, setShowWorkoutModal] = useState(false);
  const [showHabitModal, setShowHabitModal] = useState(false);

  // Form catat olahraga
  const [actType, setActType] = useState<WorkoutActivityType>('jalan');
  const [wkTitle, setWkTitle] = useState('');
  const [durationMin, setDurationMin] = useState('30');
  const [distanceKm, setDistanceKm] = useState('2.5');
  const [calories, setCalories] = useState('');
  const [wkNotes, setWkNotes] = useState('');

  // Form tambah habit
  const [hbTitle, setHbTitle] = useState('');
  const [hbTarget, setHbTarget] = useState('20 menit');
  const [hbColor, setHbColor] = useState(HABIT_COLORS[0]);
  const [hbRemind, setHbRemind] = useState(true);
  const [hbTime, setHbTime] = useState('17:00');

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  // 7 hari terakhir untuk kotak stempel habit mingguan
  const last7Days = useMemo(() => {
    const arr: Array<{ key: string; shortDay: string; dateNum: number; isToday: boolean }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      arr.push({
        key: toDateKey(d),
        shortDay: d.toLocaleDateString('id-ID', { weekday: 'short' }),
        dateNum: d.getDate(),
        isToday: i === 0,
      });
    }
    return arr;
  }, [today]);

  const stats = useMemo(() => {
    const weekAgo = Date.now() - 7 * 86400000;
    const todayLogs = workoutLogs.filter((w) => isSameDay(new Date(w.logged_at), today));
    const weekLogs = workoutLogs.filter((w) => new Date(w.logged_at).getTime() >= weekAgo);

    const todayMin = todayLogs.reduce((s, w) => s + w.duration_min, 0);
    const todayKm = todayLogs.reduce((s, w) => s + (w.distance_km || 0), 0);
    const weekMin = weekLogs.reduce((s, w) => s + w.duration_min, 0);
    const weekKm = weekLogs.reduce((s, w) => s + (w.distance_km || 0), 0);

    // Hitung streak hari berturut-turut (ada olahraga ATAU minimal 1 habit selesai)
    const activeDates = new Set<string>();
    workoutLogs.forEach((w) => activeDates.add(toDateKey(new Date(w.logged_at))));
    dailyHabits.forEach((h) => h.completed_dates.forEach((d) => activeDates.add(d)));

    let streak = 0;
    for (let offset = 0; offset < 365; offset++) {
      const d = new Date(today);
      d.setDate(d.getDate() - offset);
      const k = toDateKey(d);
      if (activeDates.has(k)) {
        streak++;
      } else if (offset === 0) {
        // Kalau hari ini belum sempat catat, cek mulai dari kemarin agar streak tidak langsung 0 pagi-pagi
        continue;
      } else {
        break;
      }
    }

    return { todayMin, todayKm, weekMin, weekKm, streak, movedToday: todayMin > 0 };
  }, [workoutLogs, dailyHabits, today]);

  const handleSaveWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(durationMin) || 0;
    if (mins <= 0) return;
    const kmVal = distanceKm ? Number(distanceKm) : null;
    const calVal = calories ? Number(calories) : null;

    await addWorkoutLog({
      activity_type: actType,
      title: wkTitle.trim() || ACTIVITY_META[actType].label,
      duration_min: mins,
      distance_km: kmVal && kmVal > 0 ? kmVal : null,
      calories: calVal && calVal > 0 ? calVal : null,
      notes: wkNotes.trim(),
    });

    setWkTitle('');
    setCalories('');
    setWkNotes('');
    setShowWorkoutModal(false);
  };

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hbTitle.trim()) return;
    await addDailyHabit({
      title: hbTitle.trim(),
      target_label: hbTarget.trim() || 'Selesai',
      color: hbColor,
      reminder_enabled: hbRemind,
      reminder_time: hbTime,
    });
    setHbTitle('');
    setShowHabitModal(false);
  };

  const handleTestWorkoutNotif = () => {
    playAlarmSound();
    showBrowserPopupNotification(
      'Cika tanya: Udah olahraga belum hari ini?',
      stats.movedToday
        ? `Mantap! Hari ini kamu udah gerak ${stats.todayMin} menit. Pertahankan streak ${stats.streak} hari!`
        : 'Yuk jalan kaki atau stretching ringan 15-20 menit biar badan nggak kaku!'
    );
  };

  const weekGoalPct = Math.min(100, Math.round((stats.weekMin / 150) * 100));

  return (
    <div className="space-y-6">
      <PageBanner
        tone="green"
        pose="sport"
        title="Gerak & Daily Habit"
        desc="Pantau udah olahraga belum hari ini — mulai dari jalan kaki berapa km, nge-gym berapa menit, sampai pengingat kebiasaan harian biar badan tetap bugar."
        actions={
          <>
            <Btn
              variant="yellow"
              onClick={() => setShowWorkoutModal(true)}
              icon={<Plus className="h-4 w-4" />}
            >
              Catat olahraga
            </Btn>
            <Btn
              variant="paper"
              onClick={() => setShowHabitModal(true)}
              icon={<Plus className="h-4 w-4" />}
            >
              Habit baru
            </Btn>
            <Btn
              variant="ink"
              onClick={handleTestWorkoutNotif}
              icon={<Bell className="h-4 w-4 text-kuning" />}
            >
              Tes notif olahraga
            </Btn>
          </>
        }
      />

      {/* 4 Kartu Statistik Gerak */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div
          className={`kk-card p-4 ${
            stats.movedToday ? 'bg-cicak text-ink' : 'bg-kuning text-ink'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-extrabold uppercase">
            <span>Status Hari Ini</span>
            <Dumbbell className="h-4 w-4" />
          </div>
          <p className="mt-2 font-display text-3xl font-900 leading-none">
            {stats.movedToday ? `${stats.todayMin} MENIT` : 'BELUM GERAK'}
          </p>
          <p className="mt-1.5 text-xs font-bold text-ink/80">
            {stats.movedToday
              ? stats.todayKm > 0
                ? `Jarak tempuh ${stats.todayKm.toFixed(1)} km`
                : 'Target olahraga hari ini tercapai!'
              : 'Yuk jalan kaki / stretching 15 mnt!'}
          </p>
        </div>

        <div className="kk-flat bg-merah p-4 text-white">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase">
            <span>Streak Rutin</span>
            <Flame className="h-4 w-4 text-kuning" />
          </div>
          <p className="mt-2 font-display text-3xl font-900 leading-none">
            {stats.streak} HARI
          </p>
          <p className="mt-1.5 text-xs font-bold text-white/85">Berturut-turut aktif</p>
        </div>

        <div className="kk-flat bg-white p-4">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-biru">
            <span>Durasi 7 Hari</span>
            <Timer className="h-4 w-4" />
          </div>
          <p className="mt-2 font-display text-3xl font-900 leading-none text-ink">
            {stats.weekMin} / 150 MNT
          </p>
          <div className="kk-progress mt-2">
            <div className="h-full bg-biru" style={{ width: `${weekGoalPct}%` }} />
          </div>
        </div>

        <div className="kk-flat bg-white p-4">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-hijau">
            <span>Jarak 7 Hari</span>
            <MapPin className="h-4 w-4" />
          </div>
          <p className="mt-2 font-display text-3xl font-900 leading-none text-ink">
            {stats.weekKm.toFixed(1)} KM
          </p>
          <p className="mt-1.5 text-xs font-bold text-abu">Jalan kaki, lari & sepeda</p>
        </div>
      </div>

      {/* Tombol Catat Instan 1-Ketuk */}
      <div className="kk-card bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg border-2 border-ink bg-kuning px-2.5 py-0.5 font-display text-base font-900">
            <Zap className="h-3.5 w-3.5" />
            CATAT GERAK 1-KLIK
          </span>
          <span className="text-xs font-bold text-abu">
            Habis jalan atau olahraga ringan? Ketuk langsung tercatat:
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PRESETS.map((p) => (
            <Btn
              key={p.label}
              size="sm"
              variant="paper"
              icon={<Footprints className="h-3.5 w-3.5 text-hijau" />}
              onClick={() =>
                addWorkoutLog({
                  activity_type: p.type,
                  title: p.title,
                  duration_min: p.mins,
                  distance_km: p.km,
                  calories: p.kcal,
                })
              }
            >
              + {p.label}
            </Btn>
          ))}
        </div>
      </div>

      {/* 2 Kolom: Kartu Stempel Daily Habit vs Struk Riwayat Olahraga */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kiri (7/12): Daily Habits + Jam Pengingat */}
        <section className="space-y-3.5 lg:col-span-7">
          <SectionTitle
            title="Kartu Stempel Daily Habit & Pengingat"
            action={
              <Btn size="sm" variant="yellow" onClick={() => setShowHabitModal(true)}>
                + Habit
              </Btn>
            }
          />

          {dailyHabits.length === 0 ? (
            <EmptyState
              pose="sport"
              title="Belum ada habit harian"
              desc="Pasang kebiasaan sehat harian lengkap dengan jam pengingat notifikasi."
            />
          ) : (
            dailyHabits.map((h) => {
              const doneToday = h.completed_dates.includes(todayKey);
              return (
                <div key={h.id} className="kk-card overflow-hidden bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink bg-wall px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full border-2 border-ink"
                        style={{ backgroundColor: h.color }}
                      />
                      <span className="text-sm font-extrabold text-ink">{h.title}</span>
                      <Chip tone="paper">Target: {h.target_label}</Chip>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {doneToday && <span className="kk-stamp text-hijau">TERCAPAI</span>}
                      <button
                        onClick={() => deleteDailyHabit(h.id)}
                        className="rounded-lg border-[1.5px] border-ink bg-white p-1 text-ink hover:bg-merah hover:text-white"
                        title="Hapus habit"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Baris 7 Kotak Stempel Mingguan */}
                  <div className="p-4">
                    <div className="grid grid-cols-7 gap-1.5">
                      {last7Days.map((d) => {
                        const checked = h.completed_dates.includes(d.key);
                        return (
                          <button
                            key={d.key}
                            type="button"
                            onClick={() => toggleHabitDate(h.id, d.key)}
                            className={`flex flex-col items-center justify-center rounded-xl border-2 py-2 transition ${
                              checked
                                ? 'border-ink bg-hijau text-white shadow-[2px_2px_0_#16161D]'
                                : d.isToday
                                  ? 'border-ink bg-kuning/35 text-ink'
                                  : 'border-ink/30 bg-wall text-abu hover:border-ink'
                            }`}
                          >
                            <span className="text-[10px] font-extrabold uppercase">
                              {d.isToday ? 'Hari Ini' : d.shortDay}
                            </span>
                            <span className="mt-0.5 flex h-6 w-6 items-center justify-center font-display text-lg font-900">
                              {checked ? <Check className="h-4 w-4 stroke-[3]" /> : d.dateNum}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Pengaturan Jam Pengingat Harian */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-ink/15 pt-3 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          updateHabitReminder(h.id, !h.reminder_enabled, h.reminder_time)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border-2 border-ink px-2.5 py-1 font-extrabold ${
                          h.reminder_enabled ? 'bg-kuning text-ink' : 'bg-wall text-abu'
                        }`}
                      >
                        {h.reminder_enabled ? (
                          <Bell className="h-3.5 w-3.5" />
                        ) : (
                          <BellOff className="h-3.5 w-3.5" />
                        )}
                        {h.reminder_enabled ? 'Pengingat Aktif' : 'Pengingat Mati'}
                      </button>

                      <div className="flex items-center gap-2 font-bold text-ink">
                        <span>Ingatkan tiap jam</span>
                        <input
                          type="time"
                          value={h.reminder_time}
                          onChange={(e) =>
                            updateHabitReminder(h.id, h.reminder_enabled, e.target.value)
                          }
                          className="px-2.5 py-1 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* Kanan (5/12): Struk Riwayat Olahraga */}
        <aside className="pb-4 lg:col-span-5">
          <SectionTitle title="Riwayat Gerak & Gym" />
          <div className="kk-receipt p-4">
            {workoutLogs.length === 0 ? (
              <EmptyState
                pose="sport"
                title="Belum ada catatan olahraga"
                desc="Mulai dari jalan kaki 15 menit saja sudah bagus banget!"
              />
            ) : (
              <div className="kk-ledger divide-y divide-dashed divide-ink/20">
                {workoutLogs.map((wk) => {
                  const meta = ACTIVITY_META[wk.activity_type] || ACTIVITY_META.lainnya;
                  return (
                    <div key={wk.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-ink text-white"
                          style={{
                            backgroundColor: meta.color,
                            color:
                              meta.color === '#FFC21A' || meta.color === '#7CC242'
                                ? '#16161D'
                                : '#FFFFFF',
                          }}
                        >
                          <Dumbbell className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-ink">{wk.title}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <Chip tone="green">{wk.duration_min} mnt</Chip>
                            {wk.distance_km ? <Chip tone="blue">{wk.distance_km} km</Chip> : null}
                            {wk.calories ? <Chip tone="yellow">{wk.calories} kkal</Chip> : null}
                          </div>
                          {wk.notes && (
                            <p className="mt-1 text-xs font-semibold text-abu">{wk.notes}</p>
                          )}
                          <p className="mt-1 text-[11px] font-bold text-abu">
                            {formatShortDate(wk.logged_at)} • {formatTime(wk.logged_at)}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => deleteWorkoutLog(wk.id)}
                        className="rounded-lg border-[1.5px] border-ink bg-white p-1.5 text-ink hover:bg-merah hover:text-white"
                        title="Hapus catatan olahraga"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Modal Catat Olahraga */}
      {showWorkoutModal && (
        <Modal
          title="Catat Sesi Olahraga"
          subtitle="Jalan kaki, lari, nge-gym, atau peregangan ringan"
          pose="sport"
          onClose={() => setShowWorkoutModal(false)}
        >
          <form onSubmit={handleSaveWorkout} className="space-y-3.5">
            <Field label="Jenis olahraga">
              <select
                value={actType}
                onChange={(e) => setActType(e.target.value as WorkoutActivityType)}
                className={inputCls}
              >
                {Object.entries(ACTIVITY_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Nama aktivitas (opsional)">
              <input
                type="text"
                value={wkTitle}
                onChange={(e) => setWkTitle(e.target.value)}
                placeholder={`Contoh: ${ACTIVITY_META[actType].label} sore`}
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Durasi (menit)">
                <input
                  type="number"
                  required
                  min="1"
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </Field>
              <Field label="Jarak (km, opsional)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  placeholder="Contoh: 2.5"
                  className={`${inputCls} tabular-nums`}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Kalori (kkal, opsional)">
                <input
                  type="number"
                  min="0"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="Contoh: 180"
                  className={`${inputCls} tabular-nums`}
                />
              </Field>
              <Field label="Catatan singkat">
                <input
                  type="text"
                  value={wkNotes}
                  onChange={(e) => setWkNotes(e.target.value)}
                  placeholder="Badan segar!"
                  className={inputCls}
                />
              </Field>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="paper" onClick={() => setShowWorkoutModal(false)}>
                Batal
              </Btn>
              <Btn type="submit" variant="green">
                Simpan olahraga
              </Btn>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Tambah Daily Habit */}
      {showHabitModal && (
        <Modal
          title="Pasang Daily Habit Baru"
          subtitle="Kebiasaan rutin lengkap dengan pengingat jam harian"
          pose="sport"
          onClose={() => setShowHabitModal(false)}
        >
          <form onSubmit={handleSaveHabit} className="space-y-3.5">
            <Field label="Nama kebiasaan harian">
              <input
                type="text"
                required
                value={hbTitle}
                onChange={(e) => setHbTitle(e.target.value)}
                placeholder="Contoh: Jalan kaki sore / Push-up / Minum vitamin"
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Target singkat">
                <input
                  type="text"
                  required
                  value={hbTarget}
                  onChange={(e) => setHbTarget(e.target.value)}
                  placeholder="20 menit / 3 km / 20x"
                  className={inputCls}
                />
              </Field>
              <Field label="Jam pengingat notif">
                <input
                  type="time"
                  value={hbTime}
                  onChange={(e) => setHbTime(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-ink bg-kuning/35 p-3 text-xs font-extrabold">
              <span>Nyalakan notifikasi pengingat harian di jam tersebut</span>
              <input
                type="checkbox"
                checked={hbRemind}
                onChange={(e) => setHbRemind(e.target.checked)}
                className="h-4 w-4"
              />
            </label>

            <Field label="Warna lencana">
              <div className="flex gap-2 pt-1">
                {HABIT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setHbColor(c)}
                    className={`h-8 w-8 rounded-xl border-2 border-ink transition ${
                      hbColor === c ? '-translate-y-1 shadow-[2px_2px_0_#16161D]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="paper" onClick={() => setShowHabitModal(false)}>
                Batal
              </Btn>
              <Btn type="submit" variant="blue">
                Simpan habit
              </Btn>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
