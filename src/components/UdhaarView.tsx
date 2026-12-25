import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  RotateCcw,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type { UdhaarDirection, UdhaarEntry } from '../types';
import { formatCurrentLocalDateTime, formatDisplayDate, formatINR } from '../utils/storage';

interface UdhaarViewProps {
  entries: UdhaarEntry[];
  onAddEntries: (newEntries: Array<Omit<UdhaarEntry, 'id' | 'createdAt'>>) => void;
  onToggleSettle: (id: string) => void;
  onDelete: (id: string) => void;
  onCopySuccess: (message: string) => void;
}

const QUICK_AMOUNTS = [100, 200, 500, 1000];

export function UdhaarView({
  entries,
  onAddEntries,
  onToggleSettle,
  onDelete,
  onCopySuccess,
}: UdhaarViewProps) {
  const [mode, setMode] = useState<'single' | 'split'>('single');
  const [filter, setFilter] = useState<'pending' | 'settled' | 'all'>('pending');

  // Single Udhaar state
  const [direction, setDirection] = useState<UdhaarDirection>('gave');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => formatCurrentLocalDateTime().slice(0, 10));
  const [error, setError] = useState<string | null>(null);

  // Bill Split state
  const [splitTotal, setSplitTotal] = useState('');
  const [splitNote, setSplitNote] = useState('');
  const [splitNames, setSplitNames] = useState('');
  const [includeSelf, setIncludeSelf] = useState(true);
  const [splitError, setSplitError] = useState<string | null>(null);

  const summary = useMemo(() => {
    let toGet = 0;
    let toPay = 0;
    let pendingCount = 0;
    for (const item of entries) {
      if (item.settled) continue;
      pendingCount += 1;
      if (item.direction === 'gave') toGet += item.amount;
      else toPay += item.amount;
    }
    return {
      toGet,
      toPay,
      net: toGet - toPay,
      pendingCount,
    };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return [...entries]
      .filter((item) => {
        if (filter === 'pending') return !item.settled;
        if (filter === 'settled') return item.settled;
        return true;
      })
      .sort((a, b) => {
        if (a.settled !== b.settled) return a.settled ? 1 : -1;
        return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
      });
  }, [entries, filter]);

  const parsedSplitFriends = useMemo(() => {
    return splitNames
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [splitNames]);

  const splitTotalNum = Number(splitTotal);
  const splitDivisor = parsedSplitFriends.length + (includeSelf ? 1 : 0);
  const perPersonShare =
    Number.isFinite(splitTotalNum) && splitTotalNum > 0 && splitDivisor > 0
      ? Math.round((splitTotalNum / splitDivisor) * 100) / 100
      : 0;

  function handleSingleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanPerson = person.trim();
    const num = Number(amount);
    if (!cleanPerson) {
      setError('Enter the person name (e.g., Rahul or Mom).');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter an amount greater than ₹0.');
      return;
    }
    setError(null);
    onAddEntries([
      {
        person: cleanPerson.slice(0, 60),
        amount: Math.round(num * 100) / 100,
        direction,
        note: note.trim().slice(0, 100),
        date: date || formatCurrentLocalDateTime().slice(0, 10),
        settled: false,
      },
    ]);
    setPerson('');
    setAmount('');
    setNote('');
  }

  function handleSplitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!Number.isFinite(splitTotalNum) || splitTotalNum <= 0) {
      setSplitError('Enter a valid total bill amount.');
      return;
    }
    if (parsedSplitFriends.length === 0) {
      setSplitError('Enter at least one friend name separated by commas.');
      return;
    }
    setSplitError(null);
    const today = formatCurrentLocalDateTime().slice(0, 10);
    const billLabel = splitNote.trim() || 'Shared bill';
    const created = parsedSplitFriends.map((friend) => ({
      person: friend.slice(0, 60),
      amount: perPersonShare,
      direction: 'gave' as UdhaarDirection,
      note: `${billLabel} (${formatINR(splitTotalNum)} ÷ ${splitDivisor})`.slice(0, 100),
      date: today,
      settled: false,
    }));
    onAddEntries(created);
    setSplitTotal('');
    setSplitNote('');
    setSplitNames('');
  }

  function handleCopyReminder(item: UdhaarEntry) {
    const message =
      item.direction === 'gave'
        ? `Hi ${item.person}, ${formatINR(item.amount)} pending hai${item.note ? ` (${item.note})` : ''}. Jab free ho UPI kar dena. Thanks!`
        : `Hi ${item.person}, mujhe aapko ${formatINR(item.amount)} dene hain${item.note ? ` (${item.note})` : ''}. Jaldi transfer kar dunga.`;

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard
        .writeText(message)
        .then(() => onCopySuccess('Reminder message copied!'))
        .catch(() => onCopySuccess('Could not copy automatically.'));
    } else {
      onCopySuccess('Clipboard unavailable on this device.');
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Net Balance Hero Card */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-700 to-teal-800 rounded-2xl p-5 sm:p-6 text-white shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full bg-white/10"
        />
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-100/90">
              Net Udhaar Position
            </p>
            <p className="text-3xl sm:text-4xl font-bold tabular-nums mt-1 tracking-tight">
              {summary.net < 0 ? `-${formatINR(Math.abs(summary.net))}` : formatINR(summary.net)}
            </p>
            <p className="text-xs text-emerald-100/85 mt-1">
              {summary.pendingCount === 0
                ? 'Sab hisab clear hai!'
                : summary.net >= 0
                  ? `${summary.pendingCount} pending ${summary.pendingCount === 1 ? 'entry' : 'entries'} · Overall lena hai`
                  : `${summary.pendingCount} pending ${summary.pendingCount === 1 ? 'entry' : 'entries'} · Overall dena hai`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-white/15">
            <div className="sm:pl-4 sm:border-l sm:border-white/15">
              <p className="text-[11px] text-emerald-100/80">You&apos;ll Get</p>
              <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                {formatINR(summary.toGet)}
              </p>
            </div>
            <div className="pl-3 sm:pl-4 border-l border-white/15">
              <p className="text-[11px] text-emerald-100/80">You&apos;ll Pay</p>
              <p className="text-lg font-bold text-rose-200 tabular-nums mt-0.5">
                {formatINR(summary.toPay)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Mode Switcher + Forms */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`flex-1 sm:flex-initial min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'single'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Udhaar</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`flex-1 sm:flex-initial min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'split'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Split Bill</span>
          </button>
        </div>

        {mode === 'single' ? (
          <form onSubmit={handleSingleSubmit} className="space-y-4" noValidate>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDirection('gave')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  direction === 'gave'
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                <span>I Gave (Lena)</span>
              </button>
              <button
                type="button"
                onClick={() => setDirection('borrowed')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  direction === 'borrowed'
                    ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                <span>I Borrowed (Dena)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="udhaar-person" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Person Name
                </label>
                <input
                  id="udhaar-person"
                  type="text"
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                  placeholder="e.g., Rahul, Amit, Roommate"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="udhaar-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Amount (₹)
                </label>
                <input
                  id="udhaar-amount"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(String((Number(amount) || 0) + val))}
                  className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums cursor-pointer"
                >
                  +₹{val}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="udhaar-note" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Note (optional)
                </label>
                <input
                  id="udhaar-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Dinner bill, auto fare"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="udhaar-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Date
                </label>
                <input
                  id="udhaar-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Save Udhaar Entry
            </button>
          </form>
        ) : (
          <form onSubmit={handleSplitSubmit} className="space-y-4" noValidate>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paid a group bill? Enter the total and friends&apos; names to create equal pending shares automatically.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="split-total" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Total Bill (₹)
                </label>
                <input
                  id="split-total"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="any"
                  value={splitTotal}
                  onChange={(e) => setSplitTotal(e.target.value)}
                  placeholder="e.g., 900"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="split-note" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  What was it for?
                </label>
                <input
                  id="split-note"
                  type="text"
                  value={splitNote}
                  onChange={(e) => setSplitNote(e.target.value)}
                  placeholder="e.g., Pizza night, movie tickets"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="split-names" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Friends&apos; Names (comma separated)
              </label>
              <input
                id="split-names"
                type="text"
                value={splitNames}
                onChange={(e) => setSplitNames(e.target.value)}
                placeholder="e.g., Rahul, Aman, Priya"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSelf}
                onChange={(e) => setIncludeSelf(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>Include my own share in the split</span>
            </label>

            {perPersonShare > 0 && parsedSplitFriends.length > 0 && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200">
                <span className="font-semibold tabular-nums">{formatINR(perPersonShare)}</span> per person across{' '}
                <span className="font-semibold">{splitDivisor}</span> people — will add{' '}
                <span className="font-semibold">{parsedSplitFriends.length}</span>{' '}
                {parsedSplitFriends.length === 1 ? 'pending entry' : 'pending entries'}.
              </div>
            )}

            {splitError && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {splitError}
              </p>
            )}

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Create Split Entries
            </button>
          </form>
        )}
      </section>

      {/* Ledger List */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Hisab Ledger
          </h2>
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['pending', 'settled', 'all'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {filter === 'pending'
                ? 'No pending Udhaar right now'
                : filter === 'settled'
                  ? 'No settled entries yet'
                  : 'Your Udhaar ledger is empty'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track money lent, borrowed, or split bills with friends above — works fully offline too.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredEntries.map((item) => {
              const isGave = item.direction === 'gave';
              return (
                <div
                  key={item.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                        item.settled
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                          : isGave
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                            : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {isGave ? (
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          item.settled
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.person}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {isGave ? 'To get' : 'To pay'}
                        {item.note ? ` · ${item.note}` : ''} · {formatDisplayDate(item.date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 pl-12 sm:pl-0 shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums mr-1 ${
                        item.settled
                          ? 'text-slate-400 dark:text-slate-500'
                          : isGave
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatINR(item.amount)}
                    </span>

                    {!item.settled && (
                      <button
                        type="button"
                        onClick={() => handleCopyReminder(item)}
                        aria-label="Copy reminder message"
                        title="Copy reminder message"
                        className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleSettle(item.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        item.settled
                          ? 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                      }`}
                    >
                      {item.settled ? (
                        <>
                          <RotateCcw className="w-3 h-3" />
                          <span>Reopen</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Settle</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label="Delete entry"
                      title="Delete entry"
                      className="min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
