"use client";

import { useActionForm } from "@/components/use-action-form";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";
import {
  Ban, Check, Copy, CopyPlus, Eye, Mail, MessageCircle, Pencil, Printer, RotateCcw, Send, Trash2, Wallet,
} from "lucide-react";
import {
  addPayment, cancelInvoice, deleteInvoice, duplicateInvoice, markSent, reactivateInvoice, sendInvoiceEmail,
} from "@/app/actions/invoices";
import type { ActionState } from "@/lib/action-state";
import { formatDate, formatMoney, toWhatsAppNumber } from "@/lib/format";
import type { DisplayStatus } from "@/lib/invoice-calc";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";
import { ConfirmAction, Modal } from "@/components/modal";

export type InvoiceActionsProps = {
  id: number;
  number: string;
  title: string;
  status: DisplayStatus;
  currency: string;
  total: number;
  remaining: number;
  dueDate: string;
  today: string;
  publicUrl: string;
  isLocalUrl: boolean;
  emailEnabled: boolean;
  businessName: string;
  client: { name: string; company: string; email: string; phone: string };
};

function fireConfetti() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#ffd93d", "#ff8fab", "#6ee7b7", "#7dd3fc", "#c4b5fd"];
  confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 }, colors });
  setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 70, origin: { x: 0 }, colors }), 200);
  setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 70, origin: { x: 1 }, colors }), 350);
}

function buildMessage(p: InvoiceActionsProps, reminder: boolean) {
  const amount = formatMoney(p.remaining, p.currency);
  const proj = p.title ? ` untuk ${p.title}` : "";
  const greet = `Halo ${p.client.name.split(" ")[0]} 👋`;
  const sign = p.businessName ? `\n\nSalam,\n${p.businessName}` : "";
  if (reminder) {
    return `${greet}\n\nMau mengingatkan dengan sopan, invoice ${p.number}${proj} sebesar ${amount} sudah melewati jatuh tempo (${formatDate(p.dueDate)}).\n\nDetail & cara pembayaran bisa dilihat di sini:\n${p.publicUrl}\n\nKalau sudah transfer, abaikan pesan ini ya. Terima kasih banyak! 🙏${sign}`;
  }
  return `${greet}\n\nBerikut invoice ${p.number}${proj} sebesar ${amount}, jatuh tempo ${formatDate(p.dueDate)}.\n\nDetail & cara pembayaran:\n${p.publicUrl}\n\nTerima kasih atas kerja samanya! 🙏${sign}`;
}

export function InvoiceActions(p: InvoiceActionsProps) {
  const router = useRouter();
  const search = useSearchParams();
  const [sendOpen, setSendOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const opened = useRef(false);

  useEffect(() => {
    if (search.get("send") === "1" && !opened.current) {
      opened.current = true;
      setSendOpen(true);
      router.replace(`/invoices/${p.id}`, { scroll: false });
    }
  }, [search, router, p.id]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const reminder = p.status === "overdue";
  const message = buildMessage(p, reminder);
  const wa = toWhatsAppNumber(p.client.phone);
  const waUrl = `https://wa.me/${wa}?text=${encodeURIComponent(message)}`;
  const canSend = p.status !== "cancelled";
  const canPay = p.status !== "cancelled" && p.status !== "paid" && p.remaining > 0;

  const run = (fn: () => Promise<ActionState | void>) =>
    start(async () => {
      const res = await fn();
      if (res?.error) setToast(`😵 ${res.error}`);
      else if (res?.message) setToast(res.message);
    });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(p.publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      if (p.status === "draft") run(() => markSent(p.id, "link"));
    } catch {
      setToast("Gagal menyalin. Salin manual dari kotak link ya.");
    }
  };

  return (
    <>
      <div className="no-print flex flex-wrap gap-2">
        {canSend && (
          <button type="button" className="btn btn-pink" onClick={() => setSendOpen(true)}>
            <Send className="size-5" strokeWidth={2.75} /> {reminder ? "Ingatkan klien" : p.status === "draft" ? "Kirim ke klien" : "Kirim ulang"}
          </button>
        )}
        {canPay && (
          <button type="button" className="btn btn-mint" onClick={() => setPayOpen(true)}>
            <Wallet className="size-5" strokeWidth={2.75} /> Catat bayar
          </button>
        )}
        <Link href={`/invoices/${p.id}/edit`} className="btn">
          <Pencil className="size-4" strokeWidth={3} /> Edit
        </Link>
        <a href={`${new URL(p.publicUrl).pathname}?print=1`} target="_blank" rel="noopener" className="btn">
          <Printer className="size-4" strokeWidth={3} /> PDF
        </a>
        <button type="button" className="btn" disabled={pending} onClick={() => run(() => duplicateInvoice(p.id))}>
          <CopyPlus className="size-4" strokeWidth={3} /> Duplikat
        </button>
        {p.status === "draft" && (
          <button type="button" className="btn" disabled={pending} onClick={() => run(() => markSent(p.id, "manual"))}>
            <Check className="size-4" strokeWidth={3} /> Tandai terkirim
          </button>
        )}
        {p.status === "cancelled" ? (
          <button type="button" className="btn" disabled={pending} onClick={() => run(() => reactivateInvoice(p.id))}>
            <RotateCcw className="size-4" strokeWidth={3} /> Aktifkan lagi
          </button>
        ) : (
          p.status !== "paid" && (
            <ConfirmAction
              action={cancelInvoice.bind(null, p.id)}
              title="Batalkan invoice?"
              description={<>Invoice <b>{p.number}</b> akan ditandai dibatalkan. Kamu bisa mengaktifkannya lagi nanti.</>}
              confirmLabel="Ya, batalkan"
              confirmClassName="btn-yellow"
              buttonClassName="btn"
            >
              <Ban className="size-4" strokeWidth={3} /> Batalkan
            </ConfirmAction>
          )
        )}
        <ConfirmAction
          action={deleteInvoice.bind(null, p.id)}
          title="Hapus invoice?"
          description={<>Invoice <b>{p.number}</b> beserta item & riwayat pembayarannya akan <b>dihapus permanen</b> dan tidak bisa dikembalikan.</>}
          confirmLabel="Hapus permanen"
          buttonClassName="btn"
        >
          <Trash2 className="size-4" strokeWidth={3} /> Hapus
        </ConfirmAction>
      </div>

      {toast && (
        <div role="status" className="no-print fixed inset-x-4 bottom-28 z-50 mx-auto max-w-sm animate-pop rounded-2xl border-[3px] border-ink bg-white px-4 py-3 text-center font-bold shadow-[4px_4px_0_var(--c-ink)] lg:bottom-8">
          {toast}
        </div>
      )}

      {/* Modal kirim */}
      <Modal open={sendOpen} onClose={() => setSendOpen(false)} title={reminder ? "Ingatkan klien ⏰" : "Kirim invoice 📨"}>
        <div className="space-y-3">
          {p.isLocalUrl && (
            <p className="rounded-xl border-[2.5px] border-ink bg-orange/40 px-3 py-2 text-sm font-bold">
              ⚠️ Aplikasi masih berjalan di komputer lokal, jadi link invoice ({new URL(p.publicUrl).host}) belum bisa dibuka klien. Link akan
              berfungsi setelah aplikasi online dan <code>APP_URL</code> diisi domainmu.
            </p>
          )}
          {wa ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-mint w-full text-lg"
              onClick={() => run(() => markSent(p.id, "whatsapp"))}
            >
              <MessageCircle className="size-5" strokeWidth={2.75} /> Kirim via WhatsApp
            </a>
          ) : (
            <p className="rounded-xl border-[2.5px] border-dashed border-ink px-3 py-2 text-sm font-bold">
              Nomor WhatsApp klien belum diisi / tidak valid. Isi di data klien untuk kirim via WhatsApp.
            </p>
          )}
          <button
            type="button"
            className="btn btn-sky w-full"
            onClick={() => {
              setSendOpen(false);
              setEmailOpen(true);
            }}
          >
            <Mail className="size-5" strokeWidth={2.75} /> Kirim via email
          </button>
          <div>
            <span className="label">Link invoice untuk klien</span>
            <div className="flex gap-2">
              <input readOnly value={p.publicUrl} className="input text-sm" onFocus={(e) => e.currentTarget.select()} aria-label="Link invoice" />
              <button type="button" className="btn btn-yellow btn-icon" onClick={copyLink} aria-label="Salin link">
                {copied ? <Check className="size-5" strokeWidth={3} /> : <Copy className="size-5" strokeWidth={3} />}
              </button>
            </div>
          </div>
          <a href={new URL(p.publicUrl).pathname} target="_blank" rel="noopener" className="btn btn-sm w-full">
            <Eye className="size-4" strokeWidth={3} /> Lihat seperti klien
          </a>
          <details className="rounded-xl border-[2.5px] border-ink bg-paper px-3 py-2">
            <summary className="cursor-pointer font-display font-semibold">Pratinjau pesan WhatsApp</summary>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-sm font-semibold">{message}</pre>
          </details>
        </div>
      </Modal>

      <Modal open={emailOpen} onClose={() => setEmailOpen(false)} title="Kirim via email 💌">
        {emailOpen && <EmailForm {...p} message={message} onSent={(m) => { setEmailOpen(false); setToast(m); }} />}
      </Modal>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Catat pembayaran 💰">
        {payOpen && (
          <PaymentForm
            {...p}
            onDone={(m) => {
              setPayOpen(false);
              setToast(m);
              if (m.includes("LUNAS")) fireConfetti();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function EmailForm(p: InvoiceActionsProps & { message: string; onSent: (m: string) => void }) {
  const [state, onSubmit, pending] = useActionForm(sendInvoiceEmail.bind(null, p.id));
  const { onSent } = p;
  useEffect(() => {
    if (state.ok && state.message) onSent(state.message);
  }, [state, onSent]);
  if (!p.emailEnabled) {
    return (
      <div className="space-y-3 font-semibold">
        <p>Pengiriman email belum aktif karena SMTP belum diatur.</p>
        <p className="text-sm text-muted">
          Isi <code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_USER</code>, <code>SMTP_PASSWORD</code>, dan <code>SMTP_FROM</code> di file{" "}
          <code>.env.local</code>, lalu restart aplikasi. Sementara itu, kamu bisa kirim lewat WhatsApp atau salin link.
        </p>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-3">
      <FormMessage state={state} />
      <div>
        <label className="label" htmlFor="em-to">Kepada</label>
        <input id="em-to" name="to" type="email" required defaultValue={p.client.email} className="input" />
        <FieldError state={state} name="to" />
      </div>
      <div>
        <label className="label" htmlFor="em-cc">CC <span className="text-muted">(opsional)</span></label>
        <input id="em-cc" name="cc" type="email" className="input" />
        <FieldError state={state} name="cc" />
      </div>
      <div>
        <label className="label" htmlFor="em-subject">Subjek</label>
        <input
          id="em-subject"
          name="subject"
          required
          className="input"
          defaultValue={`${p.status === "overdue" ? "Pengingat: " : ""}Invoice ${p.number}${p.businessName ? ` dari ${p.businessName}` : ""}`}
        />
      </div>
      <div>
        <label className="label" htmlFor="em-msg">Pesan</label>
        <textarea id="em-msg" name="message" rows={7} className="input text-sm" defaultValue={p.message.replace(/\n\nDetail[^\n]*\n[^\n]*/, "")} />
        <p className="mt-1 text-xs font-bold text-muted">Tombol &quot;Lihat & unduh invoice&quot; dan info pembayaran otomatis ditambahkan.</p>
      </div>
      <SubmitButton pending={pending} className="btn-pink w-full" pendingText="Mengirim...">
        <Send className="size-5" strokeWidth={2.75} /> Kirim email
      </SubmitButton>
    </form>
  );
}

function PaymentForm(p: InvoiceActionsProps & { onDone: (m: string) => void }) {
  const [state, onSubmit, pending] = useActionForm(addPayment.bind(null, p.id));
  const { onDone } = p;
  useEffect(() => {
    if (state.ok && state.message) onDone(state.message);
  }, [state, onDone]);
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-3">
      <FormMessage state={state} />
      <p className="rounded-xl border-[2.5px] border-ink bg-cream px-3 py-2 font-bold">
        Sisa tagihan: {formatMoney(p.remaining, p.currency)}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 sm:col-span-1">
          <label className="label" htmlFor="pay-amount">Nominal ({p.currency})</label>
          <input id="pay-amount" name="amount" type="number" inputMode="decimal" step="any" min={0} max={p.remaining} required defaultValue={p.remaining} className="input" />
          <FieldError state={state} name="amount" />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="label" htmlFor="pay-date">Tanggal bayar</label>
          <input id="pay-date" name="paid_on" type="date" required defaultValue={p.today} className="input" />
          <FieldError state={state} name="paid_on" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="pay-method">Metode</label>
        <input id="pay-method" name="method" list="pay-methods" className="input" placeholder="Transfer BCA / QRIS / PayPal..." />
        <datalist id="pay-methods">
          <option value="Transfer bank" />
          <option value="QRIS" />
          <option value="E-wallet" />
          <option value="Tunai" />
          <option value="PayPal" />
          <option value="Wise" />
        </datalist>
      </div>
      <div>
        <label className="label" htmlFor="pay-note">Catatan</label>
        <input id="pay-note" name="note" className="input" placeholder="Mis. DP 50%" />
      </div>
      <SubmitButton pending={pending} className="btn-mint w-full text-lg" pendingText="Mencatat...">
        <Wallet className="size-5" strokeWidth={2.75} /> Simpan pembayaran
      </SubmitButton>
    </form>
  );
}
